<script setup>
import { useAdmin } from '../../../application/useAdmin.js';
import { useRestoreBackup } from '../../../application/useRestoreBackup.js';
import ui from '../../../styles/controls.module.scss';
import styles from './BackupsSection.module.scss';

const { backups, createBackup, backupPending, downloadBackup } = useAdmin();
const { restoreBackup } = useRestoreBackup();
</script>

<template>
  <div :class="styles.section">
    <button :class="[ui.btn, ui.green]" :disabled="backupPending" @click="createBackup">
      Створити резервну копію БД
    </button>
    <div v-if="backups.length" :class="styles.list">
      <strong>Останні бекапи:</strong>
      <ul :class="styles.items">
        <li v-for="b in backups.slice(0, 5)" :key="b.fileName" :class="styles.item">
          <span>{{ b.fileName }}</span>
          <button type="button" :class="[ui.btn, ui.outline, ui.sm]" @click="downloadBackup(b.fileName)">
            Завантажити
          </button>
          <button type="button" :class="[ui.btn, ui.danger, ui.sm]" @click="restoreBackup(b.fileName)">
            Відновити
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>
