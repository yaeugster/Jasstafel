// Eigene, einfache Zeichen, je etwa 24 × 24 mit der Mitte im Nullpunkt.
import { h } from './ui.js';

const FORMEN = {
  schaufel: ['M0 -11C3 -5 10 -2 10 4a5 5 0 0 1 -8.5 3.2L3 11H-3L-1.5 7.2A5 5 0 0 1 -10 4C-10 -2 -3 -5 0 -11Z'],
  kreuz: ['M-4.9 -5.5a4.9 4.9 0 1 1 9.8 0a4.9 4.9 0 1 1 -9.8 0', 'M-10.4 2a4.9 4.9 0 1 1 9.8 0a4.9 4.9 0 1 1 -9.8 0', 'M.6 2a4.9 4.9 0 1 1 9.8 0a4.9 4.9 0 1 1 -9.8 0', 'M-1.4 -1H1.4L3 11H-3Z'],
  ecken: ['M0 -11L8 0L0 11L-8 0Z'],
  herz: ['M0 10C-4 5 -10 2 -10 -4A5 5 0 0 1 0 -6A5 5 0 0 1 10 -4C10 2 4 5 0 10Z'],
  eichel: ['M-6 1V-3C-6 -8 -2 -9 0 -11.5C2 -9 6 -8 6 -3V1Z', 'M-7.5 3H7.5C7.5 8 4 10.5 0 10.5S-7.5 8 -7.5 3Z'],
  rosen: [...[0, 72, 144, 216, 288].map((a) => {
    const w = (a * Math.PI) / 180, x = Math.sin(w) * 6.8, y = -Math.cos(w) * 6.8;
    return `M${x - 3.9} ${y}a3.9 3.9 0 1 1 7.8 0a3.9 3.9 0 1 1 -7.8 0`;
  }), 'M-2 0a2 2 0 1 1 4 0a2 2 0 1 1 -4 0'],
  schilten: ['M-8.5 -10H8.5V0C8.5 6 4 9 0 11C-4 9 -8.5 6 -8.5 0ZM-1.5 -7.5V-2.5H-6V0H-1.5V7H1.5V0H6V-2.5H1.5V-7.5Z'],
  schellen: ['M0 -8A9 9 0 1 1 -.01 -8ZM-7 0V2.2H7V0ZM-1.5 4.5V8H1.5V4.5Z', 'M-2.3 -9.6a2.3 2.3 0 1 1 4.6 0a2.3 2.3 0 1 1 -4.6 0'],
  obenabe: ['M0 -9V9M-7 2L0 9L7 2'],
  undenufe: ['M0 9V-9M-7 -2L0 -9L7 -2'],
};

export const TRUMPF = {
  eichel: { name: 'Eichel', franz: 'schaufel', franzName: 'Schaufel' },
  rosen: { name: 'Rosen', franz: 'kreuz', franzName: 'Kreuz' },
  schilten: { name: 'Schilten', franz: 'ecken', franzName: 'Ecken' },
  schellen: { name: 'Schellen', franz: 'herz', franzName: 'Herz' },
  obenabe: { name: 'Obenabe' },
  undenufe: { name: 'Undenufe' },
};

const istPfeil = (n) => n === 'obenabe' || n === 'undenufe';
const pfade = (n) => FORMEN[n].map((d) => h('path', { d, 'fill-rule': 'evenodd' }));

export const zeichen = (n) =>
  h('svg', { class: `zeichen${istPfeil(n) ? ' strich' : ''}`, viewBox: '-13 -13 26 26', 'aria-hidden': 'true' }, pfade(n));

/** Dasselbe Zeichen als Teil einer grösseren SVG-Zeichnung. */
export const zeichenIn = (n, x, y, farbe) => h('g', istPfeil(n)
  ? { transform: `translate(${x} ${y})`, fill: 'none', stroke: farbe, 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }
  : { transform: `translate(${x} ${y})`, fill: farbe }, pfade(n));

/** Deutschschweizer Zeichen und daneben das französische. */
export const trumpfZeichen = (t) => [zeichen(t), TRUMPF[t].franz && zeichen(TRUMPF[t].franz)];

export const trumpfAnsage = (t) => (TRUMPF[t].franzName ? `${TRUMPF[t].name}, ${TRUMPF[t].franzName}` : TRUMPF[t].name);

const LEISTE = {
  zurueck: 'M4 10H15a5 5 0 0 1 0 10H9M4 10l5 -5M4 10l5 5',
  weis: 'M12 4V20M4 12H20',
  verlauf: 'M4 6H20M4 12H20M4 18H20',
  menue: 'M4 12h1M11.500 12h1M19 12h1',
};
export const leistenZeichen = (n) => h('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: LEISTE[n] }));
