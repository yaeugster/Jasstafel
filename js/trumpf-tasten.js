// Tasten für die Trumpfwahl. Hat eine Farbe mehrere Faktoren, bekommt jeder seine eigene Taste,
// zum Beispiel «Eichel ×2» und «Eichel ×7».
import { h } from './ui.js';
import { TRUMPF, trumpfAnsage, trumpfZeichen } from './symbole.js';
import { TRUEMPFE, faktorenVon } from './regeln/schieber.js';

/**
 * aktiv: { trumpf, faktor } der jetzigen Wahl. nurFaktor: Faktor, der diesen Gang für alle gilt.
 * waehle(trumpf, faktor): faktor ist nur gesetzt, wenn die Farbe mehrere Faktoren hat.
 */
export function trumpfTasten(einst, { aktiv, nurFaktor = null, gesperrt = () => false, zusatz = '', waehle }) {
  const tasten = TRUEMPFE.flatMap((t) => {
    const alle = faktorenVon(einst, t);
    if (nurFaktor !== null || alle.length === 1) return [{ t, mal: nurFaktor ?? alle[0], faktor: null }];
    return alle.map((f) => ({ t, mal: f, faktor: f }));
  });
  const enge = tasten.length > 8 ? ' schmal niedrig' : tasten.length > 6 ? ' schmal' : '';
  return h('div', { class: `truempfe${enge}` }, tasten.map(({ t, mal, faktor }) => {
    const an = t === aktiv?.trumpf && (faktor === null || faktor === aktiv.faktor);
    return h('button', {
      type: 'button', class: `trumpf ${an ? 'gewaehlt' : ''}`, disabled: gesperrt(t), 'aria-pressed': String(an),
      'aria-label': `${trumpfAnsage(t)}, Faktor ${mal}${zusatz}`, onclick: () => waehle(t, faktor),
    }, h('span', { class: 'oben' }, trumpfZeichen(t), h('b', {}, `×${mal}`)), TRUMPF[t].name);
  }));
}
