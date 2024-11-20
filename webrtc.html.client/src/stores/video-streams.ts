import VideoStream from '@/core/VideoStream'
import VideoStreamService from '@/core/VideoStreamService'
import { defineStore } from 'pinia'
export const useVideoStreamsStore = defineStore('videoStreams', {
  state: () => {
    return {
      // для изначально пустых списков
      videoStreams: [] as VideoStream[],
      sharedVideoStream: null as VideoStream | null,
      serviceError: null as string | null,
      shareOwner: false
    }
  },
  actions: {
    share() {
      VideoStreamService.getInstance().share();
      this.shareOwner = true;
    },
    stopShare() {
      VideoStreamService.getInstance().stopShare();
      this.shareOwner = false;
    }
  }
})