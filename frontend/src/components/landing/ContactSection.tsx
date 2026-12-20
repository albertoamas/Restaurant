import { Icon } from '../ui/Icon';
import { whatsappUrl } from '../../contact';
import { ExternalButton, LANDING_CONTAINER } from './parts';
import { useReveal } from './useReveal';

const CHAT: { text: string; time: string; mine: boolean }[] = [
  { text: 'Hola, tengo una salteñería. ¿Me sirve para dos cajeros?', time: '10:02', mine: true },
  { text: 'Hola, sí. Cada cajero entra con su cuenta y al cerrar ves la caja de cada uno. ¿Te lo mostramos con tus productos?', time: '10:05', mine: false },
  { text: 'Dale, mañana en la tarde', time: '10:06', mine: true },
];

const STEPS: { title: string; text: string }[] = [
  { title: 'Nos escribes', text: 'Por WhatsApp, con lo que vendes y cuántos cajeros tienes.' },
  { title: 'Lo ves con tus productos', text: 'Te mostramos YankoPOS con tu menú, en tu tablet o celular.' },
  { title: 'Empiezas a vender', text: 'Te ayudamos a cargar el menú y a abrir la primera caja.' },
];

/** Cómo empieza un cliente: el acompañamiento, por WhatsApp. */
export function ContactSection() {
  const ref = useReveal<HTMLElement>();

  return (
    <section ref={ref} data-reveal className="bg-night py-14 text-on-night sm:py-24">
      <div className={`${LANDING_CONTAINER} grid items-center gap-10 lg:grid-cols-2 lg:gap-16`}>
        <div>
          <h2 className="font-display text-[40px] font-extrabold uppercase leading-[0.92] sm:text-[64px]">
            Te dejamos funcionando
          </h2>
          <ol className="mt-7 space-y-5">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-primary-400 font-display text-[22px] font-extrabold text-primary-400">
                  {i + 1}
                </span>
                <span>
                  <span className="mt-1 block font-display text-[24px] font-extrabold uppercase leading-none">{s.title}</span>
                  <span className="mt-1 block text-body text-on-night/80">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <ExternalButton href={whatsappUrl('Hola, quiero ver YankoPOS con mis productos.')} size="xl" emphasis className="mt-8">
            <Icon name="chat" size={20} />
            Escríbenos por WhatsApp
          </ExternalButton>
        </div>

        <div className="mx-auto w-full max-w-[390px] rounded-[38px] bg-black p-3 shadow-overlay">
          <figure className="flex min-h-[400px] flex-col gap-2.5 rounded-[28px] bg-chat-bg px-3.5 pt-4 pb-5 text-[15.5px] leading-snug text-paper-ink">
            <figcaption className="mb-1 text-center text-caption text-chat-meta">Ejemplo de conversación</figcaption>
            {CHAT.map((m, i) => (
              <ChatMessage key={m.time} {...m} typingBefore={i === 1} />
            ))}
          </figure>
        </div>
      </div>
    </section>
  );
}

function ChatMessage({ text, time, mine, typingBefore }: { text: string; time: string; mine: boolean; typingBefore: boolean }) {
  return (
    <>
      {typingBefore && (
        <div className="lp-typing" aria-hidden="true"><span /><span /><span /></div>
      )}
      <p
        className={`lp-msg max-w-[84%] rounded-[14px] px-3 pt-2 pb-1.5 shadow-[0_1px_0_rgb(0_0_0/0.08)] ${
          mine ? 'self-end rounded-tr-[4px] bg-chat-out' : 'self-start rounded-tl-[4px] bg-chat-in'
        }`}
      >
        {text}
        <span className="mt-0.5 block text-right text-caption text-chat-meta">{time}</span>
      </p>
    </>
  );
}
