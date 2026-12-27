// Was der Lehrer ins Whiteboard schreibt: eigene Ebene, eigene Farbe. Steht als Liste `lehrer` an der Seite.
// Einträge: { id, art, x, y, b, h, … } in Einheiten der Seite (1000 × 1414). Arten: text, formel, aufgabe, marke, graph, skizze
import { neueId, esc, klemme } from './hilfe.js';
import { form, vereint } from './strich.js';
import { BREITE, HOEHE } from './strich.js';
import { graphSvg, skizzeSvg } from './graph.js';
import { umbruch, bildFeld } from './brett.js';

let katexP;
export const ladeKatex = () => katexP ??= (async () => {
  if (!document.querySelector('link[data-katex]')) { const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'vendor/katex/katex.min.css' }); l.dataset.katex = ''; document.head.append(l); }
  await import('../vendor/katex/katex.min.js');
  return globalThis.katex;
})().catch(e => { katexP = null; throw e; });
const setze = (latex, gross) => globalThis.katex?.renderToString(String(latex).slice(0, 1500), { displayMode: gross, throwOnError: false, strict: 'ignore', trust: false, maxExpand: 300, maxSize: 20, output: 'html', errorColor: 'currentColor' }) ?? esc(latex);
const nackt = t => String(t ?? '').trim().replace(/^\$\$?|\$\$?$|^\\\[|\\\]$|^\\\(|\\\)$/g, '');
/** Text mit eingestreuten Formeln: „Die Ableitung ist $2x$.“ */
const gemischt = t => String(t ?? '').split(/(\$\$?[^$]+\$\$?|\\\(.+?\\\))/g).map((s, i) => (i % 2 ? setze(nackt(s), false) : esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\n/g, '<br>'))).join('');

/** Kreis wie von Hand: nicht ganz rund, das Ende läuft über den Anfang. Immer gleich für denselben Eintrag. */
function zufall(id) { let h = 7; for (const z of String(id)) h = (h * 31 + z.charCodeAt(0)) >>> 0; return () => (h = (h * 1664525 + 1013904223) >>> 0) / 2 ** 32; }
export function handkreis(b, h, id) {
  const r = zufall(id), n = 14, P = [];
  for (let i = 0; i <= n + 1; i++) { const w = -2.2 + i / n * Math.PI * 2, k = 1 + (r() - .5) * .05 + (i > n ? .05 : 0); P.push([b / 2 + Math.cos(w) * b / 2 * k, h / 2 + Math.sin(w) * h / 2 * k]); }
  let d = `M${P[0].map(v => v.toFixed(1))}`;
  for (let i = 1; i < P.length - 1; i++) d += `Q${P[i].map(v => v.toFixed(1))} ${(P[i][0] + P[i + 1][0]) / 2} ${(P[i][1] + P[i + 1][1]) / 2}`;
  return d;
}
function marke(e) {
  const { b, h } = e, r = zufall(e.id), w = () => (r() - .5) * 5;
  const d = e.form === 'unterstrichen' ? `M0 ${h + 6}Q${b / 3} ${h + 6 + w()} ${b / 2} ${h + 7}T${b} ${h + 5 + w()}`
    : e.form === 'haken' ? `M${b + 8} ${h * .55}L${b + 18} ${h * .8}L${b + 42} ${h * .1}`
    : e.form === 'durchgestrichen' ? `M0 ${h * .6}Q${b / 2} ${h * .5 + w()} ${b} ${h * .4}` : handkreis(b, h, e.id);
  return `<svg class="marke" style="width:calc(var(--u)*${b});height:calc(var(--u)*${h})" viewBox="0 0 ${b} ${h}" aria-hidden="true"><path pathLength="1" d="${d}"/></svg>`;
}

const inhalt = e => {
  if (e.art === 'marke') return marke(e) + (e.text ? `<span class="mtext ${e.lage ?? ''}">${gemischt(e.text)}</span>` : '');
  if (e.art === 'formel') return `${e.text ? `<div class="unter">${gemischt(e.text)}</div>` : ''}<div class="formel">${setze(nackt(e.latex), true)}</div>`;
  if (e.art === 'aufgabe') return `<div class="akopf">${esc(e.titel || 'Aufgabe')}</div>${gemischt(e.text)}${e.latex ? `<div class="formel">${setze(nackt(e.latex), true)}</div>` : ''}`;
  if (e.art === 'graph' || e.art === 'skizze') { try { return `${e.titel ? `<div class="unter">${gemischt(e.titel)}</div>` : ''}${e.art === 'graph' ? graphSvg(e) : skizzeSvg(e.elemente)}`; } catch { return ''; } }
  return gemischt(e.text);
};

