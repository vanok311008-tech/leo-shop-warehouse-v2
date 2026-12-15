import { reactive, ref } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { singleFlight } from './singleFlight.js';
import { loadAllData } from './useAppData.js';
import { useSession } from './useSession.js';
import { useToast } from './useToast.js';

const DEMO_PASSWORD = '123456';

const loginForm = reactive({ email: '', password: '' });
const loginError = ref('');

async function login() {
  loginError.value = '';
  const res = await apiFetch('/auth/login', { method: 'POST', body: loginForm });
  const data = await res.json();
  if (!res.ok) {
    loginError.value = data.error || 'Помилка авторизації';
    return;
  }
  useSession().signIn(data.token, data.user);
  Object.assign(loginForm, { email: '', password: '' });
  await loadAllData();
  useToast().notify(`Вхід виконано: ${data.user.name}`);
}

async function enterAsGuest() {
  useSession().signInAsGuest();
  await loadAllData();
  useToast().notify('Ви увійшли в режим гостя (покупця)');
}

const signingIn = singleFlight(login);

function loginAs(email) {
  if (signingIn.pending.value) return;
  Object.assign(loginForm, { email, password: DEMO_PASSWORD });
  return signingIn.run();
}

export const useAuth = () => ({
  loginForm,
  loginError,
  loginAs,
  login: signingIn.run,
  loginPending: signingIn.pending,
  enterAsGuest,
});
