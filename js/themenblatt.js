// Themenliste der Lehrkraft: erkennen, Wort für Wort auslesen, mit der Antwort von Gemini abgleichen. Nur Rechnen, keine Oberfläche.
import { aehnlich } from './pdftext.js';

const NAME = /themen(übersicht|liste|plan|katalog|blatt|zettel|bereiche?)|(klausur|arbeits|prüfungs|test)[- ]?(themen|relevant|stoff|inhalte?|ankündigung)|(themen|inhalte|stoff|lernziele|kompetenzen|checkliste|übersicht)\s+(der|zur|zum|für|des|fürs)\s+(die\s+|den\s+|das\s+)?(\d\.\s*)?(klausur|arbeit|klassenarbeit|test|prüfung|abitur|halbjahr)|was kommt dran|das kommt dran|stoffübersicht|stoffverteilung|lehrplan|lernzielkatalog|lernzettel zur|das solltest du können/i;
const NUR = /^\W*(themen|inhalte?|lernziele|kompetenzen|stoff|lehrplan)\s*:?\W*$/i;
const PUNKT = /^\s*(?:[•●○▪■□◦‣⁃∙·*➢➤►✓☐❑]|[-–—](?=\s)|o(?=\s+[A-ZÄÖÜ]))\s*/;
const ZAHL = /^\s*(?:(\d{1,2}(?:\.\d{1,2})*)[.)]?|([IVX]{1,4})[.)]|([a-hA-H])\))\s+(?=\S)/;
const zeilenVon = t => t.split('\n').map(z => z.trim()).filter(Boolean);

/** Ist diese Seite eine Themenliste? 0 = nein, ab 1 = ziemlich sicher. Kein Inhaltsverzeichnis, kein Aufgabenblatt. */
export function istThemenblatt(text) {
  const Z = zeilenVon(text), kopf = Z.slice(0, 7);
  if (Z.length < 3 || /inhaltsverzeichnis/i.test(kopf.join(' ')) || Z.filter(z => /\.{5,}\s*\d+$|…{2,}\s*\d+$/.test(z)).length > 2) return 0;
  const titel = kopf.find(z => z.length < 90 && NAME.test(z)) ?? kopf.find(z => NUR.test(z));
  if (!titel) return 0;
  const punkte = Z.filter(z => PUNKT.test(z) || ZAHL.test(z)).length, kurz = Z.filter(z => z.length < 60).length;
  const aufgaben = Z.filter(z => /_{4,}|\bAufgabe \d|\(\d+ (BE|P|Punkte)\)|\[\d+ (BE|P)\]/.test(z)).length;
  if (aufgaben > 2) return 0;
  return punkte >= 3 ? 2 : kurz >= 4 && kurz > Z.length * .6 ? 1 : 0;
}

const sauber = t => t.replace(/\s+/g, ' ').trim();
/** Hängt eine Folgezeile an, Trennstriche am Zeilenende verschwinden: „Funk-“ + „tion“. „Primär- und“ bleibt. */
const haenge = (a, b) => (/[a-zäöüß]-$/.test(a) && /^[a-zäöüß]/.test(b) && !/^(und|oder|bzw|sowie)\b/.test(b) ? a.slice(0, -1) + b : `${a} ${b}`);
/**
 * Das Gerüst: alle Themen in der Reihenfolge des Blatts, Wort für Wort. → [{ bereich, titel, umfasst }]
 * „• Segel: Vor- und …“ → Titel „Segel“, umfasst „Vor- und …“. Die Überschrift darüber ist der Bereich.
 */
