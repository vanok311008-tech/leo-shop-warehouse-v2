export const isGuestOrder = (invoice) => invoice.type === 'outgoing' && invoice.user_id === null;

export const toTrackedOrder = ({ id, status, created_at, total, items }) => ({
  id,
  status,
  createdAt: created_at,
  total,
  items: items.map(({ productName, qty, price }) => ({ productName, qty, price })),
});
