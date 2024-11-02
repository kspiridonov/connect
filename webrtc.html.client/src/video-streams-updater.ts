import { onMounted, onUnmounted } from 'vue';
import VideoStreamServiceListener from './core/VideoStreamServiceListener';
import VideoStream from './core/VideoStream';
import VideoStreamService from './core/VideoStreamService';
import { useVideoStreamsStore } from '@/stores/video-streams';
import { Store } from 'pinia';
class VideoStreamsStorageUpdater implements VideoStreamServiceListener {
    store: Store<"videoStreams", {
        videoStreams: VideoStream[];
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
    sharedVideoStreamAdded(videoStream: VideoStream): void {
        throw new Error('Method not implemented.');
    }
    sharedVideoStreamRemoved(videoStream: VideoStream): void {
        throw new Error('Method not implemented.');
    }
    serviceError(error: any): void {
        this.store.serviceError = `${error}`;
    }

}
export function useVideoStreams() {
    let videoStreamUpdater = new VideoStreamsStorageUpdater();
    onMounted(() => {
        VideoStreamService.getInstance().addListener("videoStreamUpdater", videoStreamUpdater);
        VideoStreamService.getInstance().start();
    })
    onUnmounted(() => {
        VideoStreamService.getInstance().removeListener("videoStreamUpdater");
        VideoStreamService.getInstance().stop();
    });
}