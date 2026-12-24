// Regeln für den Schieber. Reine Rechenregeln, keine Oberfläche.
//
// Einzige Quelle der Wahrheit ist spiel.eintraege. Totale, Striche, Reste und Sieger werden
// mit berechne(spiel) immer neu daraus abgeleitet. Alle Funktionen geben ein neues Spiel
// zurück und verändern das alte nicht. Ein «Gang» ist eine Runde mit neun Stichen.
//
// Einträge (jeder hat eine fortlaufende id, team ist 0 oder 1):
//   { art: 'trumpf', trumpf, faktor? }          Trumpf schon vor dem Ende des Gangs gewählt
//   { art: 'weis',   team, punkte }
//   { art: 'stoeck', team }
//   { art: 'stich',  team, punkte, trumpf?, faktor? }   schliesst den Gang ab
//   { art: 'match',  team, trumpf?, faktor? }           schliesst den Gang ab
//   { art: 'zuerst', was: 'ziel' | 'berg', team }       Antwort auf «Wer war zuerst?»
// faktor steht da, wenn er für diesen einen Gang von Hand geändert wurde oder wenn die Farbe
// mehrere Faktoren hat und einer davon gewählt wurde.
//
// einstellungen.faktoren: je Trumpf eine Zahl oder eine Liste, z. B. { eichel: [2, 7], rosen: 1, … }

import { leereTafel, schreibeAn, tafelTotal } from './striche.js';

export const GANG_PUNKTE = 157;
export const MATCH_PUNKTE = 257;
export const STOECK_PUNKTE = 20;
export const WEIS_WERTE = [20, 50, 100, 150, 200, 250, 300];
export const TRUEMPFE = ['eichel', 'rosen', 'schilten', 'schellen', 'obenabe', 'undenufe'];
export const OHNE_STOECK = ['obenabe', 'undenufe'];
export const ZIEL_MIN = 100;
export const ZIEL_MAX = 10000;
export const FAKTOR_MAX = 7;

export function alleEinfach() {
  return Object.fromEntries(TRUEMPFE.map((t) => [t, 1]));
}

/** Alle Faktoren, die für einen Trumpf zur Wahl stehen. */
export const faktorenVon = (einstellungen, trumpf) => [einstellungen.faktoren[trumpf]].flat();

export function neuesSpiel(einstellungen = {}) {
  const spiel = {
    modus: 'schieber',
    einstellungen: {
      ziel: 1000,
      weis: true,
      stoeck: true,
      bergpreis: false,
      schneider: false,
      ...einstellungen,
      faktoren: { ...alleEinfach(), ...einstellungen.faktoren },
    },
    eintraege: [],
  };
  return geprueft(spiel);
}

// ---------- Verlauf ändern ----------

export function fuegeHinzu(spiel, eintrag) {
  const { ergebnis } = berechne(spiel);
  if (ergebnis.beendet && ergebnis.gangFertig) {
    throw new Error('Das Spiel ist schon fertig.');
  }
  return geprueft({ ...spiel, eintraege: [...spiel.eintraege, mitId(spiel, eintrag)] });
}

/** Trägt Weis, Stöck oder die Antwort «Wer war zuerst?» in einem früheren Gang nach. */
export function fuegeInGangEin(spiel, gangIndex, eintrag) {
  if (schliesstAb(eintrag)) throw new Error('Ein Gang hat nur ein Ergebnis.');
  const gang = teileInGaenge(spiel.eintraege)[gangIndex];
  if (!gang) throw new Error('Diesen Gang gibt es nicht.');
  const abschluss = gang.find(schliesstAb);
  if (!abschluss) return geprueft({ ...spiel, eintraege: [...spiel.eintraege, mitId(spiel, eintrag)] });
  const eintraege = [...spiel.eintraege];
  eintraege.splice(eintraege.indexOf(abschluss), 0, mitId(spiel, eintrag));
  return geprueft({ ...spiel, eintraege });
}

/** Nimmt den zuletzt gemachten Eintrag zurück, egal in welchem Gang er steht. */
export function rueckgaengig(spiel) {
  if (spiel.eintraege.length === 0) return spiel;
  const letzte = Math.max(...spiel.eintraege.map((e) => e.id));
  return geprueft({ ...spiel, eintraege: spiel.eintraege.filter((e) => e.id !== letzte) });
}

export function aendere(spiel, id, neu) {
  const alt = finde(spiel, id);
  if (schliesstAb(alt) !== schliesstAb(neu)) {
    throw new Error('Diese Art von Eintrag kann man nicht umwandeln.');
  }
  const eintraege = spiel.eintraege.map((e) => (e.id === id ? { ...neu, id } : e));
  return geprueft({ ...spiel, eintraege });
}

/**
 * Löscht einen Eintrag. Beim Ergebnis eines Gangs verschwindet der ganze Gang,
 * sonst würden dessen Weis und Stöck in den nächsten Gang rutschen.
 */
