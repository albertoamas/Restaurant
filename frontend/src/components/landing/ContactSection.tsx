import { Icon } from '../ui/Icon';
import { whatsappUrl } from '../../contact';
import { ExternalButton, Kicker, LANDING_CONTAINER } from './parts';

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
  return (
    <section className="border-y border-line bg-night py-14 text-on-night sm:py-20">
      <div className={`${LANDING_CONTAINER} grid items-center gap-8 lg:grid-cols-[1.1fr_1fr] lg:gap-12`}>
        <div>
          <Kicker onNight>Cómo empiezas</Kicker>
          <h2 className="mt-2 font-display text-[38px] font-extrabold uppercase leading-[0.92] sm:text-[52px]">
            Te dejamos funcionando
          </h2>
          <ol className="mt-6 space-y-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-4">
                <span className="pt-1 font-mono text-label text-primary-400">{String(i + 1).padStart(2, '0')}</span>
                <span>
                  <span className="block font-display text-heading font-extrabold uppercase">{s.title}</span>
                  <span className="block text-body text-on-night/80">{s.text}</span>
                </span>
              </li>
            ))}
          </ol>
          <ExternalButton href={whatsappUrl('Hola, quiero ver YankoPOS con mis productos.')} size="md" className="mt-7">
            <Icon name="chat" size={18} />
            Escríbenos por WhatsApp
          </ExternalButton>
        </div>

        <figure className="grid gap-2 rounded-card bg-chat-bg p-4 text-body text-paper-ink">
          <figcaption className="text-center font-mono text-caption text-chat-meta">Ejemplo de conversación</figcaption>
          {CHAT.map((m) => (
            <p
              key={m.time}
              className={`max-w-[85%] rounded-control px-3 py-2 leading-snug ${m.mine ? 'justify-self-end bg-chat-out' : 'bg-chat-in'}`}
            >
              {m.text}
              <span className="mt-0.5 block text-right text-caption text-chat-meta">{m.time}</span>
            </p>
          ))}
        </figure>
      </div>
    </section>
  );
}
