import client from './client';
import type { OrderFlow, OrderNumberResetPeriod } from '@pos/shared';

export interface TenantSettingsPayload {
  orderNumberResetPeriod?: OrderNumberResetPeriod;
  orderFlow?: OrderFlow;
  businessAddress?: string | null;
  businessPhone?: string | null;
  receiptSlogan?: string | null;
}

export const tenantsApi = {
  updateSettings: (payload: TenantSettingsPayload) =>
    client.patch('/api/v1/tenants/settings', payload).then((r) => r.data),
  /** Pedidos sin entregar: se avisa antes de pasar a "al momento", que los entrega. */
  openOrders: () =>
    client.get<{ count: number }>('/api/v1/tenants/settings/open-orders').then((r) => r.data.count),
};
