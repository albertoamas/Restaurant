import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useNavGroups, useQuickNav } from './nav';

const state = vi.hoisted(() => ({
  role: 'OWNER' as 'OWNER' | 'CASHIER',
  modules: { kitchenEnabled: true, ordersEnabled: true, cashEnabled: true, teamEnabled: true, branchesEnabled: true, rafflesEnabled: true, sellsHere: true },
}));

vi.mock('../../context/auth.context', () => ({ useAuth: () => ({ user: { role: state.role } }) }));
vi.mock('../../store/settings.store', () => ({
  useSettingsStore: (select?: (s: typeof state.modules) => unknown) => (select ? select(state.modules) : state.modules),
}));

const routes = () => renderHook(() => useNavGroups()).result.current.flat().map((i) => i.to);

describe('useNavGroups', () => {
  beforeEach(() => {
    state.role = 'OWNER';
    Object.keys(state.modules).forEach((k) => { state.modules[k as keyof typeof state.modules] = true; });
  });

  it('el dueño ve operación, gestión y administración, en ese orden', () => {
    expect(routes()).toEqual([
      '/pos', '/kitchen', '/orders', '/cash',
      '/report', '/expenses', '/customers', '/raffles', '/products',
      '/team', '/branches', '/settings',
    ]);
  });

  it('el cajero ve la operación y su rendición, nunca Configuración', () => {
    state.role = 'CASHIER';
    expect(routes()).toEqual(['/pos', '/kitchen', '/orders', '/cash', '/mi-reporte']);
  });

  it('el dueño que no vende en este dispositivo ve Inicio en lugar de Vender y Cocina, con el resto en el mismo orden', () => {
    state.modules.sellsHere = false;
    expect(routes()).toEqual([
      '/home', '/orders', '/cash',
      '/report', '/expenses', '/customers', '/raffles', '/products',
      '/team', '/branches', '/settings',
    ]);
  });

  it('el cajero vende aunque el dueño lo haya apagado en ese dispositivo', () => {
    state.role = 'CASHIER';
    state.modules.sellsHere = false;
    expect(routes()).toEqual(['/pos', '/kitchen', '/orders', '/cash', '/mi-reporte']);
  });

  it('un módulo deshabilitado desaparece del menú', () => {
    state.modules.kitchenEnabled = false;
    state.modules.rafflesEnabled = false;
    state.modules.teamEnabled = false;
    const r = routes();
    expect(r).not.toContain('/kitchen');
    expect(r).not.toContain('/raffles');
    expect(r).not.toContain('/team');
    expect(r).toContain('/settings');
  });
});

describe('useQuickNav', () => {
  const quick = () => {
    const { bar, rail } = renderHook(() => useQuickNav()).result.current;
    return { bar: bar.map((i) => i.label), rail: rail.map((i) => i.label) };
  };
  beforeEach(() => {
    state.role = 'OWNER';
    Object.keys(state.modules).forEach((k) => { state.modules[k as keyof typeof state.modules] = true; });
  });

  it('quien vende tiene la operación a un toque', () => {
    const expected = { bar: ['Vender', 'Pedidos', 'Caja'], rail: ['Vender', 'Cocina', 'Pedidos', 'Caja'] };
    expect(quick()).toEqual(expected);
    state.role = 'CASHIER';
    expect(quick()).toEqual(expected);
  });

  it('el dueño que no vende aquí tiene la gestión', () => {
    state.modules.sellsHere = false;
    expect(quick()).toEqual({ bar: ['Inicio', 'Reportes', 'Pedidos'], rail: ['Inicio', 'Pedidos', 'Caja', 'Reportes', 'Gastos'] });
  });

  it('un módulo apagado no deja un acceso que no lleva a nada', () => {
    state.modules.kitchenEnabled = false;
    expect(quick().rail).toEqual(['Vender', 'Pedidos', 'Caja']);
  });
});
