/**
 * useBranchSelector — Lógica compartida para el selector de sucursal.
 *
 * Responsabilidades:
 * - Filtra las sucursales activas de `useBranches` (solo para OWNER)
 * - Auto-selecciona cuando hay exactamente una sucursal
 * - Permite la vista consolidada (`null` = todas las sucursales)
 * - Expone estado de apertura del dropdown
 * - Provee función `select` que aplica la selección y cierra el dropdown. Si hay un pedido a medias
 *   queda en `pending` hasta `confirm`: AppLayout vacía el pedido al cambiar de sucursal
 */

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useBranches } from './useBranches';
import { useAuth, BRANCH_PINNED_KEY } from '../context/auth.context';
import { useCartStore } from '../store/cart.store';
import type { BranchDto } from '@pos/shared';

export interface UseBranchSelectorReturn {
  branches: BranchDto[];
  currentBranch: BranchDto | null;
  currentBranchId: string | null;
  isOpen: boolean;
  canSelect: boolean;
  toggle: () => void;
  /** `null` selecciona la vista consolidada de todas las sucursales. */
  select: (branchId: string | null) => void;
  close: () => void;
  /** La lista ya cargó: vacía significa que no hay sucursales, no que falló. */
  loaded: boolean;
  /** Cambio que espera confirmación (`null` = todas); `undefined` si no hay ninguno. */
  pending: string | null | undefined;
  /** Unidades del pedido a medias. */
  cartCount: number;
  confirm: () => void;
  cancel: () => void;
}

export function useBranchSelector(onDone?: () => void): UseBranchSelectorReturn {
  const { user, currentBranchId, setCurrentBranch } = useAuth();
  const isOwner = user?.role === 'OWNER';
  // Misma consulta que la pantalla de Sucursales: crear o desactivar una se ve aquí sin recargar.
  const { branches: all, loaded } = useBranches(isOwner);
  const branches = useMemo(() => all.filter((b) => b.isActive), [all]);
  const [isOpen, setIsOpen] = useState(false);
  const [pending, setPending] = useState<string | null | undefined>(undefined);
  const cartCount = useCartStore((s) => s.items.reduce((sum, i) => sum + i.quantity, 0));

  useEffect(() => {
    if (!isOwner || !loaded) return;
    const currentIsValid = branches.some((b) => b.id === currentBranchId);
    const pinned         = localStorage.getItem(BRANCH_PINNED_KEY) === '1';

    if (branches.length === 1) {
      // Con una sola sucursal no hay nada que elegir: se fija sola.
      if (!currentIsValid) setCurrentBranch(branches[0].id);
    } else if (!pinned) {
      // La sucursal guardada venía de la auto-selección de cuando había una
      // sola. Con varias, el consolidado es el default correcto.
      if (currentBranchId !== null) setCurrentBranch(null);
    } else if (currentBranchId !== null && !currentIsValid) {
      // Eligió una sucursal que ya no existe o fue desactivada.
      setCurrentBranch(null);
    }
  }, [isOwner, loaded, branches]); // eslint-disable-line react-hooks/exhaustive-deps

  const currentBranch = branches.find((b) => b.id === currentBranchId) ?? null;
  const canSelect     = branches.length > 1;

  const toggle = () => setIsOpen((o) => !o);
  const close  = useCallback(() => setIsOpen(false), []);
  const cancel = () => setPending(undefined);

  const apply = (branchId: string | null) => {
    // A partir de acá la elección es del dueño y se respeta entre sesiones.
    localStorage.setItem(BRANCH_PINNED_KEY, '1');
    setCurrentBranch(branchId);
    setPending(undefined);
    onDone?.();
  };

  const select = (branchId: string | null) => {
    setIsOpen(false);
    // Desde "todas" no se borra nada: el pedido se armó antes de elegir dónde.
    if (currentBranchId !== null && branchId !== currentBranchId && cartCount > 0) setPending(branchId);
    else apply(branchId);
  };
  const confirm = () => { if (pending !== undefined) apply(pending); };

  return { branches, currentBranch, currentBranchId, isOpen, canSelect, toggle, select, close, loaded, pending, cartCount, confirm, cancel };
}
