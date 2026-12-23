import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useLocalPages, usePagedQuery } from './usePagedQuery';

vi.mock('react-hot-toast', () => ({ default: { error: vi.fn() } }));

const rows = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

function setup(all: { rows: number[] }, fail?: () => boolean) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>;
  const fetchPage = vi.fn((page: number) => fail?.() && page > 1
    ? Promise.reject(new Error('sin red'))
    : Promise.resolve({ data: all.rows.slice((page - 1) * 10, page * 10), total: all.rows.length }));
  const hook = renderHook(({ q }) => usePagedQuery({ listKey: ['list', q], pageSize: 10, fetchPage }), { wrapper, initialProps: { q: '' } });
  return { client, fetchPage, ...hook };
}

describe('usePagedQuery', () => {
  it('pide la página elegida y deja ver la anterior mientras llega', async () => {
    const { result } = setup({ rows: rows(25) });
    await waitFor(() => expect(result.current.items).toHaveLength(10));
    act(() => result.current.pager.setPage(3));
    expect(result.current.pager.turning).toBe(true);
    expect(result.current.items[0]).toBe(1);
    await waitFor(() => expect(result.current.items).toEqual([21, 22, 23, 24, 25]));
  });

  it('al cambiar un filtro vuelve a la página 1 sin pedir otra antes', async () => {
    const { result, rerender, fetchPage } = setup({ rows: rows(25) });
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.pager.setPage(3));
    await waitFor(() => expect(result.current.pager.turning).toBe(false));
    fetchPage.mockClear();
    rerender({ q: 'ana' });
    expect(result.current.pager.page).toBe(1);
    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(fetchPage.mock.calls).toEqual([[1]]);
  });

  it('si la lista se achica, pasa a la última página que existe', async () => {
    const all = { rows: rows(21) };
    const { result, client } = setup(all);
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.pager.setPage(3));
    await waitFor(() => expect(result.current.items).toEqual([21]));
    all.rows = rows(20);
    await act(() => client.invalidateQueries({ queryKey: ['list'] }));
    await waitFor(() => expect(result.current.pager.page).toBe(2));
    await waitFor(() => expect(result.current.items).toHaveLength(10));
  });

  it('si una página falla, se queda en la que estaba', async () => {
    const { result } = setup({ rows: rows(25) }, () => true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    act(() => result.current.pager.setPage(2));
    await waitFor(() => expect(result.current.pager.page).toBe(1));
    expect(result.current.items[0]).toBe(1);
  });
});

describe('useLocalPages', () => {
  it('corta la lista y no pasa de la última página', () => {
    const { result, rerender } = renderHook(({ n }) => useLocalPages(rows(n), 10, 'k'), { initialProps: { n: 25 } });
    act(() => result.current.pager.setPage(3));
    expect(result.current.visible).toEqual([21, 22, 23, 24, 25]);
    rerender({ n: 12 });
    expect(result.current.visible).toEqual([11, 12]);
  });
});
