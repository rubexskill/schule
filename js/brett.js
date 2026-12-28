// Das Whiteboard selbst: Seiten, Stift, Radierer, Lasso, Schieben und Zoomen.
//
// Damit es flüssig bleibt, liegen mehrere Ebenen übereinander:
//   .welt       alle Seiten; wird beim Schieben und Zoomen nur verschoben, nie neu gezeichnet
//     .bseite   pro sichtbarer Seite ein fertiges Bild (canvas)
//     .scharf   beim Hineinzoomen: der sichtbare Ausschnitt in voller Schärfe, sobald man loslässt
//   .lehrerebene  was der Lehrer schreibt (lehrer.js)
//   .nass       nur der Strich, der gerade entsteht
import { neueId, klemme } from './hilfe.js';
import { proBild } from './geste.js';
import { BREITE, HOEHE, form, zeichne, stueck, pfadVon, breiteVon, farbe, packe, duenne, trifft, schneide, gefangen, verschoben, fastGerade, beruehrt, vereint, DECKKRAFT } from './strich.js';

const LUECKE = 20, ENDE = 190;               // Abstand zwischen den Seiten, Platz für „Neue Seite“
const MIN = .5, MAX = 6;
const ruhig = matchMedia('(prefers-reduced-motion:reduce)');
const GRUND = { hell: '#FDFDFB', dunkel: '#17171B' };

export const neueSeite = (papier = 'kariert', grund = 'hell', mehr = {}) => ({ id: neueId(), papier, grund, striche: [], lehrer: [], ...mehr });

/** Papier mit Linien, Kästchen oder Punkten. feld = [x0, y0, x1, y1] in Einheiten, k = Bildpunkte pro Einheit */
export function malePapier(c, s, feld, k, bilder) {
  const dunkel = s.grund === 'dunkel', [x0, y0, x1, y1] = feld;
  c.fillStyle = GRUND[dunkel ? 'dunkel' : 'hell'];
  c.fillRect(x0, y0, x1 - x0, y1 - y0);
  const eng = 25, zeile = 44, d = Math.max(1 / k, .7);
  c.strokeStyle = c.fillStyle = dunkel ? 'rgba(190,205,255,.13)' : 'rgba(40,80,150,.17)';
  c.lineWidth = d;
  if (!s.bild) {
    c.beginPath();
    if (s.papier === 'kariert') {
      for (let x = Math.ceil(x0 / eng) * eng; x <= x1; x += eng) { c.moveTo(x, y0); c.lineTo(x, y1); }
      for (let y = Math.ceil(y0 / eng) * eng; y <= y1; y += eng) { c.moveTo(x0, y); c.lineTo(x1, y); }
    } else if (s.papier === 'liniert') for (let y = Math.max(3, Math.ceil(y0 / zeile)) * zeile; y <= y1; y += zeile) { c.moveTo(x0, y); c.lineTo(x1, y); }
    c.stroke();
    if (s.papier === 'punkte') {
      c.fillStyle = dunkel ? 'rgba(200,212,255,.3)' : 'rgba(40,80,150,.34)';
      const r = Math.max(1.5, 1.4 / k);
      for (let y = Math.ceil((y0 - 2) / eng) * eng; y <= y1 + 2; y += eng) for (let x = Math.ceil((x0 - 2) / eng) * eng; x <= x1 + 2; x += eng) c.fillRect(x - r / 2, y - r / 2, r, r);
    }
  }
  const b = s.bild && bilder?.get(s.bild);
  if (b?.width) {
    const m = bildFeld(b);
    c.imageSmoothingQuality = 'high';
    c.drawImage(b, m[0], m[1], m[2], m[3]);
  }
  if (s.kopf) maleKopf(c, s, dunkel);
}
/** Bild oder Arbeitsblatt füllt die Breite. Ist es kürzer als die Seite, bleibt darunter Platz zum Schreiben. */
export const bildFeld = b => { const k = Math.min(BREITE / b.width, HOEHE / b.height), w = b.width * k; return [(BREITE - w) / 2, 0, w, b.height * k]; };

/** Aufgabentext oben auf der ersten Seite, wie gedruckt. */
function maleKopf(c, s, dunkel) {
  const zeilen = umbruch(c, s.kopf.text ?? '', 860, '600 27px Inter,sans-serif').slice(0, 6);
  c.textBaseline = 'alphabetic';
  c.fillStyle = dunkel ? 'rgba(253,253,255,.5)' : 'rgba(28,28,30,.5)';
  c.font = '600 19px Inter,sans-serif';
  c.fillText(s.kopf.klein ?? '', 60, 72);
  c.fillStyle = dunkel ? '#F2F2F5' : '#1C1C1E';
  c.font = '600 27px Inter,sans-serif';
  zeilen.forEach((z, i) => c.fillText(z, 60, 108 + i * 36));
}
export function umbruch(c, text, breite, schrift) {
  c.font = schrift;
  const aus = [];
  for (const absatz of String(text).split('\n')) {
    let z = '';
    for (const w of absatz.split(/\s+/)) {
      if (z && c.measureText(z + ' ' + w).width > breite) { aus.push(z); z = w; } else z = z ? z + ' ' + w : w;
    }
    aus.push(z);
  }
  return aus;
}

/**
 * el: Fläche, die das Whiteboard füllt. h (alles optional):
 * beiAenderung(art), beiAnsicht(ruhe), beiStift(an), beiRueckgaengig(), holeBild(pfad) → Promise<ImageBitmap>,
 * fingerZeichnet() → true/false, radiereLehrer(seite, x, y, r), tipp(seite, x, y, e), beiAuswahl(auswahl)
 */
