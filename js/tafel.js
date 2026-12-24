// Zeichnet Holzrahmen, Schiefer, Z und Striche.
import { h, mitVorzeichen, zahl } from './ui.js';
import { zeichenIn } from './symbole.js';
import { halbeTafel, strichbild } from './strichbild.js';

const KREIDE = '#f3f0e6';
const ROT = '#b4482f';
const SEITE = 12;
export const LEISTE_HOEHE = 56;

/** Lage der Schiefertafel auf dem Bildschirm. Der Rahmen weicht Kamera und Home-Balken aus. */
export function masse(mitLeiste) {
  const app = document.getElementById('app'), r = getComputedStyle(document.getElementById('raender'));
  const safeOben = parseFloat(r.paddingTop) || 0, safeUnten = parseFloat(r.paddingBottom) || 0;
  const W = app.clientWidth, H = app.clientHeight;
  const oben = Math.max(14, safeOben), unten = mitLeiste ? LEISTE_HOEHE + Math.max(4, safeUnten - 14) : Math.max(14, safeUnten);
  return { W, H, x: SEITE, y: oben, w: W - 2 * SEITE, h: H - oben - unten };
}

/** Immer gleiche «Zufallszahlen», damit nichts flackert. */
function zufallAb(start) {
  let z = start;
  return () => (z = (z * 48271) % 2147483647) / 2147483647;
}

let gemalt = '';
export function maleHintergrund(m) {
  const canvas = document.getElementById('hintergrund');
  const d = Math.min(3, window.devicePixelRatio || 1), schluessel = JSON.stringify([m, d]);
  if (schluessel === gemalt) return;
  gemalt = schluessel;
  canvas.width = Math.round(m.W * d);
  canvas.height = Math.round(m.H * d);
  const c = canvas.getContext('2d');
  c.scale(d, d);
  const unten = m.y + m.h, rechts = m.x + m.w;

  c.save();
  c.beginPath();
  c.roundRect(0, 0, m.W, m.H, 22);
  c.clip();
  holz(c, 0, 0, m.x, m.H, true, 11);
  holz(c, rechts, 0, m.W - rechts, m.H, true, 23);
  holz(c, m.x, 0, m.w, m.y, false, 37);
  holz(c, m.x, unten, m.w, m.H - unten, false, 53);
  c.strokeStyle = '#6b451c66';
  c.lineWidth = 1;
  for (const x of [m.x, rechts]) for (const [a, b] of [[0, m.y], [unten, m.H]]) {
    c.beginPath(); c.moveTo(x, a); c.lineTo(x, b); c.stroke();
  }
  c.restore();
  schiefer(c, m);
}

function holz(c, x, y, b, l, senkrecht, start) {
  const z = zufallAb(start);
  c.save();
  c.beginPath(); c.rect(x, y, b, l); c.clip();
  c.fillStyle = '#e4c794';
  c.fillRect(x, y, b, l);
  const quer = senkrecht ? b : l, lang = senkrecht ? l : b;
  for (let q = -4; q < quer + 4; q += 1.2 + z() * 4.5) {
    const phase = z() * 6.3, welle = 1 + z() * 3, tempo = 0.006 + z() * 0.01;
    c.strokeStyle = `rgba(${150 + z() * 30},${100 + z() * 20},45,${0.12 + z() * 0.32})`;
    c.lineWidth = 0.5 + z() * 1.6;
    c.beginPath();
    for (let t = -10; t <= lang + 10; t += 12) {
      const s = q + Math.sin(t * tempo + phase) * welle;
      if (senkrecht) c.lineTo(x + s, y + t); else c.lineTo(x + t, y + s);
    }
    c.stroke();
  }
  c.restore();
}

function schiefer(c, m) {
  const z = zufallAb(97);
  c.save();
  c.beginPath(); c.roundRect(m.x, m.y, m.w, m.h, 3); c.clip();
  c.fillStyle = '#2f3238';
  c.fillRect(m.x, m.y, m.w, m.h);
  for (let i = 0; i < (m.w * m.h) / 28; i++) {
    c.fillStyle = z() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.09)';
    c.fillRect(m.x + z() * m.w, m.y + z() * m.h, 1 + z(), 1 + z());
  }
  for (let i = 0; i < 16; i++) {
    const x = m.x + z() * m.w, y = m.y + z() * m.h, w = z() * 6.3, l = 6 + z() * 26;
    c.strokeStyle = `rgba(255,255,255,${0.04 + z() * 0.07})`;
    c.lineWidth = 0.7;
    c.beginPath(); c.moveTo(x, y);
    c.quadraticCurveTo(x + Math.cos(w) * l * 0.5 + 3, y + Math.sin(w) * l * 0.5, x + Math.cos(w) * l, y + Math.sin(w) * l);
    c.stroke();
  }
  c.strokeStyle = 'rgba(0,0,0,.55)';
  c.lineWidth = 4;
  c.strokeRect(m.x, m.y, m.w, m.h);
  c.restore();
}

