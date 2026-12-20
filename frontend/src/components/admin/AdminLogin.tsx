import { Link } from 'react-router';
import { Button } from '../ui/Button';
import { Card } from '../ui/Card';
import { Wordmark } from '../ui/BrandLogo';
import { PasswordInput } from '../ui/PasswordInput';

interface AdminLoginProps {
  keyInput: string;
  keyError: string;
  loading: boolean;
  onKeyChange: (value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

/** Ingreso al panel de administración con la clave del servidor (`ADMIN_SECRET`). */
export function AdminLogin({ keyInput, keyError, loading, onKeyChange, onSubmit }: AdminLoginProps) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface-page px-4 py-10">
      <div className="w-full max-w-sm animate-fade">
        <Card padding="lg">
          <div className="text-center">
            <Wordmark className="text-[28px]" />
            <h1 className="mt-4 font-display text-title font-extrabold uppercase text-main">Panel de administración</h1>
            <p className="mt-1 text-body text-soft">Solo para el equipo de YankoPOS.</p>
          </div>
          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            <PasswordInput
              label="Clave de administrador"
              autoComplete="current-password"
              value={keyInput}
              onChange={onKeyChange}
              error={keyError || undefined}
            />
            <Button type="submit" fullWidth size="lg" loading={loading} disabled={!keyInput.trim()}>Entrar</Button>
          </form>
          <p className="mt-4 text-center">
            <Link to="/login" className="text-label text-soft hover:text-main hover:underline">Volver al inicio de sesión</Link>
          </p>
        </Card>
      </div>
    </div>
  );
}
