// Striche auf dem Whiteboard: speichern, rechnen, zeichnen. Ohne Oberfläche, damit alles einzeln testbar ist.
// Eine Seite ist 1000 × 1414 Einheiten groß (wie A4). Ein Strich: { id, w: 'stift'|'marker', f: Farbe, b: Breite, p: Punkte als Text }
export const BREITE = 1000, HOEHE = 1414;

// ── Punkte ⇄ Text ─────────────────────────────────────────
// Punkte liegen im Speicher flach als [x, y, druck, x, y, druck, …]. Gespeichert werden nur die Unterschiede, in Zehnteln:
// So braucht ein Punkt etwa 5 Zeichen statt 20.
const ABC = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz-_';
const WERT = new Uint8Array(128);
for (let i = 0; i < 64; i++) WERT[ABC.charCodeAt(i)] = i;
const rein = n => {
  n = n < 0 ? -n * 2 - 1 : n * 2;
  let s = '';
  while (n > 31) { s += ABC[32 | (n & 31)]; n = Math.floor(n / 32); }
  return s + ABC[n];
};
export function packe(P) {
  let s = '', x = 0, y = 0, d = 0;
  for (let i = 0; i < P.length; i += 3) {
    const nx = Math.round(P[i] * 10), ny = Math.round(P[i + 1] * 10), nd = Math.round(P[i + 2] * 31);
    s += rein(nx - x) + rein(ny - y) + rein(nd - d);
    x = nx; y = ny; d = nd;
  }
  return s;
}
export function entpacke(s) {
  const P = [], v = [0, 0, 0];
  let k = 0, n = 0, m = 1;
  for (let i = 0; i < s.length; i++) {
    const z = WERT[s.charCodeAt(i) & 127];
    n += (z & 31) * m;
    if (z & 32) { m *= 32; continue; }
    v[k] += n % 2 ? -(n + 1) / 2 : n / 2;
    n = 0; m = 1;
    if (++k === 3) { k = 0; P.push(v[0] / 10, v[1] / 10, v[2] / 31); }
  }
  return P;
}

// ── Breite und Weg ────────────────────────────────────────
/** Druck 0–1 → Strichbreite. Leicht aufgesetzt bleibt gut lesbar, fest gedrückt wird deutlich kräftiger. */
export const dicke = (b, druck) => b * (.5 + .95 * druck);
const STUFE = .3;
const stufe = d => Math.max(STUFE, Math.round(d / STUFE) * STUFE);

const mitte = (P, i) => [(P[i] + P[i + 3]) / 2, (P[i + 1] + P[i + 4]) / 2];
/** Stück i eines Strichs: von der Mitte vor bis zur Mitte nach Punkt i, weich über den Punkt selbst. */
export function stueck(ziel, P, i) {
  const n = P.length, a = i === 0 ? [P[0], P[1]] : mitte(P, i - 3);
  ziel.moveTo(a[0], a[1]);
  if (i + 3 >= n) ziel.lineTo(P[i] + (n === 3 ? .01 : 0), P[i + 1]);
  else { const m = mitte(P, i); ziel.quadraticCurveTo(P[i], P[i + 1], m[0], m[1]); }
}

const gemerkt = new WeakMap();
/** Alles Berechnete zu einem Strich (Punkte, Rahmen, Pfade), einmal pro Strich. */
export function form(s) {
  let f = gemerkt.get(s);
  if (f) return f;
  const P = entpacke(s.p ?? '');
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < P.length; i += 3) { if (P[i] < x0) x0 = P[i]; if (P[i] > x1) x1 = P[i]; if (P[i + 1] < y0) y0 = P[i + 1]; if (P[i + 1] > y1) y1 = P[i + 1]; }
  const r = s.w === 'marker' ? s.b / 2 : dicke(s.b, 1) / 2;
  gemerkt.set(s, f = { P, rahmen: [x0 - r, y0 - r, x1 + r, y1 + r], pfade: null });
  return f;
}
function pfade(s) {
  const f = form(s);
  if (f.pfade) return f.pfade;
  const { P } = f, m = new Map();
  const hole = d => { let p = m.get(d); if (!p) m.set(d, p = new Path2D()); return p; };
  if (s.w === 'marker') { const p = hole(s.b); for (let i = 0; i < P.length; i += 3) weiter(p, P, i); }
  else for (let i = 0; i < P.length; i += 3) stueck(hole(stufe(dicke(s.b, P[i + 2]))), P, i);
  return f.pfade = [...m];
}
/** Marker: ein einziger durchgehender Weg, sonst würde die durchsichtige Farbe sich selbst überdecken. */
function weiter(p, P, i) {
  if (i === 0) p.moveTo(P[0], P[1]);
  if (i + 3 >= P.length) p.lineTo(P[i] + (P.length === 3 ? .01 : 0), P[i + 1]);
  else { const m = mitte(P, i); p.quadraticCurveTo(P[i], P[i + 1], m[0], m[1]); }
}
export const pfadVon = P => { const p = new Path2D(); for (let i = 0; i < P.length; i += 3) weiter(p, P, i); return p; };
export const breiteVon = (b, druck) => stufe(dicke(b, druck));

