const ACCESS = {
  catalog: () => true,
  cart: () => true,
  tracking: (user) => !user,
  invoices: (user) => Boolean(user),
  warehouse: (user) => ['storekeeper', 'admin'].includes(user?.role),
  admin: (user) => user?.role === 'admin',
};

export const canOpenTab = (tab, user) => Object.hasOwn(ACCESS, tab) && ACCESS[tab](user);
