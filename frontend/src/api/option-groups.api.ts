import client from './client';
import type { OptionGroupDto, SaveOptionGroupRequest } from '@pos/shared';

export const optionGroupsApi = {
  getAll: () => client.get<OptionGroupDto[]>('/api/v1/option-groups').then((r) => r.data),
  /** Sin `id` la crea. */
  save: (data: SaveOptionGroupRequest, id?: string) =>
    (id ? client.put<OptionGroupDto>(`/api/v1/option-groups/${id}`, data) : client.post<OptionGroupDto>('/api/v1/option-groups', data))
      .then((r) => r.data),
  delete: (id: string) => client.delete(`/api/v1/option-groups/${id}`).then(() => undefined),
};
