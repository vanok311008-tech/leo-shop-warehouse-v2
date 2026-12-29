export const ROLE_LABELS = {
  admin: 'Адміністратор складу',
  storekeeper: 'Комірник',
  partner: 'Оптовий партнер',
};

export const BADGE_LABELS = { hit: 'Хіт продажів', sale: 'Акція', new: 'Новинка' };

export const STATUS_LABELS = {
  new: 'Нове',
  processing: 'В обробці',
  shipped: 'Відвантажене',
  completed: 'Виконане',
  cancelled: 'Скасоване',
};

export const STATUS_ACTIONS = {
  processing: 'В обробку',
  shipped: 'Відвантажити',
  completed: 'Завершити',
};

export const cancelWarning = (type) =>
  type === 'incoming' ? 'Оприбуткований товар буде списано зі складу' : 'Залишки на складі буде повернуто';

export const invoiceTypeLabel = (type) => (type === 'incoming' ? 'Прихідна (+)' : 'Видаткова (-)');
