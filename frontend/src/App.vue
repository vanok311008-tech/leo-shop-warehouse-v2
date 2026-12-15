<script setup>
import { onMounted } from 'vue';
import { loadAllData } from './application/useAppData.js';
import { useSession } from './application/useSession.js';
import { useTabHistory } from './application/useTabHistory.js';
import AuthScreen from './presentation/components/AuthScreen.vue';
import ToastMessage from './presentation/components/ToastMessage.vue';
import Workspace from './presentation/components/Workspace.vue';

const { entered } = useSession();
useTabHistory();

onMounted(() => {
  if (entered.value) loadAllData();
});
</script>

<template>
  <AuthScreen v-if="!entered" />
  <Workspace v-else />
  <ToastMessage />
</template>