export function erstelleBrett(el, h = {}) {
  el.innerHTML = '<div class="welt"><canvas class="scharf" hidden></canvas><button class="neueseite" data-neueseite><span>Neue Seite</span></button></div><div class="lehrerebene"></div><canvas class="nass"></canvas><div class="ring" hidden></div><div class="auswahlbox" hidden><i class="griff"></i></div>';
  const [welt, lehrer, nass, ring, box] = ['.welt', '.lehrerebene', '.nass', '.ring', '.auswahlbox'].map(s => el.querySelector(s));
  const scharf = welt.querySelector('.scharf'), knopfNeu = welt.querySelector('.neueseite');
  const nc = nass.getContext('2d', { desynchronized: true }), sc = scharf.getContext('2d');

  let seiten = [], breite = 0, hoehe = 0, dpr = 1, links = 0, oben = 0, unten = 110, basis = 1, kante = 1;
  let v = { x: 0, y: 0, s: 1 };                       // s = CSS-Pixel pro Einheit
  let werkzeug = { art: 'stift', farbe: 'tinte', breite: 4.5, genau: true };
  let uS = 0;                                          // Größe, in der die Lehrerebene zuletzt gesetzt wurde
  const divs = new Map(), bilder = new Map(), vorrat = [], verborgen = new Set();
  const historie = [], zukunft = [];

  // ── Maße ────────────────────────────────────────────────
  const topVon = i => Math.round(i * (HOEHE + LUECKE) * kante) / kante;
  const inhaltHoehe = () => topVon(seiten.length) + ENDE;
  const fitS = () => basis;
  const grenze = n => {
    const w = BREITE * n.s, frei = breite - links, hh = inhaltHoehe() * n.s;
    n.x = w <= frei + .5 ? links + (frei - w) / 2 : klemme(n.x, links + frei - w, links);
    n.y = klemme(n.y, Math.min(oben, hoehe - unten - hh + ENDE * n.s * .2), oben);
    return n;
  };
  const rund = n => ({ s: n.s, x: Math.round(n.x * dpr) / dpr, y: Math.round(n.y * dpr) / dpr });
  function ort(px, py, i) {
    const Y = (py - v.y) / v.s;
    i ??= klemme(Math.floor((Y + LUECKE / 2) / (HOEHE + LUECKE)), 0, seiten.length - 1);
    return { i, x: (px - v.x) / v.s, y: Y - topVon(i) };
  }
  const aufSchirm = (i, x, y) => [v.x + x * v.s, v.y + (topVon(i) + y) * v.s];
  const sichtbar = (rand = 0) => {
    const a = (-v.y) / v.s, b = (hoehe - v.y) / v.s, H = HOEHE + LUECKE;
    return [klemme(Math.floor(a / H) - rand, 0, seiten.length - 1), klemme(Math.floor(b / H) + rand, 0, seiten.length - 1)];
  };

  function obererRand() {
    const probe = document.createElement('i');
    probe.style.cssText = 'position:absolute;visibility:hidden;height:var(--oben)';
    el.append(probe);
    const h = Math.round(probe.offsetHeight);
    probe.remove();
    // Passt genau eine Seite auf den Schirm (iPad hochkant), rückt sie die paar Punkte nach unten, statt dort einen dunklen Streifen zu lassen.
    const rest = Math.round(hoehe - h - HOEHE * basis);
    return rest > 0 && rest < 32 ? h + rest : h;
  }
  function miss() {
    // offsetWidth statt getBoundingClientRect: zählt richtig, auch während das Whiteboard gerade hereingleitet
    const r = { width: el.offsetWidth, height: el.offsetHeight };
    if (!r.width) return;
    const alt = basis, mitteY = seiten.length ? (hoehe / 2 - v.y) / v.s : 0, war = breite;
    breite = r.width; hoehe = r.height;
    dpr = Math.min(devicePixelRatio || 1, 3);
    basis = Math.round(breite - links) / BREITE;
    oben = obererRand();
    kante = basis * dpr;
    for (const c of [nass]) { c.width = Math.round(breite * dpr); c.height = Math.round(hoehe * dpr); c.style.width = breite + 'px'; c.style.height = hoehe + 'px'; }
    if (war) { const z = v.s / alt; v = grenze({ s: basis * z, x: v.x, y: v.y }); v = rund(grenze({ ...v, y: hoehe / 2 - mitteY * v.s })); }
    else v = rund(grenze({ s: basis, x: links, y: oben }));
    legeSeiten();
    alleNeu();
  }

  // ── Zeichnen ────────────────────────────────────────────
  function maleFeld(c, i, feld, k) {
    const s = seiten[i];
    malePapier(c, s, feld, k, bilder);
    // Erst Marker, dann Stift: So bleibt Text unter dem Marker lesbar.
    for (const m of [true, false]) for (const x of s.striche) if ((x.w === 'marker') === m && !verborgen.has(x.id) && beruehrt(form(x).rahmen, feld)) zeichne(c, x, s.grund);
  }
  function maleSeite(i, feld) {
    const d = divs.get(seiten[i]?.id);
    if (!d?.c) return;
    const { c, g } = d, W = c.width / BREITE;
    feld = feld ? feld.map((w, j) => (j < 2 ? Math.floor(w * W) - 1 : Math.ceil(w * W) + 1) / W) : [0, 0, BREITE, c.height / W];
    g.setTransform(W, 0, 0, W, 0, 0);
    g.save();
    g.beginPath(); g.rect(feld[0], feld[1], feld[2] - feld[0], feld[3] - feld[1]); g.clip();
    maleFeld(g, i, feld, W);
    g.restore();
  }
  let scharfV = null;
  /** Sichtbaren Ausschnitt in voller Schärfe zeichnen. feld/i: nur diesen Teil erneuern. */
  function maleScharf(i, feld) {
    if (feld && !scharfV) return;
    if (!feld) {
      if (v.s <= basis * 1.02) { scharf.hidden = true; scharfV = null; return; }
      scharfV = { ...v };
      const [W, H] = [Math.round(breite * dpr), Math.round(hoehe * dpr)];
      if (scharf.width !== W || scharf.height !== H) { scharf.width = W; scharf.height = H; } else { sc.setTransform(1, 0, 0, 1, 0, 0); sc.clearRect(0, 0, W, H); }
      scharf.style.cssText = `width:${breite / v.s}px;height:${hoehe / v.s}px;transform:translate(${-v.x / v.s}px,${-v.y / v.s}px)`;
      scharf.hidden = false;
    }
    const k = scharfV.s * dpr, [a, b] = feld ? [i, i] : sichtbar();
    for (let j = a; j <= b; j++) {
      const t = topVon(j), sicht = [Math.max(0, -scharfV.x / scharfV.s), Math.max(0, -scharfV.y / scharfV.s - t), Math.min(BREITE, (breite - scharfV.x) / scharfV.s), Math.min(HOEHE, (hoehe - scharfV.y) / scharfV.s - t)];
      let f = feld ? [Math.max(sicht[0], feld[0]), Math.max(sicht[1], feld[1]), Math.min(sicht[2], feld[2]), Math.min(sicht[3], feld[3])] : sicht;
      if (f[0] >= f[2] || f[1] >= f[3]) continue;
      if (feld) f = [f[0] - 1, f[1] - 1, f[2] + 1, f[3] + 1];
      sc.setTransform(k, 0, 0, k, scharfV.x * dpr, (scharfV.y + t * scharfV.s) * dpr);
      sc.save(); sc.beginPath(); sc.rect(f[0], f[1], f[2] - f[0], f[3] - f[1]); sc.clip();
      maleFeld(sc, j, f, k);
      sc.restore();
    }
  }
  const maleTeil = (i, feld) => { maleSeite(i, feld); maleScharf(i, feld ?? [0, 0, BREITE, HOEHE]); };

  /** Für jede Seite ein leichtes Element; das schwere Bild bekommen nur die sichtbaren und ihre Nachbarn. */
  function legeSeiten() {
    const da = new Set(seiten.map(s => s.id));
    for (const [id, d] of divs) if (!da.has(id)) { gibFrei(d); d.el.remove(); divs.delete(id); }
    seiten.forEach((s, i) => {
      let d = divs.get(s.id);
      if (!d) {
        const e = document.createElement('div');
        e.className = 'bseite';
        welt.insertBefore(e, scharf);
        divs.set(s.id, d = { el: e, c: null, g: null });
      }
      d.el.style.transform = `translate(0,${topVon(i)}px)`;
      d.el.style.background = GRUND[s.grund === 'dunkel' ? 'dunkel' : 'hell'];
    });
    knopfNeu.style.transform = `translate(0,${topVon(seiten.length)}px)`;
  }
  /** Hintergrundbilder (Foto, PDF-Seite) nur für die Nähe laden und wieder hergeben. Ein ganzes PDF auf einmal wäre fürs iPad zu viel. */
  function ladeBilder(a, b) {
    if (!h.holeBild) return;
    const nah = new Set();
    for (let i = Math.max(0, a - 1); i <= Math.min(seiten.length - 1, b + 1); i++) if (seiten[i].bild) nah.add(seiten[i].bild);
    for (const p of bilder.keys()) if (!nah.has(p)) bilder.delete(p);
    for (const p of nah) if (!bilder.has(p)) {
      const platz = {};
      bilder.set(p, platz);
      h.holeBild(p).then(x => { if (bilder.get(p) !== platz) return; bilder.set(p, x); seiten.forEach((s, j) => { if (s.bild === p) maleTeil(j); }); h.beiAenderung?.('bild'); }, () => { if (bilder.get(p) === platz) setTimeout(() => { if (bilder.get(p) === platz) bilder.delete(p); }, 4000); });
    }
  }
  function gibFrei(d) { if (d.c) { d.c.remove(); vorrat.push(d.c); d.c = d.g = null; while (vorrat.length > 2) vorrat.shift().width = 0; } }
  function pflege(rand) {
    const [a, b] = sichtbar(rand), [ka, kb] = sichtbar(1), W = Math.min(2800, Math.round(BREITE * kante)), H = Math.ceil(HOEHE * W / BREITE);
    seiten.forEach((s, i) => { if (i < ka || i > kb) gibFrei(divs.get(s.id)); });
    ladeBilder(ka, kb);
    for (let i = a; i <= b; i++) {
      const d = divs.get(seiten[i].id);
      if (d.c && d.c.width === W) continue;
      if (!d.c) { d.c = vorrat.pop() ?? document.createElement('canvas'); d.g = d.c.getContext('2d', { alpha: false }); d.el.append(d.c); }
      if (d.c.width !== W || d.c.height !== H) { d.c.width = W; d.c.height = H; d.c.style.height = H / W * BREITE + 'px'; }
      maleSeite(i);
    }
  }
  function alleNeu() {
    for (const d of divs.values()) if (d.c) d.c.width = 1;   // zwingt zum Neuzeichnen in der richtigen Größe
    wendeAn(); ruhe(0);
  }

  // ── Ansicht ─────────────────────────────────────────────
  let ruheUhr = 0, bewegt = false;
  const setzeWelt = () => {
    welt.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.s})`;
    lehrer.style.transform = `translate(${v.x}px,${v.y}px)` + (uS && Math.abs(uS - v.s) > 1e-6 ? ` scale(${v.s / uS})` : '');
    if (auswahl) legeBox();
  };
  function wendeAn() { setzeWelt(); if (seiten.length) pflege(0); h.beiAnsicht?.(false); }
  /** Nach dem Loslassen: scharf nachzeichnen, Nachbarseiten vorbereiten. */
  function ruhe(ms = 140) {
    bewegt = true;
    clearTimeout(ruheUhr);
    ruheUhr = setTimeout(() => {
      if (strich || greift()) return ruhe(200);
      bewegt = false;
      if (uS !== v.s) { uS = v.s; lehrer.style.setProperty('--u', v.s + 'px'); }
      setzeWelt();
      maleScharf();
      pflege(1);
      h.beiAnsicht?.(true);
    }, ms);
  }
  const bildAnsicht = proBild(wendeAn);
  let lauf = 0;
  const halt = () => { cancelAnimationFrame(lauf); lauf = 0; };
  /** Weich zu einer Ansicht gleiten. Seitenleiste, Zurückspringen auf Breite, Sprung zu dem, was der Lehrer schreibt. */
  function gleite(ziel, ms = 380) {
    halt();
    ziel = rund(grenze({ ...ziel }));
    if (ruhig.matches || ms === 0) { v = ziel; wendeAn(); return ruhe(0); }
    const a = { ...v }, t0 = performance.now(), kurve = t => 1 - (1 - t) ** 3.4;
    const schritt = t => {
      const k = Math.min(1, (t - t0) / ms), e = kurve(Math.max(0, k));
      v = k < 1 ? { x: a.x + (ziel.x - a.x) * e, y: a.y + (ziel.y - a.y) * e, s: a.s + (ziel.s - a.s) * e } : ziel;
      wendeAn();
      if (k < 1) lauf = requestAnimationFrame(schritt); else { lauf = 0; ruhe(30); }
    };
    lauf = requestAnimationFrame(schritt);
  }
  function schwung(vx, vy) {
    halt();
    let t0 = performance.now();
    const schritt = t => {
      const dt = Math.min(40, t - t0); t0 = t;
      const vorher = { ...v }, n = grenze({ s: v.s, x: v.x + vx * dt, y: v.y + vy * dt });
      const bremse = Math.exp(-dt / 325); vx *= bremse; vy *= bremse;
      v = n; wendeAn();
      if (Math.hypot(vx, vy) > .02 && Math.hypot(n.x - vorher.x, n.y - vorher.y) > .05) lauf = requestAnimationFrame(schritt);
      else { lauf = 0; v = rund(v); setzeWelt(); ruhe(60); }
    };
    lauf = requestAnimationFrame(schritt);
  }
  const zoomUm = (s, px, py) => { s = klemme(s, basis * MIN, basis * MAX); return { s, x: px - (px - v.x) * s / v.s, y: py - (py - v.y) * s / v.s }; };

  // ── Rückgängig ──────────────────────────────────────────
  /** Striche einer oder mehrerer Seiten ersetzen. aend = Map(seitenId → neue Striche) */
  function setzeStriche(aend, { merken = true, feld } = {}) {
    const vor = new Map(), jetzt = new Date().toISOString();
    seiten = seiten.map(s => { if (!aend.has(s.id)) return s; vor.set(s.id, s.striche); return { ...s, striche: aend.get(s.id), geaendert: jetzt }; });
    if (merken) merke(vor, aend);
    if (feld !== null) seiten.forEach((s, i) => { if (aend.has(s.id)) maleTeil(i, feld); });
    h.beiAenderung?.('striche');
  }
  function merke(vor, nach) { historie.push([vor, new Map(nach)]); if (historie.length > 150) historie.shift(); zukunft.length = 0; h.beiRueckgaengig?.(); }
  function gehe(von, zu, k) {
    let e;
    // Schritte zu inzwischen gelöschten Seiten überspringen
    do e = von.pop(); while (e && ![...e[k].keys()].some(id => seiten.some(s => s.id === id)));
    if (!e) return false;
    waehle(null);
    const m = new Map([...e[k]].filter(([id]) => seiten.some(s => s.id === id)));
    zu.push(e);
    const id = [...m.keys()][0], i = seiten.findIndex(s => s.id === id), feld = unterschied(seiten[i].striche, m.get(id));
    setzeStriche(m, { merken: false });
    if (feld) zeigeStelle(i, feld);
    h.beiRueckgaengig?.();
    return true;
  }
  function unterschied(a, b) {
    const A = new Set(a), B = new Set(b);
    let r = null;
    for (const s of [...a.filter(s => !B.has(s)), ...b.filter(s => !A.has(s))]) r = vereint(r, form(s).rahmen);
    return r;
  }
  /** Dorthin gleiten, falls die Stelle nicht ohnehin zu sehen ist. */
  function zeigeStelle(i, [x0, y0, x1, y1], ms) {
    const [ax, ay] = aufSchirm(i, x0, y0), [bx, by] = aufSchirm(i, x1, y1), o = oben + 14, u = hoehe - unten - 10, l = links + 8, r = breite - 8;
    let { x, y } = v;
    if (by > u) y -= by - u;
    if (ay + (y - v.y) < o) y += o - (ay + (y - v.y));
    if (bx > r) x -= bx - r;
    if (ax + (x - v.x) < l) x += l - (ax + (x - v.x));
    if (Math.abs(x - v.x) + Math.abs(y - v.y) > 2) gleite({ s: v.s, x, y }, ms);
  }

  // ── Stift ───────────────────────────────────────────────
  let strich = null;
  const nassWelt = i => nc.setTransform(v.s * dpr, 0, 0, v.s * dpr, v.x * dpr, (v.y + topVon(i) * v.s) * dpr);
  function nassLeer() { nc.setTransform(1, 0, 0, 1, 0, 0); nc.clearRect(0, 0, nass.width, nass.height); }
  function beginne(e) {
    halt();
    waehle(null);
    const o = ort(e.clientX, e.clientY), s = seiten[o.i];
    if (!s) return;
    const marker = werkzeug.art === 'marker';
    if (bewegt) setzeWelt();
    v = rund(v); setzeWelt();
    nassLeer();
    nc.save();
    nassWelt(o.i);
    nc.beginPath(); nc.rect(0, 0, BREITE, HOEHE); nc.clip();
    nc.lineCap = nc.lineJoin = 'round';
    nc.strokeStyle = farbe({ w: werkzeug.art, f: werkzeug.farbe }, s.grund);
    nass.style.opacity = marker ? DECKKRAFT : 1;
    strich = { pid: e.pointerId, i: o.i, id: s.id, marker, P: [], druck: druckVon(e), fertigBis: 0, gerade: false, uhr: 0, halt: [e.clientX, e.clientY], t: e.timeStamp };
    fuege(e);
    h.beiStift?.(true);
  }
  const druckVon = e => (e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : e.pointerType === 'pen' ? .3 : .5);
  function fuege(e) {
    const S = strich, x = (e.clientX - v.x) / v.s, y = (e.clientY - v.y) / v.s - topVon(S.i), P = S.P, n = P.length;
    if (n && Math.hypot(x - P[n - 3], y - P[n - 2]) * v.s < .7) return;
    S.druck += (druckVon(e) - S.druck) * .45;
    P.push(x, y, S.druck);
  }
  function maleNass() {
    const { P, marker } = strich, b = werkzeug.breite;
    // Das letzte Stück ist vorläufig und wird mit dem nächsten Punkt noch einmal gezeichnet.
    for (let i = strich.fertigBis; i < P.length; i += 3) {
      nc.lineWidth = marker ? b : breiteVon(b, P[i + 2]);
      nc.beginPath(); stueck(nc, P, i); nc.stroke();
    }
    strich.fertigBis = Math.max(0, P.length - 3);
  }
  function maleGerade() {
    const { P, marker } = strich;
    nc.save(); nc.setTransform(1, 0, 0, 1, 0, 0); nc.clearRect(0, 0, nass.width, nass.height); nc.restore();
    nc.lineWidth = marker ? werkzeug.breite : breiteVon(werkzeug.breite, P[2]);
    nc.stroke(pfadVon(P));
  }
  function geradeZu(x, y) {
    const P = strich.P;
    let dx = x - P[0], dy = y - P[1];
    const w = Math.atan2(dy, dx), r = Math.round(w / (Math.PI / 2)) * (Math.PI / 2);
    if (Math.abs(w - r) < .045) { const l = Math.hypot(dx, dy); dx = Math.round(Math.cos(r)) * l; dy = Math.round(Math.sin(r)) * l; }
    strich.P = [P[0], P[1], strich.mittel, P[0] + dx, P[1] + dy, strich.mittel];
    maleGerade();
  }
  /** Am Ende kurz stillhalten: Aus einem fast geraden Strich wird eine gerade Linie. */
  function geraderStrich() {
    const S = strich;
    if (!S || S.gerade || !fastGerade(S.P)) return;
    S.gerade = true;
    let d = 0;
    for (let i = 2; i < S.P.length; i += 3) d += S.P[i];
    S.mittel = d / (S.P.length / 3);
    geradeZu(S.P[S.P.length - 3], S.P[S.P.length - 2]);
  }
  function ziehe(e) {
    const S = strich;
    if (Math.hypot(e.clientX - S.halt[0], e.clientY - S.halt[1]) > 4) { S.halt = [e.clientX, e.clientY]; clearTimeout(S.uhr); if (!S.gerade) S.uhr = setTimeout(geraderStrich, 480); }
    if (S.gerade) return geradeZu((e.clientX - v.x) / v.s, (e.clientY - v.y) / v.s - topVon(S.i));
    const l = e.getCoalescedEvents?.() ?? [];
    for (const c of l.length ? l : [e]) fuege(c);
    maleNass();
  }
  function beende(gilt) {
    const S = strich;
    strich = null;
    clearTimeout(S.uhr);
    nc.restore();
    const i = seiten.findIndex(s => s.id === S.id);
    if (gilt && i >= 0 && S.P.length) {
      const neu = { id: neueId(), w: S.marker ? 'marker' : 'stift', f: werkzeug.farbe, b: werkzeug.breite, p: packe(duenne(S.P)) }, seite = seiten[i];
      setzeStriche(new Map([[S.id, [...seite.striche, neu]]]), { feld: null });
      // Stiftstriche einfach obendrauf; Marker gehört unter die Schrift, dafür das Feld neu zeichnen.
      if (S.marker) maleTeil(i, form(neu).rahmen);
      else {
        const d = divs.get(S.id);
        if (d.c) { const W = d.c.width / BREITE; d.g.setTransform(W, 0, 0, W, 0, 0); zeichne(d.g, neu, seite.grund); }
        if (scharfV) { const k = scharfV.s * dpr; sc.setTransform(k, 0, 0, k, scharfV.x * dpr, (scharfV.y + topVon(i) * scharfV.s) * dpr); sc.save(); sc.beginPath(); sc.rect(0, 0, BREITE, HOEHE); sc.clip(); zeichne(sc, neu, seite.grund); sc.restore(); }
      }
    }
    nassLeer();
    nass.style.opacity = '';
    h.beiStift?.(false);
  }

  // ── Radierer ────────────────────────────────────────────
  let radiert = null;
  const radius = () => Math.max(werkzeug.breite, 6 / v.s);
  function ringAn(e) { const r = radius() * v.s; ring.hidden = false; ring.style.cssText = `width:${2 * r}px;height:${2 * r}px;transform:translate(${e.clientX - r}px,${e.clientY - r}px)`; }
  const radierBild = proBild(() => { for (const [i, f] of radiert?.felder ?? []) maleTeil(i, f); radiert?.felder.clear(); });
  function radiere(e) {
    const l = e.getCoalescedEvents?.() ?? [];
    for (const c of l.length ? l : [e]) {
      const o = ort(c.clientX, c.clientY), a = radiert.letzt?.i === o.i ? radiert.letzt : o, r = radius(), s = seiten[o.i];
      radiert.letzt = o;
      h.radiereLehrer?.(s, o.x, o.y, r);
      let feld = null;
      const neu = s.striche.flatMap(x => {
        if (werkzeug.genau) { const t = schneide(x, a.x, a.y, o.x, o.y, r, neueId); if (!t) return [x]; feld = vereint(feld, form(x).rahmen); return t; }
        if (!trifft(x, a.x, a.y, o.x, o.y, r)) return [x];
        feld = vereint(feld, form(x).rahmen);
        return [];
      });
      if (!feld) continue;
      if (!radiert.vor.has(s.id)) radiert.vor.set(s.id, s.striche);
      seiten = seiten.map(x => (x === s ? { ...s, striche: neu } : x));
      radiert.felder.set(o.i, vereint(radiert.felder.get(o.i), feld));
    }
    ringAn(e);
    radierBild.soll();
  }
  function radiertFertig() {
    radierBild.aus();
    for (const [i, f] of radiert.felder) maleTeil(i, f);
    const { vor } = radiert;
    radiert = null;
    ring.hidden = true;
    if (vor.size) { const t = new Date().toISOString(); seiten = seiten.map(s => (vor.has(s.id) ? { ...s, geaendert: t } : s)); merke(vor, new Map(seiten.filter(s => vor.has(s.id)).map(s => [s.id, s.striche]))); h.beiAenderung?.('striche'); }
    h.beiStift?.(false);
  }

  // ── Lasso ───────────────────────────────────────────────
  let lasso = null, auswahl = null;                    // auswahl = { id, ids:Set, rahmen, dx, dy, k }
  function maleLasso() {
    const { V, i } = lasso;
    nassLeer(); nassWelt(i);
    nc.beginPath();
    for (let j = 0; j < V.length; j += 2) nc.lineTo(V[j], V[j + 1]);
    nc.closePath();
    nc.fillStyle = 'rgba(10,132,255,.1)'; nc.fill();
    nc.strokeStyle = '#0A84FF'; nc.lineWidth = 2 / v.s; nc.setLineDash([7 / v.s, 5 / v.s]); nc.stroke(); nc.setLineDash([]);
  }
  function lassoFertig() {
    const { V, i } = lasso, s = seiten[i];
    lasso = null;
    nassLeer();
    h.beiStift?.(false);
    if (V.length > 8 && s) waehle(s.id, s.striche.filter(x => gefangen(x, V)).map(x => x.id));
  }
  function waehle(id, ids = []) {
    if (!id || !ids.length) { if (auswahl) { auswahl = null; box.hidden = true; h.beiAuswahl?.(null); } return; }
    const s = seiten.find(x => x.id === id), g = new Set(ids);
    auswahl = { id, ids: g, rahmen: s.striche.filter(x => g.has(x.id)).reduce((r, x) => vereint(r, form(x).rahmen), null), dx: 0, dy: 0, k: 1 };
    box.hidden = false;
    legeBox();
    h.beiAuswahl?.(auswahl);
  }
  const auswahlFeld = () => { const { rahmen: r, dx, dy, k } = auswahl; return [r[0] + dx - 8, r[1] + dy - 8, r[0] + (r[2] - r[0]) * k + dx + 8, r[1] + (r[3] - r[1]) * k + dy + 8]; };
  function legeBox() {
    const i = seiten.findIndex(s => s.id === auswahl.id);
    if (i < 0) return waehle(null);
    const f = auswahlFeld(), [x, y] = aufSchirm(i, f[0], f[1]);
    box.style.cssText = `transform:translate(${x}px,${y}px);width:${(f[2] - f[0]) * v.s}px;height:${(f[3] - f[1]) * v.s}px`;
    h.beiAuswahl?.(auswahl, [x, y, (f[2] - f[0]) * v.s, (f[3] - f[1]) * v.s]);
  }
  let schiebt = null;
  const schiebBild = proBild(() => {
    if (!schiebt || !auswahl) return;
    const { rahmen: r, dx, dy, k } = auswahl, i = seiten.findIndex(s => s.id === auswahl.id), [ox, oy] = aufSchirm(i, r[0], r[1]);
    nass.style.transformOrigin = `${ox}px ${oy}px`;
    nass.style.transform = `translate(${dx * v.s}px,${dy * v.s}px) scale(${k})`;
    legeBox();
  });
  function schiebeStart(e) {
    const i = seiten.findIndex(s => s.id === auswahl.id), s = seiten[i];
    schiebt = { pid: e.pointerId, x: e.clientX, y: e.clientY, groesse: !!e.target.closest('.griff'), an: false, los: () => {
      schiebt.an = true;
      auswahl.ids.forEach(x => verborgen.add(x));
      nassLeer(); nassWelt(i);
      for (const x of s.striche) if (auswahl.ids.has(x.id)) zeichne(nc, x, s.grund);
      maleTeil(i, auswahl.rahmen);
      box.classList.add('zieht');
    } };
    box.setPointerCapture?.(e.pointerId);
  }
  function schiebeWeiter(e) {
    const dx = (e.clientX - schiebt.x) / v.s, dy = (e.clientY - schiebt.y) / v.s;
    if (!schiebt.an) { if (Math.hypot(dx, dy) * v.s < 5) return; schiebt.los(); }
    if (schiebt.groesse) { const r = auswahl.rahmen, w = r[2] - r[0], hh = r[3] - r[1]; auswahl.k = klemme(Math.max((w + dx) / w, (hh + dy) / hh), .25, 5); } else { auswahl.dx = dx; auswahl.dy = dy; }
    schiebBild.soll();
  }
  function schiebeFertig(gilt) {
    const war = schiebt;
    schiebt = null;
    schiebBild.aus();
    box.classList.remove('zieht');
    if (!war.an) return;
    verborgen.clear();
    nassLeer();
    nass.style.transform = nass.style.transformOrigin = '';
    const { id, ids, dx, dy, k, rahmen } = auswahl, i = seiten.findIndex(s => s.id === id), s = seiten[i];
    if (!gilt || (!dx && !dy && k === 1)) { auswahl.dx = auswahl.dy = 0; auswahl.k = 1; maleTeil(i, rahmen); return legeBox(); }
    // Mitte über einer anderen Seite losgelassen? Dann wandern die Striche dorthin.
    const Y = topVon(i) + rahmen[1] + dy + (rahmen[3] - rahmen[1]) * k / 2, z = klemme(Math.floor((Y + LUECKE / 2) / (HOEHE + LUECKE)), 0, seiten.length - 1), versatz = topVon(i) - topVon(z);
    const bewegt = x => verschoben(x, dx, dy + versatz, x.id, k, rahmen[0], rahmen[1]);
    const m = z === i ? new Map([[id, s.striche.map(x => (ids.has(x.id) ? bewegt(x) : x))]])
      : new Map([[id, s.striche.filter(x => !ids.has(x.id))], [seiten[z].id, [...seiten[z].striche, ...s.striche.filter(x => ids.has(x.id)).map(bewegt)]]]);
    setzeStriche(m);
    waehle(seiten[z].id, [...ids]);
  }
  const mitAuswahl = f => { const s = auswahl && seiten.find(x => x.id === auswahl.id); if (s) f(s, auswahl.ids); };

  // ── Zeiger: Stift und Maus zeichnen, Finger schieben ────
  const finger = new Map();
  let griff = null, stiftZeit = 0, tippen = null;
  const greift = () => finger.size > 0 && griff?.an;
  const rohr = e => (e.pointerType === 'touch' && !h.fingerZeichnet?.() ? 'finger' : 'stift');
  function werkzeugAn(e) {
    const radier = werkzeug.art === 'radierer' || (e.pointerType === 'pen' && e.buttons & 32);
    if (radier) { halt(); waehle(null); radiert = { pid: e.pointerId, vor: new Map(), felder: new Map(), letzt: null }; h.beiStift?.(true); radiere(e); }
    else if (werkzeug.art === 'lasso') { halt(); waehle(null); const o = ort(e.clientX, e.clientY); lasso = { pid: e.pointerId, i: o.i, V: [o.x, o.y] }; h.beiStift?.(true); }
    else beginne(e);
  }
  function brichAb() {
    if (strich) beende(false);
    if (lasso) { lasso = null; nassLeer(); h.beiStift?.(false); }
    if (radiert) radiertFertig();
  }
  const punkte = () => [...finger.values()];
  function griffNeu() {
    const l = punkte();
    if (!l.length) { griff = null; return; }
    const mx = l.reduce((n, p) => n + p.x, 0) / l.length, my = l.reduce((n, p) => n + p.y, 0) / l.length;
    griff = { an: griff?.an ?? false, n: l.length, mx, my, d: l.length > 1 ? Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) : 0, v: { ...v }, spur: [[performance.now(), mx, my]], zoomt: griff?.zoomt ?? false };
  }
  function bewegeFinger() {
    const l = punkte(), g = griff, mx = l.reduce((n, p) => n + p.x, 0) / l.length, my = l.reduce((n, p) => n + p.y, 0) / l.length;
    if (!g.an) { if (Math.hypot(mx - g.mx, my - g.my) < 6 && !(g.d && Math.abs(Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) - g.d) > 8)) return; g.an = true; if (tippen) tippen.weg = true; }
    let s = g.v.s;
    if (g.d) { const q = Math.hypot(l[0].x - l[1].x, l[0].y - l[1].y) / g.d; if (Math.abs(q - 1) > .04 || g.zoomt) { g.zoomt = true; s = klemme(g.v.s * q, basis * MIN, basis * MAX); } }
    v = grenze({ s, x: mx - (g.mx - g.v.x) * s / g.v.s, y: my - (g.my - g.v.y) * s / g.v.s });
    g.spur.push([performance.now(), mx, my]);
    if (g.spur.length > 6) g.spur.shift();
    bildAnsicht.soll();
  }
  function fingerWeg(e, abbruch) {
    if (!finger.delete(e.pointerId)) return;
    const g = griff;
    if (tippen && !finger.size) {
      const t = tippen;
      tippen = null;
      if (!t.weg && !abbruch && performance.now() - t.t < 320) {
        if (t.max === 2) rueckgaengig(); else if (t.max === 3) wiederholen(); else if (t.max === 1) { const o = ort(e.clientX, e.clientY); waehle(null); h.tipp?.(seiten[o.i], o.x, o.y, e); }
      }
    }
    if (finger.size) return griffNeu();
    griff = null;
    if (!g?.an) return;
    const [t0, x0, y0] = g.spur[0], [t1, x1, y1] = g.spur.at(-1), dt = t1 - t0;
    // Fast auf Seitenbreite? Dann einrasten.
    if (g.zoomt && Math.abs(v.s / basis - 1) < .07) return gleite({ s: basis, x: v.x, y: v.y * basis / v.s + (1 - basis / v.s) * hoehe / 2 }, 220);
    if (!abbruch && !g.zoomt && dt > 0 && performance.now() - t1 < 60) { const vx = (x1 - x0) / dt, vy = (y1 - y0) / dt; if (Math.hypot(vx, vy) > .15) return schwung(vx, vy); }
    v = rund(v); wendeAn(); ruhe();
  }

  el.addEventListener('pointerdown', e => {
    if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault();
    if (document.activeElement?.matches?.('input,textarea')) document.activeElement.blur();
    if (box.contains(e.target) && !schiebt && auswahl) return schiebeStart(e);
    if (rohr(e) === 'stift') {
      const stift = e.pointerType !== 'touch';
      if (stift) { stiftZeit = performance.now(); if (finger.size) { finger.clear(); griff = tippen = null; } }
      if (strich || lasso || radiert) {
        // Zweiter Finger beim Zeichnen mit dem Finger: Es war doch Schieben oder Zoomen gemeint.
        if (e.pointerType === 'touch') { const pid = (strich ?? lasso ?? radiert).pid, f = vorher.get(pid); if (f) { brichAb(); finger.set(pid, f); finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); tippen = { t: performance.now(), max: 2, weg: false }; griffNeu(); capture(e); } }
        return;
      }
      if (finger.size) { finger.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (tippen) tippen.max = Math.max(tippen.max, finger.size); griffNeu(); return capture(e); }
      vorher.set(e.pointerId, { x: e.clientX, y: e.clientY });
      capture(e);
      return werkzeugAn(e);
    }
    // Handballen: Solange der Stift schreibt oder gerade geschrieben hat, zählen Finger nicht.
    if (strich || lasso || radiert || schiebt || performance.now() - stiftZeit < 160 || Math.max(e.width, e.height) > 90) return;
    halt();
    if (!finger.size) tippen = { t: performance.now(), max: 1, weg: false };
    finger.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (tippen) tippen.max = Math.max(tippen.max, finger.size);
    capture(e);
    griffNeu();
  });
  const vorher = new Map();
  const capture = e => { try { el.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ } };
  el.addEventListener('pointermove', e => {
    if (vorher.has(e.pointerId)) vorher.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType !== 'touch') stiftZeit = e.buttons ? performance.now() : stiftZeit;
    if (strich?.pid === e.pointerId) return ziehe(e);
    if (radiert?.pid === e.pointerId) return radiere(e);
    if (lasso?.pid === e.pointerId) { const o = ort(e.clientX, e.clientY, lasso.i), V = lasso.V; if (Math.hypot(o.x - V.at(-2), o.y - V.at(-1)) * v.s > 3) { V.push(o.x, o.y); maleLasso(); } return; }
    if (schiebt?.pid === e.pointerId) return schiebeWeiter(e);
    const f = finger.get(e.pointerId);
    if (f) { f.x = e.clientX; f.y = e.clientY; bewegeFinger(); }
  });
  const hoch = abbruch => e => {
    vorher.delete(e.pointerId);
    if (strich?.pid === e.pointerId) { stiftZeit = e.pointerType === 'touch' ? stiftZeit : performance.now(); return beende(!abbruch || strich.P.length > 24); }
    if (radiert?.pid === e.pointerId) return radiertFertig();
    if (lasso?.pid === e.pointerId) return lassoFertig();
    if (schiebt?.pid === e.pointerId) return schiebeFertig(!abbruch);
    fingerWeg(e, abbruch);
  };
  el.addEventListener('pointerup', hoch(false));
  el.addEventListener('pointercancel', hoch(true));
  el.addEventListener('wheel', e => {
    e.preventDefault();
    halt();
    v = e.ctrlKey || e.metaKey ? grenze(zoomUm(v.s * Math.exp(-klemme(e.deltaY, -60, 60) * .01), e.clientX, e.clientY)) : grenze({ s: v.s, x: v.x - e.deltaX, y: v.y - e.deltaY });
    bildAnsicht.soll(); ruhe();
  }, { passive: false });
  // iOS: keine Lupe, kein Markieren, kein Doppeltipp-Zoom auf der Schreibfläche
  el.addEventListener('touchstart', e => { if (!e.target.closest('button') && e.cancelable) e.preventDefault(); }, { passive: false });
  knopfNeu.addEventListener('click', () => { const s = seiten.at(-1); api.neueSeite(neueSeite(s?.papier, s?.grund)); });

  const rueckgaengig = () => gehe(historie, zukunft, 0), wiederholen = () => gehe(zukunft, historie, 1);
  const beobachter = new ResizeObserver(() => { if (el.offsetWidth && (el.offsetWidth !== breite || el.offsetHeight !== hoehe)) miss(); });
  beobachter.observe(el);

  const api = {
    get seiten() { return seiten; },
    get ansicht() { return { ...v, basis, breite, hoehe, links, oben, unten }; },
    get zeichnet() { return !!(strich || radiert || lasso || schiebt); },
    get auswahl() { return auswahl; },
    lehrerebene: lehrer, topVon, ort, aufSchirm, sichtbar, bilder,
    /** Seiten von außen setzen (Öffnen, Abgleich). Gleich gebliebene Seiten werden nicht neu gezeichnet. */
    setze(neu, { erste = false } = {}) {
      const alt = new Map(seiten.map(s => [s.id, s]));
      seiten = neu;
      if (erste || !breite) { historie.length = zukunft.length = 0; breite = 0; miss(); return; }
      legeSeiten();
      v = grenze(v);
      seiten.forEach((s, i) => { const a = alt.get(s.id); if (a !== s && (!a || a.striche !== s.striche || a.papier !== s.papier || a.grund !== s.grund || a.bild !== s.bild)) maleTeil(i); });
      wendeAn(); ruhe(0);
    },
    /** Eine Seite ändern (Papier, Lehrerebene …), ohne die Striche anzufassen. */
    aendere(id, teil, malen = true) {
      seiten = seiten.map(s => (s.id === id ? { ...s, ...teil, geaendert: new Date().toISOString() } : s));
      if (malen) { legeSeiten(); const i = seiten.findIndex(s => s.id === id); if (i >= 0) maleTeil(i); }
      h.beiAenderung?.('seite');
    },
    neueSeite(s, i = seiten.length, hin = true) {
      seiten = [...seiten.slice(0, i), { ...s, geaendert: new Date().toISOString() }, ...seiten.slice(i)];
      legeSeiten(); wendeAn(); ruhe(0);
      h.beiAenderung?.('seiten');
      if (hin) gleite({ s: v.s, x: v.x, y: oben - topVon(i) * v.s });
      return seiten[i];
    },
    entferneSeite(id) {
      const i = seiten.findIndex(s => s.id === id), s = seiten[i];
      if (!s) return null;
      waehle(null);
      seiten = seiten.filter(x => x !== s);
      if (!seiten.length) seiten = [neueSeite(s.papier, s.grund)];
      legeSeiten(); v = rund(grenze(v)); wendeAn(); ruhe(0);
      h.beiAenderung?.('seiten', [id]);
      return () => api.neueSeite({ ...s, id: neueId() }, Math.min(i, seiten.length));
    },
    leere(id) { const s = seiten.find(x => x.id === id); if (s?.striche.length) setzeStriche(new Map([[id, []]])); },
    werkzeug(w) { if (w.art && w.art !== 'lasso') waehle(null); werkzeug = { ...werkzeug, ...w }; },
    rueckgaengig, wiederholen, kannZurueck: () => historie.length > 0, kannVor: () => zukunft.length > 0,
    waehle,
    loescheAuswahl() { mitAuswahl((s, ids) => { waehle(null); setzeStriche(new Map([[s.id, s.striche.filter(x => !ids.has(x.id))]])); }); },
    faerbeAuswahl(f) { mitAuswahl((s, ids) => { const l = [...ids]; setzeStriche(new Map([[s.id, s.striche.map(x => (ids.has(x.id) && x.w !== 'marker' ? { ...x, f } : x))]])); waehle(s.id, l); }); },
    verdoppleAuswahl() { mitAuswahl((s, ids) => { const neu = s.striche.filter(x => ids.has(x.id)).map(x => verschoben(x, 28, 28, neueId())); setzeStriche(new Map([[s.id, [...s.striche, ...neu]]])); waehle(s.id, neu.map(x => x.id)); }); },
    /** Platz für die Seitenleiste links. Das Whiteboard gleitet zur Seite und bleibt groß. */
    rand(l, ms = 420) {
      if (l === links) return;
      const z = v.s / basis, obenY = (oben - v.y) / v.s, mitteX = (links + (breite - links) / 2 - v.x) / v.s;
      links = l;
      basis = Math.round(breite - links) / BREITE; kante = basis * dpr;
      legeSeiten();
      const s = basis * z;
      gleite({ s, x: links + (breite - links) / 2 - mitteX * s, y: oben - obenY * s }, ms);
    },
    unten(n) { unten = n; v = grenze(v); setzeWelt(); },
    gleite, zeigeStelle,
    zuSeite(i) { gleite({ s: v.s, x: v.x, y: oben - topVon(i) * v.s }); },
    aktuelleSeite() { return ort(breite / 2, hoehe * .42).i; },
    ganzeBreite() { gleite({ s: basis, x: 0, y: hoehe / 2 - (hoehe / 2 - v.y) * basis / v.s }); },
    miss,
    /** Nur den oberen Rand neu messen, z. B. wenn dort ein Blatt aus dem Ordner liegt. */
    messeOben() { oben = obererRand(); return api.ansicht; },
    /** Bild eines Ausschnitts, z. B. für den Lehrer. feld in Einheiten der Seite i. dazu(c, seite) zeichnet noch etwas drüber. */
    male(c, i, feld, k, dazu) {
      c.save();
      c.setTransform(k, 0, 0, k, -feld[0] * k, -feld[1] * k);
      // Das fertige Seitenbild wiederverwenden, statt alle Striche neu zu malen: Sonst hakt der Stift, während der Lehrer zusieht.
      const d = divs.get(seiten[i].id), q = d?.c ? d.c.width / BREITE : 0;
      if (q >= k * .8) {
        const [x, y, r, u] = [Math.max(0, feld[0]), Math.max(0, feld[1]), Math.min(BREITE, feld[2]), Math.min(HOEHE, feld[3])];
        c.imageSmoothingQuality = 'high';
        if (r > x && u > y) c.drawImage(d.c, x * q, y * q, (r - x) * q, (u - y) * q, x, y, r - x, u - y);
      } else maleFeld(c, i, feld, k);
      dazu?.(c, seiten[i]);
      c.restore();
    },
    weg() { halt(); clearTimeout(ruheUhr); beobachter.disconnect(); if (strich) beende(true); for (const d of divs.values()) gibFrei(d); for (const c of [...vorrat, nass, scharf]) c.width = 0; el.innerHTML = ''; },
  };
  return api;
}
