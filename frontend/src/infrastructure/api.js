import { loadToken } from './storage.js';

const API = '/api';

export function apiFetch(path, { method = 'GET', body } = {}) {
  const token = loadToken();
  const isJson = body !== undefined && !(body instanceof FormData);

  return fetch(`${API}${path}`, {
    method,
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(isJson && { 'Content-Type': 'application/json' }),
    },
    body: isJson ? JSON.stringify(body) : body,
  });
}
