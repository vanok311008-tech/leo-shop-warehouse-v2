import { ref } from 'vue';
import { apiFetch } from '../infrastructure/api.js';
import { onSessionEnd } from './useSession.js';
import { useToast } from './useToast.js';

const messages = ref([]);
const messageText = ref('');
const messageRole = ref('storekeeper');

onSessionEnd(() => {
  messages.value = [];
});

async function fetchMessages() {
  const res = await apiFetch('/messages');
  if (res.ok) messages.value = await res.json();
}

async function sendMessage() {
  if (!messageText.value.trim()) return;
  await apiFetch('/messages', { method: 'POST', body: { toRole: messageRole.value, text: messageText.value } });
  messageText.value = '';
  await fetchMessages();
  useToast().notify('Повідомлення надіслано персоналу');
}

export const useMessages = () => ({ messages, messageText, messageRole, fetchMessages, sendMessage });
