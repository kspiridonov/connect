<template>
  <v-app>
    <v-navigation-drawer permanent rail>

      <v-divider></v-divider>

      <v-list density="compact" nav>
        <v-tooltip text="Move Board">
          <template v-slot:activator="{ props }">
            <v-list-item v-blur :active="store.activeBoardTool == ActiveBoardTool.Move" v-bind="props" value="move"
              @click="store.setMoveAsActiveTool">
              <v-icon icon="mdi-hand-wave"></v-icon>
            </v-list-item>
          </template>
        </v-tooltip>
        <v-tooltip text="Auto Move Board Down">
          <template v-slot:activator="{ props }">
            <v-list-item v-blur :active="store.activeBoardTool == ActiveBoardTool.None" value="move_down" @click="store.doMove" v-bind="props"><v-icon
                icon="mdi-pan-down"></v-icon></v-list-item>
          </template>
        </v-tooltip>                 
        <v-tooltip text="Pencil">
          <template v-slot:activator="{ props }">
            <v-list-item v-blur :active="store.activeBoardTool == ActiveBoardTool.Draw" value="draw"
              @click="store.setDrawAsActiveTool" v-bind="props">
              <v-icon icon="mdi-pencil"></v-icon>
            </v-list-item>
          </template>
        </v-tooltip>
        <v-tooltip text="Line">
          <template v-slot:activator="{ props }">
            <v-list-item v-blur value="line" @click="store.setLineAsActiveTool" v-bind="props"><v-icon
                icon="mdi-chart-line-variant"></v-icon></v-list-item>
          </template>
        </v-tooltip>
        <v-tooltip text="Move Objects">
          <template v-slot:activator="{ props }">
            <v-list-item v-blur :active="store.activeBoardTool == ActiveBoardTool.MoveObject" value="move_object" @click="store.setMoveObjectAsActiveTool" v-bind="props"><v-icon
                icon="mdi-cursor-move"></v-icon></v-list-item>
          </template>
        </v-tooltip> 
        <v-menu offset-y>
        <template v-slot:activator="{props}">
          <v-list-item v-blur :active="store.activeBoardTool == ActiveBoardTool.None" value="color" v-bind:="props"><div :style="{backgroundColor: store.color}">&nbsp;</div></v-list-item> 
        </template>
        <v-color-picker
        value="#7417BE"
        v-model="store.color"
        hide-canvas 
        hide-inputs 
        show-swatches
        class="mx-auto"
      ></v-color-picker>
      </v-menu>   
        <v-tooltip text="Undo [Ctrl+Z]">
          <template v-slot:activator="{ props }">
            <v-list-item v-blur :active="store.activeBoardTool == ActiveBoardTool.None" value="undo" @click="store.undo"
              v-bind="props"><v-icon icon="mdi-undo" :color="store.canUndo ? 'black' : 'grey'"></v-icon></v-list-item>
          </template>
        </v-tooltip>
        <v-tooltip text="Redo [Ctrl+Y]">
          <template v-slot:activator="{ props }">
            <v-list-item v-blur :active="store.activeBoardTool == ActiveBoardTool.None" value="redo" @click="store.redo"
              v-bind="props"><v-icon icon="mdi-redo" :color="store.canRedo ? 'black' : 'grey'"></v-icon></v-list-item>
          </template>
        </v-tooltip>
        <v-tooltip text="Delete">
          <template v-slot:activator="{ props }">
            <v-list-item v-blur value="delete" @click="store.setDeleteAsActiveTool" v-bind="props"><v-icon
                icon="mdi-delete"></v-icon></v-list-item>
          </template>
        </v-tooltip>
      </v-list>
    </v-navigation-drawer>
    <v-main>
      <router-view />
    </v-main>
  </v-app>
</template>

<script lang="ts" setup>
import { useBoardStore } from '@/stores/board';
import { ActiveBoardTool } from '@/core/Board';
import { ref } from 'vue';
const store = useBoardStore();
</script>
