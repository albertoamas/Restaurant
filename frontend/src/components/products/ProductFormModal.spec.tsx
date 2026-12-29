import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { CategoryDto } from '@pos/shared';
import { ProductFormModal } from './ProductFormModal';

vi.mock('../../hooks/useOptionGroups', () => ({ useOptionGroups: () => ({ groups: [] }) }));

const category = (id: string, name: string) => ({ id, name, sortOrder: 1 }) as CategoryDto;

function open(categories: CategoryDto[]) {
  render(<ProductFormModal isOpen product={null} categories={categories} onClose={vi.fn()} onSaved={vi.fn()} />);
  fireEvent.change(screen.getByLabelText(/Nombre/), { target: { value: 'Barquillo doble' } });
  fireEvent.change(screen.getByLabelText(/Precio/), { target: { value: '6.5' } });
  return { select: screen.getByLabelText(/Categoría/), create: screen.getByRole('button', { name: 'Crear producto' }) };
}

describe('ProductFormModal, producto nuevo', () => {
  it('no preselecciona categoría y no deja crear hasta elegir una', () => {
    const { select, create } = open([category('c1', 'Helados'), category('c2', 'Copas')]);
    expect(select).toHaveValue('');
    expect(create).toBeDisabled();
    fireEvent.change(select, { target: { value: 'c2' } });
    expect(create).toBeEnabled();
  });

  it('con una sola categoría la elige sola', () => {
    const { select, create } = open([category('c1', 'Helados')]);
    expect(select).toHaveValue('c1');
    expect(create).toBeEnabled();
  });
});