/** Leicht unebene Linie, wie von Hand gemalt. */
function gemalteLinie(x1, y1, x2, y2, breite, start) {
  const z = zufallAb(start), n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 22));
  let d = '';
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = () => (z() - 0.5) * 1.1;
    d += `${i ? 'L' : 'M'}${(x1 + (x2 - x1) * t + w()).toFixed(1)} ${(y1 + (y2 - y1) * t + w()).toFixed(1)}`;
  }
  return h('path', { d, fill: 'none', stroke: ROT, 'stroke-width': breite, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
}

const text = (x, y, groesse, inhalt, { klasse = 'zahl', anker = 'middle', deckkraft = 1 } = {}) =>
  h('text', { x, y, 'font-size': groesse, class: klasse, fill: KREIDE, 'text-anchor': anker, opacity: deckkraft }, String(inhalt));

const messer = document.createElement('canvas').getContext('2d');
function breiteVon(inhalt, groesse, schrift) {
  messer.font = `700 ${groesse}px ${getComputedStyle(document.documentElement).getPropertyValue(schrift)}`;
  return messer.measureText(inhalt).width;
}

/** Name in einer Zeile, sonst in zwei, so gross wie der Platz links vom Total erlaubt. */
function passeName(name, platz) {
  const passt = (zeilen, groesse) => zeilen.every((z) => breiteVon(z, groesse, '--hand') <= platz);
  for (let g = 19; g >= 16; g--) if (passt([name], g)) return { zeilen: [name], groesse: g };
  const mitte = name.length / 2;
  const luecken = [...name.matchAll(/ /g)].map((t) => t.index).sort((a, b) => Math.abs(a - mitte) - Math.abs(b - mitte));
  const zeilen = luecken.length
    ? [name.slice(0, luecken[0]), name.slice(luecken[0] + 1)]
    : [`${name.slice(0, Math.ceil(mitte))}-`, name.slice(Math.ceil(mitte))];
  let g = 18;
  while (g > 8 && !passt(zeilen, g)) g -= 0.5;
  return { zeilen, groesse: g };
}

/** hand: { trumpf, faktor, offen } zeigt gewählten Trumpf und noch nicht gezählten Weis am linken Rand. */
function haelfte(m, team, gang) {
  const g = halbeTafel(m.w, m.h / 2), mitteY = (g.oben + g.unten) / 2;
  const teile = [
    gemalteLinie(g.links, g.oben, g.rechts, g.oben, 3, 5),
    gemalteLinie(g.rechts, g.oben, g.links, g.unten, 3, 8),
    gemalteLinie(g.links, g.unten, g.rechts, g.unten, 3, 13),
  ];
  const wackel = zufallAb(71), w = () => (wackel() - 0.5) * 1.1;
  for (const s of strichbild(g, team.tafel)) {
    teile.push(h('line', {
      class: 'strich', 'data-art': s.art, x1: s.x1 + w(), y1: s.y1 + w(), x2: s.x2 + w(), y2: s.y2 + w(),
      stroke: KREIDE, 'stroke-width': 1.3 + 1.4 * s.s, 'stroke-linecap': 'round',
    }));
  }
  const y = g.h - 12;
  const total = zahl(team.total), name = passeName(team.name, (g.w - breiteVon(total, 56, '--zahl')) / 2 - 18);
  if (team.tafel.rest !== 0) teile.push(text(g.w - 9, mitteY + 11, 28, mitVorzeichen(team.tafel.rest), { anker: 'end' }));
  teile.push(
    name.zeilen.map((z, i) => text(10, y - 2 - (name.zeilen.length - 1 - i) * name.groesse * 1.12, name.groesse, z, { klasse: 'hand', anker: 'start' })),
    text(g.w / 2, y, 56, total),
    text(g.w - 12, y - 25, 15, team.fehlt ? 'noch' : 'Ziel', { anker: 'end', deckkraft: 0.88 }),
    text(g.w - 12, y - 2, team.fehlt ? 23 : 17, team.fehlt || 'erreicht', { anker: 'end' }),
  );
  const seite = 31;
  if (gang?.trumpf && gang.faktor !== null) {
    teile.push(zeichenIn(gang.trumpf, seite, mitteY - 24, KREIDE), text(seite, mitteY + 14, 19, `×${gang.faktor}`));
  } else if (gang?.offen) {
    teile.push(text(seite, mitteY - 4, 15, 'offen', { deckkraft: 0.88 }), text(seite, mitteY + 18, 20, gang.offen));
  }
  return teile.flat();
}

/** teams: [{ name, total, fehlt, tafel, gang }] – 0 sitzt unten, 1 oben. */
export function zeichneTafel(m, teams, obenGedreht) {
  const mitte = m.y + m.h / 2;
  return h('svg', { viewBox: `0 0 ${m.W} ${m.H}`, 'aria-hidden': 'true' },
    gemalteLinie(m.x + 1, mitte, m.x + m.w - 1, mitte, 3.6, 21),
    h('g', { id: 'unten', transform: `translate(${m.x} ${mitte})` }, haelfte(m, teams[0], teams[0].gang)),
    h('g', { id: 'oben', transform: obenGedreht ? `translate(${m.x + m.w} ${mitte}) rotate(180)` : `translate(${m.x} ${m.y})` },
      haelfte(m, teams[1], teams[1].gang)));
}
