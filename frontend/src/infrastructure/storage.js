const TOKEN_KEY = 'leo_token';
const USER_KEY = 'leo_user';
const GUEST_KEY = 'leo_guest';
const CART_KEY = 'leo_cart';
const ORDER_KEY = 'leo_last_order';
const DISMISSED_KEY = 'leo_dismissed_message';

const loadJson = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};

export const loadToken = () => localStorage.getItem(TOKEN_KEY) || '';
export const loadUser = () => loadJson(USER_KEY, null);

export function saveSession(token, user) {
  localStorage.removeItem(GUEST_KEY);
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(GUEST_KEY);
}

export const loadGuest = () => Boolean(localStorage.getItem(GUEST_KEY));
export const saveGuest = () => localStorage.setItem(GUEST_KEY, '1');

export const loadCart = () => loadJson(CART_KEY, []);
export const saveCart = (items) => localStorage.setItem(CART_KEY, JSON.stringify(items));

export const loadLastOrder = () => localStorage.getItem(ORDER_KEY) || '';
export const saveLastOrder = (id) => localStorage.setItem(ORDER_KEY, id);

export const loadDismissedMessage = (userId) => Number(localStorage.getItem(`${DISMISSED_KEY}_${userId}`));
export const saveDismissedMessage = (userId, messageId) =>
  localStorage.setItem(`${DISMISSED_KEY}_${userId}`, String(messageId));
