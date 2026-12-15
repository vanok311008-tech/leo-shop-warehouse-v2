<script setup>
import { useAuth } from '../../application/useAuth.js';
import ui from '../../styles/controls.module.scss';
import styles from './AuthScreen.module.scss';

const { loginForm, loginError, loginAs, login, loginPending, enterAsGuest } = useAuth();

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
        <p :class="styles.hint">Демо-вхід одним натисканням, без введення пароля:</p>

        <div :class="styles.presets">
          <button
            v-for="preset in presets"
            :key="preset.email"
            type="button"
            :class="styles.preset"
            :disabled="loginPending"
            @click="loginAs(preset.email)"
          >
            <strong>{{ preset.title }}</strong>
            <span>{{ preset.email }}</span>
          </button>
          <button type="button" :class="styles.preset" @click="enterAsGuest">
            <strong>Увійти як Гість</strong>
            <span>Перегляд і замовлення</span>
          </button>
        </div>

        <form @submit.prevent="login">
          <div :class="ui.formGroup">
            <label for="login-email">Email співробітника або партнера</label>
            <input id="login-email" v-model="loginForm.email" type="email" autocomplete="username" :class="ui.input" required />
          </div>
          <div :class="ui.formGroup">
            <label for="login-password">Пароль</label>
            <input id="login-password" v-model="loginForm.password" type="password" autocomplete="current-password" :class="ui.input" required />
          </div>
          <p v-if="loginError" :class="styles.error">{{ loginError }}</p>
          <div :class="styles.actions">
            <button type="submit" :class="[ui.btn, ui.green, styles.submit]" :disabled="loginPending">
              Увійти в кабінет
            </button>
          </div>
        </form>
      </div>
    </div>
  </div>
</template>
