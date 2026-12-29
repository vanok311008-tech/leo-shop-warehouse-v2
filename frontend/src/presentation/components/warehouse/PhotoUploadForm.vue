<script setup>
import { useCatalog } from '../../../application/useCatalog.js';
import { useWarehouse } from '../../../application/useWarehouse.js';
import ui from '../../../styles/controls.module.scss';
import PhotoDropzone from './PhotoDropzone.vue';
import ProductPicker from './ProductPicker.vue';

const { stockProducts } = useCatalog();
const { uploadTargetProductId, selectedFiles, uploadPhotos, uploadPending } = useWarehouse();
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

    <PhotoDropzone v-model="selectedFiles" />

    <button :class="[ui.btn, ui.orange]" :disabled="!selectedFiles.length || uploadPending" @click="uploadPhotos">
      Завантажити фото ({{ selectedFiles.length }})
    </button>
  </div>
</template>
