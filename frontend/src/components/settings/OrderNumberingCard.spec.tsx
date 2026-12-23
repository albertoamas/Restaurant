import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { OrderNumberResetPeriod } from '@pos/shared';
import { tenantsApi } from '../../api/tenants.api';
import { useSettingsStore } from '../../store/settings.store';
import { OrderNumberingCard } from './OrderNumberingCard';

vi.mock('../../api/tenants.api', () => ({ tenantsApi: { updateSettings: vi.fn().mockResolvedValue(undefined) } }));

describe('OrderNumberingCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useSettingsStore.setState({ orderNumberResetPeriod: OrderNumberResetPeriod.DAILY });
  });

  it('no guarda nada hasta confirmar', async () => {
    render(<OrderNumberingCard />);
    fireEvent.click(screen.getByRole('radio', { name: 'Cada 15 días' }));
    expect(tenantsApi.updateSettings).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar' }));
    await waitFor(() => expect(useSettingsStore.getState().orderNumberResetPeriod).toBe('BIWEEKLY'));
    expect(tenantsApi.updateSettings).toHaveBeenCalledWith({ orderNumberResetPeriod: 'BIWEEKLY' });
  });

  it('volver deja la numeración como estaba', () => {
    render(<OrderNumberingCard />);
    fireEvent.click(screen.getByRole('radio', { name: 'Nunca' }));
    fireEvent.click(screen.getByRole('button', { name: 'Volver' }));
    expect(tenantsApi.updateSettings).not.toHaveBeenCalled();
    expect(screen.getByRole('radio', { name: 'Cada día' })).toBeChecked();
  });
});
