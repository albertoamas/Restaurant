import type { BranchDto } from '@pos/shared';
import { useAuth, BRANCH_PINNED_KEY } from '../../context/auth.context';
import { Button } from '../ui/Button';

/** Un botón por sucursal, para elegir en la misma pantalla que la necesita. */
export function BranchChoices({ branches, stacked = false }: { branches: BranchDto[]; stacked?: boolean }) {
  const { setCurrentBranch } = useAuth();
  const select = (id: string) => {
    // Igual que el selector del menú: la elección del dueño se respeta entre sesiones.
    localStorage.setItem(BRANCH_PINNED_KEY, '1');
    setCurrentBranch(id);
  };
  return (
    <div className={stacked ? 'space-y-2' : 'flex flex-wrap justify-center gap-2'}>
      {branches.map((b) => (
        <Button key={b.id} variant="secondary" size={stacked ? 'xl' : undefined} fullWidth={stacked} onClick={() => select(b.id)}>{b.name}</Button>
      ))}
    </div>
  );
}
