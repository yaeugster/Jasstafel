// Startseite: weiterspielen, neues Spiel, frühere Spiele, Sicherung.
import { h, frage, hinweis, taste } from './ui.js';
import { seite } from './seite.js';
import { berechne } from './regeln/schieber.js';
import { gespeicherteFassung, ladeNeueFassung, neueFassungBereit } from './offline.js';
import { alsSicherung, ausSicherung } from './speicher.js';

const datum = (s) => new Date(s.begonnen).toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' });

function karte(app, s) {
  const { teams, ergebnis } = berechne(s), { namen, ziel } = s.einstellungen;
  const stand = ergebnis.sieger !== null ? `${namen[ergebnis.sieger]} gewinnt` : 'Nicht fertig gespielt';
  return h('button', { type: 'button', class: 'karte', onclick: () => waehle(app, s) },
    namen.map((n, i) => h('b', {}, h('span', {}, n), h('span', {}, String(teams[i].total)))),
    h('span', { class: 'leise' }, `${stand} · Ziel ${ziel} · ${datum(s)}`));
}

async function waehle(app, s) {
  if (s.id === app.zustand.aktiv) return app.zeige('tafel');
  const wahl = await frage({
    titel: s.einstellungen.namen.join(' gegen '), text: `Schieber vom ${datum(s)}`,
    knoepfe: [['Tafel öffnen', 'auf', 'haupt'], ['Spiel löschen', 'weg']],
  });
  if (wahl === 'auf') {
    // Ein nicht fertig gespieltes Spiel wird wieder zum laufenden Spiel.
    const offen = !berechne(s).ergebnis.beendet;
    app.aendere({
      aktiv: s.id, entwurf: null,
      spiele: app.zustand.spiele.map((x) => (x.id === s.id && offen ? { ...x, abgeschlossen: false } : x)),
    });
    app.zeige('tafel');
  } else if (wahl === 'weg') {
    const sicher = await frage({
      titel: 'Spiel wirklich löschen?', text: 'Das kann man nicht rückgängig machen.',
      knoepfe: [['Löschen', true, 'haupt'], ['Behalten', false]],
    });
    if (sicher) {
      app.aendere({ spiele: app.zustand.spiele.filter((x) => x.id !== s.id) });
      app.zeichne();
    }
  }
}

async function speichereSicherung(app) {
  const name = `Jasstafel-Sicherung-${new Date().toISOString().slice(0, 10)}.json`;
  const datei = new File([alsSicherung(app.zustand)], name, { type: 'application/json' });
  if (navigator.maxTouchPoints > 0 && navigator.canShare?.({ files: [datei] })) {
    try {
      await navigator.share({ files: [datei] });
    } catch (e) {
      if (e.name !== 'AbortError') hinweis('Die Sicherung konnte nicht gespeichert werden.');
    }
    return;
  }
  const url = URL.createObjectURL(datei);
  h('a', { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function ladeSicherung(app) {
  const feld = h('input', {
    type: 'file', accept: '.json,application/json',
    onchange: async () => {
      if (!feld.files[0]) return;
      try {
        const { zustand, anzahl } = ausSicherung(app.zustand, await feld.files[0].text());
        app.aendere(zustand);
        app.zeichne();
        hinweis(anzahl === 0 ? 'Alle Spiele sind schon da.' : anzahl === 1 ? '1 Spiel ergänzt' : `${anzahl} Spiele ergänzt`);
      } catch (e) { hinweis(e.message, { lang: true }); }
    },
  });
  feld.click();
}

export function zeigeStart(app) {
  const laufend = app.spiel && !app.spiel.abgeschlossen ? app.spiel : null;
  const andere = app.zustand.spiele.filter((s) => s !== laufend);
  const fassung = h('p', { class: 'leise', style: 'margin-top:26px' });
  gespeicherteFassung().then((f) => {
    fassung.textContent = f ? `Läuft auch ohne Internet. Fassung ${f}` : '';
  });
  seite(
    h('h1', {}, 'Jasstafel'),
    neueFassungBereit() && h('div', { class: 'stapel', style: 'margin-bottom:12px' },
      h('p', {}, 'Eine neue Fassung ist bereit. Deine Spiele bleiben erhalten.'),
      taste('Neue Fassung laden', ladeNeueFassung, 'breit')),
    h('div', { class: 'stapel' },
      laufend && [taste('Weiterspielen', () => app.zeige('tafel'), 'haupt breit'), karte(app, laufend)],
      taste('Neuer Schieber', () => app.zeige('neu'), laufend ? 'breit' : 'haupt breit')),
    andere.length > 0 && [h('h2', {}, 'Frühere Spiele'), h('div', { class: 'stapel' }, andere.map((s) => karte(app, s)))],
    h('h2', {}, 'Sicherung'),
    h('p', { class: 'leise', style: 'margin-bottom:10px' }, 'Alle Spiele liegen nur auf diesem Gerät. Eine Sicherung ist eine Datei, die du aufbewahren kannst.'),
    h('div', { class: 'zwei' },
      taste('Speichern', () => speichereSicherung(app), '', { disabled: app.zustand.spiele.length === 0 }),
      taste('Laden', () => ladeSicherung(app))),
    fassung,
  );
}
