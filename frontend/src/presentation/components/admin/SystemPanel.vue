<script setup>
import { useAdmin } from '../../../application/useAdmin.js';
import { useCatalog } from '../../../application/useCatalog.js';
import { formatLoad, formatUptime }from '../../../domain/format.js';
import ui from '../../../styles/controls.module.scss';
import BackupsSection from './BackupsSection.vue';
import styles from './SystemPanel.module.scss';

const { lowStockThreshold } = useCatalog();
const { systemStats, thresholdInput, fetchAdminData, saveThreshold } = useAdmin();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">
      <span>Стан сервера та бази даних MySQL</span>
      <button :class="[ui.btn, ui.outline, ui.sm]" @click="fetchAdminData">Оновити</button>
    </div>
    <div v-if="systemStats" :class="styles.stats">
      <p><strong>Платформа:</strong> {{ systemStats.platform }} (Node {{ systemStats.nodeVersion }})</p>
      <p><strong>Час безперервної роботи (Uptime):</strong> {{ formatUptime(systemStats.uptimeSeconds) }}</p>
      <p><strong>Навантаження CPU (1 / 5 / 15 хв):</strong> {{ formatLoad(systemStats.loadAvg) }}</p>
      <p><strong>Використання RAM:</strong> {{ systemStats.memoryUsedMB }} MB / {{ systemStats.memoryTotalMB }} MB</p>
      <p>
        <strong>База даних:</strong> {{ systemStats.dbConfig.database }} @ {{ systemStats.dbConfig.host }}:{{
          systemStats.dbConfig.port
        }}
      </p>
      <p><strong>Поріг низьких залишків:</strong> {{ lowStockThreshold }} шт.</p>
    </div>

    <div :class="styles.threshold">
      <div :class="[ui.formGroup, styles.thresholdField]">
        <label for="low-stock-threshold">Налаштувати поріг низьких залишків (шт.)</label>
        <div :class="styles.row">
          <input id="low-stock-threshold" v-model.number="thresholdInput" type="number" min="0" :class="ui.input" />
          <button type="button" :class="[ui.btn, ui.outline, ui.sm]" @click="saveThreshold">Зберегти</button>
        </div>
      </div>
    </div>

    <BackupsSection />
  </div>
</template>
