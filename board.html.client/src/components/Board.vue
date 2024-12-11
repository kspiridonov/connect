<template>
    <canvas id="canvas-id" width="3000px" height="3000px"></canvas>
</template>

<script setup lang="ts">
import Board from '@/core/Board';
import { onMounted } from 'vue';
import { useBoardStore } from '@/stores/board';
const { id } = defineProps<{
    id: string
}>();
console.debug("id: " + id);
const store = useBoardStore();
onMounted(() => {
    let board = new Board(id)
    store.$patch({ board: board })
    board.addBoardRedoListener((options) => {
        store.updateUndoRedoActivity();
    });
    board.addObjectAddeddListener((options) => {
        store.updateUndoRedoActivity();
    });
})
</script>