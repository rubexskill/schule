// Funktionsgraphen und Skizzen des Lehrers als SVG. Rechnet Terme mit einem eigenen kleinen Leser aus, nie mit eval.
import { esc } from './hilfe.js';

const FUNKTIONEN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, exp: Math.exp, ln: Math.log, log: Math.log10, lg: Math.log10, sqrt: Math.sqrt, wurzel: Math.sqrt, abs: Math.abs, betrag: Math.abs };
/** „0,5x^2 - 3·sin(x)“ → f(x). Wirft einen Fehler, wenn etwas Unbekanntes vorkommt. */
export function term(text) {
  const s = String(text).toLowerCase().replace(/^\s*(?:[a-z]\s*\(\s*x\s*\)|y)\s*=/, '').replace(/(\d),(\d)/g, '$1.$2').replace(/\*\*/g, '^').replace(/[·×⋅]/g, '*').replace(/[:÷]/g, '/').replace(/[−–]/g, '-').replace(/π/g, 'pi').replace(/²/g, '^2').replace(/³/g, '^3').replace(/√/g, 'sqrt').replace(/\s+/g, '');
  if (!s || s.length > 200) throw new Error('Kein Term');
  let i = 0;
  const nimm = z => s.startsWith(z, i) && (i += z.length, true);
  function summe() {
    let a = produkt();
    for (;;) { if (nimm('+')) { const l = a, r = produkt(); a = x => l(x) + r(x); } else if (nimm('-')) { const l = a, r = produkt(); a = x => l(x) - r(x); } else return a; }
  }
  function produkt() {
    let a = vorzeichen();
    for (;;) {
      if (nimm('*')) { const l = a, r = vorzeichen(); a = x => l(x) * r(x); } else if (nimm('/')) { const l = a, r = vorzeichen(); a = x => l(x) / r(x); } else if (i < s.length && /[\da-z(|]/.test(s[i])) { const l = a, r = potenz(); a = x => l(x) * r(x); } else return a;
    }
  }
  function vorzeichen() { if (nimm('-')) { const f = vorzeichen(); return x => -f(x); } nimm('+'); return potenz(); }
  function potenz() { const b = kern(); if (!nimm('^')) return b; const e = vorzeichen(); return x => b(x) ** e(x); }
  function kern() {
    const z = /^(?:\d+\.?\d*|\.\d+)/.exec(s.slice(i));
    if (z) { i += z[0].length; const n = Number(z[0]); return () => n; }
    if (nimm('(')) { const f = summe(); if (!nimm(')')) throw new Error('Klammer fehlt'); return f; }
    for (const [n, f] of Object.entries(FUNKTIONEN)) if (s.startsWith(n, i)) { i += n.length; const hoch = nimm('^') ? kern() : null, a = s[i] === '(' ? kern() : potenz(); return hoch ? x => f(a(x)) ** hoch(x) : x => f(a(x)); }
    if (nimm('pi')) return () => Math.PI;
    if (nimm('x') || nimm('t')) return x => x;
    if (nimm('e')) return () => Math.E;
    throw new Error('Unbekannt: ' + s.slice(i, i + 8));
  }
  const f = summe();
  if (i < s.length) throw new Error('Unbekannt: ' + s.slice(i, i + 8));
  f(1);
  return f;
}

const zahlText = n => String(Math.round(n * 1000) / 1000).replace('.', ',').replace('-', '−');
const schritt = spanne => { const r = spanne / 8, p = 10 ** Math.floor(Math.log10(r)); return [1, 2, 5, 10].map(k => k * p).find(k => k >= r); };
export const KURVEN = ['var(--l1)', 'var(--l3)', 'var(--l4)', 'var(--l2)'];

/** g: { funktionen: [{ term, name }], x_min, x_max, y_min, y_max, punkte: [{ x, y, name }] } → SVG-Text (Breite 480, Höhe 360) */
export function graphSvg(g) {
  const W = 480, H = 360, F = (g.funktionen ?? []).slice(0, 4).map(f => ({ ...f, f: term(f.term) })), P = (g.punkte ?? []).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y)).slice(0, 12);
  if (!F.length && !P.length) throw new Error('Nichts zu zeichnen');
  let x0 = Number.isFinite(g.x_min) ? g.x_min : -5, x1 = Number.isFinite(g.x_max) ? g.x_max : 5;
  if (!(x1 > x0)) [x0, x1] = [-5, 5];
  const N = 240, werte = F.map(f => Array.from({ length: N + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / N; return [x, f.f(x)]; }));
  let y0 = g.y_min, y1 = g.y_max;
  if (!(Number.isFinite(y0) && Number.isFinite(y1) && y1 > y0)) {
    const l = [...werte.flat().map(w => w[1]).filter(Number.isFinite), ...P.map(p => p.y)].sort((a, b) => a - b);
    // Ausreißer (Polstellen) sollen den Rest nicht plattdrücken
    y0 = Math.min(0, l[Math.floor(l.length * .04)] ?? -5); y1 = Math.max(0, l[Math.ceil(l.length * .96) - 1] ?? 5);
    if (y1 - y0 < 1e-6) { y0 -= 1; y1 += 1; }
    const r = (y1 - y0) * .1; y0 -= r; y1 += r;
  }
  const X = x => (x - x0) / (x1 - x0) * W, Y = y => H - (y - y0) / (y1 - y0) * H, n1 = v => Math.round(v * 10) / 10;
  const sx = schritt(x1 - x0), sy = schritt((y1 - y0) * 1.2), ax = Math.max(12, Math.min(H - 22, Y(0))), ay = Math.max(8, Math.min(W - 30, X(0)));
  let s = '';
  for (let x = Math.ceil(x0 / sx) * sx; x <= x1; x += sx) { s += `<path class="gitter" d="M${n1(X(x))} 0V${H}"/>`; if (Math.abs(x) > sx / 9 && X(x) > 12 && X(x) < W - 22) s += `<text class="zahl" x="${n1(X(x))}" y="${n1(ax + 18)}" text-anchor="middle">${zahlText(x)}</text>`; }
  for (let y = Math.ceil(y0 / sy) * sy; y <= y1; y += sy) { s += `<path class="gitter" d="M0 ${n1(Y(y))}H${W}"/>`; if (Math.abs(y) > sy / 9 && Y(y) > 22 && Y(y) < H - 10) s += `<text class="zahl" x="${n1(ay - 7 < 26 ? ay + 7 : ay - 7)}" y="${n1(Y(y) + 5)}" text-anchor="${ay - 7 < 26 ? 'start' : 'end'}">${zahlText(y)}</text>`; }
  s += `<path class="achse" d="M0 ${n1(ax)}H${W - 3}m-9 -6l9 6l-9 6M${n1(ay)} ${H}V3m-6 9l6 -9l6 9"/><text class="zahl" x="${W - 12}" y="${n1(ax - 10)}">x</text><text class="zahl" x="${n1(ay + 11)}" y="15">y</text>`;
  werte.forEach((w, k) => {
    let d = '', an = false, vor = null;
    for (const [x, y] of w) {
      const weit = !Number.isFinite(y) || y > y1 + (y1 - y0) * 2 || y < y0 - (y1 - y0) * 2, sprung = vor != null && Math.abs(y - vor) > (y1 - y0) * 1.5;
      if (weit) { an = false; vor = null; continue; }
      d += `${an && !sprung ? 'L' : 'M'}${n1(X(x))} ${n1(Y(y))}`; an = true; vor = y;
    }
    s += `<path class="kurve" pathLength="1" style="stroke:${KURVEN[k]}" d="${d}"/>`;
    const name = F[k].name || (F.length > 1 ? F[k].term : '');
    if (name) { const l = w.filter(([, y]) => y > y0 + (y1 - y0) * .1 && y < y1 - (y1 - y0) * .08), p = l[Math.floor(l.length * (.86 - k * .16))]; const steigt = p && F[k].f(p[0] + .01) > F[k].f(p[0]); if (p) s += `<text class="name" text-anchor="${steigt ? 'end' : 'start'}" style="fill:${KURVEN[k]}" x="${n1(steigt ? X(p[0]) - 10 : Math.min(W - 60, X(p[0]) + 9))}" y="${n1(Math.max(18, Y(p[1]) - 9))}">${esc(name.slice(0, 24))}</text>`; }
  });
  for (const p of P) s += `<circle class="punkt" cx="${n1(X(p.x))}" cy="${n1(Y(p.y))}" r="5"/>${p.name ? `<text class="name" x="${n1(Math.min(W - 50, X(p.x) + 9))}" y="${n1(Math.max(16, Y(p.y) - 9))}">${esc(String(p.name).slice(0, 24))}</text>` : ''}`;
  return `<svg viewBox="0 0 ${W} ${H}" class="graph" aria-hidden="true">${s}</svg>`;
}

