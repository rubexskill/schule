// Text aus PDFs prüfen und reparieren, Stellen auf einer Seite finden. Nur Rechnen, keine Oberfläche: läuft auch in den Tests ohne Browser.
//
// Warum das nötig ist: Viele Arbeitsblätter enthalten Schriften, deren Zeichen falsch hinterlegt sind.
//   1. Doppelbuchstaben (ti, tt, ff, fi …) kommen als einzelnes Zeichen heraus: „Posi(on“, „Bla8“, „Hafengri>e“ → lässt sich reparieren
//   2. Ganze Zeilen sind Zeichensalat: „ŽŽƚƐďĂƵ“ → lässt sich nur als Bild lesen

/** Zeichen, die in deutschem, englischem oder französischem Schultext nicht vorkommen (Pfeile, Formeln und griechische Einzelbuchstaben sind in Ordnung). */
const FREMD = /[\u0100-\u0151\u0154-\u024F\u0400-\u1CFF\u2C00-\u2DFF\uA000-\uABFF\uE000-\uF8FF\uFFFD\u0000-\u0008\u000E-\u001F]/g;
const GRIECHISCH = /[\u0370-\u03FF]/g, ZWISCHEN = /(?<=[A-Za-zÄÖÜäöüß])["„“*#…!?§$&¬¦–\]\[>₀-₉](?=[A-Za-zÄÖÜäöüß])/g;
/** Ist dieses Wort Zeichensalat? */
export function salat(wort) {
  const w = wort.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
  if (w.length < 3) return /^[\u0100-\u0151\u0154-\u017F\u0180-\u024F]+$/.test(w);
  const f = (w.match(FREMD) ?? []).length + Math.max(0, (w.match(GRIECHISCH) ?? []).length - 1);
  return f >= 2 || (f === 1 && w.length < 8) || (w.match(ZWISCHEN) ?? []).length >= 2;
}
/** Wie viel vom Text ist Zeichensalat? → { kaputt: Seite muss als Bild gelesen werden, text: ohne die unlesbaren Wörter } */
export function pruefe(text) {
  let schlecht = 0, alle = 0;
  const zeilen = text.split('\n').map(z => {
    const W = z.split(' '), S = W.map(salat), n = W.reduce((a, w) => a + w.length, 0), s = W.reduce((a, w, i) => a + (S[i] ? w.length : 0), 0);
    alle += n; schlecht += s;
    return s > n * .5 ? '' : W.filter((_, i) => !S[i]).join(' ');         // Ist die Zeile überwiegend Salat, taugt auch der Rest nichts
  });
  return { kaputt: schlecht >= 50 && schlecht > alle * .035, schlecht, text: schlecht ? zeilen.join('\n').replace(/\n{3,}/g, '\n\n').trim() : text };
}

// ── Doppelbuchstaben reparieren ───────────────────────────
const LIGATUREN = ['ti', 'tt', 'ff', 'fi', 'fl', 'ft', 'tf', 'ffi', 'tti', 'fb', 'fk'];
/** Häufige Schulwörter mit solchen Doppelbuchstaben. Dazu kommen alle heilen Wörter aus dem Dokument selbst. */
const WOERTER = 'relation relationen attribut attribute information informationen mathematik funktion funktionen definition definieren definiert aktion reaktion produktion situation operation addition subtraktion multiplikation division position nation national international tradition politik politische politisch kritik statistik grammatik romantik begriff begriffe stoff stoffe schiff treffen betrifft offen öffentlich öffentliche hoffen kraft kräfte gesellschaft wirtschaft wissenschaft schrift schriftlich oft luft häufig finden findet gefunden finanzen spezifisch grafik grafisch qualifikation fläche flächen einfluss fluss pflicht pflanze pflanzen reflexion konflikt konflikte schnitt schnitte mittel mittelwert mittelpunkt mitte bitte blatt blätter quadratisch quadratische satt matte kette ketten schritt schritte schrittweise unterschiedlich notwendig wichtig wichtige richtig richtige gültig gleichzeitig bestimmen bestimmt bestimme bestimmung seite zeit negative negativ positiv positive aktiv identifiziert kombination kombinieren affe koffer kartoffel gruppe algorithmus arithmetik evolution revolution reduktion oxidation konzentration integration generation proportion stoffwechsel griff eingriff angriff löffel ziffer differenz griffe hefte kräftig lüften saft duft wetter mutter butter fett gewitter platte grafit profil film filter fisch elastisch optisch akustisch identität quantität aktivität elektrizität'.split(' ');
const klein = w => w.toLowerCase();
const TOKEN = /[A-Za-zÄÖÜäöüß](?:[A-Za-zÄÖÜäöüß]|[^\s\p{L}](?=[a-zäöüß]))*[A-Za-zÄÖÜäöüß]/gu;
/** Stellen in einem Wort, an denen ein Doppelbuchstabe stehen könnte: ein Sonderzeichen oder eine Ziffer zwischen Buchstaben, ein q ohne u, ein großes C mitten im Wort */
const VERDACHT = /(?<=[a-zäöüßA-ZÄÖÜ])[^\s\p{L}\-–.,:;/'’·_](?=[a-zäöüß])|(?<=[a-zäöüß])_(?=[a-zäöüß])|(?<=[a-zäöüß])q(?=[a-tv-zäöüß])|(?<=[a-zäöüß])[A-Z](?=[a-zäöüß])/gu;

/** Klammern, die zu keinem Paar gehören, sind keine Klammern: „Posi(on (Karte)“ */
function einzelneKlammern(z) {
  const auf = [], echt = new Set();
  const verdacht = i => /[a-zäöüß]/i.test(z[i - 1] ?? '') && /[a-zäöüß]/.test(z[i + 1] ?? '');
  for (let i = 0; i < z.length; i++) {
    if (z[i] === '(') auf.push(i);
    if (z[i] === ')') { let k = auf.findLastIndex(i => !verdacht(i)); if (k < 0) k = auf.length - 1; if (k >= 0) echt.add(auf.splice(k, 1)[0]); }
  }
  return i => z[i] !== '(' || !echt.has(i);
}
const zeilenVon = seite => { const Z = [[]]; for (const [str, font, ende] of seite) { if (str) Z.at(-1).push([str, font]); if (ende) Z.push([]); } return Z; };
/**
 * seiten: je Seite die Textstücke [Text, Schrift, Zeilenende]. Findet pro Schrift heraus, welches Zeichen für welchen Doppelbuchstaben steht,
 * indem es ausprobiert, wann echte Wörter entstehen. → Map(Schrift → Map(Zeichen → Ersatz)) und der Wortschatz
 */
export function lerneSchrift(seiten) {
  const schatz = new Set(WOERTER), faelle = new Map();
  for (const s of seiten) for (const z of zeilenVon(s)) {
    const t = z.map(x => x[0]).join(''), frei = einzelneKlammern(t);
    for (const m of t.matchAll(/[A-Za-zÄÖÜäöüß]{4,}/g)) if (!/[a-zäöüß][A-ZÄÖÜ]|q(?!u)/.test(m[0]) && !/[^\s\p{L}\-–.,:;/)(„“"'!?]/u.test((t[m.index - 1] ?? ' ') + (t[m.index + m[0].length] ?? ' ')) && !(t[m.index + m[0].length] === '(' && /[a-zäöüß]/.test(t[m.index + m[0].length + 1] ?? '')) && !(t[m.index - 1] === '(' && /[a-zäöüß]/i.test(t[m.index - 2] ?? ''))) schatz.add(klein(m[0]));
    let ab = 0;
    const fonts = z.flatMap(([str, f]) => { const x = [ab, ab + str.length, f]; ab += str.length; return [x]; });
    for (const m of t.matchAll(TOKEN)) if (!/[/_@]|\.\w/.test(m[0].replace(/_(?=[a-z]*[^a-z\s])/, ''))) for (const v of m[0].matchAll(VERDACHT)) {
      const i = m.index + v.index;
      if (!frei(i)) continue;
      const f = fonts.find(x => i >= x[0] && i < x[1])[2], k = f + '\u0000' + v[0];
      if (!faelle.has(k)) faelle.set(k, new Set());
      faelle.get(k).add(m[0]);
    }
  }
  const karte = new Map(), ersatz = f => karte.get(f) ?? new Map();
  const probiere = runde => { for (const [k, W] of faelle) {
    const [f, z] = k.split('\u0000');
    if (ersatz(f).has(z)) continue;
    const punkte = LIGATUREN.map(l => [l, [...W].filter(w => {
      // Jeder Wortteil zählt: „SekCons-PosiConen“. Andere, schon bekannte Zeichen werden gleich mit ersetzt.
      const neu = w.replaceAll(z, l).replace(VERDACHT, x => ersatz(f).get(x) ?? x);
      return neu.split(/[-–/]/).some((t, i) => (w.split(/[-–/]/)[i] ?? '').includes(z) && (schatz.has(klein(t)) || (runde > 1 && [...schatz].some(s => s.length > 5 && klein(t).includes(s) && s.includes(l)))));
    }).length]).sort((a, b) => b[1] - a[1]);
    if (punkte[0][1] > 0 && punkte[0][1] > punkte[1][1]) { if (!karte.has(f)) karte.set(f, new Map()); karte.get(f).set(z, punkte[0][0]); }
  } };
  probiere(1); probiere(1); probiere(2);
  // Ein einzelner Zufallstreffer macht eine Schrift noch nicht kaputt
  for (const [f, m] of karte) if (new Set([...m.keys()].flatMap(z => [...faelle.get(f + '\u0000' + z)])).size < 4) karte.delete(f);
  return { karte, schatz };
}
/** Text einer Seite aus den Textstücken, mit reparierten Doppelbuchstaben */
export function seitenText(stuecke, gelernt) {
  return zeilenVon(stuecke).map(z => {
    const t = z.map(x => x[0]).join('');
    if (!gelernt?.karte.size) return t;
    const frei = einzelneKlammern(t);
    let ab = 0;
    const fonts = z.map(([str, f]) => { const x = [ab, ab + str.length, f]; ab += str.length; return x; });
    return t.replace(TOKEN, (w, i0) => {
      if (/\/|@|www/.test(w)) return w;                                  // Webadressen
      const neu = w.replace(VERDACHT, (x, j) => { const i = i0 + j; return (frei(i) && gelernt.karte.get(fonts.find(y => i >= y[0] && i < y[1])?.[2])?.get(x)) || x; });
      if (neu === w) return w;
      // Großbuchstaben mitten im Wort sind oft gewollt (z. B. „TeamNr“): nur ändern, wenn dadurch ein echtes Wort entsteht.
      return w.split(/([-–/])/).map((t, k) => { const n = neu.split(/([-–/])/)[k] ?? t; return n === t || !/[a-zäöüß][A-Z][a-zäöüß]/.test(t) || gelernt.schatz.has(klein(n)) ? n : t; }).join('');
    });
  }).join('\n').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ── Stelle auf der Seite finden ───────────────────────────
const nurZeichen = t => t.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, '');
const paare = t => { const s = new Map(); for (let i = 0; i < t.length - 2; i++) { const p = t.slice(i, i + 3); s.set(p, (s.get(p) ?? 0) + 1); } return s; };
/** Wie ähnlich sind sich zwei Texte (0–1)? Kleine Lesefehler schaden kaum. */
export function aehnlich(a, b) {
  a = nurZeichen(a); b = nurZeichen(b);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const A = paare(a), B = paare(b);
  let n = 0, s = 0;
  for (const v of A.values()) s += v;
  for (const v of B.values()) s += v;
  for (const [k, v] of A) n += Math.min(v, B.get(k) ?? 0);
  return s ? 2 * n / s : 0;
}
/**
 * Wo steht das Zitat? zeilen: [{ t, x0, y0, x1, y1 }] von oben nach unten, Lage als Anteil der Seite (0–1).
 * → { von, bis, guete, feld: [x0, y0, x1, y1] } oder null, wenn nichts gut genug passt
 */
export function findeStelle(zeilen, zitat) {
  const z = nurZeichen(zitat);
  if (z.length < 3 || !zeilen.length) return null;
  let best = null;
  for (let i = 0; i < zeilen.length; i++) {
    let t = '';
    for (let j = i; j < Math.min(zeilen.length, i + 8); j++) {
      t += nurZeichen(zeilen[j].t);
      if (!t) continue;
      const drin = t.includes(z), g = drin ? 1 - Math.min(.3, (t.length / z.length - 1) * .01) - (j - i) * .02 : aehnlich(t, z);
      if (!best || g > best.guete + 1e-6) best = { von: i, bis: j, guete: g };
      if (t.length > z.length * 1.8) break;
    }
  }
  // Kurze Zitate stehen oft in einer längeren Zeile und sind nicht ganz genau: dann zählt, wie viel vom Zitat vorkommt.
  if (best.guete < .55) {
    const Z = paare(z), summe = [...Z.values()].reduce((a, b) => a + b, 0) || 1;
    zeilen.forEach((x, i) => { const T = paare(nurZeichen(x.t)); let n = 0; for (const [k, v] of Z) n += Math.min(v, T.get(k) ?? 0); const g = n / summe * .9; if (g > .68 && g > best.guete) best = { von: i, bis: i, guete: g }; });
  }
  if (best.guete < .5) return null;
  const L = zeilen.slice(best.von, best.bis + 1).filter(x => nurZeichen(x.t));
  return { ...best, feld: [Math.min(...L.map(x => x.x0)), Math.min(...L.map(x => x.y0)), Math.max(...L.map(x => x.x1)), Math.max(...L.map(x => x.y1))] };
}
/** Textstücke { str, x, y (Grundlinie, von oben), w, h, ende } → Zeilen mit Lage. An großen Lücken (Tabellen, zwei Spalten) wird getrennt. */
export function zeilenMitLage(stuecke, breite, hoehe) {
  const aus = [];
  let z = null;
  for (const s of stuecke) {
    if (s.str.trim()) {
      const f = { x0: s.x / breite, x1: (s.x + s.w) / breite, y0: (s.y - s.h * .95) / hoehe, y1: (s.y + s.h * .28) / hoehe };
      if (z && Math.abs(z.y - s.y) < s.h * .5 && f.x0 - z.x1 < .12) { z.t += s.str; z.x1 = Math.max(z.x1, f.x1); z.x0 = Math.min(z.x0, f.x0); z.y0 = Math.min(z.y0, f.y0); z.y1 = Math.max(z.y1, f.y1); }
      else aus.push(z = { t: s.str, y: s.y, ...f });
    } else if (z) z.t += s.str;
    if (s.ende) z = null;
  }
  return aus;
}
