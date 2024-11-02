import Settings from "@/settings/Settings";
import VideoStreamServiceListener from "./VideoStreamServiceListener";
import VideoStream from "./VideoStream";
import WebSocketClient from "./websocket/WebSocketClient";
import WebSocketClientListener from "./websocket/WebSocketClientListener";

export default class VideoStreamService implements WebSocketClientListener {
    private static instance: VideoStreamService;
    private listeners: Map<string, VideoStreamServiceListener>;
    private started: boolean = false;
    private starting: boolean = false;
    private restartTimeout: number | null = null;
    private pc: RTCPeerConnection = new RTCPeerConnection();
    private ws?: WebSocketClient;
    private localVideoStream?: VideoStream;
    private videoStreams: Map<string, VideoStream> = new Map<string, VideoStream>();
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
        console.info(`Startting video stream service...`);
        if (!this.started && !this.starting) {
            this.starting = true;
            try {
                let stream: MediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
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

    private initRTCPeerConnection(videoStream: VideoStream) {
        this.pc = new RTCPeerConnection();
        this.pc.ontrack = (event) => {
            if (event.track.kind === 'audio') {
                return
            }
            let stream = event.streams[0];
            stream.onremovetrack = ({ track }) => {
                let videoStream = this.getVideoStreamById(stream.id);
                if (videoStream) {
                    this.videoStreams.delete(videoStream.getId());
                    this.fireVideoStreamRemoved(videoStream);
                }
            }
            let videoStream = new VideoStream(stream);
            this.videoStreams.set(videoStream.getId(), videoStream);
            this.fireVideoStreamAdded(videoStream);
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
        //this.ws = new WebSocketClient(`wss://${window.location.host}/webrtc`);
        this.ws = new WebSocketClient(`wss://127.0.0.1:8081/webrtc`);
        this.ws.addListener(this);
    }
    private getVideoStreamById(id: string): VideoStream | null {
        for (let item of this.videoStreams) {
            if (item[0] == id) return item[1];
        }
        return null;
    }
    private fireServiceError(error: Error) {
        for (let item of this.listeners) {
            item[1].serviceError(error);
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
                let offer = JSON.parse(msg.data)
                if (!offer) {
                    return console.log('failed to parse answer')
                }
                this.pc.setRemoteDescription(offer)
                this.pc.createAnswer().then(answer => {
                    this.pc.setLocalDescription(answer)
                    this.ws?.sendMessage(JSON.stringify({ event: 'answer', data: JSON.stringify(answer) }));
                })
                return

            case 'candidate':
                let candidate = JSON.parse(msg.data)
                if (!candidate) {
                    return console.log('failed to parse candidate')
                }

                this.pc.addIceCandidate(candidate)
        }
    }
    wsError(error: any): void {
        console.error(`Error in Ws client: ${error}`);
    }
}