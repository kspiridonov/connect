export default class VideoStream {
    readonly stream: MediaStream;
    readonly isLocal: boolean;
    readonly isShared: boolean;
    constructor(stream: MediaStream, isLocal: boolean = false, isShared: boolean = false) {
        this.stream = stream;
        this.isLocal = isLocal;
        this.isShared = isShared;
    }
    public getId() {
        return this.stream.id;
    }
}