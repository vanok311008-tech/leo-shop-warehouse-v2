<script setup>
import ui from '../../../styles/controls.module.scss';
import MessagePanel from './MessagePanel.vue';
import PartnerDiscountsPanel from './PartnerDiscountsPanel.vue';
import SystemPanel from './SystemPanel.vue';
import UsersPanel from './UsersPanel.vue';
</script>

<template>
  <div :class="ui.grid2">
    <SystemPanel />
    <div>
      <PartnerDiscountsPanel />
      <MessagePanel />
      <UsersPanel />
    </div>
  </div>
</template>
