<template>
    <canvas id="canvas-id" width="3000px" height="3000px"></canvas>
</template>

<script setup lang="ts">
import Board from '@/core/Board';
import { onMounted } from 'vue';
import { useBoardStore } from '@/stores/board';
const store = useBoardStore();
onMounted(() => {
    Board.getInstance().addBoardRedoListener((options) => {
        store.updateUndoRedoActivity();
    });
    Board.getInstance().addObjectAddeddListener((options) => {
        store.updateUndoRedoActivity();
    });
})
</script>