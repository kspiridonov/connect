<template>
    <video autoplay="true" :src-object.prop.camel="stream.stream"
    :style="{ width: 100 + '%', height: 100 + '%', background: 'white', borderRadius: 10 + 'px' }"></video>
</template>
<script setup lang="ts">
import VideoStream from '@/core/VideoStream'
defineProps<{
    stream: VideoStream
}>()
</script>