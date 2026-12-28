// Was der Lehrer ins Whiteboard schreibt: eigene Ebene, eigene Farbe. Steht als Liste `lehrer` an der Seite.
// Einträge: { id, v: 2, art, x, y, b, h, g, … } in Einheiten der Seite (1000 × 1414).
// Arten: text, formel, aufgabe, tabelle, code, graph, skizze, marke. Ohne v: vor Version 12 geschrieben, behält das alte Aussehen.
//
// Aufbau wie ein Heft: Alles steht untereinander, links bündig und über die ganze Breite. Neues kommt immer unter alles, was schon da ist,
// auch unter Rubens Handschrift. Unter der aktuellen Aufgabe bleibt ein Feld „Dein Platz“ frei.
import { neueId, esc, klemme } from './hilfe.js';
import { form, vereint, beruehrt, BREITE, HOEHE } from './strich.js';
import { graphSvg, skizzeSvg } from './graph.js';
import { umbruch, bildFeld } from './brett.js';
import { ladeKatex, grosseFormel, nackt, zeile, absaetze, tabelle, codeblock, passeEin, kastenArt } from './satz.js';
export { ladeKatex };

export const RAND = 60, SPALTE = BREITE - 2 * RAND;          // linker Rand und Breite der Lehrerschrift
const LUFT = 30, FUSS = 40;                                   // Abstand nach oben und zum Seitenende
export const PLATZ = { klein: 200, mittel: 360, gross: 560 };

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

const kopf = t => (t ? `<div class="lkopf">${zeile(t)}</div>` : ''), gesetzt = latex => `<div class="formel">${grosseFormel(latex)}</div>`;
const inhalt = e => {
  if (e.art === 'marke') return marke(e) + (e.text ? `<span class="mtext ${e.lage ?? ''}">${zeile(e.text)}</span>` : '');
  if (e.art === 'formel') return `${e.text ? `<div class="unter">${zeile(e.text)}</div>` : ''}${gesetzt(e.latex)}`;
  if (e.art === 'aufgabe') return `<div class="lkopf akopf">${esc(e.titel || 'Aufgabe')}</div>${absaetze(e.text)}${e.latex ? gesetzt(e.latex) : ''}`;
  if (e.art === 'tabelle') return kopf(e.titel) + tabelle(e.kopf, e.zeilen);
  if (e.art === 'code') return kopf(e.titel) + codeblock(e.code, e.sprache);
  if (e.art === 'graph' || e.art === 'skizze') { try { return `${e.v ? kopf(e.titel) : e.titel ? `<div class="unter">${zeile(e.titel)}</div>` : ''}${e.art === 'graph' ? graphSvg(e) : skizzeSvg(e.elemente)}`; } catch { return ''; } }
  return kopf(e.titel) + absaetze(e.text);
};
const klasse = e => `lz ${e.v ? 'neu' : 'alt'} l-${e.art} ${e.kasten ? 'kasten k-' + e.kasten : ''}${e.zu ? ' notiz' : ''}`;

