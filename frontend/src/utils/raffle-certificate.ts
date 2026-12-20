import type { RaffleWinnerDto } from '@pos/shared';
import { escapeHtml as esc, printDocument } from './print';
import { PRINT_FONTS_CSS, printFontsReady } from './print-fonts';

/** Colores de la marca Comanda. El documento no lee los tokens CSS de la app: van fijos. */
const ACCENT = '#EF4A1F';
const INK    = '#151311';
const SOFT   = '#5E5950';
const MUTED  = '#8A8378';
const RULE   = '#E5DCCB';
const PAPER  = '#FFFDF7';

const DISPLAY = "'Barlow Condensed','Arial Narrow',sans-serif";
const TEXT    = "'Barlow',system-ui,sans-serif";

export interface BusinessInfo {
  name:     string;
  address?: string;
  phone?:   string;
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase();
}

// Esquina del marco: escuadra bermellón
function corner(pos: 'tl' | 'tr' | 'bl' | 'br'): string {
  const isTop    = pos === 'tl' || pos === 'tr';
  const isLeft   = pos === 'tl' || pos === 'bl';
  const top      = isTop  ? '10mm' : 'auto';
  const bottom   = isTop  ? 'auto' : '10mm';
  const left     = isLeft ? '10mm' : 'auto';
  const right    = isLeft ? 'auto' : '10mm';
  const bTop     = isTop  ? '3px solid ${ACCENT}' : 'none';
  const bBottom  = isTop  ? 'none' : '3px solid ${ACCENT}';
  const bLeft    = isLeft ? '3px solid ${ACCENT}' : 'none';
  const bRight   = isLeft ? 'none' : '3px solid ${ACCENT}';
  return `<div style="position:absolute;top:${top};bottom:${bottom};left:${left};right:${right};` +
    `width:12mm;height:12mm;border-top:${bTop};border-bottom:${bBottom};` +
    `border-left:${bLeft};border-right:${bRight}"></div>`;
}

