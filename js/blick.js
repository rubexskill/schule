// Was der Lehrer vom Whiteboard zu sehen bekommt. Je kleiner der Ausschnitt, desto mehr Bildpunkte hat jedes Zeichen:
// Live bekommt jedes Bild nur ein festes, kleines Kontingent, egal wie groß es ist. Darum zwei Arten von Bildern:
//   schrift     nur die Zeilen, in denen gerade geschrieben wurde, groß
//   ueberblick  alles, was auf dem Bildschirm zu sehen ist
// Beide ohne Kästchen und Linien, immer dunkle Schrift auf Weiß, auch von dunklem Papier.
import { BREITE, HOEHE, form, zeichne, vereint, beruehrt, dicke } from './strich.js';
import { bildFeld, umbruch } from './brett.js';
import { klemme } from './hilfe.js';

const STREIFEN = 30;                          // Bildpunkte oben für die Beschriftung
const hoch = f => f[3] - f[1], breit = f => f[2] - f[0];

/**
 * Welcher Ausschnitt gehört zu dem, was gerade geschrieben wurde? striche: alle der Seite, frisch: Set der neuen Kennungen.
 * Nimmt die ganze Zeile dazu und die Zeile darüber, damit der Zusammenhang stimmt. → [x0, y0, x1, y1] oder null
 */
export function schreibfeld(striche, frisch, max = 420) {
  const S = striche.filter(x => x.w !== 'marker'), F = S.filter(x => frisch.has(x.id));
  if (!F.length) return null;
  let r = null;
  // Vom letzten Strich rückwärts: Hat er viel auf einmal geschrieben, zählt das Ende.
  for (const x of F.toReversed()) { const n = vereint(r, form(x).rahmen); if (r && hoch(n) > max) break; r = n; }
  const nimm = (geht, max) => { for (let neu = true; neu;) { neu = false; for (const x of S) { const f = form(x).rahmen; if (f[0] >= r[0] && f[1] >= r[1] && f[2] <= r[2] && f[3] <= r[3]) continue; if (!geht(f)) continue; const n = vereint(r, f); if (hoch(n) <= max) { r = n; neu = true; } } } };
  nimm(f => { const m = (f[1] + f[3]) / 2, a = Math.max(0, f[0] - r[2], r[0] - f[2]); return a < 150 && m > r[1] - 14 && m < r[3] + 14; }, max + 50);
  const oben = r[1], x0 = r[0] - 80, x1 = r[2] + 80;
  nimm(f => f[3] < oben + 6 && f[3] > oben - 60 && f[1] > oben - 130 && f[2] > x0 && f[0] < x1, 560);
  // Die Zeile darüber ganz, nicht mitten im Term abgeschnitten
  nimm(f => { const m = (f[1] + f[3]) / 2; return m < oben && m > r[1] && Math.max(0, f[0] - r[2], r[0] - f[2]) < 60; }, max + 140);
  const W = Math.max(380, breit(r) + 56), H = Math.max(200, hoch(r) + 56), mx = (r[0] + r[2]) / 2, my = (r[1] + r[3]) / 2;
  const a = klemme(mx - W / 2, 0, Math.max(0, BREITE - W)), b = klemme(my - H / 2, 0, Math.max(0, HOEHE - H));
  return [a, b, Math.min(BREITE, a + W), Math.min(HOEHE, b + H)];
}

/** Alles Beschriebene im sichtbaren Bereich, ohne leere Ränder. Je weniger Weiß, desto größer die Schrift. seiten: [[Nummer, Lage]] */
export function inhaltsfeld(brett, seiten, sicht) {
  let r = null;
  for (const [i, t] of seiten) {
    const s = brett.seiten[i], dazu = f => { const g = [f[0], f[1] + t, f[2], f[3] + t]; if (beruehrt(g, sicht)) r = vereint(r, g); }, b = s.bild && brett.bilder.get(s.bild);
    for (const x of s.striche) dazu(form(x).rahmen);
    for (const e of s.lehrer ?? []) dazu([e.x, e.y, e.x + e.b, e.y + (e.h ?? 60)]);
    if (b?.width) { const f = bildFeld(b); dazu([f[0], f[1], f[0] + f[2], f[1] + f[3]]); }
    if (s.kopf) dazu([40, 40, 960, 130]);
  }
  if (!r) return null;
  const W = Math.max(420, breit(r) + 60), H = Math.max(260, hoch(r) + 60), x = klemme((r[0] + r[2] - W) / 2, 0, Math.max(0, BREITE - W)), y = Math.max(0, (r[1] + r[3] - H) / 2);
  // Eine angeschnittene Zeile am Rand darf ganz mit drauf, aber nicht beliebig viel mehr als zu sehen ist.
  return [x, Math.max(y, sicht[1] - 60), Math.min(BREITE, x + W), Math.min(y + H, sicht[3] + 60)];
}

