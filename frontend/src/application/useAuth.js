import { reactive, ref } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { loadAllData } from './useAppData.js';
import { useSession } from './useSession.js';
import { useToast } from './useToast.js';

const loginForm = reactive({
  email: 'sklad@leoshop.ua',
  password: '123456',
});
const loginError = ref('');

function fillPreset(email) {
  loginForm.email = email;
  loginForm.password = '123456';
}

async function login() {
  loginError.value = '';
  try {
    const res = await apiFetch('/auth/login', { method: 'POST', body: loginForm });
    const data = await res.json();
    if (!res.ok) {
      loginError.value = data.error || 'Помилка авторизації';
      return;
    }
    useSession().signIn(data.token, data.user);
    await loadAllData();
    useToast().notify(`Вхід виконано: ${data.user.name}`);
  } catch {
    loginError.value = 'Сервер Hono (port 4000) недоступний';
  }
}

async function enterAsGuest() {
  useSession().signInAsGuest();
  await loadAllData();
  useToast().notify('Ви увійшли в режим гостя (покупця)');
}

export const useAuth = () => ({ loginForm, loginError, fillPreset, login, enterAsGuest });
