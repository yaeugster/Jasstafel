// Striche auf der Z-Tafel. Reine Rechenregeln, keine Oberfläche.
//
// Bereits gezeichnete Striche bleiben stehen. Jeder neue Eintrag fügt nur Striche hinzu
// und passt den Rest an. Es gilt immer:
//   100 * hunderter + 50 * fuenfziger + 20 * zwanziger + rest = total

export const REST_MAX = 10;

export function leereTafel() {
  return { hunderter: 0, fuenfziger: 0, zwanziger: 0, rest: 0 };
}

export function tafelTotal(t) {
  return 100 * t.hunderter + 50 * t.fuenfziger + 20 * t.zwanziger + t.rest;
}

/** Neue Striche für einen Eintrag: wenigste Striche, dann kleinster Rest, dann positiver Rest. */
export function neueStriche(rest, punkte) {
  const p = rest + punkte;
  let beste = null;
  for (let fuenfziger = 0; fuenfziger <= 1; fuenfziger++) {
    for (let zwanziger = 0; zwanziger <= 4; zwanziger++) {
      const uebrig = p - 50 * fuenfziger - 20 * zwanziger;
      // Der Rest liegt zwischen -10 und +10, also kommt nur eine Anzahl Hunderter in Frage.
      const hunderter = Math.max(0, Math.round(uebrig / 100));
      const r = uebrig - 100 * hunderter;
      if (Math.abs(r) > REST_MAX) continue;
      const wahl = { hunderter, fuenfziger, zwanziger, rest: r };
      if (beste === null || istBesser(wahl, beste)) beste = wahl;
    }
  }
  return beste;
}

function istBesser(a, b) {
  const anzahl = (s) => s.hunderter + s.fuenfziger + s.zwanziger;
  if (anzahl(a) !== anzahl(b)) return anzahl(a) < anzahl(b);
  if (Math.abs(a.rest) !== Math.abs(b.rest)) return Math.abs(a.rest) < Math.abs(b.rest);
  return a.rest > b.rest;
}

/** Gibt die Tafel nach dem Eintrag zurück; die alte Tafel bleibt unverändert. */
export function schreibeAn(tafel, punkte) {
  const neu = neueStriche(tafel.rest, punkte);
  return {
    hunderter: tafel.hunderter + neu.hunderter,
    fuenfziger: tafel.fuenfziger + neu.fuenfziger,
    zwanziger: tafel.zwanziger + neu.zwanziger,
    rest: neu.rest,
  };
}
