<template>
    <video :muted="stream.isLocal" :controls="controls" autoplay="true" :src-object.prop.camel="stream.stream"
        :style="{ width: fullWidth == true ? (100 + '%') : (undefined), height: 100 + '%', background: 'black', borderRadius: 10 + 'px', objectFit: objectFit}"></video>
</template>
<script setup lang="ts">
import VideoStream from '@/core/VideoStream'
const { fullWidth = true, objectFit = 'cover' } = defineProps<{
    stream: VideoStream,
    controls: boolean,
    fullWidth?: boolean,
    objectFit?: 'contain' | 'cover'
}>();

</script>