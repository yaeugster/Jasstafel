// Schieber-Tafel: Anzeige, Leiste, Menü und Spielende.
import { frage, h, hinweis, kopf, mitVorzeichen, oeffneBlatt, schalter, taste } from './ui.js';
import { TRUMPF, leistenZeichen } from './symbole.js';
import { LEISTE_HOEHE, maleHintergrund, masse, zeichneTafel } from './tafel.js';
import { berechne, fuegeHinzu, fuegeInGangEin, rueckgaengig } from './regeln/schieber.js';
import { halbeTafel, weisZonen } from './strichbild.js';
import { punkteBlatt } from './blatt-punkte.js';
import { weisBlatt } from './blatt-weis.js';
import { verlaufBlatt } from './blatt-verlauf.js';
import { beschrifteteFelder, leseNamen, namensFelder } from './ansicht-neu.js';

export function zeigeTafel(app) {
  const { spiel, namen } = app, { ziel, weis, stoeck } = spiel.einstellungen;
  const stand = berechne(spiel), gang = stand.gaenge.at(-1), offen = gang && !gang.fertig ? gang : null;
  const m = masse(true);
  maleHintergrund(m);
  document.documentElement.style.setProperty('--mitte', `${m.y + m.h / 2}px`);

  const teams = stand.teams.map((t, i) => ({
    ...t, name: namen[i],
    gang: offen && {
      trumpf: offen.trumpf, faktor: offen.faktor,
      offen: offen.faktor === null ? offen.zeilen.reduce((summe, z) => summe + z.einfach[i], 0) : 0,
    },
  }));

  const haelfte = (i, y) => {
    const t = teams[i], { hunderter, fuenfziger, zwanziger, rest } = t.tafel;
    const gedreht = i === 1 && app.zustand.obenGedreht;
    const zonen = weis ? weisZonen(halbeTafel(m.w, m.h / 2)) : [];
    return h('div', {
      class: `haelfte${gedreht ? ' gedreht' : ''}`, style: `left:${m.x}px;top:${y}px;width:${m.w}px;height:${m.h / 2}px`,
    }, h('button', {
      type: 'button', class: 'flaeche',
      'aria-label': `${t.name}: ${t.total} Punkte, ${t.fehlt ? `noch ${t.fehlt} bis ${ziel}` : 'Ziel erreicht'}. `
        + `Striche: ${hunderter} Hunderter, ${fuenfziger} Fünfziger, ${zwanziger} Zwanziger, Rest ${mitVorzeichen(rest)}. `
        + `${t.gang?.offen ? `Offener Weis ${t.gang.offen}. ` : ''}Punkte eintragen`,
      onclick: () => {
        const { ergebnis } = berechne(app.spiel);
        if (ergebnis.beendet && ergebnis.gangFertig) pruefeEnde(app);
        else punkteBlatt(app, { team: i });
      },
    }), zonen.map((z) => h('button', {
      type: 'button', class: 'zone', 'aria-label': `${t.name}: Weis ${z.punkte} eintragen`,
      style: `left:${z.x - z.breite / 2}px;top:${z.y - z.hoehe / 2}px;width:${z.breite}px;height:${z.hoehe}px;transform:rotate(${z.grad}deg)`,
      onclick: () => weisAufTafel(app, i, z.punkte, gedreht),
    })));
  };
  const knopf = (zeichen, text, onclick, mehr = {}) => h('button', { type: 'button', onclick, ...mehr }, leistenZeichen(zeichen), text);

  document.getElementById('inhalt').replaceChildren(
    zeichneTafel(m, teams, app.zustand.obenGedreht),
    haelfte(1, m.y), haelfte(0, m.y + m.h / 2),
    h('nav', { class: 'leiste', 'aria-label': 'Tafel', style: `left:${m.x}px;top:${m.y + m.h + 2}px;width:${m.w}px;height:${LEISTE_HOEHE - 4}px` },
      knopf('zurueck', 'Zurück', () => zurueck(app), { disabled: spiel.eintraege.length === 0, 'aria-label': 'Letzten Eintrag zurücknehmen' }),
      (weis || stoeck) && knopf('weis', weis ? 'Weis' : 'Stöck', () => weisBlatt(app, { team: 0 })),
      knopf('verlauf', 'Verlauf', () => verlaufBlatt(app)),
      knopf('menue', 'Menü', () => menue(app))),
  );
}

/** Tipp auf eine Linie des Z: oben 100, schräg 50, unten 20. */
async function weisAufTafel(app, team, punkte, gedreht) {
  const { ergebnis } = berechne(app.spiel);
  if (!(ergebnis.beendet && ergebnis.gangFertig)) {
    if (!app.setze((s) => fuegeHinzu(s, { art: 'weis', team, punkte }))) return;
    const { faktor } = berechne(app.spiel).gaenge.at(-1);
    hinweis(`${app.namen[team]}: Weis ${punkte}${faktor === null ? ', offen bis zum Trumpf' : faktor > 1 ? ` ×${faktor} = ${punkte * faktor}` : ''}`, { gedreht });
  }
  await pruefeEnde(app);
}

/** Kurzer Satz zu einem Eintrag, ohne Faktor. */
export function beschreibe(e, namen) {
  switch (e.art) {
    case 'trumpf': return `Trumpf ${TRUMPF[e.trumpf].name}${e.faktor ? ` ×${e.faktor}` : ''}`;
    case 'weis': return `${namen[e.team]}: Weis ${e.punkte}`;
    case 'stoeck': return `${namen[e.team]}: Stöck`;
    case 'match': return `${namen[e.team]}: Match`;
    case 'zuerst': return `${namen[e.team]} war zuerst`;
    default: return `${namen[e.team]}: ${e.punkte} Punkte`;
  }
}

