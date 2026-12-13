<script setup>
import styles from './StatusBadge.module.scss';

defineProps({
  status: { type: String, required: true },
  label: { type: String, required: true },
});
</script>

<template>
  <span :class="[styles.badge, styles[status]]">{{ label }}</span>
</template>
