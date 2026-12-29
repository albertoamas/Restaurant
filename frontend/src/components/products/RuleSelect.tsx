import type { ProductOptionGroupDto } from '@pos/shared';
import { Select } from '../ui/Input';
import { ruleText } from '../../utils/product-options';

export type Rule = Pick<ProductOptionGroupDto, 'required' | 'choose'>;

/** Lo que se usa de verdad; el servidor acepta hasta 10. */
const COUNTS = [1, 2, 3, 4];
/** Con una cantidad mayor ya guardada, también esa, para no cambiarla al abrir. */
function rulesFor({ choose }: Rule): { label: string; rules: Rule[] }[] {
  const counts = choose && !COUNTS.includes(choose) ? [...COUNTS, choose] : COUNTS;
  return [
    { label: 'Obligatorio', rules: counts.map((n) => ({ required: true, choose: n })) },
    { label: 'Opcional', rules: [null, ...counts].map((n) => ({ required: false, choose: n })) },
  ];
}
export const ONE: Rule = { required: true, choose: 1 };

const label = (rule: Rule) => {
  if (!rule.required && rule.choose === null) return 'Las que quiera';
  const text = ruleText(rule);
  return text[0].toUpperCase() + text.slice(1);
};

/** Cuántas opciones de una lista se eligen: "Elige 2", "Hasta 3", "Las que quiera". */
export function RuleSelect({ name, value, onChange }: { name: string; value: Rule; onChange: (rule: Rule) => void }) {
  const groups = rulesFor(value);
  return (
    <Select
      aria-label={name}
      value={label(value)}
      onChange={(e) => onChange(groups.flatMap((r) => r.rules).find((r) => label(r) === e.target.value) ?? ONE)}
    >
      {groups.map((g) => (
        <optgroup key={g.label} label={g.label}>
          {g.rules.map((r) => <option key={label(r)}>{label(r)}</option>)}
        </optgroup>
      ))}
    </Select>
  );
}
