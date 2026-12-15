import { ref } from 'vue';

// Drops the answers of outdated requests, so that a slow search cannot overwrite a newer one
export function latestOnly(request, apply) {
  const loading = ref(false);
  let last = 0;

  async function run() {
    const current = ++last;
    loading.value = true;
    try {
      const result = await request();
      if (current === last) await apply(result);
    } finally {
      if (current === last) loading.value = false;
    }
  }

  return { loading, run };
}