export function loesche(spiel, id) {
  const eintrag = finde(spiel, id);
  const weg = schliesstAb(eintrag)
    ? teileInGaenge(spiel.eintraege).find((g) => g.includes(eintrag))
    : [eintrag];
  return geprueft({ ...spiel, eintraege: spiel.eintraege.filter((e) => !weg.includes(e)) });
}

function finde(spiel, id) {
  const eintrag = spiel.eintraege.find((e) => e.id === id);
  if (!eintrag) throw new Error('Diesen Eintrag gibt es nicht.');
  return eintrag;
}

function mitId(spiel, eintrag) {
  return { ...eintrag, id: Math.max(0, ...spiel.eintraege.map((e) => e.id)) + 1 };
}

// ---------- Prüfen ----------

function geprueft(spiel) {
  const fehler = pruefe(spiel);
  if (fehler) throw new Error(fehler);
  return spiel;
}

const ganzeZahl = (x, min, max) => Number.isInteger(x) && x >= min && x <= max;

/** Gibt die erste Fehlermeldung zurück oder null, wenn alles stimmt. */
export function pruefe({ einstellungen, eintraege }) {
  if (!ganzeZahl(einstellungen.ziel, ZIEL_MIN, ZIEL_MAX)) {
    return `Das Ziel muss zwischen ${ZIEL_MIN} und ${ZIEL_MAX} liegen.`;
  }
  const listen = TRUEMPFE.map((t) => faktorenVon(einstellungen, t));
  if (!listen.every((l) => l.length > 0 && new Set(l).size === l.length && l.every((f) => ganzeZahl(f, 1, FAKTOR_MAX)))) {
    return `Jeder Faktor muss zwischen 1 und ${FAKTOR_MAX} liegen.`;
  }
  for (const e of eintraege) {
    const fehler = pruefeEintrag(e, einstellungen);
    if (fehler) return fehler;
  }
  for (const gang of teileInGaenge(eintraege)) {
    const { trumpf, faktor } = trumpfUndFaktor(gang, einstellungen);
    if (OHNE_STOECK.includes(trumpf) && gang.some((e) => e.art === 'stoeck')) {
      return 'Bei Obenabe und Undenufe gibt es keine Stöck.';
    }
    if (faktor === null && gang.some(schliesstAb)) {
      return trumpf ? 'Bitte zuerst den Faktor wählen.' : 'Bitte zuerst den Trumpf wählen.';
    }
  }
  return null;
}

function pruefeEintrag(e, einstellungen) {
  if (e.trumpf !== undefined && !TRUEMPFE.includes(e.trumpf)) return 'Diesen Trumpf gibt es nicht.';
  if (e.faktor !== undefined && !ganzeZahl(e.faktor, 1, FAKTOR_MAX)) {
    return `Der Faktor muss zwischen 1 und ${FAKTOR_MAX} liegen.`;
  }
  if (e.art !== 'trumpf' && e.team !== 0 && e.team !== 1) return 'Das Team fehlt.';
  switch (e.art) {
    case 'trumpf':
      return e.trumpf === undefined ? 'Der Trumpf fehlt.' : null;
    case 'weis':
      if (!einstellungen.weis) return 'Weis ist ausgeschaltet.';
      return WEIS_WERTE.includes(e.punkte) ? null : 'Diesen Weis gibt es nicht.';
    case 'stoeck':
      return einstellungen.stoeck ? null : 'Stöck ist ausgeschaltet.';
    case 'stich':
      return ganzeZahl(e.punkte, 0, GANG_PUNKTE)
        ? null
        : `Die Punkte müssen zwischen 0 und ${GANG_PUNKTE} liegen.`;
    case 'match':
      return null;
    case 'zuerst':
      return ['ziel', 'berg'].includes(e.was) ? null : 'Unbekannte Antwort.';
    default:
      return 'Unbekannter Eintrag.';
  }
}

// ---------- Berechnen ----------

export function schliesstAb(eintrag) {
  return eintrag.art === 'stich' || eintrag.art === 'match';
}

function teileInGaenge(eintraege) {
  const gaenge = [];
  let offen = null;
  for (const e of eintraege) {
    if (!offen) gaenge.push((offen = []));
    offen.push(e);
    if (schliesstAb(e)) offen = null;
  }
  return gaenge;
}

/** Trumpf muss nur gewählt werden, wenn nicht alle Faktoren 1 sind. */
export function trumpfNoetig(einstellungen) {
  return TRUEMPFE.some((t) => faktorenVon(einstellungen, t).some((f) => f !== 1));
}

/** Der zuletzt gewählte Trumpf gilt. faktor ist null, solange er noch nicht bekannt ist. */
function trumpfUndFaktor(gang, einstellungen) {
  let trumpf = null;
  let faktor = trumpfNoetig(einstellungen) ? null : 1;
  for (const e of gang) {
    if (e.trumpf !== undefined) {
      trumpf = e.trumpf;
      const alle = faktorenVon(einstellungen, trumpf);
      faktor = alle.length === 1 ? alle[0] : null;
    }
    if (e.faktor !== undefined) faktor = e.faktor;
  }
  return { trumpf, faktor };
}

