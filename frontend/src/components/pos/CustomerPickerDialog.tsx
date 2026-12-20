import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { CreateCustomerRequest, CustomerSearchResult } from '@pos/shared';
import { Modal } from '../ui/Modal';
import { SegmentedControl } from '../ui/SegmentedControl';
import { Input } from '../ui/Input';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Avatar } from '../ui/Avatar';
import { customersApi } from '../../api/customers.api';
import { queryKeys } from '../../lib/query-keys';
import { useCustomerSearch } from '../../hooks/useCustomerSearch';

/** Lo que se eligió: el dato para el pedido y cómo mostrarlo en el paso Cliente. */
export interface CustomerChoice {
  payload: { customerId: string } | { createCustomer: CreateCustomerRequest };
  name: string;
  /** "12 compras" o "Nuevo, 71234567". */
  detail: string;
}

/** "ana  quispe" a "Ana Quispe": así se guarda el nombre de un cliente nuevo. */
export function toTitleCase(str: string): string {
  return str
    .trim()
    .toLowerCase()
    .split(' ')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

const purchases = (n: number) => `${n} ${n === 1 ? 'compra' : 'compras'}`;

type Tab = 'search' | 'create';

/**
 * Ventana para elegir el cliente de un pedido: Buscar (con los que compraron hace poco a la
 * vista, sin escribir) y Nuevo cliente. El cliente nuevo no se crea acá: viaja en el pedido y el
 * servidor lo crea al confirmarlo, así un cobro cancelado no deja clientes sueltos.
 */
export function CustomerPickerDialog({ isOpen, onClose, onPick }: {
  isOpen: boolean;
  onClose: () => void;
  onPick: (choice: CustomerChoice) => void;
}) {
  const [tab, setTab] = useState<Tab>('search');
  const [query, setQuery] = useState('');
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const { results, loading, search, clear } = useCustomerSearch();

  // Sin texto el servidor devuelve los recientes. Se pide al abrir: el que acaba de comprar
  // tiene que aparecer en el pedido siguiente.
  const recent = useQuery({
    queryKey: queryKeys.customersRecent,
    queryFn: () => customersApi.search(''),
    enabled: isOpen,
    staleTime: 0,
  });

  const reset = () => {
    setTab('search');
    setQuery('');
    setNewName('');
    setNewPhone('');
    clear();
  };

  const close = () => { reset(); onClose(); };

  const pick = (choice: CustomerChoice) => { reset(); onPick(choice); };

  const pickExisting = (c: CustomerSearchResult) =>
    pick({ payload: { customerId: c.id }, name: c.name, detail: purchases(c.purchaseCount) });

  const pickNew = () => {
    const name = toTitleCase(newName);
    if (!name) return;
    const phone = newPhone.trim() || undefined;
    pick({ payload: { createCustomer: { name, phone } }, name, detail: phone ? `Nuevo, ${phone}` : 'Nuevo' });
  };

  const goCreate = (name = '') => { setNewName(name); setTab('create'); };

  const onQuery = (value: string) => { setQuery(value); search(value); };

  const term = query.trim();
  const searching = term.length >= 2;
  const list = searching ? results : (recent.data ?? []);

  return (
    <Modal isOpen={isOpen} onClose={close} title="Cliente" size="md">
      <div className="min-h-[22rem] space-y-4">
        <SegmentedControl
          label="Cliente"
          fullWidth
          value={tab}
          onChange={setTab}
          options={[
            { value: 'search', label: 'Buscar' },
            { value: 'create', label: 'Nuevo cliente' },
          ]}
        />

        {tab === 'search' ? (
          <div className="space-y-3">
            <Input
              autoFocus
              type="search"
              aria-label="Buscar cliente"
              placeholder="Nombre o teléfono"
              leftAddon={<Icon name="search" size={16} />}
              value={query}
              onChange={(e) => onQuery(e.target.value)}
            />

            {!searching && list.length > 0 && (
              <p className="text-caption font-semibold uppercase tracking-wide text-muted">Compraron hace poco</p>
            )}

            {(searching ? loading : recent.isLoading) && list.length === 0 && (
              <p className="py-3 text-label text-muted">Buscando</p>
            )}

            {list.length > 0 && (
              <ul className="divide-y divide-line">
                {list.map((c) => (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => pickExisting(c)}
                      className="flex w-full items-center gap-3 rounded-control px-1 py-2.5 text-left hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none"
                    >
                      <Avatar name={c.name} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body font-semibold text-main">{c.name}</span>
                        <span className="block text-caption text-muted">{c.phone ?? 'Sin teléfono'}</span>
                      </span>
                      <span className="shrink-0 rounded-full border border-line bg-surface-2 px-2 py-0.5 text-caption text-soft">
                        {purchases(c.purchaseCount)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            {searching && !loading && results.length === 0 && (
              <div className="divide-y divide-line">
                <p className="py-3 text-body text-soft">No hay clientes con "{term}".</p>
                <button
                  type="button"
                  onClick={() => goCreate(term)}
                  className="flex w-full items-center gap-2 py-3 text-left text-body font-semibold text-primary-700 hover:underline dark:text-primary-400"
                >
                  <Icon name="plus" size={16} />
                  Crear "{term}" como cliente nuevo
                </button>
              </div>
            )}

            {!searching && !recent.isLoading && list.length === 0 && term.length === 0 && (
              <div className="py-4 text-center">
                <p className="text-body text-soft">Todavía no hay clientes con compras recientes.</p>
                <Button variant="secondary" className="mt-3" onClick={() => goCreate()}>
                  <Icon name="plus" size={16} />
                  Crear un cliente nuevo
                </Button>
              </div>
            )}
          </div>
        ) : (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); pickNew(); }}>
            <Input autoFocus label="Nombre" value={newName} onChange={(e) => setNewName(e.target.value)} />
            <Input type="tel" label="Teléfono (opcional)" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} />
            <Button type="submit" fullWidth size="lg" disabled={!newName.trim()}>Usar este cliente</Button>
          </form>
        )}
      </div>
    </Modal>
  );
}
