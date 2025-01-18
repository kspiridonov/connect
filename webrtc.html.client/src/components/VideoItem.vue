<template>
    <video v-show="isVideoEnabled" :muted="stream.isLocal" :controls="controls" autoplay="true"
        :src-object.prop.camel="stream.stream"
        :style="{ width: fullWidth == true ? (100 + '%') : (undefined), height: 100 + '%', background: 'black', borderRadius: 10 + 'px', objectFit: objectFit }"></video>
    <v-icon v-show="!isVideoEnabled" size="40" icon="mdi-webcam-off" :style="{ width: fullWidth == true ? (100 + '%') : (undefined), height: 100 + '%', background: 'grey', borderRadius: 10 + 'px', objectFit: objectFit }"></v-icon>
    <div style="text-align: right;" v-if="!isAudioEnabled">
        <v-icon icon="mdi-microphone-off" style="top: -40px;right:5px;z-index: 100;"></v-icon>
    </div>
</template>
<script setup lang="ts">
import VideoStream, { AudioState } from '@/core/VideoStream'
const { fullWidth = true, objectFit = 'cover', stream } = defineProps<{
    stream: VideoStream,
    controls: boolean,
    fullWidth?: boolean,
    objectFit?: 'contain' | 'cover'
}>();
const isAudioEnabled = computed<boolean>(() => {
    return stream.audioState == AudioState.Enabled || stream.audioState == AudioState.Speaking;
});
const isVideoEnabled = computed<boolean>(() => {
    return stream.isVideoEnabled;
});
</script>