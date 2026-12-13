import { ref } from 'vue';

const toastMsg = ref('');

function notify(msg) {
  toastMsg.value = msg;
  setTimeout(() => {
    if (toastMsg.value === msg) toastMsg.value = '';
  }, 3200);
}

export const useToast = () => ({ toastMsg, notify });
