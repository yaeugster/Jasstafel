// Kleine Helfer für die Oberfläche. Text kommt immer als Text in die Seite, nie als HTML.

const SVG = 'http://www.w3.org/2000/svg';
const SVG_TEILE = new Set(['svg', 'path', 'circle', 'g', 'text', 'line']);

/** h('button', { class: 'taste', onclick: f }, 'Text') */
export function h(name, attribute = {}, ...kinder) {
  const el = SVG_TEILE.has(name) ? document.createElementNS(SVG, name) : document.createElement(name);
  for (const [k, v] of Object.entries(attribute)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kinder.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false));
  return el;
}

export const taste = (text, onclick, klasse = '', mehr = {}) =>
  h('button', { type: 'button', class: `taste ${klasse}`, onclick, ...mehr }, text);

export function schalter(text, an, umschalten, zusatz) {
  return h('button', {
    type: 'button', class: 'schalter', role: 'switch', 'aria-checked': String(an),
    onclick: (e) => {
      const neu = e.currentTarget.getAttribute('aria-checked') !== 'true';
      e.currentTarget.setAttribute('aria-checked', String(neu));
      umschalten(neu);
    },
  }, h('span', {}, text, zusatz && h('small', {}, zusatz)), h('i'));
}

/** Zahl mit echtem Minuszeichen. */
export const zahl = (n) => String(n).replace('-', '−');
export const mitVorzeichen = (n) => (n > 0 ? `+${n}` : zahl(n));

/**
 * Öffnet ein Blatt am unteren Rand (gedreht: am oberen Rand, für das Team gegenüber).
 * baue(blatt, schliesse) füllt den Inhalt. Löst auf mit dem Wert von schliesse(wert).
 */
export function oeffneBlatt({ titel, gedreht = false }, baue) {
  return new Promise((fertig) => {
    const blatt = h('div', { class: 'blatt' });
    const dialog = h('dialog', { class: gedreht ? 'gedreht' : null, 'aria-label': titel }, blatt);
    let wert;
    const schliesse = (w) => { wert = w; dialog.close(); };
    dialog.addEventListener('close', () => {
      if (dialog.contains(hinweisFeld())) document.body.append(hinweisFeld());
      dialog.remove();
      fertig(wert);
    });
    dialog.addEventListener('click', (e) => { if (e.target === dialog) schliesse(); });
    baue(blatt, schliesse, dialog);
    document.body.append(dialog);
    dialog.showModal();
  });
}

export const kopf = (titel, schliesse) => h('div', { class: 'kopf' }, h('h2', {}, titel),
  h('button', { type: 'button', class: 'schliessen', 'aria-label': 'Schliessen', onclick: () => schliesse() }, '✕'));

/** Frage mit Antwortknöpfen: knoepfe = [[text, wert, klasse?], …]. Ohne Antwort: undefined. */
export function frage({ titel, text, knoepfe, gedreht }) {
  return oeffneBlatt({ titel, gedreht }, (blatt, schliesse) => {
    blatt.append(kopf(titel, schliesse), text ? h('p', { style: 'margin:0 4px 14px' }, text) : '',
      h('div', { class: 'stapel' }, knoepfe.map(([t, w, klasse]) => taste(t, () => schliesse(w), klasse))));
  });
}

let uhr;
const hinweisFeld = () => document.getElementById('hinweis');
export function hinweis(text, { gedreht = false, lang = false } = {}) {
  const el = hinweisFeld();
  // Über offene Blätter legen: diese liegen in einer eigenen obersten Ebene.
  const offen = [...document.querySelectorAll('dialog[open]')].at(-1);
  (offen ?? document.body).append(el);
  el.textContent = text;
  // Auf der Tafel liegt die Meldung auf der Mittellinie, dort verdeckt sie keine Zahlen.
  const mitte = !offen && document.querySelector('.leiste');
  el.className = `da${mitte ? ' mitte' : ''}${gedreht && !offen ? ' gedreht' : ''}`;
  clearTimeout(uhr);
  uhr = setTimeout(() => el.classList.remove('da'), lang ? 6000 : 2600);
}
