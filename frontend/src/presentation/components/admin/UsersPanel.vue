<script setup>
import { useAdmin } from '../../../application/useAdmin.js';
import { ROLE_LABELS } from '../../../domain/labels.js';
import ui from '../../../styles/controls.module.scss';

const { users } = useAdmin();
</script>

<template>
  <div :class="ui.panel">
    <div :class="ui.panelTitle">Зареєстровані користувачі системи</div>
    <div :class="ui.tableWrap">
      <table :class="ui.table">
        <thead>
          <tr>
            <th>Ім'я</th>
            <th>Email</th>
            <th>Роль</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in users" :key="u.id">
            <td>{{ u.name }}</td>
            <td>{{ u.email }}</td>
            <td><span :class="[ui.rolePill, ui[u.role]]">{{ ROLE_LABELS[u.role] || u.role }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
