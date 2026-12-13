<script setup>
import { useAuth } from '../../application/useAuth.js';
import ui from '../../styles/controls.module.scss';
import styles from './AuthScreen.module.scss';

const { loginForm, loginError, fillPreset, login, enterAsGuest } = useAuth();

const presets = [
  { title: 'Комірник', email: 'sklad@leoshop.ua' },
  { title: 'Партнер', email: 'partner@leoshop.ua' },
  { title: 'Адміністратор', email: 'admin@leoshop.ua' },
];
</script>

<template>
  <div :class="styles.screen">
    <div :class="styles.box">
      <div :class="styles.left">
        <div>
          <h1 :class="styles.title">LEO SHOP</h1>
          <p :class="styles.lead">
            Автоматизована система управління складом, накладними та оптово-роздрібними продажами.
          </p>
        </div>
        <div :class="styles.roles">
          <p :class="styles.rolesTitle"><strong>Ролі в системі:</strong></p>
          <p>• Гість - перегляд каталогу та швидке замовлення</p>
          <p>• Партнер - оптові накладні та контроль відвантажень</p>
          <p>• Комірник - прихід товарів, артикули та фотогалерея</p>
          <p>• Адміністратор - моніторинг сервера, БД та бекапи</p>
        </div>
      </div>

      <div :class="styles.right">
        <h2 :class="styles.heading">Вхід у систему</h2>
        <p :class="styles.hint">Оберіть роль для швидкого тесту або увійдіть як гість:</p>

        <div :class="styles.presets">
          <button
            v-for="preset in presets"
            :key="preset.email"
            type="button"
            :class="styles.preset"
            @click="fillPreset(preset.email)"
          >
            <strong>{{ preset.title }}</strong>
            <span>{{ preset.email }}</span>
          </button>
          <button type="button" :class="styles.preset" @click="enterAsGuest">
            <strong>Увійти як Гість</strong>
            <span>Без пароля →</span>
          </button>
        </div>

        <form @submit.prevent="login">
          <div :class="ui.formGroup">
            <label>Email співробітника або партнера</label>
            <input v-model="loginForm.email" type="email" :class="ui.input" required />
          </div>
          <div :class="ui.formGroup">
            <label>Пароль</label>
            <input v-model="loginForm.password" type="password" :class="ui.input" required />
          </div>
          <p v-if="loginError" :class="styles.error">{{ loginError }}</p>
          <div :class="styles.actions">
            <button type="submit" :class="[ui.btn, ui.green, styles.submit]">Увійти в кабінет</button>
            <button type="button" :class="[ui.btn, ui.outline]" @click="enterAsGuest">Режим гостя</button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
