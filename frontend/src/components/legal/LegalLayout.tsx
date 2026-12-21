import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonClasses } from '../ui/Button';
import { BrandLogo } from '../ui/BrandLogo';
import { CONTACT_EMAIL, WHATSAPP_DISPLAY, whatsappUrl } from '../../contact';
import { WhatsAppFab } from '../landing/WhatsAppFab';
import { TikTokLink } from '../landing/TikTokLink';

export interface LegalSectionRef {
  /** Ancla de la sección (`/terminos#pagos`). */
  id: string;
  title: string;
}


const link = 'font-semibold text-primary-700 underline-offset-2 hover:underline dark:text-primary-400';


/**
 * Sección que se está leyendo: la última cuyo título ya pasó justo debajo del encabezado fijo
 * (las secciones saltan con `scroll-mt-24`, 96 px).
 */
function useActiveSection(ids: string[]): [string, (id: string) => void] {
  const [active, setActive] = useState(ids[0] ?? '');
  useEffect(() => {
    const onScroll = () => {
      const line = 120;
      let current = ids[0] ?? '';
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      // Las últimas secciones, cortas, nunca suben hasta la línea: al tocar fondo manda el ancla
      // elegida en el índice.
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      const hash = location.hash.slice(1);
      if (atBottom && ids.includes(hash)) current = hash;
      setActive(current);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [ids]);
  return [active, setActive];
}

/**
 * Página legal (Términos, Privacidad): logo y "Volver al inicio" arriba, índice lateral fijo en
 * escritorio y desplegable "Ir a la sección" en celular. Cada sección tiene su ancla.
 */
export function LegalLayout({ title, summary, updatedAt, sections, children }: {
  title: string;
  /** Una frase: qué cubre el documento. */
  summary: string;
  /** Fecha de última actualización, ej. "2 de octubre de 2026". */
  updatedAt: string;
  sections: LegalSectionRef[];
  children: ReactNode;
}) {
  const ids = sections.map((s) => s.id);
  const [active, setActive] = useActiveSection(ids);

  // Un enlace con ancla (/privacidad#navegador) llega antes de que la página se dibuje: el
  // navegador no encuentra la sección y se queda arriba. Se salta al montar.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'start' });
  }, []);

  const goTo = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    history.replaceState(null, '', `#${id}`);
    // Al fondo de la página el clic no mueve nada y no hay evento de scroll: se marca aquí.
    setActive(id);
  };

  return (
    <div className="min-h-screen bg-surface-page text-main">
      <header className="sticky top-0 z-50 border-b border-line bg-surface-page">
        <div className="mx-auto flex h-16 max-w-[1100px] items-center justify-between gap-3 px-4 sm:px-6">
          <Link to="/" aria-label="YankoPOS, inicio" className="rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60">
            <BrandLogo />
          </Link>
          {/* Los dos documentos se enlazan desde el pie y desde su propio texto. */}
          <Link to="/" className={buttonClasses({ variant: 'secondary', size: 'md', className: 'whitespace-nowrap' })}>
            Volver al inicio
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-[1100px] px-4 py-10 sm:px-6 sm:py-14 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-12">
        {/* Índice fijo: solo en escritorio. */}
        <aside className="hidden lg:block">
          <nav aria-label="Secciones" className="sticky top-24">
            <p className="mb-3 font-display text-label font-bold uppercase tracking-[0.06em] text-muted">En esta página</p>
            <ol className="space-y-0.5 border-l border-line">
              {sections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    onClick={(e) => { e.preventDefault(); goTo(s.id); }}
                    aria-current={active === s.id ? 'location' : undefined}
                    className={`-ml-px block border-l-2 py-1.5 pl-3 text-label transition-colors ${
                      active === s.id ? 'border-primary-500 font-semibold text-main' : 'border-transparent text-soft hover:text-main'
                    }`}
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </aside>

        <main className="min-w-0 max-w-[720px]">
          <h1 className="font-display text-[40px] font-extrabold uppercase leading-[0.92] text-main sm:text-[56px]">{title}</h1>
          <p className="mt-3 text-body text-soft sm:text-[17px]">{summary}</p>
          <p className="mt-1.5 font-mono text-caption text-muted">Actualizado el {updatedAt}</p>

          {/* Celular y tablet: el índice al principio, como en un libro. */}
          <nav aria-label="Secciones" className="mt-8 border-y border-line py-5 lg:hidden">
            <p className="mb-2 text-label font-semibold text-muted">En esta página</p>
            <ol className="space-y-0.5">
              {sections.map((s) => (
                <li key={s.id}>
                  <a
                    href={`#${s.id}`}
                    onClick={(e) => { e.preventDefault(); goTo(s.id); }}
                    className="block rounded-control py-1.5 text-body text-soft transition-colors hover:text-main focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60"
                  >
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <div className="mt-10 space-y-10">{children}</div>
        </main>
      </div>

      <footer className="border-t border-line px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-[1100px] flex-col items-center justify-between gap-3 sm:flex-row">
          <div className="flex items-center gap-3">
            <p className="text-caption text-muted">© {new Date().getFullYear()} YankoPOS. Hecho en Bolivia.</p>
            <TikTokLink />
          </div>
          <nav aria-label="Legal" className="flex gap-5">
            <Link to="/terminos" className="text-caption font-semibold text-muted transition-colors hover:text-main">Términos y condiciones</Link>
            <Link to="/privacidad" className="text-caption font-semibold text-muted transition-colors hover:text-main">Política de privacidad</Link>
          </nav>
        </div>
      </footer>

      <WhatsAppFab />
    </div>
  );
}

/** Sección con ancla: la unidad de los dos documentos. */
export function LegalSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-24">
      <h2 className="group mb-3 font-heading text-heading font-bold text-main">
        <a href={`#${id}`} className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/60 rounded-control">
          {title}
        </a>
      </h2>
      <div className="space-y-3 text-body leading-relaxed text-soft">{children}</div>
    </section>
  );
}

/** Párrafo dentro de una sección legal. */
export function LegalP({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <p className={className}>{children}</p>;
}

/** Lista con viñetas dentro de una sección legal. */
export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-1.5 pl-5 marker:text-muted">{children}</ul>;
}

/** Enlace dentro del texto legal (interno con `to`, externo con `href`). */
export function LegalLink({ to, href, children }: { to?: string; href?: string; children: ReactNode }) {
  if (to) return <Link to={to} className={link}>{children}</Link>;
  const external = href?.startsWith('http');
  return (
    <a href={href} className={link} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {children}
    </a>
  );
}

/** Cómo contactarnos: correo y WhatsApp, igual en los dos documentos. */
export function LegalContact() {
  return (
    <>
      <LegalLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</LegalLink> o por WhatsApp al{' '}
      <LegalLink href={whatsappUrl()}>{WHATSAPP_DISPLAY}</LegalLink>
    </>
  );
}
