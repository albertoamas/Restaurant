export const queryKeys = {
  // ── Static ────────────────────────────────────────────────────────────────
  categories:  ['categories']  as const,
  optionGroups: ['optionGroups'] as const,
  branches:    ['branches']    as const,
  users:       ['users']       as const,
  plans:       ['plans']       as const,
  raffles:     ['raffles']     as const,
  /** Si hay un sorteo activo. Bajo 'raffles': invalidar los sorteos lo refresca también. */
  rafflesActive: ['raffles', 'active'] as const,

  // ── Parameterised ─────────────────────────────────────────────────────────
  raffleDetail: (id: string) =>
    ['raffles', id] as const,

  /** Productos activos (lo que cuenta el límite del plan). Bajo 'products': se invalida con el resto. */
  /** Prefijo de todas las queries de productos: para invalidar listas y conteos a la vez. */
  productsAll: ['products'] as const,
  productsActiveCount: ['products', 'activeCount'] as const,
  productsCountByCategory: (categoryIds: string[]) => ['products', 'countByCategory', categoryIds] as const,
  /** Todos los productos activos (Vender y agregar a un pedido). */
  productsActive: ['products', 'active'] as const,
  /** Administración, por páginas. */
  productsList: (p: { q: string; categoryId?: string }) =>
    ['products', 'list', p] as const,

  /** Prefijo de las listas de clientes. */
  customersAll: ['customers'] as const,
  /** Últimos clientes que compraron: los que se eligen sin escribir al cobrar. */
  customersRecent: ['customers', 'recent'] as const,
  customers: (p: { q: string; sortBy: string; sortDir: string; dateFrom?: string; dateTo?: string }) =>
    ['customers', 'list', p] as const,
  /** Pedidos de un cliente (su ficha). */
  customerOrders: (customerId: string) => ['customerOrders', customerId] as const,
  customerSummary: (customerId: string) => ['customerSummary', customerId] as const,

  /** Prefijo de todas las queries de gastos — para invalidar cualquier rango a la vez. */
  expensesAll: ['expenses'] as const,

  expenses: (from: string, to: string, branchId?: string) =>
    ['expenses', from, to, branchId] as const,
  /** Bajo el prefijo 'expenses': los eventos de gastos invalidan también estas páginas. */
  expenseMovements: (p: { from: string; to: string; branchId?: string; category: string; q: string }) =>
    ['expenses', 'movements', p] as const,
  expenseSummary: (from: string, to: string, branchId?: string) =>
    ['expenses', 'summary', from, to, branchId] as const,

  orderHistoryAll: ['orderHistory'] as const,
  orderHistory: (p: { from: string; to: string; q: string; status: string; branchId: string | null }) =>
    ['orderHistory', p] as const,

  ordersAll: ['orders'] as const,
  /** Pedidos abiertos del día, completos. */
  ordersOpen: (p: { date: string; branchId: string | null }) =>
    ['orders', 'open', p] as const,
  /** Pedidos terminados del día: `usePagedQuery` le agrega el número de página. */
  ordersClosedAll: ['orders', 'closed'] as const,
  ordersClosed: (p: { date: string; statusFilter: string; branchId: string | null }) =>
    ['orders', 'closed', p] as const,

  /** Cantidad de pedidos del día por estado (contadores de los filtros de Operación). */
  orderCountsAll: ['orderCounts'] as const,
  orderCounts: (p: { date: string; branchId: string | null }) =>
    ['orderCounts', p] as const,

  kitchenOrdersAll: ['kitchenOrders'] as const,
  kitchenOrders: (branchId: string | null) =>
    ['kitchenOrders', branchId] as const,

  expenseCategories: ['expenseCategories'] as const,
  expenseConcepts: ['expenseConcepts'] as const,

  cashSession: (branchId: string) =>
    ['cashSession', branchId] as const,
  /** Solo la caja abierta (ficha de sucursal); cuelga de `cashSession` y se invalida con ella. */
  cashSessionCurrent: (branchId: string) =>
    ['cashSession', branchId, 'current'] as const,
  /** Caja abierta o último cierre (Inicio); cuelga de `cashSession` y se invalida con ella. */
  cashSessionHome: (branchId: string) =>
    ['cashSession', branchId, 'home'] as const,
  /** Cierres por páginas; cuelga de `cashSession` y se invalida con ella. */
  cashClosings: (branchId: string) =>
    ['cashSession', branchId, 'closings'] as const,

  // ── Reports ───────────────────────────────────────────────────────────────
  reportRange: (from: string, to: string, branchId?: string) =>
    ['reports', 'range', from, to, branchId] as const,

  reportTopProducts: (from: string, to: string, branchId?: string, categoryId?: string) =>
    ['reports', 'topProducts', from, to, branchId, categoryId] as const,

  reportTopCustomers: (from: string, to: string, branchId?: string) =>
    ['reports', 'topCustomers', from, to, branchId] as const,

  reportExpenseSummary: (from: string, to: string, branchId?: string) =>
    ['reports', 'expenseSummary', from, to, branchId] as const,

  reportExpenseItems: (from: string, to: string, branchId?: string) =>
    ['reports', 'expenseItems', from, to, branchId] as const,

  reportDailySeries: (from: string, to: string, branchId?: string) =>
    ['reports', 'dailySeries', from, to, branchId] as const,

  reportByBranch: (from: string, to: string) =>
    ['reports', 'byBranch', from, to] as const,
  reportByBranchDaily: (from: string, to: string) =>
    ['reports', 'byBranchDaily', from, to] as const,

  reportByCashier: (from: string, to: string, branchId?: string) =>
    ['reports', 'byCashier', from, to, branchId] as const,

  reportTopCategories: (from: string, to: string, branchId?: string) =>
    ['reports', 'topCategories', from, to, branchId] as const,

  reportByHour: (from: string, to: string, branchId?: string) =>
    ['reports', 'byHour', from, to, branchId] as const,

  reportCashSessions: (from: string, to: string, branchId?: string) =>
    ['reports', 'cashSessions', from, to, branchId] as const,

  reportByDayHour: (from: string, to: string, branchId?: string) =>
    ['reports', 'byDayHour', from, to, branchId] as const,
};
