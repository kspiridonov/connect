<template>
  <v-container :style="{ alignContent: 'center' }" v-if="!isShareMode">
    <v-row justify="center">
      <v-col align-self="center" v-for="stream in store.videoStreams" :key="stream.getId()" :cols="cols"
        :style="{ padding: 1 + 'px', paddingTop: '10px', width: videoWidth + 'px', height: videoHeight + 'px' }">
        <video-item :stream="stream" :controls="false"></video-item>
      </v-col>
    </v-row>
  </v-container>
  <v-container :style="{ alignContent: 'center' }" v-else>
    <v-row justify="center">
      <v-col align-self="center" v-for="stream in store.videoStreams" :key="stream.getId()" :cols="1"
        :style="{ padding: 1 + 'px', height: '100px' }">
        <video-item :stream="stream" :controls="false"></video-item>
      </v-col>
    </v-row>
    <v-row justify="center" v-if="store.sharedVideoStream != null"
      :style="{ padding: 1 + 'px', height: sharedVideoHeight + 'px' }">
      <video-item :stream="store.sharedVideoStream" :controls="true" :full-width="false"
        :object-fit="'contain'"></video-item>
    </v-row>
  </v-container>
</template>

<script lang="ts" setup>
import { computed } from 'vue'
import { useVideoStreamsStore } from '@/stores/video-streams';
import { useWindowSize } from '@vueuse/core'
const store = useVideoStreamsStore();
const numOfVideos = computed<number>(() => {
  return store.videoStreams.length;
})
const { width, height } = useWindowSize();
const cols = computed(() => {
  if (numOfVideos.value < 5) return 6; // 2 columns
  if (numOfVideos.value >= 5 && numOfVideos.value <= 6) return 4 // 3 columns
  if (numOfVideos.value >= 7 && numOfVideos.value <= 8) return 3;  // 4 columns
  return 2;
})
const videoWidth = computed<number>(() => {
  return width.value / cols.value;
})
const videoHeight = computed<number>(() => {
  let numInRow = 12 / cols.value;
  let numOfRows = Math.ceil(numOfVideos.value / numInRow);
  return (height.value - 110) / numOfRows;
})
const sharedVideoHeight = computed<number>(() => {
  return (height.value - 210);
})
const isShareMode = computed<boolean>(() => {
  return store.sharedVideoStream != null;
});
</script>