/** Eine Seite sauber malen: ohne Papiermuster, dunkle Schrift, dünne Striche etwas kräftiger. feld in Einheiten, k = Bildpunkte pro Einheit, ganze = nur Striche, die überwiegend im Feld liegen */
export function maleRein(c, s, feld, k, { bilder, schrift, ganze } = {}) {
  c.save();
  c.fillStyle = '#fff'; c.fillRect(feld[0], feld[1], breit(feld), hoch(feld));
  const b = s.bild && bilder?.get(s.bild);
  if (b?.width) { const m = bildFeld(b); c.imageSmoothingQuality = 'high'; c.drawImage(b, ...m); }
  if (s.kopf) { c.textBaseline = 'alphabetic'; c.fillStyle = '#1C1C1E'; umbruch(c, s.kopf.text ?? '', 860, '600 27px Inter,sans-serif').slice(0, 6).forEach((z, i) => c.fillText(z, 60, 108 + i * 36)); }
  const mind = 2.4 / k;
  for (const m of [true, false]) for (const x of s.striche) {
    const f = form(x).rahmen;
    if ((x.w === 'marker') !== m || !beruehrt(f, feld)) continue;
    // Halbe Zeichen einer fremden Zeile am Rand verleiten nur zum Raten.
    if (ganze && !m && !beruehrt([(f[0] + f[2]) / 2, (f[1] + f[3]) / 2, (f[0] + f[2]) / 2, (f[1] + f[3]) / 2], feld)) continue;
    zeichne(c, !m && dicke(x.b, .35) < mind ? kraeftig(x, mind / dicke(1, .35)) : x, 'hell');
  }
  schrift?.maleInBild(c, { ...s, grund: 'hell' });
  c.restore();
}
/** Derselbe Strich, nur dicker. Gemerkt, damit die Punkte nicht jedes Mal neu berechnet werden. */
const dick = new WeakMap();
function kraeftig(x, b) {
  b = Math.round(b * 2) / 2;
  const d = dick.get(x);
  if (d?.b === b) return d;
  const n = { ...x, b };
  dick.set(x, n);
  return n;
}

/**
 * Fertiges Bild mit Beschriftung. teile: [{ i (Seite), oben (Lage der Seite im gemeinsamen Raster), feld }], alle im Raster nebeneinander passend.
 * raster: [x0, y0, x1, y1]. → { c: canvas, karte } – karte rechnet box_2d (0–1000) wieder in Seite und Einheiten um.
 */
export function maleBlick(brett, schrift, { raster, seiten, titel, kante, ganze }) {
  const [x0, y0, x1, y1] = raster, k = Math.min(kante / Math.max(x1 - x0, y1 - y0), 4), c = Object.assign(document.createElement('canvas'), { width: Math.round((x1 - x0) * k), height: Math.round((y1 - y0) * k) + STREIFEN }), g = c.getContext('2d', { alpha: false });
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  for (const [i, t] of seiten) {
    const f = [x0, Math.max(0, y0 - t), x1, Math.min(HOEHE, y1 - t)];
    if (f[3] <= f[1]) continue;
    g.save();
    g.setTransform(k, 0, 0, k, -x0 * k, (t - y0) * k + STREIFEN);
    g.beginPath(); g.rect(f[0], f[1], f[2] - f[0], f[3] - f[1]); g.clip();
    maleRein(g, brett.seiten[i], f, k, { bilder: brett.bilder, schrift, ganze });
    g.restore();
    if (t > y0) { g.fillStyle = '#C7C7CC'; g.fillRect(0, (t - y0) * k + STREIFEN - 2, c.width, 2); }     // Grenze zwischen zwei Seiten
  }
  g.fillStyle = '#EFEFF2'; g.fillRect(0, 0, c.width, STREIFEN);
  g.fillStyle = '#6E6E73'; g.font = '600 17px Inter,sans-serif'; g.textBaseline = 'middle'; g.fillText(titel, 10, STREIFEN / 2 + 1);
  return { c, karte: { w0: x0, h0: y0 - STREIFEN / k, w: c.width / k, h: c.height / k, oben: seiten } };
}
