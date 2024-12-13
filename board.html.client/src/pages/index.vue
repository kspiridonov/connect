<template>
  <Board v-if="id != ''" :id="id" />
</template>

<script lang="ts" setup>
import { useRoute, useRouter } from 'vue-router';
import { v4 as uuidv4, v4 } from 'uuid';
import {ref } from 'vue';
const router = useRouter();
const route = useRoute();
const queryParams = route.query;
let id = ref("");
if (queryParams.id == null) {
  id.value =  uuidv4();
  router.push(route.path + "?id=" + id.value)
}else{
  id.value = queryParams.id as string;
}
</script>
