// Verlauf: alle Gänge mit Zwischenstand; jeder Eintrag lässt sich ändern oder löschen.
import { frage, h, kopf, oeffneBlatt, taste } from './ui.js';
import { TRUMPF, zeichen } from './symbole.js';
import { berechne, loesche, schliesstAb } from './regeln/schieber.js';
import { punkteBlatt } from './blatt-punkte.js';
import { weisBlatt } from './blatt-weis.js';
import { beschreibe, pruefeEnde } from './ansicht-tafel.js';

export async function verlaufBlatt(app) {
  const { namen } = app;
  const gewaehlt = await oeffneBlatt({ titel: 'Verlauf' }, (blatt, schliesse) => {
    const { gaenge } = berechne(app.spiel);
    blatt.append(kopf('Verlauf', schliesse));
    if (gaenge.length === 0) {
      blatt.append(h('p', { class: 'leise', style: 'margin:4px 4px 16px' }, 'Noch nichts eingetragen. Tippe auf die Tafelhälfte eines Teams.'));
      return;
    }
    blatt.append(
      h('div', { class: 'gang titel', 'aria-hidden': 'true' }, h('span', {}), h('span', {}), h('span', {}, namen[0]), h('span', {}, namen[1])),
      gaenge.map((g, i) => {
        const wer = (t) => h('span', {}, h('b', {}, String(g.start[t] + g.punkte[t])), h('small', {}, `+${g.punkte[t]}`));
        const zusatz = g.zeilen.map((z) => z.eintrag).filter((e) => ['weis', 'stoeck', 'match'].includes(e.art))
          .map((e) => ({ weis: `Weis ${e.punkte}`, stoeck: 'Stöck', match: 'Match' })[e.art]);
        return h('button', {
          type: 'button', class: 'gang', onclick: () => schliesse(i),
          'aria-label': `Gang ${i + 1}${g.trumpf ? `, ${TRUMPF[g.trumpf].name}` : ''}, Faktor ${g.faktor ?? 'offen'}: ${namen[0]} plus ${g.punkte[0]}, ${namen[1]} plus ${g.punkte[1]}. ${zusatz.join(', ')}. Ändern`,
        },
        h('span', { class: 'nr' }, String(i + 1)),
        h('span', { class: 'art' }, g.trumpf && zeichen(g.trumpf), g.faktor === null ? 'offen' : g.faktor > 1 && `×${g.faktor}`,
          zusatz.length > 0 && h('small', {}, zusatz.join(', ')), !g.fertig && h('small', {}, 'läuft noch')),
        wer(0), wer(1));
      }).reduce((f, el) => (f.append(el), f), document.createDocumentFragment()),
      h('p', { class: 'leise', style: 'margin:12px 4px 2px' }, 'Tippe auf einen Gang, um ihn zu ändern.'));
  });
  if (gewaehlt !== undefined) await gangBlatt(app, gewaehlt);
}

async function gangBlatt(app, index) {
  const { namen } = app, einst = app.spiel.einstellungen, g = berechne(app.spiel).gaenge[index];
  const wahl = await oeffneBlatt({ titel: `Gang ${index + 1}` }, (blatt, schliesse) => {
    blatt.append(kopf(`Gang ${index + 1}${g.trumpf ? ` · ${TRUMPF[g.trumpf].name} ×${g.faktor}` : ''}`, schliesse),
      h('ul', { class: 'liste' }, g.zeilen.filter((z) => z.eintrag.art !== 'trumpf' || !g.fertig).map(({ eintrag: e }) => h('li', { class: 'zeile' },
        h('span', {}, beschreibe(e, namen)),
        e.art !== 'zuerst' && h('button', { type: 'button', class: 'klein', 'aria-label': `${beschreibe(e, namen)}: ändern`, onclick: () => schliesse(['aendern', e]) }, 'Ändern'),
        h('button', { type: 'button', class: 'klein', 'aria-label': `${beschreibe(e, namen)}: löschen`, onclick: () => schliesse(['loeschen', e]) }, 'Löschen')))),
      h('div', { class: 'stapel', style: 'margin-top:14px' },
        (einst.weis || einst.stoeck) && taste('Weis oder Stöck nachtragen', () => schliesse(['nachtragen'])),
        taste('Zurück zum Verlauf', () => schliesse(['zurueck']))));
  });
  if (!wahl) return;
  const [was, e] = wahl;
  if (was === 'nachtragen') await weisBlatt(app, { team: 0, gangIndex: g.fertig ? index : null });
  else if (was === 'aendern') {
    if (schliesstAb(e)) await punkteBlatt(app, { team: e.team, eintrag: e });
    else if (e.art === 'trumpf') await weisBlatt(app, { team: 0 });
    else await weisBlatt(app, { team: e.team, eintrag: e });
  } else if (was === 'loeschen') {
    const sicher = !schliesstAb(e) || await frage({
      titel: 'Ganzen Gang löschen?', text: 'Auch Weis und Stöck dieses Gangs werden gelöscht.',
      knoepfe: [['Gang löschen', true, 'haupt'], ['Behalten', false]],
    });
    if (sicher && app.setze((s) => loesche(s, e.id))) await pruefeEnde(app);
  }
  if (!document.querySelector('dialog[open]') && app.zustand.ansicht === 'tafel') await verlaufBlatt(app);
}
