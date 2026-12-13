<script setup>
import { onMounted } from 'vue';
import { loadAllData } from './application/useAppData.js';
import { useSession } from './application/useSession.js';
import AuthScreen from './presentation/components/AuthScreen.vue';
import Workspace from './presentation/components/Workspace.vue';

const { entered } = useSession();

onMounted(() => {
  if (entered.value) loadAllData();
});
</script>

<template>
  <AuthScreen v-if="!entered" />
  <Workspace v-else />
</template>
