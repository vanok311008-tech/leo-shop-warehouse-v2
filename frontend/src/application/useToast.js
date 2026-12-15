import { ref } from 'vue';

const toast = ref(null);
let lastId = 0;

function notify(message, type = 'success') {
  toast.value = { id: ++lastId, message, type };
}

const notifyError = (message) => notify(message, 'error');

function dismiss(id) {
  if (toast.value?.id === id) toast.value = null;
}

export const useToast = () => ({ toast, notify, notifyError, dismiss });
