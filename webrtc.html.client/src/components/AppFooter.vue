<template>
  <footer style="height: 100px;" app="true">
    <v-container fill-height fluid>
      <v-row justify="center">
        <v-col>
          <v-btn :icon="iconMicrofon" style="margin-right: 10px;" @click="store.toogleLocalAudio"></v-btn>
          <v-btn :icon="iconVideo" @click="store.toogleLocalVideo"></v-btn>
        </v-col>
        <v-col>
          <v-btn @click="store.share" rounded="xl" size="x-large" style="margin-right: 10px;">Share screen</v-btn>
          <v-btn @click="store.stopShare" rounded="xl" size="x-large" v-if="isShareOwner">Stop share screen</v-btn>
        </v-col>
        <v-col></v-col>
        <!--v-col cols="4"><v-btn @click="store.stopShare" v-if="isShareOwner">Stop share screen</v-btn></v-col-->
      </v-row>
    </v-container>
  </footer>
</template>

<script setup lang="ts">
import { useVideoStreamsStore } from '@/stores/video-streams';

let store = useVideoStreamsStore();
const isShareOwner = computed<boolean>(() => {
  return store.shareOwner;
});
const iconMicrofon = computed<string>(() => {
  return store.mute ? "mdi-microphone-off" : "mdi-microphone";
});
const iconVideo = computed<string>(() => {
  return store.videoOff ? "mdi-webcam-off" : "mdi-webcam";
});
</script>