export function buildWinnerCertificateHtml(
  winner: RaffleWinnerDto,
  raffleName: string,
  business: BusinessInfo,
): string {
  const drawnDate = new Date(winner.drawnAt);
  const dateStr   = drawnDate.toLocaleDateString('es-BO', { year: 'numeric', month: 'long', day: 'numeric' });

  const logoBlock = `<div style="width:52px;height:52px;border-radius:12px;background:${ACCENT};display:flex;align-items:center;justify-content:center;color:#fff;font-size:22px;font-weight:800;font-family:${DISPLAY};flex-shrink:0">${esc(initials(business.name))}</div>`;

  const prizeBlock = winner.prizeDescription
    ? `<div style="margin:12px 0 14px;text-align:center">
         <div style="display:inline-block;border:2px solid ${ACCENT};border-radius:6px;padding:7px 20px 5px;
           font-family:${DISPLAY};font-size:24px;font-weight:800;text-transform:uppercase;
           color:${INK};letter-spacing:0.02em;line-height:1.1">${esc(winner.prizeDescription)}</div>
       </div>`
    : '';

  const addressLine = business.address
    ? `<span style="font-family:${TEXT};font-size:9px;letter-spacing:0.15em;text-transform:uppercase;color:${MUTED}">${esc(business.address)}</span>`
    : '';

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>Certificado de premio: ${esc(raffleName)}</title>
  <style>
    ${PRINT_FONTS_CSS}
    @page { size: A4 landscape; margin: 0; }
    *, *::before, *::after {
      margin: 0; padding: 0; box-sizing: border-box;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
    html, body {
      width: 297mm;
      height: 210mm;
      overflow: hidden;
      background: ${PAPER};
    }
    body {
      position: relative;
      display: flex;
      align-items: stretch;
    }
    @media print {
      html, body { width: 297mm; height: 210mm; }
    }
  </style>
</head>
<body>

  <!-- Outer border frame -->
  <div style="position:absolute;inset:8mm;border:2px solid ${ACCENT};z-index:1;pointer-events:none"></div>
  <div style="position:absolute;inset:10.5mm;border:1px solid ${ACCENT};opacity:0.3;z-index:1;pointer-events:none"></div>

  <!-- Corner ornaments -->
  ${corner('tl')}${corner('tr')}${corner('bl')}${corner('br')}

  <!-- Watermark -->
  <div style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-25deg);
    font-family:${DISPLAY};font-size:64pt;font-weight:700;
    color:${ACCENT};opacity:0.05;white-space:nowrap;z-index:0;letter-spacing:0.08em;
    pointer-events:none;user-select:none">${esc(business.name)}</div>

  <!-- Certificate content -->
  <div style="position:relative;z-index:2;width:100%;display:flex;flex-direction:column;
    align-items:center;justify-content:space-between;padding:16mm 22mm 14mm">

    <!-- ── Top: header + central block, centered in the remaining vertical space ── -->
    <div style="flex:1;display:flex;flex-direction:column;align-items:center;
      justify-content:center;gap:14px;width:100%">

      <!-- Header -->
      <div style="display:flex;align-items:center;gap:12px">
        ${logoBlock}
        <div>
          <div style="font-family:${DISPLAY};font-size:20px;font-weight:800;text-transform:uppercase;
            color:${INK};letter-spacing:-0.01em;line-height:1.2">${esc(business.name)}</div>
          ${addressLine}
        </div>
      </div>

      <!-- Central block — 480px column -->
      <div style="width:480px;display:flex;flex-direction:column;align-items:center">

        <div style="display:flex;align-items:center;gap:10px;width:100%;margin-bottom:6px">
          <div style="flex:1;height:1px;background:${ACCENT};opacity:0.4"></div>
          <span style="font-family:${TEXT};font-size:9px;letter-spacing:0.35em;
            text-transform:uppercase;color:${ACCENT};font-weight:600;white-space:nowrap">Certificado de premio</span>
          <div style="flex:1;height:1px;background:${ACCENT};opacity:0.4"></div>
        </div>

        <div style="font-family:${DISPLAY};
          font-size:64px;font-weight:800;text-transform:uppercase;color:${INK};line-height:1;
          margin-bottom:6px;text-align:center">¡Felicidades!</div>

        <div style="font-family:${TEXT};font-size:12px;
          color:${MUTED};margin-bottom:8px;text-align:center">Se otorga el presente reconocimiento a</div>

        <div style="font-family:${DISPLAY};
          font-size:44px;font-weight:800;color:${ACCENT};text-align:center;line-height:1;
          margin-bottom:8px">${esc(winner.customer.name)}</div>

        <p style="font-family:${TEXT};font-size:11px;color:${SOFT};
          text-align:center;line-height:1.55;margin-bottom:4px">
          El equipo completo le extiende la más sincera felicitación.
          Como ganador del sorteo <strong style="color:${ACCENT};font-weight:600">${esc(raffleName)}</strong>,
          ha sido acreedor del siguiente premio:
        </p>

        ${prizeBlock}

      </div>
    </div>

    <!-- ── Footer — siempre al fondo ── -->
    <div style="display:flex;align-items:flex-end;justify-content:space-between;
      width:100%;border-top:1px solid ${RULE};padding-top:10px">

      <div>
        <div style="font-family:${TEXT};font-size:8px;letter-spacing:0.25em;font-weight:600;
          text-transform:uppercase;color:${MUTED};margin-bottom:3px">Fecha del sorteo</div>
        <div style="font-family:${TEXT};font-size:13px;font-weight:600;
          color:${INK}">${dateStr}</div>
      </div>

      <div style="text-align:right">
        <div style="width:140px;height:1px;background:${INK};margin-left:auto;margin-bottom:4px;margin-top:22px"></div>
        <div style="font-family:${TEXT};font-size:8px;letter-spacing:0.25em;font-weight:600;
          text-transform:uppercase;color:${MUTED}">Firma y sello</div>
      </div>

    </div>
  </div>
</body>
</html>`;
}

/**
 * Imprime el certificado (A4 apaisado) con el mismo mecanismo de iframe que los recibos.
 * Antes abría una ventana con `window.open` y se imprimía con un `<script>` inline: la CSP de
 * producción bloqueaba el script (el certificado se abría pero no imprimía) y en la app
 * instalada `window.open` abre una ventana suelta.
 */
export function printWinnerCertificate(
  winner: RaffleWinnerDto,
  raffleName: string,
  business: BusinessInfo,
): void {
  printDocument(buildWinnerCertificateHtml(winner, raffleName, business), {
    width:  '297mm',
    height: '210mm',
    // Las fuentes pueden llegar después de `load`: imprimir antes dejaría el certificado
    // con las de respaldo.
    beforePrint: printFontsReady,
  });
}
