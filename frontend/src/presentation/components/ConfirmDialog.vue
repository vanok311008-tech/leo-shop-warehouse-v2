<script setup>
import {
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogOverlay,
  AlertDialogPortal,
  AlertDialogRoot,
  AlertDialogTitle,
} from 'reka-ui';
import { useConfirm } from '../../application/useConfirm.js';
import ui from '../../styles/controls.module.scss';
import styles from './ConfirmDialog.module.scss';

const { request, answer } = useConfirm();
</script>

<template>
  <AlertDialogRoot :open="Boolean(request)" @update:open="(open) => open || answer(false)">
    <AlertDialogPortal>
      <AlertDialogOverlay :class="styles.overlay" />
      <AlertDialogContent :class="styles.dialog">
        <AlertDialogTitle :class="styles.title">{{ request?.title }}</AlertDialogTitle>
        <AlertDialogDescription :class="styles.message">{{ request?.message }}</AlertDialogDescription>
        <div :class="styles.actions">
          <AlertDialogCancel :class="[ui.btn, ui.outline]">Назад</AlertDialogCancel>
          <button type="button" :class="[ui.btn, ui.danger]" @click="answer(true)">{{ request?.actionLabel }}</button>
        </div>
      </AlertDialogContent>
    </AlertDialogPortal>
  </AlertDialogRoot>
</template>
