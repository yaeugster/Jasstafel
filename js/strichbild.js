// Wo liegt welcher Strich? Reine Geometrie ohne Zeichnen, damit Tests sie prüfen können.
//
// Eine Tafelhälfte hat eigene Koordinaten, gesehen vom Team aus: x von links nach rechts,
// y = 0 ist die Tafelmitte, y wächst zum Rand hin, wo das Team sitzt.

const STEIGUNG = 0.72; // Höhe / Breite des Z auf der Referenztafel
const LUECKE = 0.15; // Abstand Mitte bis Z / Breite des Z, mindestens LUECKE_MIN
const LUECKE_MIN = 34; // Platz für eine zweite Reihe Hunderter
const BREITE_MAX = 0.88; // Anteil der Tafelbreite
const STRECKEN = 1.2; // Auf kurzen Bildschirmen darf das Z etwas breiter werden als auf dem Bild
const TEXT_HOEHE = 60; // Platz für Name, Total und «noch»
const RAND_UNTEN = 31; // Platz unter dem Z für eine zweite Reihe Zwanziger
const RAND = 8;

const HOEHE = 26; // Strichlänge bei Grösse 1
const GROESSTE = 1.2; // so gross werden Striche, wenn genug Platz ist
const REIHE = 4; // Luft zwischen zwei Reihen
const FUENFER = { anzahl: 5, breite: 31, schritt: 37, start: 5, abstand: 7 };
const PAAR = { anzahl: 2, breite: 8, schritt: 22, start: 0, abstand: 8 };

export function halbeTafel(w, h) {
  const platz = h - TEXT_HOEHE - RAND_UNTEN;
  const passt = Math.min(BREITE_MAX * w, platz / (STEIGUNG + LUECKE), (platz - LUECKE_MIN) / STEIGUNG);
  const zw = Math.min(BREITE_MAX * w, passt * STRECKEN), zh = passt * STEIGUNG;
  const luecke = Math.max(LUECKE_MIN, passt * LUECKE), uebrig = platz - zh - luecke;
  const links = (w - zw) / 2, oben = luecke + uebrig * 0.4;
  return {
    w, h, links, rechts: links + zw, oben, unten: oben + zh, textOben: h - TEXT_HOEHE,
    steigung: zh / zw, winkel: Math.atan(zh / zw),
  };
}

/**
 * Antippbare Streifen auf den drei Linien des Z: { punkte, x, y (Mitte), breite, hoehe, grad }.
 * Der schräge Streifen ist an den Enden gekürzt, damit er die waagrechten nicht überdeckt.
 */
export function weisZonen(g) {
  const hoehe = 44, x = (g.links + g.rechts) / 2, breite = g.rechts - g.links + 20;
  const laenge = Math.hypot(g.rechts - g.links, g.unten - g.oben);
  return [
    { punkte: 50, x, y: (g.oben + g.unten) / 2, breite: laenge - hoehe / Math.sin(g.winkel), hoehe, grad: (-g.winkel * 180) / Math.PI },
    { punkte: 100, x, y: g.oben, breite, hoehe, grad: 0 },
    { punkte: 20, x, y: g.unten, breite, hoehe, grad: 0 },
  ];
}

/** Sucht die grösste Strichgrösse; erst eine Reihe verkleinern, dann weitere Reihen dazu. */
function passeEin(gruppen, art, reihenBei, maxReihen) {
  const platz = (r, s) => Math.max(0, Math.floor((r.x1 - r.x0 - art.breite * s) / (art.schritt * s)) + 1);
  for (let n = 1; n <= maxReihen; n++) {
    const kleinste = n === maxReihen ? 0.3 : n === 1 ? 0.7 : 0.6;
    for (let s = n === 1 ? GROESSTE : 0.7; s >= kleinste - 1e-9; s -= 0.05) {
      const reihen = reihenBei(s).slice(0, n).map((r) => ({ ...r, platz: platz(r, s) }));
      if (reihen.reduce((summe, r) => summe + r.platz, 0) >= gruppen) return { s, reihen };
    }
  }
  throw new Error('Zu viele Striche für die Tafel.');
}