/** ebene = .lehrerebene, brett = Whiteboard. Hält die Anzeige gleich mit dem, was an den Seiten steht. */
export function erstelleSchrift(brett, ebene) {
  const da = new Map();         // id → { el, e }
  let sichtbar = true;
  function zeichne() {
    const soll = new Set();
    brett.seiten.forEach((s, i) => {
      const dunkel = s.grund === 'dunkel' ? 'aufdunkel' : '';
      for (const e of s.lehrer ?? []) {
        soll.add(e.id);
        let d = da.get(e.id);
        if (!d) {
          const el = document.createElement('div');
          el.dataset.id = e.id;
          ebene.append(el);
          da.set(e.id, d = { el, e: null });
        }
        const andere = d.e !== e;
        if (andere) { d.el.innerHTML = inhalt(e); d.e = e; }
        d.el.className = `${klasse(e)} f-${e.farbe ?? 'erklaerung'} ${dunkel} ${neu.has(e.id) ? 'schreibt-an' : ''}`;
        d.el.style.cssText = `left:calc(var(--u)*${e.x});top:calc(var(--u)*${brett.topVon(i) + e.y});${e.art === 'marke' ? '' : `width:calc(var(--u)*${e.b})`}${e.g ? `;--g:${e.g}` : ''}`;
        if (andere && e.v) passeEin(d.el);
      }
      const p = arbeitsfeld(s);
      if (p) {
        const id = 'platz-' + s.id;
        soll.add(id);
        let d = da.get(id);
        if (!d) { const el = document.createElement('div'); el.innerHTML = '<span>Dein Platz</span>'; ebene.append(el); da.set(id, d = { el }); }
        d.el.className = `lplatz ${dunkel}`;
        const lage = `left:calc(var(--u)*${RAND});width:calc(var(--u)*${SPALTE});top:calc(var(--u)*${brett.topVon(i) + p[0]});height:calc(var(--u)*${p[1] - p[0]})`;
        if (d.lage !== lage) { d.el.style.cssText = d.lage = lage; d.el.animate?.([{ opacity: 0 }, { opacity: 1 }], 300); }
      }
    });
    for (const [id, d] of da) if (!soll.has(id)) { d.el.remove(); da.delete(id); }
  }
  const neu = new Set();

  /** Unterster Rand von allem, was auf der Seite steht: Handschrift, Lehrerschrift, Blatt, Überschrift */
  function unten(s, ohneStriche) {
    let y = 0;
    if (!ohneStriche) for (const x of s.striche) y = Math.max(y, form(x).rahmen[3] + 14);
    for (const e of s.lehrer ?? []) y = Math.max(y, e.y + (e.h ?? 60) + (e.art === 'marke' ? 8 : 0));
    const bild = s.bild && brett.bilder.get(s.bild);
    if (s.bild) { const f = bild?.width ? bildFeld(bild) : [0, 0, BREITE, HOEHE]; y = Math.max(y, f[1] + f[3]); }
    if (s.kopf) y = Math.max(y, 90 + 36 * Math.min(6, Math.ceil((s.kopf.text ?? '').length / 58)));
    return y;
  }
  /** Freies Feld unter der aktuellen Aufgabe: [oben, unten] oder null. Rückt unter Hinweise, die später dazukamen. */
  function arbeitsfeld(s) {
    const L = s.lehrer ?? [], n = L.findLastIndex(e => e.art === 'aufgabe' && e.platz);
    if (n < 0 || L[n].fertig) return null;
    let y = 0;
    for (const e of L.slice(n)) if (e.art !== 'marke' && !e.zu) y = Math.max(y, e.y + e.h);
    const o = y + 16, u = Math.min(HOEHE - 24, o + L[n].platz);
    return u - o > 110 ? [o, u] : null;
  }
  const leer = s => !s.striche.length && !s.lehrer?.length && !s.bild && !s.kopf;

  /** Schriftgröße: auf jedem Gerät gut lesbar (mindestens 15 Punkte), unabhängig davon, wie weit gerade gezoomt ist */
  const groesse = () => klemme(Math.round(15.5 / (brett.ansicht.basis || 1)), 21, 40);
  function messe(e) {
    const el = document.createElement('div');
    el.className = klasse(e);
    el.style.cssText = `visibility:hidden;left:0;top:0;width:calc(var(--u)*${e.b});--g:${e.g}`;
    el.innerHTML = inhalt(e);
    ebene.append(el);
    passeEin(el);
    const r = { h: Math.ceil(el.offsetHeight / brett.ansicht.s), leer: !el.innerHTML };
    if (e.zu) { el.style.width = 'max-content'; el.style.maxWidth = `calc(var(--u)*${e.b})`; r.b = Math.ceil(el.offsetWidth / brett.ansicht.s) + 2; r.h = Math.ceil(el.offsetHeight / brett.ansicht.s); }
    el.remove();
    return r;
  }
  let fluss = null;               // Seite, auf der der Lehrer zuletzt geschrieben hat
  /** Etwas anschreiben. Es kommt unter alles, was schon da ist. Reicht der Platz nicht, geht es auf der nächsten leeren Seite weiter. */
  function schreibe(e, { seite, hin = true } = {}) {
    e = { id: neueId(), v: 2, farbe: 'erklaerung', ...e };
    if (e.x == null) {
      e.g = groesse(); e.x = RAND; e.b = e.art === 'graph' ? 620 : e.art === 'skizze' ? 700 : SPALTE;
      const a = messe(e);
      if (a.leer) throw new Error('Das ließ sich nicht darstellen.');
      e.h = Math.min(a.h, HOEHE - 2 * FUSS);
      let i = seite ?? (fluss && brett.seiten.findIndex(s => s.id === fluss));
      if (i == null || i < 0) i = brett.aktuelleSeite();
      const braucht = e.h + (e.platz ? Math.min(e.platz, 300) : 0);
      const oben = s => { const u = unten(s); return u ? Math.round(u + LUFT) : FUSS + 10; }, passt = s => leer(s) || oben(s) + braucht <= HOEHE - FUSS;
      if (!passt(brett.seiten[i])) {
        // Nächste Seite: eine leere oder eine, auf der der Lehrer schon schreibt und noch Platz hat. Sonst kommt eine neue dazwischen.
        const s = brett.seiten[i++], n = brett.seiten[i];
        if (!n || !(leer(n) || (!n.bild && n.lehrer?.some(e => e.v) && passt(n)))) brett.neueSeite({ id: neueId(), papier: s.papier, grund: s.grund, striche: [], lehrer: [] }, i, false);
      }
      seite = i;
      e.y = oben(brett.seiten[i]);
      fluss = brett.seiten[i].id;
    }
    seite ??= brett.aktuelleSeite();
    const s = brett.seiten[seite];
    neu.add(e.id);
    setTimeout(() => { neu.delete(e.id); da.get(e.id)?.el.classList.remove('schreibt-an'); }, 1600);
    // Mit einer neuen Aufgabe ist die alte erledigt, ihr freies Feld verschwindet.
    if (e.art === 'aufgabe') erledigt();
    brett.aendere(s.id, { lehrer: [...(brett.seiten[seite].lehrer ?? []), e] }, false);
    zeichne();
    if (hin && !brett.zeichnet) { const p = e.platz && arbeitsfeld(brett.seiten[seite]); brett.zeigeStelle(seite, [e.x, e.y, e.x + e.b, p ? p[1] : e.y + e.h]); }
    return e;
  }
  /** Das freie Feld „Dein Platz“ wegnehmen */
  function erledigt() { for (const s of brett.seiten) if (s.lehrer?.some(e => e.platz && !e.fertig)) brett.aendere(s.id, { lehrer: s.lehrer.map(e => (e.platz && !e.fertig ? { ...e, fertig: true } : e)) }, false); }

  /** Kurze Notiz neben eine Markierung. Nur dort, wo wirklich nichts steht, sonst kommt sie nach unten in den Fluss. */
  function notiz(i, e, text, farbe) {
    const s = brett.seiten[i], n = { id: neueId(), v: 2, art: 'text', text, farbe, zu: e.id, g: Math.round(groesse() * .84), b: 320 }, a = messe(n), rechts = e.x + e.b + (e.form === 'haken' ? 52 : 14);
    const frei = (x, y) => { const f = [x - 6, y - 4, x + a.b + 6, y + a.h + 4]; return f[0] > 10 && f[2] < BREITE - 6 && f[1] > 6 && f[3] < HOEHE - 6 && !s.striche.some(q => beruehrt(form(q).rahmen, f)) && !(s.lehrer ?? []).some(q => q.id !== e.id && beruehrt([q.x, q.y, q.x + q.b, q.y + (q.h ?? 60)], f)); };
    const mitte = e.y + e.h / 2 - a.h / 2, p = [[rechts, mitte], [rechts, e.y], [rechts, e.y + e.h - a.h], [e.x, e.y + e.h + 10], [e.x + e.b - a.b, e.y + e.h + 10], [e.x, e.y - a.h - 8], [e.x + e.b - a.b, e.y - a.h - 8], [e.x - a.b - 14, mitte]].find(([x, y]) => frei(x, y));
    return p ? schreibe({ ...n, x: Math.round(p[0]), y: Math.round(p[1]), b: a.b, h: a.h }, { seite: i }) : schreibe({ art: 'text', text, kasten: farbe === 'fehler' ? 'fehler' : 'tipp', bezug: e.id }, { seite: i });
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
    if (text) notiz(i, e, text, farbe);
    return e;
  }
  const dazu = (e, ids) => ids.includes(e.id) || ids.includes(e.zu) || ids.includes(e.bezug);
  return {
    zeichne, schreibe, markiere, arbeitsfeld, unten,
    /** Wie hoch wird dieser Eintrag über die ganze Breite? */
    hoehe: e => messe({ id: 'mass', v: 2, farbe: 'erklaerung', b: SPALTE, g: groesse(), ...e }).h,
    erledigt() { erledigt(); zeichne(); },
    /** Hier geht es weiter, z. B. weil Ruben auf einer anderen Seite schreibt */
    weiterAuf(id) { fluss = id; },
    entferne(ids) { for (const s of brett.seiten) if (s.lehrer?.some(e => dazu(e, ids))) brett.aendere(s.id, { lehrer: s.lehrer.filter(e => !dazu(e, ids)) }, false); zeichne(); },
    leere(seiteId) { for (const s of brett.seiten) if ((!seiteId || s.id === seiteId) && s.lehrer?.length) brett.aendere(s.id, { lehrer: [] }, false); zeichne(); },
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
        const t = [e.titel, e.text, e.latex && nackt(e.latex), e.kopf?.join(' | '), ...(e.zeilen ?? []).map(z => [].concat(z).join(' | ')), e.code].filter(Boolean).join('\n').replace(/\*\*/g, '');
        const g = e.g ?? 30, hoch = g * (e.v ? 1.42 : 1.13), max = Math.max(1, Math.floor((e.h ?? HOEHE) / hoch)), rein = e.v ? 18 : 0;
        if (e.art === 'aufgabe') c.strokeRect(e.x, e.y, e.b, e.h ?? 100);
        umbruch(c, t, e.b - 2 * rein, `${Math.round(g * (e.v ? 1 : .87))}px Inter,sans-serif`).slice(0, max).forEach((z, i) => c.fillText(z, e.x + rein, e.y + (e.v ? 10 : 4) + i * hoch));
      }
    },
  };
}
export { kastenArt };
