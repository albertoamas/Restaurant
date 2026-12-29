import { useState } from 'react';
import toast from 'react-hot-toast';
import type { ProductDto } from '@pos/shared';
import { Button } from '../ui/Button';
import { Icon } from '../ui/Icon';
import { Modal } from '../ui/Modal';
import { useOptionGroups } from '../../hooks/useOptionGroups';
import type { CartItem, ItemOption } from '../../store/cart.store';
import { bs } from '../../utils/money';
import { choicesFor, extraText, inListOrder, optionsText, ruleText, type Choice } from '../../utils/product-options';

function OptionPicker({ product, choices, same, onDone, onClose }: {
  product: ProductDto;
  choices: Choice[];
  /** Al sumar desde el pedido: repetir la línea tal cual, sin volver a elegir. */
  same?: { options: ItemOption[]; add: () => void };
  onDone: (options: ItemOption[]) => void;
  onClose: () => void;
}) {
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const missing = choices.find((c) => c.required && (picked[c.id] ?? []).length !== c.choose);
  const options = inListOrder(choices, picked);
  const price = options.reduce((sum, o) => sum + o.extraPrice, product.price);

  const pick = (choice: Choice, id: string) => {
    setPicked((prev) => {
      const mine = prev[choice.id] ?? [];
      if (!choice.required && mine.includes(id)) return { ...prev, [choice.id]: mine.filter((o) => o !== id) };
      if (choice.choose === 1) return { ...prev, [choice.id]: [id] };
      return choice.choose === null || mine.length < choice.choose ? { ...prev, [choice.id]: [...mine, id] } : prev;
    });
  };
  const remove = (choice: Choice, index: number) => {
    setPicked((prev) => ({ ...prev, [choice.id]: prev[choice.id].filter((_, i) => i !== index) }));
  };

  return (
    <Modal isOpen onClose={onClose} title={product.name} size="lg" footer={(
      <Button size="xl" fullWidth disabled={!!missing} onClick={() => onDone(options)}>
        {missing ? `Falta elegir: ${missing.name}` : `Agregar: ${bs(price)}`}
      </Button>
    )}>
      <div className="space-y-6">
        {same && (
          <Button variant="secondary" size="lg" fullWidth onClick={same.add}>
            {same.options.length > 0 ? `Repetir: ${optionsText(same.options.map((o) => o.name))}` : 'Repetir igual'}
          </Button>
        )}
        {choices.map((choice) => {
          const mine = picked[choice.id] ?? [];
          const full = mine.length === choice.choose && choice.choose > 1;
          // Lo obligatorio se puede repetir (doble chocolate): lleva la cuenta. Lo opcional se marca y se desmarca.
          const slots = choice.required && choice.choose && choice.choose > 1 ? choice.choose : 0;
          return (
            <section key={choice.id} aria-label={choice.name}>
              <h3 className="text-body font-semibold text-main">{choice.name}: {ruleText(choice)}</h3>

              {/* Un lugar por cada una que falta: se ve qué va y cuánto queda. */}
              {slots > 0 && (
                <ul className="mt-2 flex flex-wrap gap-2" aria-live="polite">
                  {Array.from({ length: slots }, (_, i) => {
                    const option = choice.options.find((o) => o.id === mine[i]);
                    return (
                      <li key={i}>
                        {option ? (
                          <button
                            type="button"
                            onClick={() => remove(choice, i)}
                            aria-label={`Quitar ${option.name}`}
                            className="inline-flex min-h-11 items-center gap-2 rounded-control bg-success-soft pl-3.5 pr-3 text-label font-semibold text-success-text"
                          >
                            {option.name}
                            <Icon name="x" size={14} strokeWidth={2.5} />
                          </button>
                        ) : (
                          <span className="inline-flex min-h-11 min-w-24 items-center justify-center rounded-control border border-dashed border-line-strong px-3.5 text-label text-muted">
                            {i + 1}
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {choice.options.map((option) => {
                  const times = mine.filter((id) => id === option.id).length;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => pick(choice, option.id)}
                      disabled={full && (choice.required || times === 0)}
                      aria-pressed={times > 0}
                      className={[
                        'flex min-h-14 items-center justify-between gap-2 rounded-control border px-3.5 py-2 text-left text-body font-semibold leading-tight transition-colors',
                        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60',
                        times > 0 ? 'border-success bg-success-soft text-success-text' : 'border-line bg-surface-card text-main hover:bg-surface-2',
                        full && times === 0 ? 'opacity-50' : '',
                      ].join(' ')}
                    >
                      <span className="min-w-0 break-words">{option.name}</span>
                      {option.extraPrice > 0 && <span className="shrink-0 font-normal tabular-nums">{extraText(option.extraPrice)}</span>}
                      {times > 1 && <span className="shrink-0 tabular-nums">{times}</span>}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </Modal>
  );
}

/**
 * Vender un producto: si pide elegir algo (sabores), lo pregunta y se agrega con el botón, nunca solo,
 * para poder corregir a último momento; si no,
 * lo agrega de un toque. `picker` se dibuja en la pantalla.
 */
export function useOptionPicker(onAdd: (product: ProductDto, options: ItemOption[]) => void) {
  const { groups, loaded, reload } = useOptionGroups();
  const [asking, setAsking] = useState<{ product: ProductDto; choices: Choice[]; line?: CartItem; repeat?: () => void } | null>(null);

  const pick = (product: ProductDto) => {
    if (product.optionGroups?.length && !loaded) {
      // Sin las listas se vendería sin los sabores: mejor un segundo toque.
      toast.error('Todavía se están cargando las opciones. Vuelve a tocar el producto.');
      reload();
      return;
    }
    const choices = choicesFor(product, groups);
    if (choices.length === 0) onAdd(product, []);
    else setAsking({ product, choices });
  };

  /** El "+" de una línea del pedido: otra unidad puede llevar otros sabores, así que se pregunta. */
  const pickAgain = (line: CartItem, product: ProductDto | undefined, repeat: () => void) => {
    const choices = product ? choicesFor(product, groups) : [];
    if (!product || choices.length === 0) repeat();
    else setAsking({ product, choices, line, repeat });
  };

  const picker = asking && (
    <OptionPicker
      key={asking.product.id}
      product={asking.product}
      choices={asking.choices}
      same={asking.line && { options: asking.line.options, add: () => { setAsking(null); asking.repeat?.(); } }}
      onClose={() => setAsking(null)}
      onDone={(options) => { setAsking(null); onAdd(asking.product, options); }}
    />
  );
  return { pick, pickAgain, picker };
}
