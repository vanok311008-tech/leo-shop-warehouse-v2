export const isGuestOrder = (invoice) => invoice.type === 'outgoing' && invoice.userId === null;

export const toTrackedOrder = ({ id, status, createdAt, total, items }) => ({
  id,
  status,
  createdAt,
  total,
  items: items.map(({ productName, qty, price }) => ({ productName, qty, price })),
});
