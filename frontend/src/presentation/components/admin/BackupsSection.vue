<script setup>
import { ref } from 'vue';
import { useAdmin } from '../../../application/useAdmin.js';
import { useRestoreBackup } from '../../../application/useRestoreBackup.js';
import ui from '../../../styles/controls.module.scss';
import styles from './BackupsSection.module.scss';

const { backups, createBackup, backupPending, downloadBackup, uploadBackup, uploadBackupPending } = useAdmin();
const { restoreBackup } = useRestoreBackup();

const fileInput = ref(null);

// The input is cleared, so that the same file can be picked again
async function pick(event) {
  const [file] = event.target.files;
  event.target.value = '';
  if (file) await uploadBackup(file);
}
</script>

<template>
  <div :class="styles.section">
    <div :class="styles.actions">
      <button :class="[ui.btn, ui.green]" :disabled="backupPending" @click="createBackup">
        Створити резервну копію БД
      </button>
      <button type="button" :class="[ui.btn, ui.outline]" :disabled="uploadBackupPending" @click="fileInput.click()">
        Завантажити копію з комп'ютера
      </button>
      <input ref="fileInput" type="file" accept=".json,application/json" hidden @change="pick" />
    </div>
    <p :class="[ui.muted, styles.hint]">Копія з файлу містить лише дані, без фото</p>
    <div v-if="backups.length" :class="styles.list">
      <strong>Останні бекапи:</strong>
      <ul :class="styles.items">
        <li v-for="b in backups.slice(0, 5)" :key="b.fileName" :class="styles.item">
          <span>{{ b.fileName }}</span>
          <button type="button" :class="[ui.btn, ui.outline, ui.sm]" @click="downloadBackup(b.fileName)">
            Скачати
          </button>
          <button type="button" :class="[ui.btn, ui.danger, ui.sm]" @click="restoreBackup(b.fileName)">
            Відновити
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
