<script setup>
import { ref, watch } from 'vue';
import { ImageUp } from '@lucide/vue';
import { useFilePreviews } from '../../../application/useFilePreviews.js';
import { onlyImages } from '../../../domain/product.js';
import styles from './PhotoDropzone.module.scss';

const files = defineModel({ type: Array, required: true });
const previews = useFilePreviews(files);

const fileInput = ref(null);
const dragging = ref(false);

// The same file can be picked again only after the input is cleared
watch(files, (list) => {
  if (!list.length && fileInput.value) fileInput.value.value = '';
});

function pick(list) {
  files.value = onlyImages(list);
}

function drop(event) {
  dragging.value = false;
  pick(event.dataTransfer.files);
}
</script>

<template>
  <label
    :class="[styles.dropzone, { [styles.dragging]: dragging }]"
    @dragover.prevent="dragging = true"
    @dragleave="dragging = false"
    @drop.prevent="drop"
  >
    <ImageUp :size="24" />
    <span>Перетягніть фото сюди або натисніть, щоб вибрати</span>
    <input
      ref="fileInput"
      type="file"
      multiple
      accept="image/*"
      :class="styles.fileInput"
      @change="pick($event.target.files)"
    />
  </label>

  <ul v-if="previews.length" :class="styles.previews">
    <li v-for="preview in previews" :key="preview.url">
      <img :src="preview.url" :alt="preview.name" :title="preview.name" />
    </li>
  </ul>
</template>
