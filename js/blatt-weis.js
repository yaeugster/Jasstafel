// Weis und Stöck eintragen, nachtragen oder ändern; dazu den Trumpf vor dem Ende des Gangs wählen.
import { h, kopf, oeffneBlatt, taste } from './ui.js';
import { trumpfTasten } from './trumpf-tasten.js';
import {
  OHNE_STOECK, STOECK_PUNKTE, WEIS_WERTE, aendere, berechne, fuegeHinzu, fuegeInGangEin, loesche, trumpfNoetig,
} from './regeln/schieber.js';
import { pruefeEnde } from './ansicht-tafel.js';

/**
 * gangIndex: nachtragen in diesem Gang; ohne Angabe gilt der laufende Gang.
 * eintrag: vorhandener Weis oder Stöck, der geändert wird.
 */
export async function weisBlatt(app, { team, gangIndex = null, eintrag = null, gedreht = false, imZahlenfeld = false }) {
  const { namen } = app, einst = app.spiel.einstellungen;
  const vorher = app.spiel;
  const { ergebnis } = berechne(app.spiel);
  // Nach dem Spielende gehört ein Nachtrag in den entscheidenden Gang.
  if (gangIndex === null && ergebnis.beendet && ergebnis.gangFertig) gangIndex = ergebnis.gang;
  let wer = eintrag?.team ?? team;

  const titel = eintrag ? 'Weis ändern' : gangIndex !== null ? `Nachtragen in Gang ${gangIndex + 1}` : 'Weis und Stöck';
  await oeffneBlatt({ titel, gedreht }, (blatt, schliesse) => {
    const trage = (neu) => {
      const e = { ...neu, team: wer };
      if (eintrag) {
        if (app.setze((s) => aendere(s, eintrag.id, e))) schliesse();
      } else if (app.setze((s) => (gangIndex === null ? fuegeHinzu(s, e) : fuegeInGangEin(s, gangIndex, e)))) zeichne();
    };

    function zeichne() {
      const { gaenge } = berechne(app.spiel);
      const gang = gangIndex !== null ? gaenge[gangIndex]
        : eintrag ? gaenge.find((g) => g.zeilen.some((z) => z.eintrag.id === eintrag.id))
          : gaenge.at(-1)?.fertig === false ? gaenge.at(-1) : null;
      const laufend = gangIndex === null && !eintrag;
      const liste = gang?.zeilen.filter((z) => ['weis', 'stoeck'].includes(z.eintrag.art)) ?? [];
      const ohneStoeck = OHNE_STOECK.includes(gang?.trumpf);

      blatt.replaceChildren(h('div', {},
        kopf(titel, schliesse),
        h('div', { class: 'zwei', role: 'group', 'aria-label': 'Team' }, [0, 1].map((i) =>
          taste(namen[i], () => { wer = i; zeichne(); }, i === wer ? 'gewaehlt' : '', { 'aria-pressed': String(i === wer) }))),
        h('div', { class: 'vier', style: 'margin-top:10px' },
          einst.weis && WEIS_WERTE.map((w) => taste(String(w), () => trage({ art: 'weis', punkte: w }), '', { 'aria-label': `Weis ${w}` })),
          einst.stoeck && taste('Stöck', () => trage({ art: 'stoeck' }), 'haupt', { disabled: ohneStoeck, 'aria-label': 'Stöck 20' })),
        laufend && einst.weis && h('p', { class: 'leise', style: 'margin:9px 4px 0' }, 'Schneller: auf der Tafel die Linie antippen. Oben 100, schräg 50, unten 20.'),
        laufend && trumpfNoetig(einst) && [
          h('p', { class: 'tipp' }, gang?.trumpf ? 'Trumpf' : 'Trumpf wählen, damit der Weis zählt'),
          trumpfTasten(einst, {
            aktiv: gang, gesperrt: (t) => OHNE_STOECK.includes(t) && liste.some((z) => z.eintrag.art === 'stoeck'),
            waehle: (t, f) => {
              if (app.setze((s) => fuegeHinzu(s, { art: 'trumpf', trumpf: t, ...(f && { faktor: f }) }))) zeichne();
            },
          }),
        ],
        !eintrag && liste.length > 0 && h('ul', { class: 'liste' }, liste.map(({ eintrag: e, punkte }) => {
          const wert = e.art === 'stoeck' ? STOECK_PUNKTE : e.punkte;
          return h('li', { class: 'zeile' },
            h('span', {}, `${namen[e.team]}: ${e.art === 'stoeck' ? 'Stöck' : 'Weis'} ${wert}`,
              h('span', { class: 'leise' }, punkte === null ? ' · offen' : gang.faktor > 1 ? ` ×${gang.faktor} = ${punkte[e.team]}` : '')),
            h('button', {
              type: 'button', class: 'klein', 'aria-label': `${e.art === 'stoeck' ? 'Stöck' : `Weis ${wert}`} von ${namen[e.team]} löschen`,
              onclick: () => { if (app.setze((s) => loesche(s, e.id))) zeichne(); },
            }, 'Löschen'));
        })),
        !eintrag && taste('Fertig', () => schliesse(), 'breit haupt', { style: 'margin-top:12px' }),
      ));
    }
    zeichne();
  });
  if (!imZahlenfeld && app.spiel !== vorher) await pruefeEnde(app);
}
