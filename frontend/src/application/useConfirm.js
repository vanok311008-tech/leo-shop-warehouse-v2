import { ref } from 'vue';
import { onSessionEnd } from './useSession.js';

const request = ref(null);

function answer(confirmed) {
  request.value?.resolve(confirmed);
  request.value = null;
}

const confirm = (options) =>
  new Promise((resolve) => {
    answer(false);
    request.value = { ...options, resolve };
  });

onSessionEnd(() => answer(false));

export const useConfirm = () => ({ request, confirm, answer });
