import { useEffect, useState } from 'react';
import { Navigate, Link } from 'react-router';
import axios from 'axios';
import toast from 'react-hot-toast';
import { useAuth } from '../context/auth.context';
import { Button } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { PasswordInput } from '../components/ui/PasswordInput';
import { getApiErrorMessage } from '../utils/api-error';
import { isStandalone } from '../utils/pwa-install';
import { Wordmark } from '../components/ui/BrandLogo';
import { Notice } from '../components/ui/Notice';
import { paintThemeColor } from '../hooks/useTheme';


/** Casilla accesible del kit visual: input nativo (teclado y lector) con la tilde dibujada encima. */
function Checkbox({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2.5 select-none">
      <span className="relative flex h-5 w-5 shrink-0">
        <input
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          className="peer h-5 w-5 cursor-pointer appearance-none rounded-md border-2 border-line-strong bg-surface-card transition-colors checked:border-primary-600 checked:bg-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60 focus-visible:ring-offset-2 focus-visible:ring-offset-surface-card"
        />
        <Icon name="check" size={14} strokeWidth={3} className="pointer-events-none absolute inset-0 m-auto text-on-primary opacity-0 peer-checked:opacity-100" />
      </span>
      <span className="text-label font-medium text-soft">{label}</span>
    </label>
  );
}

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const [loading, setLoading]   = useState(false);
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [forgotOpen, setForgotOpen] = useState(false);
  // En la app instalada no hay landing a la que volver: es la herramienta de trabajo.
  const [installed] = useState(() => isStandalone(window));

  if (isAuthenticated) return <Navigate to="/pos" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      await login(email.trim(), password, remember);
      toast.success('Sesión iniciada');
    } catch (err) {
      if (axios.isAxiosError(err)) {
        const status = err.response?.status;
        // 400 = credenciales con un formato que el servidor ni intenta (contraseña de menos de 6
        // caracteres): su mensaje viene de class-validator, en inglés. Para quien inicia sesión
        // es lo mismo que una contraseña incorrecta.
        if (status === 401 || status === 400) setErrorMsg('Correo o contraseña incorrectos.');
        else if (status === 429) setErrorMsg('Demasiados intentos fallidos. Espera un momento e intenta de nuevo.');
        else                     setErrorMsg(getApiErrorMessage(err, 'No se pudo conectar con el servidor. Revisa tu conexión.'));
      } else {
        setErrorMsg('Error inesperado. Intenta de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  const clearError = () => setErrorMsg(null);

  // iOS 26 ya no usa theme-color: pinta la barra de estado de la app instalada con el fondo del
  // body (o del html) y la funde con el contenido. Con el fondo crema, sobre la franja bermellón del celular
  // se veía una bruma. Mientras esté el login, el body toma el bermellón de la franja.
  // Android y los iPhone anteriores siguen usando theme-color: también va en bermellón.
  useEffect(() => {
    const brand = getComputedStyle(document.documentElement).getPropertyValue('--color-primary-500').trim();
    document.documentElement.style.backgroundColor = brand;
    document.body.style.backgroundColor = brand;
    document.body.dataset.themeColor = brand;
    paintThemeColor();
    return () => {
      document.documentElement.style.backgroundColor = '';
      document.body.style.backgroundColor = '';
      delete document.body.dataset.themeColor;
      paintThemeColor();
    };
  }, []);

  const backLink = 'min-h-11 items-center gap-1.5 rounded-control font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60';

  return (
    <div className="flex min-h-dvh flex-col bg-surface-page lg:grid lg:grid-cols-2">
      {/* Celular y tablet: una franja bermellón con el logotipo. */}
      <header className="flex items-center justify-between gap-3 bg-primary-500 px-4 py-3.5 sm:px-6 lg:hidden">
        <Wordmark tone="on-brand" className="text-[1.75rem]" />
        {!installed && <Link to="/" className={`${backLink} inline-flex text-white`}>Volver al inicio</Link>}
      </header>

      {/* Escritorio: mitad bermellón con la promesa de la marca. Quien llega aquí ya es cliente. */}
      <section className="hidden flex-col justify-between bg-primary-500 p-11 text-white lg:flex">
        <Wordmark tone="on-brand" className="text-[2.25rem]" />
        <div>
          <p className="max-w-[9em] font-display text-[58px] font-extrabold uppercase leading-[0.9]">
            Cada venta queda anotada y la caja cuadra
          </p>
          <p className="mt-4 text-body">Pedidos, cocina y caja de tu negocio.</p>
        </div>
      </section>

      <main className="flex flex-1 flex-col px-4 py-7 sm:px-10 lg:py-9">
        {!installed && (
          <Link to="/" className={`${backLink} hidden self-start text-soft hover:text-main lg:inline-flex`}>
            <Icon name="chevron-left" size={18} />
            Volver al inicio
          </Link>
        )}

        <div className="w-full max-w-[400px] animate-fade sm:mx-auto lg:my-auto">
          <h1 className="font-display text-page font-extrabold uppercase leading-none">Inicia sesión</h1>
          <p className="mt-2 text-body text-soft">Con el correo y la contraseña que te dio tu negocio.</p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <Input
              label="Correo"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              placeholder="correo@ejemplo.com"
              value={email}
              onChange={(e) => { setEmail(e.target.value); clearError(); }}
              required
            />
            <PasswordInput
              label="Contraseña"
              autoComplete="current-password"
              value={password}
              onChange={(v) => { setPassword(v); clearError(); }}
            />

            <Checkbox checked={remember} onChange={setRemember} label="Recordar sesión en este equipo" />

            {errorMsg && (
              <Notice tone="error" role="alert" className="font-medium animate-in">{errorMsg}</Notice>
            )}

            <Button type="submit" size="lg" fullWidth loading={loading} disabled={!email.trim() || !password}>
              Entrar
            </Button>
          </form>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <Button type="button" variant="ghost" size="md" className="-ml-4" onClick={() => setForgotOpen(true)}>
              ¿Olvidaste tu contraseña?
            </Button>
            {/* La app instalada no tiene barra de direcciones: sin este enlace no hay cómo llegar a /admin. */}
            <Link to="/admin" className="inline-flex min-h-11 items-center text-label text-muted hover:text-soft hover:underline">
              Administración
            </Link>
          </div>
        </div>
      </main>

      <Modal
        isOpen={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title="¿Olvidaste tu contraseña?"
        size="sm"
        footer={<Button fullWidth onClick={() => setForgotOpen(false)}>Entendido</Button>}
      >
        <div className="space-y-3 text-body text-soft">
          <p>
            <span className="font-semibold text-main">Si eres cajero:</span> pídele al dueño de tu negocio que te
            ponga una nueva desde Equipo.
          </p>
          <p>
            <span className="font-semibold text-main">Si eres el dueño:</span> escribe a soporte de YankoPOS y te
            ayudamos a recuperar el acceso.
          </p>
        </div>
      </Modal>
    </div>
  );
}
