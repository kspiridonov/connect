<template>
  <footer style="height: 100px;" app="true">
    <v-btn @click="store.share">Share screen</v-btn>
    <v-btn @click="store.stopShare" v-if="isShareOwner">Stop share screen</v-btn>
  </footer>
</template>

<script setup lang="ts">
import { useVideoStreamsStore } from '@/stores/video-streams';

let store = useVideoStreamsStore();
const isShareOwner = computed<boolean>(() => {
  return store.shareOwner;
});
</script>
