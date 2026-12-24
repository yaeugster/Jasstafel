// Scrollbare Seite auf der Schiefertafel (Startseite, neues Spiel).
import { h } from './ui.js';
import { maleHintergrund, masse } from './tafel.js';

export function seite(...inhalt) {
  const m = masse(false);
  maleHintergrund(m);
  document.getElementById('inhalt').replaceChildren(
    h('div', { class: 'seite', style: `left:${m.x}px;top:${m.y}px;width:${m.w}px;height:${m.h}px` }, inhalt));
}
