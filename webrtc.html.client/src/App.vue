<template>
  <v-app>
    <v-main>
      <router-view />
    </v-main>
  </v-app>
</template>

<script lang="ts" setup>
import { useVideoStreams } from './video-streams-updater';
useVideoStreams();
</script>
