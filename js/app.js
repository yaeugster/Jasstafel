// Einstieg: hält den Zustand, speichert jede Änderung sofort und wechselt zwischen den Ansichten.
import { lade, sichere } from './speicher.js';
import { neuesSpiel } from './regeln/schieber.js';
import { hinweis } from './ui.js';
import { starteOffline } from './offline.js';
import { zeigeStart } from './ansicht-start.js';
import { zeigeNeuesSpiel } from './ansicht-neu.js';
import { zeigeTafel, oeffneEntwurf } from './ansicht-tafel.js';

const geladen = lade();

export const app = {
  zustand: geladen.zustand,

  get spiel() { return this.zustand.spiele.find((s) => s.id === this.zustand.aktiv) ?? null; },
  get namen() { return this.spiel.einstellungen.namen; },

  aendere(teil) {
    this.zustand = { ...this.zustand, ...teil };
    try {
      sichere(this.zustand);
    } catch {
      hinweis('Achtung: Der Stand konnte nicht gespeichert werden.', { lang: true });
    }
  },

  /** Ersetzt das laufende Spiel. spiel kann auch eine Funktion sein, die einen Fehler werfen darf. */
  setze(spiel, mehr = {}) {
    let neu = spiel;
    if (typeof spiel === 'function') {
      try { neu = spiel(this.spiel); } catch (e) { hinweis(e.message); return false; }
    }
    this.aendere({ spiele: this.zustand.spiele.map((s) => (s.id === neu.id ? neu : s)), ...mehr });
    if (this.zustand.ansicht === 'tafel') zeigeTafel(this);
    return true;
  },

  starte(einstellungen) {
    const spiel = {
      ...neuesSpiel(einstellungen),
      id: crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
      begonnen: new Date().toISOString(),
      abgeschlossen: false,
    };
    this.aendere({ spiele: [spiel, ...this.zustand.spiele], aktiv: spiel.id, letzte: einstellungen, entwurf: null });
    this.zeige('tafel');
    // Das Gerät bitten, die Daten nicht automatisch zu löschen
    navigator.storage?.persist?.().catch(() => {});
  },

  zeige(ansicht) {
    if (ansicht === 'tafel' && !this.spiel) ansicht = 'start';
    if (this.zustand.ansicht !== ansicht) this.aendere({ ansicht });
    document.getElementById('hinweis').classList.remove('da');
    this.zeichne();
    haltWach();
  },

  zeichne() {
    ({ start: zeigeStart, neu: zeigeNeuesSpiel, tafel: zeigeTafel })[this.zustand.ansicht](this);
  },
};

// Bildschirm bleibt an, solange die Tafel offen ist; nach jeder Rückkehr neu anfordern.
let wach = null;
async function haltWach() {
  const noetig = app.zustand.ansicht === 'tafel' && document.visibilityState === 'visible';
  try {
    if (noetig && (!wach || wach.released)) {
      wach = null;
      wach = await navigator.wakeLock?.request('screen') ?? null;
    } else if (!noetig && wach) {
      await wach.release();
      wach = null;
    }
  } catch { wach = null; /* z. B. im Stromsparmodus nicht erlaubt; die App läuft trotzdem */ }
}
document.addEventListener('visibilitychange', haltWach);
document.addEventListener('pointerup', () => { if (!wach || wach.released) haltWach(); });

// Kein Zoomen mit zwei Fingern
for (const art of ['gesturestart', 'gesturechange']) document.addEventListener(art, (e) => e.preventDefault());

// Beim Eintippen auf der Einrichtungsseite nicht neu zeichnen (die Tastatur ändert die Höhe).
let breite = 0;
new ResizeObserver(([e]) => {
  if (app.zustand.ansicht !== 'tafel' && e.contentRect.width === breite) return;
  breite = e.contentRect.width;
  app.zeichne();
}).observe(document.getElementById('app'));

// Ein Neustart mitten beim Einrichten führt zur Startseite, mitten im Spiel zurück zur Tafel.
app.zeige(app.zustand.ansicht === 'tafel' ? 'tafel' : 'start');
if (geladen.beschaedigt) hinweis('Der gespeicherte Stand war nicht lesbar. Bitte lade eine Sicherung.', { lang: true });
if (app.zustand.ansicht === 'tafel') oeffneEntwurf(app);

starteOffline((neu) => {
  if (app.zustand.ansicht === 'start') app.zeichne();
  else if (neu && !document.querySelector('dialog[open]')) hinweis('Neue Fassung bereit: auf der Startseite laden', { lang: true });
});