export function leseGeruest(text) {
  const Z = zeilenVon(text), start = Math.max(0, Z.slice(0, 7).findIndex(z => NAME.test(z) || NUR.test(z)));
  const E = [];                      // { art: 'kopf' | 'punkt', nr, text }
  for (const z of Z.slice(start + 1)) {
    if (/^(seite\s*)?\d+(\s*(von|\/)\s*\d+)?$/i.test(z)) continue;
    const p = PUNKT.exec(z), n = !p && ZAHL.exec(z), rest = z.slice((p ?? n ?? [''])[0].length);
    if (p && rest) E.push({ art: 'punkt', text: rest });
    else if (n && rest && !/^[=+*/<>−–-]/.test(rest)) E.push({ art: 'zahl', nr: n[1] ?? n[2] ?? n[3], text: rest });
    else if (p) E.push({ art: 'punkt', text: '' });                       // Der Punkt steht allein, der Text kommt in der nächsten Zeile
    else if (E.length && E.at(-1).art !== 'frei') { const l = E.at(-1); if (/:$/.test(z) && z.length < 60 && !/[,;-]$/.test(l.text) && l.art === 'punkt' && /[.;)]$/.test(l.text)) E.push({ art: 'kopf', text: z }); else l.text = l.text ? haenge(l.text, z) : z; }
    else E.push({ art: 'frei', text: z });
  }
  const punkte = E.filter(e => e.art === 'punkt'), zahlen = E.filter(e => e.art === 'zahl');
  const teile = t => { const m = /^(.{2,70}?):\s+(.+)$/.exec(t) ?? /^(.{2,60}?)\s+[–—]\s+(.{12,})$/.exec(t); return m && !/https?$/.test(m[1]) ? { titel: sauber(m[1]), umfasst: sauber(m[2]) } : { titel: sauber(t.replace(/[:;,]$/, '')), umfasst: '' }; };
  const aus = [];
  if (punkte.length && (zahlen.length || E.some(e => e.art === 'kopf'))) {
    // Überschriften mit Punkten darunter. Die Punkte sind selbst Themen, wenn sie „Name: …“ heißen oder kurz sind. Ganze Sätze sind Stichworte zur Überschrift.
    const laenge = punkte.map(e => teile(e.text).titel.length).sort((a, b) => a - b)[punkte.length >> 1];
    const mitName = punkte.filter(e => teile(e.text).umfasst).length >= punkte.length * .5 || (punkte.length <= 30 && laenge <= 45);
    let kopf = null;
    for (const e of E) {
      if (e.art === 'frei') continue;
      if (e.art !== 'punkt') { kopf = { ...teile(e.text), stichworte: [] }; if (!mitName) aus.push(kopf); else kopf.leer = true; continue; }
      if (mitName || !kopf) { if (kopf) kopf.leer = false; aus.push({ bereich: kopf ? kopf.titel : '', ...teile(e.text) }); } else kopf.stichworte.push(sauber(e.text.replace(/[;,]$/, '')));
    }
  } else if (punkte.length || zahlen.length) {
    for (const e of E) if (e.art !== 'frei') {
      const ober = e.nr?.includes('.') && aus.find(a => a.nr === e.nr.split('.').slice(0, -1).join('.'));
      if (ober) ober.stichworte.push(sauber(e.text)); else aus.push({ nr: e.nr, ...teile(e.text), stichworte: [] });
    }
  } else for (const e of E) aus.push(teile(e.text));                     // Nur Zeilen untereinander
  return aus.filter(a => a.titel.length > 1).map(a => ({ bereich: a.bereich ?? '', titel: a.titel, umfasst: [a.umfasst, ...(a.stichworte ?? [])].filter(Boolean).join('; ') }));
}

const passt = (a, b) => Math.max(aehnlich(a.titel, b.titel), a.umfasst && b.umfasst && aehnlich(a.umfasst, b.umfasst) > .75 ? .8 : 0);
/** Hat der Titel vom Blatt Zeichen, die dort nicht hingehören (kaputte Schrift)? Dann darf Gemini, das die Seite als Bild sieht, ihn richtigstellen. */
const beschaedigt = t => /(?<=[a-zäöüß])[^\s\p{L}\-–.,:;/'’()·&](?=[a-zäöüß])|(?<=[a-zäöüß])\((?=[a-zäöüß])(?![^(]*\))/iu.test(t) || /[a-zäöüß]q(?!u)/.test(t);
/**
 * Was Gemini geliefert hat, gegen das Blatt prüfen: Nichts darf fehlen, nichts umbenannt sein, die Reihenfolge ist die des Blatts.
 * → { themen, ergaenzt: [Titel, die gefehlt haben], berichtigt: [[war, ist]], zusaetzlich: [Titel, die nicht auf dem Blatt stehen] }
 */
export function gleicheAb(geruest, themen) {
  const frei = [...themen], ergaenzt = [], berichtigt = [], aus = [];
  // Erst die sicheren Paare verteilen, sonst schnappt sich ein ähnlicher Titel den falschen Partner
  const wahl = new Map(), P = geruest.flatMap((g, i) => frei.map((t, j) => [passt(g, t) + (g.bereich && t.bereich && aehnlich(g.bereich, t.bereich) > .6 ? .05 : 0), i, j])).filter(p => p[0] > .5).sort((a, b) => b[0] - a[0]), weg = new Set();
  for (const [, i, j] of P) if (!wahl.has(i) && !weg.has(j)) { wahl.set(i, j); weg.add(j); }
  geruest.forEach((g, i) => {
    const t = frei[wahl.get(i)];
    if (!t) { ergaenzt.push(g.titel); aus.push({ ...g, quellen: [] }); return; }
    const titel = beschaedigt(g.titel) && aehnlich(g.titel, t.titel) > .7 ? t.titel : g.titel;
    if (titel !== t.titel) berichtigt.push([t.titel, titel]);
    aus.push({ ...t, bereich: g.bereich || t.bereich || '', titel, umfasst: !g.umfasst || (t.umfasst && aehnlich(g.umfasst, t.umfasst) > .85) || beschaedigt(g.umfasst) ? t.umfasst || g.umfasst : g.umfasst });
  });
  return { themen: aus, ergaenzt, berichtigt, zusaetzlich: frei.filter((_, j) => !weg.has(j)).map(t => t.titel) };
}
