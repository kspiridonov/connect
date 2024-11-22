import VideoStream from "./VideoStream";

export default interface VideoStreamServiceListener {
    serviceStarted(): void;
    videoStreamAdded(videoStream: VideoStream): void;
    videoStreamRemoved(videoStream: VideoStream): void;
    videoStreamUpdated(videoStream: VideoStream): void;
    sharedVideoStreamAdded(videoStream: VideoStream): void;
    sharedVideoStreamRemoved(videoStream: VideoStream): void;
    serviceError(error: any): void;
}