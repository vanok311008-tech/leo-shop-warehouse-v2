<script setup>
import { useMessages } from '../../../application/useMessages.js';
import ui from '../../../styles/controls.module.scss';

const { messageText, messageRole, sendMessage, messagePending } = useMessages();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">Повідомлення працівникам складу</div>
    <div :class="ui.formGroup">
      <label for="message-role">Отримувач (роль)</label>
      <select id="message-role" v-model="messageRole" :class="ui.select">
        <option value="storekeeper">Комірники складу</option>
        <option value="partner">Оптові партнери</option>
      </select>
    </div>
    <div :class="ui.formGroup">
      <label for="message-text">Текст завдання або оголошення</label>
      <textarea id="message-text" v-model="messageText" rows="2" :class="ui.input" placeholder="Введіть повідомлення..."></textarea>
    </div>
    <button :class="[ui.btn, ui.orange]" :disabled="messagePending" @click="sendMessage">Надіслати сповіщення</button>
  </div>
</template>