// ── Farben ────────────────────────────────────────────────
// Gespeichert wird nur der Name. Auf dunklem Papier werden daraus von selbst hellere Töne.
export const TINTEN = {
  tinte: { name: 'Schwarz', hell: '#1C1C1E', dunkel: '#F2F2F5' },
  blau: { name: 'Blau', hell: '#0A5FD6', dunkel: '#5EB0FF' },
  rot: { name: 'Rot', hell: '#E0322B', dunkel: '#FF6961' },
  gruen: { name: 'Grün', hell: '#1C9143', dunkel: '#4BD97A' },
  orange: { name: 'Orange', hell: '#EE8200', dunkel: '#FFB340' },
  lila: { name: 'Lila', hell: '#8E3FD1', dunkel: '#CF85F7' },
};
export const MARKER = {
  gelb: { name: 'Gelb', hell: '#FFD60A', dunkel: '#D8B400' },
  gruen: { name: 'Grün', hell: '#5BE37D', dunkel: '#23A848' },
  rosa: { name: 'Rosa', hell: '#FF8AC0', dunkel: '#D0508C' },
  blau: { name: 'Blau', hell: '#6CC3FF', dunkel: '#2A7FC4' },
  orange: { name: 'Orange', hell: '#FFB45C', dunkel: '#C87A1E' },
};
export const farbe = (s, grund) => ((s.w === 'marker' ? MARKER : TINTEN)[s.f] ?? (s.w === 'marker' ? MARKER.gelb : TINTEN.tinte))[grund === 'dunkel' ? 'dunkel' : 'hell'];
export const DECKKRAFT = .55;
export const mischart = grund => (grund === 'dunkel' ? 'screen' : 'multiply');

