import Settings from "@/settings/Settings";
import VideoStreamServiceListener from "./VideoStreamServiceListener";
import VideoStream, { AudioState } from "./VideoStream";
import WebSocketClient from "./websocket/WebSocketClient";
import WebSocketClientListener from "./websocket/WebSocketClientListener";

export default class VideoStreamService implements WebSocketClientListener {
    private static instance: VideoStreamService;
    private listeners: Map<string, VideoStreamServiceListener>;
    private started: boolean = false;
    private starting: boolean = false;
    private restartTimeout: number | null = null;
    private iceServers: RTCIceServer[] = [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' }];
    private pc: RTCPeerConnection = new RTCPeerConnection();
    private ws?: WebSocketClient;
    private localVideoStream?: VideoStream;
    private videoStreams: Map<string, VideoStream> = new Map<string, VideoStream>();
    private sharedOwner = false;
    private sharedVideoStreamId: string | null = null;
    private sharedStatsIntervalId: number | null = null;
    private sharedVideoStream: VideoStream | null = null;
    private sharedSender: RTCRtpSender | null = null;
    private constructor() {
        this.listeners = new Map<string, VideoStreamServiceListener>();
    }
    static getInstance() {
        if (!VideoStreamService.instance) {
            VideoStreamService.instance = new VideoStreamService();
        }
        return VideoStreamService.instance;
    }
    private listenerWithIdAlreadyAdded(id: string): boolean {
        for (let item of this.listeners) {
            if (item[0] == id) return true;
        }
        return false;
    }
    public addListener(id: string, listener: VideoStreamServiceListener): void {
        if (this.listenerWithIdAlreadyAdded(id)) {
            throw new ListenerAlreadyAdded(`Video stream listener with id: ${id} already added`);
        }
        this.listeners.set(id, listener);
    }
    public removeListener(id: string): void {
        if (this.listenerWithIdAlreadyAdded(id)) {
            this.listeners.delete(id);
        }
    }
    public async start() {
        console.info(`Starting video stream service...`);
        if (!this.started && !this.starting) {
            this.starting = true;
            try {
                let stream: MediaStream = await navigator.mediaDevices.getUserMedia({
                    video:
                    {
                        echoCancellation: true,
                        noiseSuppression: true,
                        autoGainControl: false,
                        frameRate: 20
                    },
                    audio: {
                        echoCancellation: true,
                        noiseSuppression: true,
                        autoGainControl: false,
                    },
                });
                let videoStream: VideoStream = new VideoStream(stream, true);
                this.videoStreams.set(videoStream.getId(), videoStream);
                this.localVideoStream = videoStream;
                this.initWebSocketClient();

            } catch (error: any) {
                this.starting = false;
                console.error(`Error to start video stream service: ${error}. Try to restart after ${Settings.getVideoServiceRestartTimeout()}`);
                this.fireServiceError(error);
                this.restartTimeout = setTimeout(() => {
                    this.restartVideoStreamService();
                }, Settings.getVideoServiceRestartTimeout());
                return;
            }
        }
    }
    public stop() {
        if (this.restartTimeout) clearTimeout(this.restartTimeout);
        this.restartTimeout = null;
        this.ws?.close();
        this.pc.close();
        this.pc = new RTCPeerConnection();
    }

    public share() {
        navigator.mediaDevices.getDisplayMedia({
            video: {
                echoCancellation: true,
                noiseSuppression: true,
                frameRate: 20
            },
            audio: true
        }).then(_sharedStream => {
            this.sharedVideoStream = new VideoStream(_sharedStream, true, true);
            _sharedStream.getTracks().forEach(track => {
                this.sharedSender = this.pc.addTrack(track, _sharedStream);
            })
            this.sharedVideoStreamId = _sharedStream.id;
            this.ws?.sendMessage(JSON.stringify({ event: 'openshare', data: `${this.sharedVideoStreamId}` }));
            this.fireSharedVideoStreamAdded(this.sharedVideoStream);
        });
    }

    public stopShare() {
        if (this.sharedVideoStream && this.sharedSender) {
            this.sharedSender.track?.stop();
            this.pc.removeTrack(this.sharedSender);
            this.ws?.sendMessage(JSON.stringify({ event: 'closeshare', data: "" }));
            this.fireSharedVideoStreamRemoved(this.sharedVideoStream);
            this.sharedVideoStreamId = null;
            this.sharedSender = null;
            this.sharedVideoStream = null;
            this.sharedOwner = false;
        }
    }
    public isShareOwner() {
        return this.sharedOwner;
    }

    public toogleLocalVideo(): boolean {
        let enabled = true;
        if (this.localVideoStream) {
            let tracks = this.localVideoStream.stream.getTracks();
            for (let track of tracks) {
                if (track.kind == "video") {
                    track.enabled = !track.enabled;
                    enabled = track.enabled;
                }
            }
            this.localVideoStream.isVideoEnabled = enabled;
            this.ws?.sendMessage(JSON.stringify({
                event: 'updateStreamState',
                data: JSON.stringify({
                    id: this.localVideoStream.getId(),
                    videoEnabled: this.localVideoStream.isVideoEnabled,
                    audioState: this.localVideoStream.audioState as number
                })
            }));
        }
        return enabled;
    }
    public toogleLocalAudio(): boolean {
        let enabled = true;
        if (this.localVideoStream) {
            let tracks = this.localVideoStream.stream.getTracks();
            for (let track of tracks) {
                if (track.kind == "audio") {
                    track.enabled = !track.enabled;
                    enabled = track.enabled;
                }
            }
            if (enabled) {
                this.localVideoStream.audioState = AudioState.Enabled;
            } else {
                this.localVideoStream.audioState = AudioState.Disabled;
            }
            this.ws?.sendMessage(JSON.stringify({
                event: 'updateStreamState',
                data: JSON.stringify({
                    id: this.localVideoStream.getId(),
                    videoEnabled: this.localVideoStream.isVideoEnabled,
                    audioState: this.localVideoStream.audioState as number
                })
            }));
            // this.fireVideoStreamUpdated(this.localVideoStream);
        }
        return enabled;
    }

    private initRTCPeerConnection(videoStream: VideoStream) {
        this.pc = new RTCPeerConnection({ iceServers: this.iceServers });
        this.pc.ontrack = (event) => {
            if (event.track.kind === 'audio') {
                return
            }
            let stream = event.streams[0];
            stream.onremovetrack = ({ track }) => {
                let _videoStream = this.getVideoStreamById(stream.id);
                if (_videoStream != null) {
                    if (stream.id == this.sharedVideoStreamId) {
                        this.fireSharedVideoStreamRemoved(_videoStream);
                        this.sharedVideoStream = null;
                        if (this.sharedStatsIntervalId) clearInterval(this.sharedStatsIntervalId);
                        this.sharedStatsIntervalId = null;
                    } else {
                        this.videoStreams.delete(_videoStream.getId());
                        this.fireVideoStreamRemoved(_videoStream);
                    }
                }
            }
            let videoStream = new VideoStream(stream);
            if (stream.id == this.sharedVideoStreamId) {
                videoStream.isShared = true;
                this.sharedVideoStream = videoStream;
                this.fireSharedVideoStreamAdded(videoStream);
                this.sharedStatsIntervalId = setInterval(async () => {
                    const stats = await this.pc.getStats(event.track)
                    stats.forEach((report) => {
                        if (report.type === "inbound-rtp" && report.kind === "video") {
                            // Log the frame rate
                            console.debug("frame rate: " + report.framesPerSecond);
                        }
                    });
                }, 5000);
            } else {
                this.videoStreams.set(videoStream.getId(), videoStream);
                this.fireVideoStreamAdded(videoStream);
                this.ws?.sendMessage(JSON.stringify({ event: 'requestStreamState', data: JSON.stringify({ id: stream.id }) }))
            }
        }
        videoStream.stream.getTracks().forEach(track => this.pc.addTrack(track, videoStream.stream));
        let self = this;
        this.pc.onicecandidate = e => {
            if (!e.candidate) {
                return
            }
            if (self.ws != null) {
                self.ws.sendMessage(JSON.stringify({ event: 'candidate', data: JSON.stringify(e.candidate) }))
            }
        }
    }
    private initWebSocketClient() {
        this.ws = new WebSocketClient(`wss://${window.location.host}/webrtc`);
        //this.ws = new WebSocketClient(`wss://127.0.0.1:8081/webrtc`);
        this.ws.addListener(this);
    }
    private getVideoStreamById(id: string): VideoStream | null {
        for (let item of this.videoStreams) {
            if (item[0] == id) return item[1];
        }
        if (id == this.sharedVideoStreamId) {
            return this.sharedVideoStream;
        }
        return null;
    }
    private fireServiceError(error: Error) {
        for (let item of this.listeners) {
            item[1].serviceError(error);
        }
    }
    private fireSharedVideoStreamAdded(videoStream: VideoStream) {
        for (let item of this.listeners) {
            item[1].sharedVideoStreamAdded(videoStream);
        }
    }
    private fireSharedVideoStreamRemoved(videoStream: VideoStream) {
        for (let item of this.listeners) {
            item[1].sharedVideoStreamRemoved(videoStream);
        }
    }
    private fireVideoStreamAdded(videoStream: VideoStream) {
        for (let item of this.listeners) {
            item[1].videoStreamAdded(videoStream);
        }
    }
    private fireVideoStreamRemoved(videoStream: VideoStream) {
        for (let item of this.listeners) {
            item[1].videoStreamRemoved(videoStream);
        }
    }
    private fireVideoStreamUpdated(videoStream: VideoStream) {
        for (let item of this.listeners) {
            item[1].videoStreamUpdated(videoStream);
        }
    }
    private fireServiceStarted() {
        for (let item of this.listeners) {
            item[1].serviceStarted();
        }
    }
    private restartVideoStreamService() {
        this.restartTimeout = null;
        this.stop();
        this.start();
    }
    wsOpened(): void {
        if (this.localVideoStream) {
            this.initRTCPeerConnection(this.localVideoStream);
            this.fireVideoStreamAdded(this.localVideoStream);
            this.starting = false;
            this.started = true;
            this.fireServiceStarted();
        } else {
            console.error(`Local video stream not initialized on ws init. Something wrong? try to restart video stream service`);
            this.restartTimeout = setTimeout(() => {
                this.restartVideoStreamService();
            }, Settings.getVideoServiceRestartTimeout());
        }
    }
    wsReOpened(): void {
        console.debug('Ws reopened');
        if (this.localVideoStream) {
            this.ws?.sendMessage(JSON.stringify({
                event: 'updateStreamState',
                data: JSON.stringify({
                    id: this.localVideoStream.getId(),
                    videoEnabled: this.localVideoStream.isVideoEnabled,
                    audioState: this.localVideoStream.audioState as number
                })
            }));
        }
    }
    wsClosed(): void {
        console.debug('Ws closed');
    }
    wsMessage(message: any): void {
        let msg = JSON.parse(message)
        if (!msg) {
            return console.error(`Failed to parse message: ${message}`)
        }

        switch (msg.event) {
            case 'offer':
                console.debug("new offer from server. Try to send answer");
                let offer = JSON.parse(msg.data)
                if (!offer) {
                    return console.log('failed to parse answer')
                }
                this.pc.setRemoteDescription(offer)
                this.pc.createAnswer().then(answer => {
                    this.pc.setLocalDescription(answer)
                    this.ws?.sendMessage(JSON.stringify({ event: 'answer', data: JSON.stringify(answer) }));
                })
                return;

            case 'candidate':
                console.debug("Candidate from server");
                let candidate = JSON.parse(msg.data)
                if (!candidate) {
                    return console.log('failed to parse candidate')
                }

                this.pc.addIceCandidate(candidate)
                return;
            case 'sharedStreamId':
                console.debug("New sharedStreamId: " + msg.data);
                let sharedStreamId = msg.data;
                console.debug(`Shared stream id arrived from server: ${sharedStreamId}`);
                if (!this.sharedOwner) {
                    this.sharedVideoStreamId = sharedStreamId;
                } else {
                    console.debug('This is share owner. Just skip set shared stream id.');
                }
                return;
            case 'updateStreamState':
                let streamState = JSON.parse(msg.data);
                console.debug(`Update stream state from server: ${JSON.stringify(streamState)}`);
                let foundedStream = this.getVideoStreamById(streamState["id"]);
                let videoEnabled = streamState["videoEnabled"] as boolean
                let audioStateNum = streamState["audioState"] as number
                if (foundedStream) {
                    foundedStream.setVideoEnabled(videoEnabled);
                    let audioState = AudioState.Enabled;
                    if (audioStateNum == 1) {
                        audioState = AudioState.Speaking;
                    } else if (audioStateNum == 2) {
                        audioState = AudioState.Disabled
                    }
                    foundedStream.setAudioState(audioState);
                    this.fireVideoStreamUpdated(foundedStream);
                }
                return;
        }
    }
    wsError(error: any): void {
        console.error(`Error in Ws client: ${error}`);
    }
}