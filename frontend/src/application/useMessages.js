import { computed, ref } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { loadDismissedMessage, saveDismissedMessage } from '../infrastructure/storage.js';
import { notifyFailure } from './notifyFailure.js';
import { singleFlight } from './singleFlight.js';
import { onSessionEnd, useSession } from './useSession.js';
import { useToast } from './useToast.js';

const messages = ref([]);
const messageText = ref('');
const messageRole = ref('storekeeper');
const dismissedId = ref(0);

onSessionEnd(() => {
  messages.value = [];
});

const bannerMessage = computed(() => {
  const [latest] = messages.value;
  return latest && latest.id !== dismissedId.value ? latest : null;
});

async function fetchMessages() {
  const res = await apiFetch('/messages');
  if (!res.ok) return notifyFailure(res, 'Не вдалося завантажити повідомлення');
  dismissedId.value = loadDismissedMessage(useSession().currentUser.value?.id);
  messages.value = await res.json();
}

function dismissBanner() {
  const message = bannerMessage.value;
  if (!message) return;
  saveDismissedMessage(useSession().currentUser.value.id, message.id);
  dismissedId.value = message.id;
}

async function sendMessage() {
  if (!messageText.value.trim()) return;
  const res = await apiFetch('/messages', {
    method: 'POST',
    body: { toRole: messageRole.value, text: messageText.value },
  });
  if (!res.ok) return notifyFailure(res, 'Не вдалося надіслати повідомлення');
  messageText.value = '';
  await fetchMessages();
  useToast().notify('Повідомлення надіслано персоналу');
}

const sending = singleFlight(sendMessage);

export const useMessages = () => ({
  bannerMessage,
  messageText,
  messageRole,
  fetchMessages,
  dismissBanner,
  sendMessage: sending.run,
  messagePending: sending.pending,
});
