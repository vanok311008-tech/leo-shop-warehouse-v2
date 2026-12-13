<script setup>
import ui from '../../../styles/controls.module.scss';
import IncomingForm from './IncomingForm.vue';
import PhotoUploadForm from './PhotoUploadForm.vue';
import ProductForm from './ProductForm.vue';
</script>

<template>
  <div :class="ui.grid2">
    <ProductForm />
    <div>
      <PhotoUploadForm />
      <IncomingForm />
    </div>
  </div>
</template>
