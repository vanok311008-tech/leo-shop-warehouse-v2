import { computed, ref } from 'vue';
import { ROLE_LABELS } from '../domain/labels.js';
import { clearSession, loadGuest, loadToken, loadUser, saveGuest, saveSession } from '../infrastructure/storage.js';

const currentUser = ref(loadUser());
const entered = ref(loadGuest() || Boolean(loadToken() && currentUser.value));
const activeTab = ref('catalog');
const resetHandlers = [];

const isStaff = computed(() => ['storekeeper', 'admin'].includes(currentUser.value?.role));
const isAdmin = computed(() => currentUser.value?.role === 'admin');

const roleLabel = computed(() => {
  if (!currentUser.value) return 'Гість (Покупець)';
  return ROLE_LABELS[currentUser.value.role] || currentUser.value.role;
});

function endSession() {
  clearSession();
  currentUser.value = null;
  resetHandlers.forEach((reset) => reset());
}

function signIn(token, user) {
  saveSession(token, user);
  currentUser.value = user;
  entered.value = true;
  activeTab.value = user.role === 'admin' ? 'admin' : 'catalog';
}

function signInAsGuest() {
  endSession();
  saveGuest();
  entered.value = true;
  activeTab.value = 'catalog';
}

function logout() {
  endSession();
  entered.value = false;
}

// Registry instead of direct imports, so that feature modules can depend on the session without cycles
export const onSessionEnd = (reset) => resetHandlers.push(reset);

export const useSession = () => ({
  currentUser,
  entered,
  activeTab,
  isStaff,
  isAdmin,
  roleLabel,
  signIn,
  signInAsGuest,
  logout,
});
