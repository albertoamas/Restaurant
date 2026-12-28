import { useAuth } from '../../context/auth.context';
import { useBranches } from '../../hooks/useBranches';
import { BranchChoices } from '../branch/BranchChoices';
import { Modal } from '../ui/Modal';
import { Notice } from '../ui/Notice';

/**
 * Vender sin sucursal elegida: pregunta dónde al entrar. Se puede cerrar para ir a otra pantalla, y
 * entonces queda el aviso con el botón para volver a elegir.
 */
export function SellingBranch({ asking, onAsk, onClose }: { asking: boolean; onAsk: () => void; onClose: () => void }) {
  const { user, currentBranchId } = useAuth();
  const needed = user?.role === 'OWNER' && !currentBranchId;
  const { branches: all, loading, failed, reload } = useBranches(needed);
  const branches = all.filter((b) => b.isActive);

  // Con una sola, useBranchSelector la elige: no hay nada que preguntar.
  if (!needed || loading || branches.length === 1) return null;

  const action = 'font-semibold underline underline-offset-2';
  return (
    <>
      <Notice role="alert">
        {failed ? <>No pudimos cargar tus sucursales. <button type="button" className={action} onClick={() => void reload()}>Reintentar</button></>
          : branches.length === 0 ? 'No tienes sucursales activas. Activa una en Sucursales para poder vender.'
          : <>Falta elegir la sucursal para vender. <button type="button" className={action} onClick={onAsk}>Elegir</button></>}
      </Notice>
      <Modal isOpen={asking && branches.length > 1} onClose={onClose} title="¿Dónde vas a vender?" size="sm">
        <BranchChoices branches={branches} stacked />
      </Modal>
    </>
  );
}
