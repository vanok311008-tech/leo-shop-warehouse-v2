<script setup>
import { ref, watch } from 'vue';
import { ImageUp } from '@lucide/vue';
import { useCatalog } from '../../../application/useCatalog.js';
import { useFilePreviews } from '../../../application/useFilePreviews.js';
import { useWarehouse } from '../../../application/useWarehouse.js';
import ui from '../../../styles/controls.module.scss';
import styles from './PhotoUploadForm.module.scss';
import ProductPicker from './ProductPicker.vue';

const { stockProducts } = useCatalog();
const { uploadTargetProductId, selectedFiles, pickFiles, uploadPhotos, uploadPending } = useWarehouse();
const previews = useFilePreviews(selectedFiles);

const fileInput = ref(null);
const dragging = ref(false);

// The same file can be picked again only after the input is cleared
watch(selectedFiles, (files) => {
  if (!files.length && fileInput.value) fileInput.value.value = '';
});

function drop(event) {
  dragging.value = false;
  pickFiles(event.dataTransfer.files);
}
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">Завантажити кілька фото на один товар</div>
    <div :class="ui.formGroup">
      <label for="photo-product">Оберіть товар зі складу</label>
      <ProductPicker
        id="photo-product"
        v-model="uploadTargetProductId"
        :products="stockProducts"
        :describe="(p) => `фото: ${p.images.length}`"
      />
    </div>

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
        @change="pickFiles($event.target.files)"
      />
    </label>

    <ul v-if="previews.length" :class="styles.previews">
      <li v-for="preview in previews" :key="preview.url">
        <img :src="preview.url" :alt="preview.name" :title="preview.name" />
      </li>
    </ul>

    <button :class="[ui.btn, ui.orange]" :disabled="!selectedFiles.length || uploadPending" @click="uploadPhotos">
      Завантажити фото ({{ selectedFiles.length }})
    </button>
  </div>
</template>
