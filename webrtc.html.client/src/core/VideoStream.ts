export enum AudioState {
    Enabled = 0,
    Speaking = 1,
    Disabled = 2
};

export default class VideoStream {
    readonly stream: MediaStream;
    readonly isLocal: boolean;
    isShared: boolean;
    isVideoEnabled: boolean;
    audioState: AudioState;
    constructor(stream: MediaStream, isLocal: boolean = false, isShared: boolean = false, isVideoEnabled: boolean = true, audioState: AudioState = AudioState.Enabled) {
        this.stream = stream;
        this.isLocal = isLocal;
        this.isShared = isShared;
        this.isVideoEnabled = isVideoEnabled;
        this.audioState = audioState;
    }
    public setVideoEnabled(enabled: boolean) {
        this.isVideoEnabled = enabled;
    }
    public setAudioState(audioState: AudioState) {
        this.audioState = audioState;
    }
    public getId() {
        return this.stream.id;
    }
}