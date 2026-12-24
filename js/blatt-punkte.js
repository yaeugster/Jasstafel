// Zahlenfeld für die Punkte eines Gangs: neu eintragen oder einen früheren Gang ändern.
import { frage, h, hinweis, kopf, oeffneBlatt, taste } from './ui.js';
import { TRUMPF } from './symbole.js';
import { trumpfTasten } from './trumpf-tasten.js';
import {
  GANG_PUNKTE, MATCH_PUNKTE, OHNE_STOECK, aendere, berechne, faktorenVon, fuegeHinzu, trumpfNoetig,
} from './regeln/schieber.js';
import { weisBlatt } from './blatt-weis.js';
import { pruefeEnde } from './ansicht-tafel.js';

/**
 * team: Team, dessen Punkte eingetippt werden. eintrag: vorhandenes Ergebnis, das geändert wird.
 * ziffern, match und faktor stellen eine angefangene Eingabe wieder her.
 */
export async function punkteBlatt(app, { team, eintrag = null, ziffern = '', match = false, faktor = null }) {
  const { namen } = app, einst = app.spiel.einstellungen, neu = eintrag === null;
  const gedreht = neu && team === 1 && app.zustand.obenGedreht;
  // faktor: von Hand nur für diesen Gang. farbFaktor: gewählt, wenn die Farbe mehrere Faktoren hat.
  const e = { team, ziffern, match, faktor, trumpf: null, farbFaktor: null };
  let raster = false, faktorenOffen = false;

  /** Offener Gang (neu) oder der Gang, der geändert wird. */
  const gang = () => {
    const { gaenge } = berechne(app.spiel);
    if (!neu) return gaenge.find((g) => g.zeilen.some((z) => z.eintrag.id === eintrag.id));
    return gaenge.at(-1)?.fertig === false ? gaenge.at(-1) : null;
  };
  if (!neu) {
    e.match = eintrag.art === 'match';
    e.ziffern = e.match ? '' : String(eintrag.punkte);
    e.trumpf = gang().trumpf;
    const normal = e.trumpf ? faktorenVon(einst, e.trumpf) : [1];
    if (!normal.includes(gang().faktor)) e.faktor = gang().faktor;
    else if (normal.length > 1) e.farbFaktor = gang().faktor;
  }
  const aktuellerTrumpf = () => e.trumpf ?? gang()?.trumpf ?? null;
  const aktuellerFaktor = () => {
    if (e.faktor !== null) return e.faktor;
    if (e.trumpf) return e.farbFaktor ?? faktorenVon(einst, e.trumpf)[0];
    return neu && gang() ? gang().faktor : trumpfNoetig(einst) ? null : 1;
  };
  const trumpfFehlt = () => trumpfNoetig(einst) && (!aktuellerTrumpf() || aktuellerFaktor() === null);
  const punkte = () => (e.match ? MATCH_PUNKTE : e.ziffern === '' ? null : Number(e.ziffern));
  const merke = () => { if (neu) app.aendere({ entwurf: { team: e.team, ziffern: e.ziffern, match: e.match, faktor: e.faktor } }); };

  const ergebnis = await oeffneBlatt({ titel: `Punkte ${namen[team]}`, gedreht }, (blatt, schliesse, dialog) => {
    const seite = (klasse) => {
      const t = { name: h('div', { class: 'name' }), wert: h('div', { class: 'wert' }), mult: h('div', { class: 'mult' }) };
      return { ...t, el: h('div', { class: klasse }, t.name, t.wert, t.mult) };
    };
    const ich = seite(), andere = seite('andere');
    const anzeige = h('div', { class: 'anzeige', role: 'status' }, ich.el, andere.el);

    const tippe = (z) => {
      const text = String(Number(e.ziffern + z));
      if (Number(text) > GANG_PUNKTE) return;
      Object.assign(e, { ziffern: text, match: false });
      zeichne();
    };
    const loescheZiffer = () => { Object.assign(e, { ziffern: e.match ? '' : e.ziffern.slice(0, -1), match: false }); zeichne(); };
    const ziffer = (z) => h('button', { type: 'button', onclick: () => tippe(z) }, z);
    const zifferTasten = [...'1234567890'].map(ziffer);
    const weg = h('button', { type: 'button', 'aria-label': 'Letzte Ziffer löschen', onclick: loescheZiffer }, '⌫');
    const matchTaste = h('button', {
      type: 'button', class: 'match', onclick: () => { Object.assign(e, { match: !e.match, ziffern: '' }); zeichne(); },
    }, 'Match');
    const feld = h('div', { class: 'ziffern' }, zifferTasten.slice(0, 9), weg, zifferTasten[9], matchTaste);
    const tipp = h('p', { class: 'tipp' });
    const truempfe = h('div'), ok = taste('Eintragen', () => buche(null), 'haupt breit ok');
    const unten = h('div');

    async function buche(trumpf, farbFaktor = null) {
      let art = e.match ? 'match' : 'stich', gewinner = e.team;
      if (!e.match && (punkte() === 0 || punkte() === GANG_PUNKTE)) {
        const team157 = punkte() === GANG_PUNKTE ? e.team : 1 - e.team;
        const ja = await frage({
          titel: 'War das ein Match?', text: `${namen[team157]} hat alle neun Stiche gemacht?`, gedreht,
          knoepfe: [[`Ja, Match: ${MATCH_PUNKTE} : 0`, true, 'haupt'], [`Nein: ${GANG_PUNKTE} : 0`, false]],
        });
        if (ja === undefined) return;
        if (ja) { art = 'match'; gewinner = team157; }
      }
      const t = trumpf ?? e.trumpf, f = e.faktor ?? (trumpf ? farbFaktor : e.farbFaktor);
      const fertig = {
        art, team: gewinner, ...(art === 'stich' && { punkte: punkte() }),
        ...(t && { trumpf: t }), ...(f !== null && { faktor: f }),
      };
      const geht = app.setze((s) => (neu ? fuegeHinzu(s, fertig) : aendere(s, eintrag.id, fertig)), { entwurf: null });
      if (geht) schliesse('gebucht');
    }

    function trumpfGetippt(t, f) {
      if (!neu) { e.trumpf = t; e.farbFaktor = f; zeichne(); return; }
      if (punkte() !== null) { buche(t, f); return; }
      // Noch keine Punkte: den Trumpf schon jetzt für diesen Gang festhalten
      if (app.setze((s) => fuegeHinzu(s, { art: 'trumpf', trumpf: t, ...(f && { faktor: f }) }))) {
        raster = false;
        hinweis(`Trumpf ${TRUMPF[t].name}${f ? ` ×${f}` : ''}`);
        zeichne();
      }
    }

    function zeichne() {
      merke();
      const f = aktuellerFaktor(), p = punkte(), t = aktuellerTrumpf();
      const paar = p === null ? [null, null] : e.match ? [MATCH_PUNKTE, 0] : [p, GANG_PUNKTE - p];
      [ich, andere].forEach((s, i) => {
        s.name.textContent = namen[i === 0 ? e.team : 1 - e.team];
        s.wert.textContent = paar[i] ?? (i === 0 ? '…' : '');
        s.mult.textContent = f !== null && f !== 1 && paar[i] !== null ? `×${f} = ${paar[i] * f}` : '';
      });
      const zuGross = (z) => !e.match && Number(e.ziffern + z) > GANG_PUNKTE;
      zifferTasten.forEach((el) => { el.disabled = zuGross(el.textContent); });
      weg.disabled = !e.match && e.ziffern === '';
      matchTaste.classList.toggle('gewaehlt', e.match);
      matchTaste.setAttribute('aria-pressed', String(e.match));

      const mitRaster = neu ? trumpfFehlt() || raster : trumpfNoetig(einst) || raster;
      const stoeckDa = gang()?.zeilen.some((z) => z.eintrag.art === 'stoeck');
      truempfe.hidden = tipp.hidden = !mitRaster;
      truempfe.style.display = mitRaster ? '' : 'none';
      tipp.textContent = !neu ? 'Trumpf' : p === null ? 'Punkte, dann Trumpf antippen' : 'Trumpf antippen = eintragen';
      truempfe.replaceChildren(trumpfTasten(einst, {
        aktiv: { trumpf: t, faktor: f }, nurFaktor: e.faktor, waehle: trumpfGetippt,
        gesperrt: (x) => stoeckDa && OHNE_STOECK.includes(x), zusatz: neu && p !== null ? ', eintragen' : '',
      }));
      ok.style.display = neu && mitRaster ? 'none' : '';
      ok.disabled = p === null || trumpfFehlt();
      ok.textContent = neu ? (t ? `Eintragen mit ${TRUMPF[t].name} ×${f}` : 'Eintragen') : 'Änderung speichern';

      if (faktorenOffen) {
        unten.replaceChildren(h('p', { class: 'tipp' }, 'Faktor nur für diesen Gang'),
          h('div', { class: 'faktoren' }, [1, 2, 3, 4, 5, 6, 7].map((x) => taste(`×${x}`, () => {
            e.faktor = e.faktor === x ? null : x;
            faktorenOffen = false;
            zeichne();
          }, e.faktor === x ? 'gewaehlt' : '', { 'aria-label': `Faktor ${x}`, 'aria-pressed': String(e.faktor === x) }))));
      } else {
        const weisAn = neu && (einst.weis || einst.stoeck);
        unten.replaceChildren(h('div', { class: 'unten' },
          weisAn && taste([einst.weis && 'Weis', einst.stoeck && 'Stöck'].filter(Boolean).join(' / '), async () => {
            await weisBlatt(app, { team: e.team, gedreht, imZahlenfeld: true });
            zeichne();
          }),
          neu && t && !raster && taste('Trumpf ändern', () => { raster = true; zeichne(); }),
          taste(e.faktor === null ? 'Faktor ändern' : `Faktor ×${e.faktor}`, () => { faktorenOffen = true; zeichne(); })));
      }
    }

    dialog.addEventListener('keydown', (ev) => {
      if (/^\d$/.test(ev.key)) tippe(ev.key);
      else if (ev.key === 'Backspace') loescheZiffer();
    });
    blatt.append(kopf(neu ? 'Punkte eintragen' : 'Gang ändern', schliesse), anzeige, feld, tipp, truempfe, ok, unten);
    zeichne();
  });

  if (neu) app.aendere({ entwurf: null });
  if (ergebnis === 'gebucht') {
    if (neu) {
      const g = berechne(app.spiel).gaenge.at(-1), letzte = g.zeilen.at(-1).punkte;
      hinweis(`${namen[0]} ${letzte[0]}, ${namen[1]} ${letzte[1]}`, { gedreht });
    }
    await pruefeEnde(app);
  }
  return ergebnis;
}
