import { onMounted, onUnmounted } from 'vue';
import VideoStreamServiceListener from './core/VideoStreamServiceListener';
import VideoStream from './core/VideoStream';
import VideoStreamService from './core/VideoStreamService';
import { useVideoStreamsStore } from '@/stores/video-streams';
import { Store } from 'pinia';
class VideoStreamsStorageUpdater implements VideoStreamServiceListener {
    store: Store<"videoStreams", {
        videoStreams: VideoStream[];
        sharedVideoStream: VideoStream | null;
        serviceError: string | null;
    }, {}, {}>;
    constructor() {
        this.store = useVideoStreamsStore();
    }
    serviceStarted(): void {
        this.store.serviceError = null;
    }

    videoStreamAdded(videoStream: VideoStream): void {
        this.store.videoStreams.push(videoStream);
    }
    videoStreamRemoved(videoStream: VideoStream): void {
        this.store.videoStreams.splice(this.store.videoStreams.indexOf(videoStream), 1);
    }
    videoStreamUpdated(videoStream: VideoStream): void {
        let index = this.store.videoStreams.findIndex(item => {
            return (videoStream.getId() === item.getId())
        })
        this.store.videoStreams.splice(index, 1, new VideoStream(videoStream.stream, videoStream.isLocal, videoStream.isShared, videoStream.isVideoEnabled, videoStream.audioState));
    }
    sharedVideoStreamAdded(videoStream: VideoStream): void {
        this.store.sharedVideoStream = videoStream;
    }
    sharedVideoStreamRemoved(videoStream: VideoStream): void {
        this.store.sharedVideoStream = null;
    }
    serviceError(error: any): void {
        this.store.serviceError = `${error}`;
    }

}
export function useVideoStreams() {
    let videoStreamUpdater = new VideoStreamsStorageUpdater();
    let store = useVideoStreamsStore();
    onMounted(() => {
        VideoStreamService.getInstance().addListener("videoStreamUpdater", videoStreamUpdater);
        VideoStreamService.getInstance().start();
    })
    onUnmounted(() => {
        VideoStreamService.getInstance().removeListener("videoStreamUpdater");
        VideoStreamService.getInstance().stop();
    });
    return { share: store.share }
}