export function zeichne(c, s, grund) {
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = farbe(s, grund);
  const m = s.w === 'marker';
  if (m) { c.globalAlpha = DECKKRAFT; c.globalCompositeOperation = mischart(grund); }
  for (const [d, p] of pfade(s)) { c.lineWidth = d; c.stroke(p); }
  if (m) { c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
}

// ── Rechnen ───────────────────────────────────────────────
export const beruehrt = (a, b) => a[0] <= b[2] && a[2] >= b[0] && a[1] <= b[3] && a[3] >= b[1];
export const vereint = (a, b) => (a ? [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])] : [...b]);
export function abstand(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
const seite = (ax, ay, bx, by, x, y) => Math.sign((bx - ax) * (y - ay) - (by - ay) * (x - ax));
const kreuzt = (ax, ay, bx, by, cx, cy, dx, dy) => seite(ax, ay, bx, by, cx, cy) * seite(ax, ay, bx, by, dx, dy) < 0 && seite(cx, cy, dx, dy, ax, ay) * seite(cx, cy, dx, dy, bx, by) < 0;
/** Trifft der Radierer (Strecke a→b, Radius r) diesen Strich? */
export function trifft(s, ax, ay, bx, by, r) {
  const { P, rahmen } = form(s), g = [Math.min(ax, bx) - r, Math.min(ay, by) - r, Math.max(ax, bx) + r, Math.max(ay, by) + r];
  if (!beruehrt(rahmen, g)) return false;
  const rr = r + s.b / 2;
  for (let i = 0; i < P.length; i += 3) {
    if (abstand(P[i], P[i + 1], ax, ay, bx, by) <= rr) return true;
    if (i && (abstand(ax, ay, P[i - 3], P[i - 2], P[i], P[i + 1]) <= rr || abstand(bx, by, P[i - 3], P[i - 2], P[i], P[i + 1]) <= rr || kreuzt(ax, ay, bx, by, P[i - 3], P[i - 2], P[i], P[i + 1]))) return true;
  }
  return false;
}
/** Genau radieren: schneidet das getroffene Stück heraus. Rückgabe: Reststücke (oder null = nicht getroffen). */
export function schneide(s, ax, ay, bx, by, r, neueId) {
  if (!trifft(s, ax, ay, bx, by, r)) return null;
  const { P } = form(s), rr = r + s.b / 4, D = [];
  // Lange gerade Stücke erst unterteilen, sonst verschwände beim Radieren viel zu viel.
  for (let i = 0; i < P.length; i += 3) {
    if (i) {
      const l = Math.hypot(P[i] - P[i - 3], P[i + 1] - P[i - 2]), n = Math.min(400, Math.ceil(l / 3));
      for (let k = 1; k < n; k++) { const t = k / n; D.push(P[i - 3] + (P[i] - P[i - 3]) * t, P[i - 2] + (P[i + 1] - P[i - 2]) * t, P[i - 1] + (P[i + 2] - P[i - 1]) * t); }
    }
    D.push(P[i], P[i + 1], P[i + 2]);
  }
  const teile = [];
  let t = [], getroffen = false;
  for (let i = 0; i < D.length; i += 3) {
    if (abstand(D[i], D[i + 1], ax, ay, bx, by) <= rr) { getroffen = true; if (t.length) teile.push(t); t = []; } else t.push(D[i], D[i + 1], D[i + 2]);
  }
  if (!getroffen) return null;
  if (t.length) teile.push(t);
  return teile.filter(t => t.length > 3).map(t => ({ ...s, id: neueId(), p: packe(duenne(t, .35)) }));
}
/** Punkte weglassen, die fast auf der Linie liegen (Douglas-Peucker). Macht die Dateien klein, sieht gleich aus. */
export function duenne(P, tol = .25) {
  const n = P.length / 3;
  if (n < 3) return P;
  const da = new Uint8Array(n), stapel = [[0, n - 1]];
  da[0] = da[n - 1] = 1;
  while (stapel.length) {
    const [a, b] = stapel.pop();
    let m = 0, k = -1;
    for (let i = a + 1; i < b; i++) {
      const t = (i - a) / (b - a);
      const d = Math.max(abstand(P[i * 3], P[i * 3 + 1], P[a * 3], P[a * 3 + 1], P[b * 3], P[b * 3 + 1]), Math.abs(P[i * 3 + 2] - (P[a * 3 + 2] * (1 - t) + P[b * 3 + 2] * t)) * 4);
      if (d > m) { m = d; k = i; }
    }
    if (m > tol && k > 0) { da[k] = 1; stapel.push([a, k], [k, b]); }
  }
  // Die Kurve läuft durch die Mitten zwischen den Punkten. An Ecken müssen darum die Nachbarn bleiben, sonst werden sie rund.
  const l = [];
  for (let i = 0; i < n; i++) if (da[i]) l.push(i);
  for (let j = 1; j < l.length - 1; j++) {
    const [a, b, c] = [l[j - 1] * 3, l[j] * 3, l[j + 1] * 3];
    if (Math.hypot(P[a] - 2 * P[b] + P[c], P[a + 1] - 2 * P[b + 1] + P[c + 1]) > tol * 10) da[l[j] - 1] = da[l[j] + 1] = 1;
  }
  const aus = [];
  for (let i = 0; i < n; i++) if (da[i]) aus.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  return aus;
}
export function drin(x, y, V) {
  let in_ = false;
  for (let i = 0, j = V.length - 2; i < V.length; j = i, i += 2) if ((V[i + 1] > y) !== (V[j + 1] > y) && x < (V[j] - V[i]) * (y - V[i + 1]) / (V[j + 1] - V[i + 1]) + V[i]) in_ = !in_;
  return in_;
}
/** Liegt der Strich überwiegend im Lasso? */
export function gefangen(s, V) {
  const { P } = form(s);
  let n = 0;
  for (let i = 0; i < P.length; i += 3) if (drin(P[i], P[i + 1], V)) n++;
  return n * 3 >= P.length * .6 && n > 0;
}
/** Verschieben und skalieren (um den Punkt ox/oy) */
export function verschoben(s, dx, dy, id = s.id, k = 1, ox = 0, oy = 0) {
  const P = form(s).P.slice();
  for (let i = 0; i < P.length; i += 3) { P[i] = ox + (P[i] - ox) * k + dx; P[i + 1] = oy + (P[i + 1] - oy) * k + dy; }
  return { ...s, id, b: Math.round(s.b * k * 100) / 100, p: packe(P) };
}
/** Fast gerade? Dann darf „Stift kurz ruhig halten“ eine gerade Linie daraus machen. */
export function fastGerade(P) {
  const n = P.length, l = Math.hypot(P[n - 3] - P[0], P[n - 2] - P[1]);
  if (l < 40) return false;
  for (let i = 3; i < n - 3; i += 3) if (abstand(P[i], P[i + 1], P[0], P[1], P[n - 3], P[n - 2]) > Math.max(6, l * .07)) return false;
  return true;
}