const spitze = (x1, y1, x2, y2) => { const w = Math.atan2(y2 - y1, x2 - x1), p = d => `${(x2 - 3 * Math.cos(w + d)).toFixed(1)} ${(y2 - 3 * Math.sin(w + d)).toFixed(1)}`; return `M${p(.5)}L${x2} ${y2}L${p(-.5)}`; };
/** Einfache Skizze auf einem Feld 100 × 70. elemente: { art, x1, y1, x2, y2, r, text, farbe } */
export function skizzeSvg(elemente) {
  const n = (v, m = 100) => Math.max(-5, Math.min(m + 5, Number(v) || 0)), farbe = e => ({ rot: 'var(--l2)', blau: 'var(--l3)', orange: 'var(--l4)' })[e.farbe] ?? 'var(--l1)';
  let s = '', gemalt = 0, xl = 100, xr = 0, yo = 70, yu = 0;
  const platz = (a, b, c, d) => { xl = Math.min(xl, a); yo = Math.min(yo, b); xr = Math.max(xr, c); yu = Math.max(yu, d); };
  for (const e of (elemente ?? []).slice(0, 40)) {
    const [x1, y1, x2, y2] = [n(e.x1), n(e.y1, 70), n(e.x2), n(e.y2, 70)], st = `style="stroke:${farbe(e)}"`;
    if (e.art === 'linie' || e.art === 'pfeil') s += `<path pathLength="1" class="zug" ${st} d="M${x1} ${y1}L${x2} ${y2}${e.art === 'pfeil' ? spitze(x1, y1, x2, y2) : ''}"/>`;
    else if (e.art === 'rechteck') s += `<rect class="zug" ${st} x="${Math.min(x1, x2)}" y="${Math.min(y1, y2)}" width="${Math.abs(x2 - x1)}" height="${Math.abs(y2 - y1)}" rx="1.5"/>`;
    else if (e.art === 'kreis') s += `<circle class="zug" ${st} cx="${x1}" cy="${y1}" r="${Math.max(.5, Math.min(50, Number(e.r) || 5))}"/>`;
    else if (e.art === 'punkt') s += `<circle style="fill:${farbe(e)}" cx="${x1}" cy="${y1}" r="1.2"/>`;
    else if (e.art !== 'text') continue;
    if (e.text) {
      const t = String(e.text).slice(0, 60), rechts = e.art === 'text' || e.art === 'punkt', steil = Math.abs(y2 - y1) > Math.abs(x2 - x1) && (e.art === 'linie' || e.art === 'pfeil');
      const [tx, ty] = rechts ? [x1 + (e.art === 'punkt' ? 2 : 0), y1 + (e.art === 'punkt' ? -1.5 : 0)] : e.art === 'kreis' ? [x1, y1 + 1.4] : steil ? [(x1 + x2) / 2 + 2, (y1 + y2) / 2 + 1.4] : [(x1 + x2) / 2, (y1 + y2) / 2 + (e.art === 'rechteck' ? 1.4 : -1.8)];
      const anfang = rechts || steil, b = t.length * 2.1;
      s += `<text class="stext" style="fill:${farbe(e)}" x="${tx}" y="${ty}" text-anchor="${anfang ? 'start' : 'middle'}">${esc(t)}</text>`;
      platz(anfang ? tx : tx - b / 2, ty - 4, anfang ? tx + b : tx + b / 2, ty + 1);
    }
    if (e.art === 'kreis') { const r = Math.max(.5, Math.min(50, Number(e.r) || 5)); platz(x1 - r, y1 - r, x1 + r, y1 + r); }
    else if (e.art === 'punkt') platz(x1 - 2, y1 - 2, x1 + 2, y1 + 2);
    else if (e.art !== 'text') platz(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2));
    gemalt++;
  }
  if (!gemalt) throw new Error('Nichts zu zeichnen');
  return `<svg viewBox="${[xl - 4, yo - 4, Math.max(40, xr - xl + 8), Math.max(16, yu - yo + 8)].map(v => v.toFixed(1)).join(' ')}" class="skizze" aria-hidden="true">${s}</svg>`;
}
