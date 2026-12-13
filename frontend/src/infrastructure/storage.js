const TOKEN_KEY = 'leo_token';
const USER_KEY = 'leo_user';
const ORDER_KEY = 'leo_last_order';

export const loadToken = () => localStorage.getItem(TOKEN_KEY) || '';
export const loadUser = () => JSON.parse(localStorage.getItem(USER_KEY) || 'null');

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export const loadLastOrder = () => localStorage.getItem(ORDER_KEY) || '';
export const saveLastOrder = (id) => localStorage.setItem(ORDER_KEY, id);