/** Punkte eines Eintrags ohne Faktor, für [Team 0, Team 1]. */
function einfachePunkte(e) {
  const fuer = (eigene, andere = 0) => (e.team === 0 ? [eigene, andere] : [andere, eigene]);
  switch (e.art) {
    case 'weis': return fuer(e.punkte);
    case 'stoeck': return fuer(STOECK_PUNKTE);
    case 'stich': return fuer(e.punkte, GANG_PUNKTE - e.punkte);
    case 'match': return fuer(MATCH_PUNKTE);
    default: return [0, 0];
  }
}

/**
 * Leitet den ganzen Stand aus dem Verlauf ab:
 *   teams:    je Team { total, fehlt, tafel }
 *   gaenge:   je Gang { trumpf, faktor, fertig, start, punkte, zeilen }
 *             zeilen: je Eintrag { eintrag, einfach, punkte, totale, tafeln }
 *             punkte ist null, solange der Faktor unbekannt ist («offener» Weis)
 *   ergebnis: siehe ermittleErgebnis
 */
export function berechne(spiel) {
  const { einstellungen, eintraege } = spiel;
  let tafeln = [leereTafel(), leereTafel()];
  let totale = [0, 0];

  const gaenge = teileInGaenge(eintraege).map((gang) => {
    const { trumpf, faktor } = trumpfUndFaktor(gang, einstellungen);
    const start = totale;
    const zeilen = gang.map((eintrag) => {
      const einfach = einfachePunkte(eintrag);
      const punkte = faktor === null ? null : einfach.map((p) => p * faktor);
      if (punkte) {
        totale = totale.map((t, i) => t + punkte[i]);
        tafeln = tafeln.map((t, i) => schreibeAn(t, punkte[i]));
      }
      return { eintrag, einfach, punkte, totale, tafeln };
    });
    return {
      trumpf, faktor, start, zeilen,
      fertig: gang.some(schliesstAb),
      punkte: totale.map((t, i) => t - start[i]),
    };
  });

  return {
    teams: tafeln.map((tafel) => {
      const total = tafelTotal(tafel);
      return { total, fehlt: Math.max(0, einstellungen.ziel - total), tafel };
    }),
    gaenge,
    ergebnis: ermittleErgebnis(gaenge, totale, einstellungen),
  };
}

/**
 * Wer erreicht die Schwelle zuerst? In jedem Gang zählt die Reihenfolge Stöck, Weis, Stich.
 * Schaffen es beide im selben Schritt, entscheidet die Antwort auf «Wer war zuerst?».
 */
function ersterUeber(schwelle, was, gaenge) {
  const schritte = [['stoeck'], ['weis'], ['stich', 'match']];
  for (const [gangIndex, gang] of gaenge.entries()) {
    let stand = gang.start;
    for (const arten of schritte) {
      for (const { eintrag, punkte } of gang.zeilen) {
        if (punkte && arten.includes(eintrag.art)) stand = stand.map((s, i) => s + punkte[i]);
      }
      const geschafft = [0, 1].filter((i) => stand[i] >= schwelle);
      if (geschafft.length === 0) continue;
      const antwort = gang.zeilen.map((z) => z.eintrag).findLast((e) => e.art === 'zuerst' && e.was === was);
      return {
        gang: gangIndex,
        schritt: arten[0],
        team: geschafft.length === 1 ? geschafft[0] : antwort?.team ?? null,
        frage: geschafft.length === 2 && !antwort,
      };
    }
  }
  return null;
}

/**
 * beendet:    ein Team hat das Ziel erreicht
 * sieger:     0, 1 oder null (null auch, solange «Wer war zuerst?» offen ist)
 * gangFertig: false, wenn im entscheidenden Gang noch Stöck, Weis oder Stich fehlen können
 * frageZiel / frageBerg: die App muss fragen, wer zuerst war
 * gaengeDanach: Anzahl Gänge nach dem Ende (möglich, wenn früher etwas geändert wurde)
 */
function ermittleErgebnis(gaenge, totale, { ziel, bergpreis, schneider }) {
  const sieg = ersterUeber(ziel, 'ziel', gaenge);
  const berg = bergpreis ? ersterUeber(ziel / 2, 'berg', gaenge) : null;
  const sieger = sieg?.team ?? null;
  return {
    beendet: sieg !== null,
    sieger,
    schritt: sieg?.schritt ?? null,
    gang: sieg?.gang ?? null,
    gangFertig: sieg ? gaenge[sieg.gang].fertig : false,
    gaengeDanach: sieg ? gaenge.length - 1 - sieg.gang : 0,
    frageZiel: sieg?.frage ?? false,
    bergpreis: berg?.team ?? null,
    bergpreisGang: berg?.gang ?? null,
    frageBerg: berg?.frage ?? false,
    schneider: schneider && sieger !== null && totale[1 - sieger] < ziel / 2,
  };
}
