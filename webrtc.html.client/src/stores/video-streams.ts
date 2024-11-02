import VideoStream from '@/core/VideoStream'
import { defineStore } from 'pinia'
export const useVideoStreamsStore = defineStore('videoStreams', {
  state: () => {
    return {
      // для изначально пустых списков
      videoStreams: [] as VideoStream[],
      serviceError: null as string | null
    }
  },
})