function zurueck(app) {
  const letzter = (s) => s.eintraege.reduce((a, b) => (b.id > a.id ? b : a));
  // Eine Antwort auf «Wer war zuerst?» gehört zum Eintrag davor und geht mit ihm zurück.
  let e;
  app.setze((s) => {
    do { e = letzter(s); s = rueckgaengig(s); } while (e.art === 'zuerst' && s.eintraege.length > 0);
    return { ...s, abgeschlossen: false };
  });
  hinweis(`Zurückgenommen: ${beschreibe(e, app.namen)}`);
}

/** Nach dem Öffnen der App eine angefangene Eingabe wieder zeigen. */
export function oeffneEntwurf(app) {
  if (app.zustand.entwurf && app.spiel) punkteBlatt(app, app.zustand.entwurf);
}

const SCHRITT = { stoeck: 'mit Stöck', weis: 'mit Weis', stich: 'mit Stich' };

/** Nach jedem Eintrag: offene Fragen stellen und das Ergebnis zeigen. */
export async function pruefeEnde(app) {
  const { namen } = app, { ziel } = app.spiel.einstellungen;
  let { ergebnis } = berechne(app.spiel);
  for (const [offen, gang, was, punkte] of [
    [ergebnis.frageBerg, ergebnis.bergpreisGang, 'berg', ziel / 2],
    [ergebnis.frageZiel, ergebnis.gang, 'ziel', ziel],
  ]) {
    if (!offen) continue;
    const team = await frage({
      titel: 'Wer war zuerst?',
      text: `Beide Teams haben im selben Gang ${punkte} Punkte erreicht${was === 'berg' ? ' (Bergpreis)' : ''}.`,
      knoepfe: [[namen[0], 0, 'haupt'], [namen[1], 1, 'haupt']],
    });
    if (team === undefined) return;
    app.setze((s) => fuegeInGangEin(s, gang, { art: 'zuerst', was, team }));
  }
  ({ ergebnis } = berechne(app.spiel));
  if (ergebnis.beendet && ergebnis.sieger !== null) await zeigeErgebnis(app, ergebnis);
}

async function zeigeErgebnis(app, erg) {
  const { namen, spiel } = app, { bergpreis, schneider, weis, stoeck } = spiel.einstellungen, { teams } = berechne(spiel);
  const wahl = await oeffneBlatt({ titel: 'Spielende' }, (blatt, schliesse) => {
    blatt.append(
      h('div', { class: 'resultat' },
        h('h2', {}, `${namen[erg.sieger]} gewinnt`),
        h('p', { class: 'stand' }, `${teams[0].total} : ${teams[1].total}`),
        h('p', {}, `${namen[0]} : ${namen[1]}`),
        h('p', { class: 'leise' }, `Ziel erreicht ${SCHRITT[erg.schritt]}`),
        bergpreis && erg.bergpreis !== null && h('p', {}, `Bergpreis: ${namen[erg.bergpreis]}`),
        schneider && h('p', {}, erg.schneider ? `Schneider: ${namen[1 - erg.sieger]} hat weniger als die Hälfte` : 'Kein Schneider'),
        !erg.gangFertig && h('p', { style: 'margin-top:10px' }, 'Der Gang ist noch nicht fertig. Stöck oder Weis können das Ergebnis noch ändern.'),
        erg.gaengeDanach > 0 && h('p', { style: 'margin-top:10px' }, `Danach sind noch ${erg.gaengeDanach} weitere Gänge eingetragen.`)),
      h('div', { class: 'stapel' },
        taste('Spiel abschliessen', () => schliesse('fertig'), 'haupt'),
        (weis || stoeck) && taste('Weis oder Stöck nachtragen', () => schliesse('nachtragen')),
        taste('Zurück zur Tafel', () => schliesse())));
  });
  if (wahl === 'fertig') schliesseAb(app);
  else if (wahl === 'nachtragen') weisBlatt(app, { team: 0 });
}

function schliesseAb(app) {
  app.aendere({
    spiele: app.zustand.spiele.map((s) => (s.id === app.zustand.aktiv ? { ...s, abgeschlossen: true } : s)),
    aktiv: null, entwurf: null,
  });
  app.zeige('start');
}

async function menue(app) {
  const felder = namensFelder(app.namen);
  const uebernehme = () => {
    const namen = leseNamen(felder);
    if (JSON.stringify(namen) !== JSON.stringify(app.namen)) {
      app.setze((s) => ({ ...s, einstellungen: { ...s.einstellungen, namen } }));
    }
  };
  const wahl = await oeffneBlatt({ titel: 'Menü' }, (blatt, schliesse) => {
    blatt.append(kopf('Menü', schliesse),
      beschrifteteFelder(felder),
      h('div', { style: 'margin:10px 4px 16px' },
        schalter('Obere Hälfte drehen', app.zustand.obenGedreht, (an) => {
          app.aendere({ obenGedreht: an });
          zeigeTafel(app);
        }, 'Ausschalten, wenn eine Person allein schreibt')),
      h('div', { class: 'stapel' },
        taste('Zur Startseite', () => schliesse('start')),
        taste('Spiel abschliessen', () => schliesse('fertig'))));
  });
  uebernehme();
  if (wahl === 'start') app.zeige('start');
  else if (wahl === 'fertig') {
    const { ergebnis } = berechne(app.spiel);
    const sicher = ergebnis.beendet || await frage({
      titel: 'Spiel abschliessen?', text: 'Das Ziel ist noch nicht erreicht. Das Spiel bleibt bei den früheren Spielen.',
      knoepfe: [['Abschliessen', true, 'haupt'], ['Weiterspielen', false]],
    });
    if (sicher) schliesseAb(app);
  }
}
