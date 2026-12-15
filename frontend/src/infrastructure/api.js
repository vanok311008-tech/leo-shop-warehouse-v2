import { API_URL } from './config.js';
import { loadToken } from './storage.js';

const failure = (status, error) =>
  new Response(JSON.stringify({ error }), { status, headers: { 'Content-Type': 'application/json' } });

export async function apiFetch(path, { method = 'GET', body } = {}) {
  const token = loadToken();
  const isJson = body !== undefined && !(body instanceof FormData);

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, {
      method,
      headers: {
        ...(token && { Authorization: `Bearer ${token}` }),
        ...(isJson && { 'Content-Type': 'application/json' }),
      },
      body: isJson ? JSON.stringify(body) : body,
    });
  } catch {
    return failure(503, "Немає зв'язку із сервером");
  }

  // Proxies answer with HTML or an empty body when the backend is down
  if (!res.ok && !res.headers.get('content-type')?.includes('application/json')) {
    return failure(res.status, 'Сервер тимчасово недоступний');
  }
  return res;
}
