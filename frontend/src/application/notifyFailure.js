import { useToast } from './useToast.js';

export async function notifyFailure(res, fallback) {
  const data = await res.json().catch(() => ({}));
  useToast().notifyError(data.error || fallback);
}
