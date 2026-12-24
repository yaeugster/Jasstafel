// Alles, was auf dem Gerät gespeichert wird. Gespeichert werden nur Einstellungen und Verlauf,
// nie Totale oder Striche.
import { pruefe } from './regeln/schieber.js';

const SCHLUESSEL = 'jasstafel';
const VERSION = 1;

export function leererZustand() {
  return {
    version: VERSION,
    spiele: [], // neuestes zuerst: { id, begonnen, abgeschlossen, modus, einstellungen, eintraege }
    aktiv: null, // id des laufenden Spiels
    ansicht: 'start',
    entwurf: null, // angefangene Eingabe im Zahlenfeld
    letzte: null, // Einstellungen des letzten Spiels
    obenGedreht: true,
  };
}

/** Gibt { zustand, beschaedigt } zurück. Unlesbare Daten werden beiseitegelegt, nicht gelöscht. */
export function lade(ablage = localStorage) {
  const text = ablage.getItem(SCHLUESSEL);
  if (text === null) return { zustand: leererZustand(), beschaedigt: false };
  try {
    return { zustand: { ...leererZustand(), ...JSON.parse(text) }, beschaedigt: false };
  } catch {
    ablage.setItem(`${SCHLUESSEL}-beschaedigt`, text);
    return { zustand: leererZustand(), beschaedigt: true };
  }
}

export function sichere(zustand, ablage = localStorage) {
  ablage.setItem(SCHLUESSEL, JSON.stringify(zustand));
}

export function alsSicherung(zustand) {
  return JSON.stringify({ app: 'jasstafel', version: VERSION, spiele: zustand.spiele, letzte: zustand.letzte });
}

/** Ergänzt fehlende Spiele aus einer Sicherungsdatei; vorhandene bleiben unverändert. */
export function ausSicherung(zustand, text) {
  let daten;
  try { daten = JSON.parse(text); } catch { throw new Error('Diese Datei ist keine Sicherung der Jasstafel.'); }
  if (daten?.app !== 'jasstafel' || !Array.isArray(daten.spiele)) {
    throw new Error('Diese Datei ist keine Sicherung der Jasstafel.');
  }
  if (daten.version > VERSION) throw new Error('Die Sicherung stammt aus einer neueren Version der App.');
  if (!daten.spiele.every(istSpiel)) throw new Error('Die Sicherung ist beschädigt.');
  const bekannt = new Set(zustand.spiele.map((s) => s.id));
  const neue = daten.spiele.filter((s) => !bekannt.has(s.id));
  const spiele = [...zustand.spiele, ...neue].sort((a, b) => b.begonnen.localeCompare(a.begonnen));
  return { zustand: { ...zustand, spiele, letzte: zustand.letzte ?? daten.letzte ?? null }, anzahl: neue.length };
}

function istSpiel(s) {
  try {
    const ids = s.eintraege.map((e) => e.id);
    return typeof s.id === 'string' && !Number.isNaN(Date.parse(s.begonnen)) && s.modus === 'schieber'
      && s.einstellungen.namen.length === 2 && s.einstellungen.namen.every((n) => typeof n === 'string')
      && ids.every(Number.isInteger) && new Set(ids).size === ids.length
      && pruefe(s) === null;
  } catch {
    return false;
  }
}
