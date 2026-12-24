// Neues Schieber-Spiel einrichten.
import { h, schalter, taste } from './ui.js';
import { seite } from './seite.js';
import { TRUMPF, trumpfZeichen } from './symbole.js';
import { FAKTOR_MAX, TRUEMPFE, ZIEL_MAX, ZIEL_MIN, alleEinfach, faktorenVon } from './regeln/schieber.js';

const SCHNELLZIELE = [1000, 1500, 2500, 5000];

export function namensFelder(namen) {
  return [0, 1].map((i) => h('input', {
    type: 'text', maxlength: 20, value: namen[i], autocomplete: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done',
    onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); },
  }));
}
export const leseNamen = (felder) => felder.map((f, i) => f.value.trim() || `Team ${'AB'[i]}`);
export const beschrifteteFelder = (felder) => h('div', { class: 'stapel' },
  felder.map((f, i) => h('label', { class: 'feld' }, h('span', {}, i === 0 ? 'Unten' : 'Oben'), f)));

export function zeigeNeuesSpiel(app) {
  const letzte = app.zustand.letzte;
  const wahl = {
    ziel: 1000, weis: true, stoeck: true, bergpreis: false, schneider: false, namen: ['Team A', 'Team B'],
    ...letzte, faktoren: { ...alleEinfach(), ...letzte?.faktoren },
  };

  // Ziel
  const fehler = h('p', { class: 'fehler', role: 'alert' });
  const zielFeld = h('input', {
    type: 'text', inputmode: 'numeric', pattern: '[0-9]*', maxlength: 5, value: wahl.ziel, autocomplete: 'off', enterkeyhint: 'done',
    'aria-label': 'Zielpunkte', oninput: zeigeZiel, onkeydown: (e) => { if (e.key === 'Enter') e.target.blur(); },
  });
  const schnell = SCHNELLZIELE.map((z) => taste(String(z), () => { zielFeld.value = z; zeigeZiel(); }));
  function liesZiel() {
    const z = /^\d+$/.test(zielFeld.value.trim()) ? Number(zielFeld.value) : NaN;
    return z >= ZIEL_MIN && z <= ZIEL_MAX ? z : null;
  }
  function zeigeZiel() {
    schnell.forEach((t, i) => t.classList.toggle('gewaehlt', Number(zielFeld.value) === SCHNELLZIELE[i]));
    if (liesZiel() !== null) fehler.textContent = '';
  }

  // Faktoren: normalerweise einer pro Farbe, auf Wunsch mehrere (zum Beispiel Eichel ×2 und ×7)
  const listen = {};
  let mehrere = false;
  const zeilen = TRUEMPFE.map((t) => {
    const tasten = Array.from({ length: FAKTOR_MAX }, (_, i) => taste(`×${i + 1}`, () => tippeFaktor(t, i + 1), '', {
      'aria-label': `${TRUMPF[t].name} Faktor ${i + 1}`,
    }));
    return { t, tasten, el: h('div', { class: 'faktor-wahl' }, h('span', { class: 'trumpf-name' }, trumpfZeichen(t), TRUMPF[t].name), h('div', {}, tasten)) };
  });
  const mehrereSchalter = schalter('Mehrere Faktoren pro Farbe', false, (an) => {
    mehrere = an;
    if (!an) for (const t of TRUEMPFE) listen[t] = [listen[t][0]];
    zeigeFaktoren();
  }, 'Zum Beispiel Eichel ×2 und ×7: Beim Eintragen wählst du, was gilt.');
  function tippeFaktor(t, f) {
    if (!mehrere) listen[t] = [f];
    else if (!listen[t].includes(f)) listen[t] = [...listen[t], f].sort((x, y) => x - y);
    else if (listen[t].length > 1) listen[t] = listen[t].filter((x) => x !== f);
    zeigeFaktoren();
  }
  function zeigeFaktoren() {
    mehrereSchalter.setAttribute('aria-checked', String(mehrere));
    for (const { t, tasten } of zeilen) {
      tasten.forEach((el, i) => {
        const an = listen[t].includes(i + 1);
        el.classList.toggle('gewaehlt', an);
        el.setAttribute('aria-pressed', String(an));
      });
    }
  }
  function setzeFaktoren(faktoren) {
    for (const t of TRUEMPFE) listen[t] = faktorenVon({ faktoren }, t);
    mehrere = TRUEMPFE.some((t) => listen[t].length > 1);
    zeigeFaktoren();
  }
  const faktorenFertig = () => Object.fromEntries(TRUEMPFE.map((t) => [t, listen[t].length === 1 ? listen[t][0] : listen[t]]));

  const namen = namensFelder(wahl.namen);
  const an = (feld) => (wert) => { wahl[feld] = wert; };
  function start() {
    const ziel = liesZiel();
    if (ziel === null) {
      fehler.textContent = `Bitte eine Zahl von ${ZIEL_MIN} bis ${ZIEL_MAX} eingeben.`;
      zielFeld.focus();
      zielFeld.scrollIntoView({ block: 'center' });
      return;
    }
    app.starte({ ...wahl, faktoren: faktorenFertig(), ziel, namen: leseNamen(namen) });
  }

  seite(
    h('h1', {}, 'Neuer Schieber'),
    beschrifteteFelder(namen),
    h('h2', {}, 'Ziel'),
    h('label', { class: 'feld' }, zielFeld),
    fehler,
    h('div', { class: 'vier', style: 'margin-top:9px' }, schnell),
    h('h2', {}, 'Faktoren'),
    h('div', { class: 'zwei' },
      taste('Alles einfach', () => setzeFaktoren(alleEinfach())),
      taste('Wie letztes Mal', () => setzeFaktoren(letzte.faktoren), '', { disabled: !letzte })),
    h('div', { style: 'margin-top:8px' }, mehrereSchalter),
    zeilen.map((z) => z.el),
    h('h2', {}, 'Regeln'),
    schalter('Weis', wahl.weis, an('weis')),
    schalter('Stöck', wahl.stoeck, an('stoeck')),
    schalter('Bergpreis', wahl.bergpreis, an('bergpreis'), 'Wer hat zuerst die Hälfte des Ziels?'),
    schalter('Schneider', wahl.schneider, an('schneider'), 'Verlierer hat weniger als die Hälfte'),
    h('div', { class: 'stapel', style: 'margin-top:24px' },
      taste('Spiel starten', start, 'haupt breit'),
      taste('Abbrechen', () => app.zeige('start'), 'breit')),
  );
  zeigeZiel();
  setzeFaktoren(wahl.faktoren);
}
