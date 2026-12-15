import { ref } from 'vue';

export function singleFlight(action) {
  const pending = ref(false);

  async function run(...args) {
    if (pending.value) return;
    pending.value = true;
    try {
      await action(...args);
    } finally {
      pending.value = false;
    }
  }

  return { pending, run };
}
