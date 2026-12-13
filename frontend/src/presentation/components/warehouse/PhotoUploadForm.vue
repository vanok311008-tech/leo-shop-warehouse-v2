<script setup>
import { useCatalog } from '../../../application/useCatalog.js';
import { useWarehouse } from '../../../application/useWarehouse.js';
import ui from '../../../styles/controls.module.scss';

const { products } = useCatalog();
const { uploadTargetProductId, selectedFiles, pickFiles, uploadPhotos } = useWarehouse();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">Завантажити кілька фото на один товар</div>
    <div :class="ui.formGroup">
      <label>Оберіть товар зі складу</label>
      <select v-model="uploadTargetProductId" :class="ui.select">
        <option v-for="p in products" :key="p.id" :value="p.id">
          [{{ p.sku }}] {{ p.name }} (фото: {{ p.images.length }})
        </option>
      </select>
    </div>
    <div :class="ui.formGroup">
      <label>Виберіть один або декілька файлів зображень</label>
      <input type="file" multiple accept="image/*" :class="ui.input" @change="pickFiles" />
    </div>
    <button :class="[ui.btn, ui.orange]" :disabled="!selectedFiles.length" @click="uploadPhotos">
      Завантажити фото ({{ selectedFiles.length }})
    </button>
  </div>
</template>
