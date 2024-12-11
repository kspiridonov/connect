<template>
  <Board :id="queryParams.id" />
</template>

<script lang="ts" setup>
import { useRoute, useRouter } from 'vue-router';
import { v4 as uuidv4, v4 } from 'uuid';
const router = useRouter();
const route = useRoute();
const queryParams = route.query;
if (queryParams.id == null) {
  router.push(route.path + "?id=" + uuidv4())
}
</script>