/**
 * Alle Striche einer Hälfte: { art: 'hunderter' | 'fuenfziger' | 'zwanziger', gruppe, x1, y1, x2, y2, s }.
 * Jeder Strich steht genau einmal in der Liste, auch der fünfte, der die anderen vier kreuzt.
 */
export function strichbild(g, tafel) {
  const striche = [], cos = Math.cos(g.winkel), sin = Math.sin(g.winkel);

  // Fünfziger: Paare quer zur Diagonale. t läuft vom unteren linken Ende nach oben rechts.
  const laenge = Math.hypot(g.rechts - g.links, g.unten - g.oben);
  const diagonal = (s) => [0, 1, -1].map((k) => {
    const versatz = k * (HOEHE * s + REIHE);
    const ende = ((HOEHE / 2) * GROESSTE + 3 + (Math.abs(versatz) + (HOEHE / 2) * s) * cos) / sin;
    return { versatz, x0: ende, x1: laenge - ende };
  });
  let bauch = HOEHE / 2; // halbe Breite des Strichbands um die Diagonale
  if (tafel.fuenfziger > 0) {
    const { s, reihen } = passeEin(Math.ceil(tafel.fuenfziger / 2), PAAR, diagonal, 3);
    bauch = Math.max(...reihen.map((r) => Math.abs(r.versatz))) + (HOEHE / 2) * s;
    verteile(tafel.fuenfziger, PAAR, s, reihen, (reihe, t, gruppe) => {
      const punkt = (quer) => [g.links + cos * t + sin * quer, g.unten - sin * t + cos * quer];
      const [x1, y1] = punkt(reihe.versatz - (HOEHE / 2) * s), [x2, y2] = punkt(reihe.versatz + (HOEHE / 2) * s);
      striche.push({ art: 'fuenfziger', gruppe, x1, y1, x2, y2, s });
    });
  }

  // Hunderter und Zwanziger: auf der Linie, dann aussen, dann im Innern des Z neben der Diagonale.
  // richtung zeigt vom Z weg: -1 nach oben (Hunderter), +1 nach unten (Zwanziger).
  const waagrecht = (linie, richtung) => (s) => {
    const d = HOEHE * s + REIHE;
    const innen = (n) => {
      const frei = (n * d + (HOEHE / 2) * s) / g.steigung + bauch / sin + 4;
      const y = linie - richtung * n * d;
      return richtung < 0 ? { y, x0: RAND, x1: g.rechts - frei } : { y, x0: g.links + frei, x1: g.w - RAND };
    };
    return [
      { y: linie, x0: g.links + 4, x1: g.rechts },
      { y: linie + richtung * d, x0: RAND, x1: g.w - RAND },
      innen(1), innen(2),
    ];
  };
  for (const [art, linie, richtung] of [['hunderter', g.oben, -1], ['zwanziger', g.unten, 1]]) {
    if (tafel[art] === 0) continue;
    const { s, reihen } = passeEin(Math.ceil(tafel[art] / 5), FUENFER, waagrecht(linie, richtung), 4);
    const halb = (HOEHE / 2) * s;
    verteile(tafel[art], FUENFER, s, reihen, (reihe, x, gruppe, k) => {
      const ort = k < 4
        ? { x1: x, y1: reihe.y - halb, x2: x, y2: reihe.y + halb }
        : { x1: x - 33 * s, y1: reihe.y + 9 * s, x2: x - 2 * s, y2: reihe.y - 9 * s };
      striche.push({ art, gruppe, ...ort, s });
    });
  }
  return striche;
}

function verteile(anzahl, art, s, reihen, setze) {
  let r = 0, inReihe = 0;
  for (let i = 0; i < anzahl; i++) {
    const k = i % art.anzahl, gruppe = Math.floor(i / art.anzahl);
    if (k === 0 && i > 0) inReihe++;
    while (inReihe >= reihen[r].platz) { r++; inReihe = 0; }
    setze(reihen[r], reihen[r].x0 + (art.start + inReihe * art.schritt + k * art.abstand) * s, gruppe, k);
  }
}
