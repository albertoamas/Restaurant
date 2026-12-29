import { useBranches } from '../../hooks/useBranches';
import { EmptyState } from '../ui/EmptyState';
import { BranchChoices } from './BranchChoices';

/**
 * El dueño en la vista consolidada, en una pantalla que exige una sucursal concreta (caja,
 * cocina): la elige aquí mismo, sin buscar el selector del menú.
 */
export function PickBranch({ description }: { description: string }) {
  const { branches: all } = useBranches();
  const branches = all.filter((b) => b.isActive);

  return (
    <EmptyState
      icon="building"
      title="Elige una sucursal"
      description={description}
      action={branches.length > 0 && <BranchChoices branches={branches} />}
    />
  );
}
