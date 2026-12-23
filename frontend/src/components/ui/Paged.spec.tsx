import { fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Paged, pageItems } from './Paged';

beforeAll(() => { Element.prototype.scrollIntoView = vi.fn(); });

describe('pageItems', () => {
  it('muestra todas si son pocas y resume con saltos si son muchas', () => {
    expect(pageItems(1, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(pageItems(1, 13)).toEqual([1, 2, 3, 4, 5, null, 13]);
    expect(pageItems(7, 13)).toEqual([1, null, 6, 7, 8, null, 13]);
    expect(pageItems(13, 13)).toEqual([1, null, 9, 10, 11, 12, 13]);
  });
  it('nunca repite páginas y siempre incluye la actual', () => {
    for (let pages = 1; pages <= 30; pages += 1) for (let p = 1; p <= pages; p += 1) {
      const nums = pageItems(p, pages).filter((x): x is number => x !== null);
      expect(new Set(nums).size).toBe(nums.length);
      expect(nums).toContain(p);
      expect(nums).toEqual([...nums].sort((a, b) => a - b));
    }
  });
});

describe('Paged', () => {
  const pager = { page: 2, pageSize: 25, total: 60, setPage: vi.fn(), turning: false };

  it('dice qué se está viendo y cambia de página', () => {
    render(<Paged pager={pager} unit={['pedido', 'pedidos']}>lista</Paged>);
    expect(screen.getByText('26 a 50 de 60 pedidos')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Página siguiente'));
    expect(pager.setPage).toHaveBeenCalledWith(3);
  });

  it('con una sola página no muestra controles', () => {
    render(<Paged pager={{ ...pager, page: 1, total: 1 }} unit={['pedido', 'pedidos']}>lista</Paged>);
    expect(screen.getByText('1 pedido')).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
  });
});
