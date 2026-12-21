import { Link } from 'react-router';
import { buttonClasses } from '../components/ui/Button';
import { Icon } from '../components/ui/Icon';
import { BrandLogo, Wordmark } from '../components/ui/BrandLogo';
import { ThemeToggle } from '../components/ui/ThemeToggle';
import { CONTACT_EMAIL, WHATSAPP_DISPLAY, whatsappUrl } from '../contact';
import { ExternalButton, LANDING_CONTAINER } from '../components/landing/parts';
import { useReveal } from '../components/landing/useReveal';
import { HeroStage } from '../components/landing/HeroStage';
import { ScreenShowcase } from '../components/landing/ScreenShowcase';
import { KitchenRail } from '../components/landing/KitchenRail';
import { NotebookExtras } from '../components/landing/NotebookExtras';
import { ContactSection } from '../components/landing/ContactSection';
import { Pricing } from '../components/landing/Pricing';
import { FaqSection } from '../components/landing/FaqSection';
import { WhatsAppFab } from '../components/landing/WhatsAppFab';
import '../components/landing/landing.css';

const DEMO_MESSAGE = 'Hola, quiero una demo de YankoPOS para mi negocio.';

const navLink = 'hidden rounded-control px-2.5 py-2 text-body font-semibold text-soft transition-colors hover:text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60 md:inline-flex';
const footerLink = 'text-body font-semibold text-soft transition-colors hover:text-main';

/**
 * Página de inicio pública. Le habla al dueño de un local de comida: cómo cierra el día hoy
 * (el cuaderno) y cómo se ve YankoPOS de verdad (capturas reales). Voz y reglas: manual de marca.
 */
export function LandingPage() {
  const heroRef = useReveal<HTMLElement>(0.15);
  const endRef = useReveal<HTMLElement>();

  return (
    <div className="min-h-screen overflow-x-clip bg-surface-page text-main selection:bg-primary-500/30">
      <header className="sticky top-0 z-50 border-b border-line bg-surface-page">
        <div className={`${LANDING_CONTAINER} flex h-16 items-center justify-between gap-3`}>
          <Link to="/" aria-label="YankoPOS, inicio" className="rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60">
            <BrandLogo />
          </Link>
          <nav aria-label="Principal" className="flex items-center gap-1 sm:gap-2">
            <a href="#ver" className={navLink}>Así se ve</a>
            <a href="#pricing" className={navLink}>Precios</a>
            <a href="#preguntas" className={navLink}>Preguntas</a>
            <ThemeToggle />
            <Link to="/login" className={buttonClasses({ variant: 'secondary', size: 'md', className: 'whitespace-nowrap' })}>
              Entrar
            </Link>
          </nav>
        </div>
      </header>

      <main>
        <section ref={heroRef} data-reveal className="pt-8 pb-14 text-center sm:pt-14 sm:pb-24">
          <div className={LANDING_CONTAINER}>
            <h1 className="mx-auto max-w-[11.5em] font-display text-[50px] font-extrabold uppercase leading-[0.9] sm:text-[72px] lg:text-[92px]">
              Deja el cuaderno. La caja cuadra sola
            </h1>
            <p className="mx-auto mt-5 max-w-[34em] text-[17px] text-soft sm:text-[20px]">
              Cobras en efectivo, QR o transferencia, la cocina ve el pedido al toque y en la noche sabes cuánto vendiste sin sumar nada.
            </p>
            <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
              <ExternalButton href={whatsappUrl(DEMO_MESSAGE)} size="xl" emphasis>
                <Icon name="chat" size={20} />
                Pedir una demo por WhatsApp
              </ExternalButton>
              <a href="#pricing" className={buttonClasses({ variant: 'secondary', size: 'xl' })}>Ver precios</a>
            </div>
            <p className="mt-4 text-label text-muted">
              En la tablet o el celular que ya tienes. Desde Bs 220 al mes, sin comisión por venta.
            </p>
            <HeroStage />
          </div>
        </section>

        <ScreenShowcase />
        <KitchenRail />
        <NotebookExtras />
        <ContactSection />
        <Pricing />
        <FaqSection />

        <section ref={endRef} data-reveal className="bg-primary-500 text-white">
          <div className={`${LANDING_CONTAINER} flex flex-col gap-8 py-14 sm:flex-row sm:items-center sm:justify-between sm:py-20`}>
            <div>
              <h2 className="font-display text-[48px] font-extrabold uppercase leading-[0.9] sm:text-[80px]">
                Esta noche,<br />que la caja cuadre
              </h2>
              <p className="mt-3 text-[19px]">Escríbenos y lo vemos con tus productos.</p>
              <ExternalButton href={whatsappUrl(DEMO_MESSAGE)} variant="ink" size="xl" className="mt-6 w-full sm:w-auto">
                <Icon name="chat" size={20} />
                Pedir una demo
              </ExternalButton>
            </div>
            <span aria-hidden="true" className="lp-seal self-center sm:self-auto">Cuadra</span>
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
          <a href="#preguntas" className={footerLink}>Preguntas frecuentes</a>
          <Link to="/login" className={footerLink}>Entrar</Link>
          <Link to="/terminos" className={footerLink}>Términos</Link>
          <Link to="/privacidad" className={footerLink}>Privacidad</Link>
          <a href={whatsappUrl(DEMO_MESSAGE)} target="_blank" rel="noopener noreferrer" className={footerLink}>WhatsApp {WHATSAPP_DISPLAY}</a>
          <a href={`mailto:${CONTACT_EMAIL}`} className={footerLink}>{CONTACT_EMAIL}</a>
        </nav>
      </footer>

      <WhatsAppFab />
    </div>
  );
}