/** ebene = .lehrerebene, brett = Whiteboard. Hält die Anzeige gleich mit dem, was an den Seiten steht. */
export function erstelleSchrift(brett, ebene) {
  const da = new Map();         // id → { el, e }
  let sichtbar = true;
  function zeichne() {
    const soll = new Set();
    brett.seiten.forEach((s, i) => {
      for (const e of s.lehrer ?? []) {
        soll.add(e.id);
        let d = da.get(e.id);
        if (!d) {
          const el = document.createElement('div');
          el.dataset.id = e.id;
          ebene.append(el);
          da.set(e.id, d = { el, e: null });
        }
        if (d.e !== e) { d.el.innerHTML = inhalt(e); d.e = e; }
        d.el.className = `lz l-${e.art} f-${e.farbe ?? 'erklaerung'} ${s.grund === 'dunkel' ? 'aufdunkel' : ''} ${neu.has(e.id) ? 'schreibt-an' : ''}`;
        d.el.style.cssText = `left:calc(var(--u)*${e.x});top:calc(var(--u)*${brett.topVon(i) + e.y});${e.art === 'marke' ? '' : `width:calc(var(--u)*${e.b})`}${e.g ? `;--g:${e.g}` : ''}`;
      }
    });
    for (const [id, d] of da) if (!soll.has(id)) { d.el.remove(); da.delete(id); }
  }
  const neu = new Set();

  /** Belegte Kästchen einer Seite, damit der Lehrer nichts überschreibt. */
  const Z = 20, SP = BREITE / Z, ZE = Math.ceil(HOEHE / Z);
  function belegt(s, ohne) {
    const g = new Uint8Array(SP * ZE), fuelle = ([x0, y0, x1, y1]) => { for (let y = klemme(Math.floor(y0 / Z), 0, ZE - 1); y <= klemme(Math.floor(y1 / Z), 0, ZE - 1); y++) for (let x = klemme(Math.floor(x0 / Z), 0, SP - 1); x <= klemme(Math.floor(x1 / Z), 0, SP - 1); x++) g[y * SP + x] = 1; };
    for (const x of s.striche) { const { P } = form(x), r = x.b / 2 + 8; for (let i = 0; i < P.length; i += 3) { const j = Math.max(0, i - 3); fuelle([Math.min(P[i], P[j]) - r, Math.min(P[i + 1], P[j + 1]) - r, Math.max(P[i], P[j]) + r, Math.max(P[i + 1], P[j + 1]) + r]); } }
    for (const e of s.lehrer ?? []) if (e.id !== ohne) fuelle([e.x - 6, e.y - 6, e.x + e.b + 6, e.y + (e.h ?? 60) + 10]);
    const bild = s.bild && brett.bilder.get(s.bild);
    if (bild?.width) { const f = bildFeld(bild); fuelle([f[0], f[1], f[0] + f[2], Math.min(HOEHE, f[1] + f[3])]); }
    if (s.kopf) fuelle([40, 0, 960, 110 + 36 * Math.min(6, Math.ceil((s.kopf.text ?? '').length / 58))]);
    return g;
  }
  /** Freie Stelle auf Seite i für b × h, möglichst nah an `bei` ([x, y]) und im sichtbaren Bereich. */
  function freiePlatz(i, b, h, bei, ohne, weiter) {
    const s = brett.seiten[i], g = belegt(s, ohne), a = brett.ansicht, w = Math.ceil(b / Z), hh = Math.ceil(h / Z);
    const y0 = (a.oben + 16 - a.y) / a.s - brett.topVon(i), y1 = (a.hoehe - a.unten - a.y) / a.s - brett.topVon(i), x0 = (a.links - a.x) / a.s, x1 = (a.breite - a.x) / a.s;
    let beste = null;
    for (let zy = 1; zy + hh < ZE; zy++) for (let zx = 2; zx + w <= SP - 1; zx += 1) {
      const x = zx * Z, y = zy * Z, da = y >= y0 && y + h <= y1 && x >= x0 - 5 && x + b <= x1 + 5;
      // Es geht unter dem zuletzt Angeschriebenen weiter, nicht darüber: sonst stimmt die Lesereihenfolge nicht.
      const wert = (da ? 0 : 700) + (weiter && y < bei[1] - 30 && x < bei[0] + 300 ? 900 : 0) + (bei ? Math.hypot(x - bei[0], (y - bei[1]) * 1.3) : y * .9 + Math.abs(x - 60) * .25);
      if (beste && wert >= beste.wert) continue;
      let frei = true;
      for (let yy = zy; frei && yy < zy + hh; yy++) for (let xx = zx; xx < zx + w; xx++) if (g[yy * SP + xx]) { frei = false; break; }
      if (frei) beste = { x, y, wert };
    }
    return beste;
  }
  function messe(e) {
    const el = document.createElement('div');
    el.className = `lz l-${e.art}`;
    el.style.cssText = `visibility:hidden;left:0;top:0;width:calc(var(--u)*${e.b})${e.g ? `;--g:${e.g}` : ''}`;
    el.innerHTML = inhalt(e);
    ebene.append(el);
    const u = brett.ansicht.s, r = { h: el.offsetHeight / u, b: e.b, leer: !el.innerHTML };
    // Kurze Texte nicht unnötig breit machen
    if (['text', 'formel', 'aufgabe'].includes(e.art)) { el.style.width = 'max-content'; el.style.maxWidth = `calc(var(--u)*${e.b})`; r.b = Math.min(e.b, Math.ceil(el.offsetWidth / u) + 4); r.h = el.offsetHeight / u; }
    el.remove();
    return r;
  }
  const letztePlatz = new Map();     // Seite → zuletzt beschriebene Stelle, dort geht es weiter
  /** Etwas anschreiben. Ohne feste Stelle sucht es sich freien Platz, notfalls auf einer neuen Seite. */
  function schreibe(e, { bei, seite = brett.aktuelleSeite(), hin = true } = {}) {
    e = { id: neueId(), farbe: 'erklaerung', ...e };
    if (e.x == null) {
      // Auf dem iPhone ist die Seite klein: dann größer schreiben, damit es lesbar bleibt.
      const g = Math.min(48, Math.round(Math.max(30, 16 / brett.ansicht.s)));
      if (g > 30) e.g = g;
      const b = Math.min((e.b ?? 560) * g / 30, 900), a = messe({ ...e, b });
      if (a.leer) throw new Error('Das ließ sich nicht darstellen.');
      const L = letztePlatz.get(brett.seiten[seite].id), wunsch = bei ?? (L && [L[0], L[1]]);
      let p = freiePlatz(seite, a.b, a.h, wunsch, null, !bei && !!L);
      if (!p && seite + 1 < brett.seiten.length) { p = freiePlatz(++seite, a.b, a.h); }
      if (!p) { const s = brett.seiten[seite]; brett.neueSeite({ id: neueId(), papier: s.papier, grund: s.grund, striche: [], lehrer: [] }, ++seite, false); p = freiePlatz(seite, a.b, Math.min(a.h, HOEHE - 80)) ?? { x: 60, y: 60 }; }
      e = { ...e, x: p.x, y: p.y, b: Math.round(a.b), h: Math.round(a.h) };
      if (!bei) letztePlatz.set(brett.seiten[seite].id, [Math.min(e.x, letztePlatz.get(brett.seiten[seite].id)?.[0] ?? e.x), e.y + e.h + 14]);
    }
    const s = brett.seiten[seite];
    neu.add(e.id);
    setTimeout(() => { neu.delete(e.id); da.get(e.id)?.el.classList.remove('schreibt-an'); }, 1600);
    brett.aendere(s.id, { lehrer: [...(s.lehrer ?? []), e] }, false);
    zeichne();
    if (hin && !brett.zeichnet) brett.zeigeStelle(seite, [e.x, e.y, e.x + e.b, e.y + (e.h ?? 60)]);
    return e;
  }
  /** Eine Stelle einkringeln. feld = [x0, y0, x1, y1] auf Seite i. Rückt sich auf die getroffenen Striche zurecht. */
  function markiere(i, feld, { form: art = 'kreis', farbe = 'fehler', text = '' } = {}) {
    const s = brett.seiten[i], [x0, y0, x1, y1] = feld, rx = Math.max(12, (x1 - x0) * .2), ry = Math.max(12, (y1 - y0) * .2);
    let r = null;
    for (const x of s.striche) { const [a, b, c, d] = form(x).rahmen, mx = (a + c) / 2, my = (b + d) / 2; if (mx > x0 - rx && mx < x1 + rx && my > y0 - ry && my < y1 + ry) r = vereint(r, [a, b, c, d]); }
    const gross = f => (f[2] - f[0]) * (f[3] - f[1]);
    if (!r || gross(r) > gross(feld) * 3.5) r = feld;
    const p = art === 'kreis' ? [12 + (r[2] - r[0]) * .06, 10 + (r[3] - r[1]) * .1] : [2, 2];
    const e = { id: neueId(), art: 'marke', form: art, farbe, x: Math.round(klemme(r[0] - p[0], 4, 960)), y: Math.round(klemme(r[1] - p[1], 4, HOEHE - 40)) };
    e.b = Math.round(Math.min(BREITE - 4, r[2] + p[0]) - e.x); e.h = Math.round(Math.min(HOEHE - 4, r[3] + p[1]) - e.y);
    schreibe(e, { seite: i });
    if (text) schreibe({ art: 'text', text, farbe, b: 380, zu: e.id }, { seite: i, bei: e.x + e.b + 260 < BREITE ? [e.x + e.b + 16, e.y] : [e.x, e.y + e.h + 10], hin: true });
    return e;
  }
  return {
    zeichne, schreibe, markiere, freiePlatz,
    entferne(ids) { for (const s of brett.seiten) if (s.lehrer?.some(e => ids.includes(e.id) || ids.includes(e.zu))) brett.aendere(s.id, { lehrer: s.lehrer.filter(e => !ids.includes(e.id) && !ids.includes(e.zu)) }, false); zeichne(); },
    leere(seiteId) { for (const s of brett.seiten) if ((!seiteId || s.id === seiteId) && s.lehrer?.length) brett.aendere(s.id, { lehrer: [] }, false); letztePlatz.clear(); zeichne(); },
    get sichtbar() { return sichtbar; },
    zeige(an) { sichtbar = an; ebene.classList.toggle('aus', !an); },
    treffer(s, x, y) { return (s?.lehrer ?? []).findLast(e => x > e.x - 10 && x < e.x + e.b + 10 && y > e.y - 10 && y < e.y + (e.h ?? 60) + 10); },
    /** Für das Bild an Gemini: Es soll sehen, was es selbst schon angeschrieben hat. */
    maleInBild(c, s) {
      if (!sichtbar) return;
      c.textBaseline = 'top';
      for (const e of s.lehrer ?? []) {
        const f = e.farbe === 'fehler' ? '#D92B24' : s.grund === 'dunkel' ? '#5FE3D0' : '#0B8272';
        c.fillStyle = c.strokeStyle = f; c.lineWidth = 3;
        if (e.art === 'marke') { c.beginPath(); if (e.form === 'kreis') c.ellipse(e.x + e.b / 2, e.y + e.h / 2, e.b / 2, e.h / 2, 0, 0, 7); else { c.moveTo(e.x, e.y + e.h); c.lineTo(e.x + e.b, e.y + e.h); } c.stroke(); continue; }
        if (e.art === 'graph' || e.art === 'skizze') { c.strokeRect(e.x, e.y, e.b, e.h ?? 300); c.font = '20px Inter,sans-serif'; c.fillText(`[Dein Bild: ${e.titel || (e.funktionen ?? []).map(x => x.term).join(', ') || e.art}]`.slice(0, 60), e.x + 10, e.y + 10); continue; }
        const t = [e.titel, e.text, e.latex && nackt(e.latex)].filter(Boolean).join('\n');
        const g = e.g ?? 30; umbruch(c, t, e.b, `${Math.round(g * .87)}px "Patrick Hand",Inter,sans-serif`).forEach((z, i) => c.fillText(z, e.x, e.y + 4 + i * g * 1.13));
      }
    },
  };
}
