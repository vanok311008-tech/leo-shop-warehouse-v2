<script setup>
import { X } from '@lucide/vue';
import { ToastClose, ToastDescription, ToastProvider, ToastRoot, ToastViewport } from 'reka-ui';
import { useToast } from '../../application/useToast.js';
import styles from './ToastMessage.module.scss';

const DURATION = { success: 3200, error: 7000 };

const { toast, dismiss } = useToast();
</script>

<template>
  <ToastProvider label="Сповіщення">
    <ToastRoot
      v-if="toast"
      :key="toast.id"
      :class="[styles.toast, styles[toast.type]]"
      :duration="DURATION[toast.type]"
      :type="toast.type === 'error' ? 'foreground' : 'background'"
      @update:open="(open) => open || dismiss(toast.id)"
    >
      <ToastDescription>{{ toast.message }}</ToastDescription>
      <ToastClose :class="styles.close" aria-label="Закрити сповіщення">
        <X :size="14" />
      </ToastClose>
    </ToastRoot>
    <ToastViewport :class="styles.viewport" />
  </ToastProvider>
</template>
