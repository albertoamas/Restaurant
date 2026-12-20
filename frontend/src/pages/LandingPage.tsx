import { Link } from 'react-router';
import { buttonClasses } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { BrandLogo, Wordmark } from '../components/ui/BrandLogo';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { CONTACT_EMAIL, WHATSAPP_DISPLAY, whatsappUrl } from '../contact';
import { ExternalButton, Kicker, LANDING_CONTAINER } from '../components/landing/parts';
import { NotebookVsTicket } from '../components/landing/NotebookVsTicket';
import { Advantages } from '../components/landing/Advantages';
import { ContactSection } from '../components/landing/ContactSection';
import { Pricing } from '../components/landing/Pricing';

const DEMO_MESSAGE = 'Hola, quiero una demo de YankoPOS para mi negocio.';

const navLink = 'hidden rounded-control px-2.5 py-2 text-body font-semibold text-soft transition-colors hover:text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60 md:inline-flex';
const footerLink = 'text-body font-semibold text-soft transition-colors hover:text-main';

/**
 * Página de inicio pública. Le habla al dueño de un local de comida: cómo cierra el día hoy
 * (el cuaderno) y cómo lo cierra con YankoPOS. Voz y reglas: manual de marca.
 */
export function LandingPage() {
  return (
    <div className="min-h-screen overflow-x-hidden bg-surface-page text-main selection:bg-primary-500/30">
      <header className="sticky top-0 z-50 border-b border-line bg-surface-page">
        <div className={`${LANDING_CONTAINER} flex h-16 items-center justify-between gap-3`}>
          <Link to="/" aria-label="YankoPOS, inicio" className="rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60">
            <BrandLogo />
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1 sm:gap-2">
            <a href="#features" className={navLink}>Lo que ganas</a>
            <a href="#pricing" className={navLink}>Precios</a>
            <ThemeToggle />
            <Link to="/login" className={buttonClasses({ variant: 'secondary', size: 'md', className: 'whitespace-nowrap' })}>
              Entrar
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section className={`${LANDING_CONTAINER} grid items-center gap-8 pt-9 pb-12 lg:grid-cols-2 lg:gap-10 lg:pt-16 lg:pb-16`}>
          <div>
            <Kicker>Para restaurantes, cafeterías y comida rápida</Kicker>
            <h1 className="mt-3 font-display text-[54px] font-extrabold uppercase leading-[0.88] sm:text-[72px] lg:text-[84px]">
              Deja el cuaderno. La caja <span className="text-primary-500">cuadra sola</span>
            </h1>
            <p className="mt-5 max-w-[29em] text-body text-soft sm:text-[19px]">
              Cobras con QR o efectivo, la cocina ve el pedido al toque y en la noche sabes cuánto vendiste sin sumar nada.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <ExternalButton href={whatsappUrl(DEMO_MESSAGE)} size="xl" emphasis>
                <Icon name="chat" size={20} />
                Pedir una demo
              </ExternalButton>
              <a href="#pricing" className={buttonClasses({ variant: 'secondary', size: 'xl' })}>Ver precios</a>
            </div>
            <p className="mt-4 text-label text-muted">
              En la tablet o el celular que ya tienes. Desde Bs 220 al mes, sin comisión por venta.
            </p>
          </div>
          <NotebookVsTicket />
        </section>

        <Advantages />
        <ContactSection />
        <Pricing />

        <section className="bg-primary-500 text-white">
          <div className={`${LANDING_CONTAINER} flex flex-col gap-7 py-12 sm:flex-row sm:items-center sm:justify-between sm:py-16`}>
            <div>
              <h2 className="font-display text-[44px] font-extrabold uppercase leading-[0.9] sm:text-[64px]">
                Esta noche,<br />que la caja cuadre
              </h2>
              <p className="mt-3 text-body sm:text-[19px]">Escríbenos y lo vemos con tus productos.</p>
            </div>
            <ExternalButton href={whatsappUrl(DEMO_MESSAGE)} variant="ink" className="w-full sm:w-auto">
              <Icon name="chat" size={18} />
              Pedir una demo
            </ExternalButton>
          </div>
        </section>
      </main>

      <footer className={`${LANDING_CONTAINER} flex flex-col gap-6 py-10 sm:flex-row sm:items-start sm:justify-between`}>
        <div>
          <Wordmark className="text-[1.875rem]" />
          <p className="mt-3 text-label text-muted">Hecho en Bolivia. © {new Date().getFullYear()} YankoPOS.</p>
        </div>
        <nav aria-label="Pie de página" className="flex flex-wrap gap-x-6 gap-y-2">
          <a href="#pricing" className={footerLink}>Precios</a>
          <Link to="/login" className={footerLink}>Entrar</Link>
          <Link to="/terminos" className={footerLink}>Términos</Link>
          <Link to="/privacidad" className={footerLink}>Privacidad</Link>
          <a href={whatsappUrl(DEMO_MESSAGE)} target="_blank" rel="noopener noreferrer" className={footerLink}>WhatsApp {WHATSAPP_DISPLAY}</a>
          <a href={`mailto:${CONTACT_EMAIL}`} className={footerLink}>{CONTACT_EMAIL}</a>
        </nav>
      </footer>
    </div>
  );
}
