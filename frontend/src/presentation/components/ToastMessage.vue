<script setup>
import { useToast } from '../../application/useToast.js';
import styles from './ToastMessage.module.scss';

const { toastMsg } = useToast();
</script>

<template>
  <div v-if="toastMsg" :class="styles.toast">{{ toastMsg }}</div>
</template>
