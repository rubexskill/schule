// Die Themenliste erstellen: Themenblatt der Lehrkraft als Gerüst, der Ordner liefert zu jedem Thema die Stellen. Eine einzige Anfrage.
import { finde, aendere, ordnerPfad } from './speicher.js';
import { eintraege, letzteArbeit } from './lernen.js';
import { textDa } from './texte.js';
import { pdfSeite, alsJpeg } from './bilder.js';
import { holeDatei } from './dateien.js';
import { frage, teil } from './gemini.js';
import { themenAnfrage, THEMENLISTE, THEMENBLATT } from './auftrag.js';
import { leseGeruest, gleicheAb } from './themenblatt.js';
import { eindeutig, norm, vorbereitung } from './vorbereitung.js';
import { sucheSeite } from './quelle.js';
import { protokolliere } from './protokoll.js';
import { mehrzahl } from './hilfe.js';
import { wo, bildSeiten } from './lesen.js';

export const neueBlaetter = fach => eintraege(fach, { seit: letzteArbeit(fach) });
/** Das bestätigte Themenblatt: { e, seiten } oder null. Das neueste gewinnt. */
export const themenblattVon = fach => { const e = neueBlaetter(fach).find(e => e.themenSeiten?.length); return e ? { e, seiten: e.themenSeiten } : null; };
/** Sieht aus wie ein Themenblatt, Ruben hat aber noch nichts dazu gesagt. Seiten direkt hintereinander gehören zusammen. */
export function verdacht(fach) {
  const e = neueBlaetter(fach).find(e => e.themenVerdacht?.length && !e.themenSeiten?.length);
  if (!e) return null;
  const V = [...e.themenVerdacht].sort((a, b) => a - b), seiten = [V[0]];
  for (const n of V.slice(1)) if (n === seiten.at(-1) + 1) seiten.push(n);
  return { e, seiten };
}
export function setzeThemenblatt(fach, id, seiten) {
  const e = finde(ordnerPfad(fach), 'eintraege', id);
  aendere(ordnerPfad(fach), 'eintraege', id, { themenSeiten: seiten.length ? [...new Set(seiten)].sort((a, b) => a - b) : undefined, themenVerdacht: undefined, keineThemen: seiten.length ? undefined : e?.keineThemen });
}
export function keinThemenblatt(fach, id, seiten) {
  const e = finde(ordnerPfad(fach), 'eintraege', id), rest = (e?.themenVerdacht ?? []).filter(n => !seiten.includes(n));
  aendere(ordnerPfad(fach), 'eintraege', id, { keineThemen: [...new Set([...(e?.keineThemen ?? []), ...seiten])], themenVerdacht: rest.length ? rest : undefined });
}

const texte = l => (Array.isArray(l) ? l : []).map(t => String(t).trim()).filter(Boolean);
/** Angaben von Gemini zu echten Blättern und Seiten machen. Steht das Zitat woanders, wird die Seite berichtigt; erfundene Seiten fallen weg. */
function pruefeQuellen(L, B, ohne) {
  const aus = [], da = new Set();
  for (const q of Array.isArray(L) ? L : []) {
    const e = B[Number(q?.blatt) - 1], T = textDa(e), stelle = String(q?.stelle ?? '').trim().slice(0, 160);
    if (!e?.dateien?.length) continue;
    let seite = Number(q.seite) || 1;
    if (T?.size) { const n = stelle && sucheSeite(T, stelle, seite); if (n) seite = n; else if (!T.has(seite)) continue; }
    if (seite > (e.seiten || 1) || ohne(e, seite) || da.has(`${e.id}/${seite}`)) continue;
    da.add(`${e.id}/${seite}`);
    aus.push({ id: e.id, seite, ...(stelle && { stelle }) });
    if (aus.length >= 6) break;
  }
  return aus;
}
/** Ohne Gemini: Seiten, auf denen die Wörter des Themas am häufigsten stehen */
function quellenSelbst(t, B, ohne) {
  const wichtig = s => s.toLowerCase().split(/[^a-zäöüß0-9]+/).filter(w => w.length > 4), W = [...new Set(wichtig(t.titel))], N = [...new Set(wichtig(t.umfasst ?? ''))].filter(w => !W.includes(w) && !/^(beispiel|werden|können|sowie|deren|anwenden|erklären|bestimmen|angeben|verstehen|einfache)$/.test(w)).slice(0, 12);
  const P = B.flatMap(e => [...(textDa(e) ?? [])].filter(([n]) => !ohne(e, n)).map(([n, x]) => { const k = x.toLowerCase(), z = w => Math.min(3, k.split(w.slice(0, Math.max(5, w.length - 2))).length - 1); return { id: e.id, seite: n, p: W.reduce((a, w) => a + 3 * z(w), 0) + N.reduce((a, w) => a + z(w), 0) }; }));
  const max = Math.max(0, ...P.map(p => p.p));
  return P.filter(p => p.p >= 4 && p.p >= max * .5).sort((a, b) => b.p - a.p).slice(0, 3).map(({ id, seite }) => ({ id, seite }));
}

/** Das Gerüst aus dem Text des Themenblatts. fest = Text kommt aus dem PDF selbst, ist also wörtlich */
export function geruestVon({ e, seiten }) {
  const T = textDa(e), roh = seiten.map(n => T?.roh?.get(n) ?? ''), offen = seiten.some(n => bildSeiten(e).includes(n));
  const g = offen ? [] : leseGeruest(seiten.map(n => T?.get(n) ?? '').join('\n'));
  return { geruest: g, fest: g.length > 0 && !roh.some(t => t.includes('‹')) };
}

const blattStand = ({ e, seiten }, geruest) => `${e.id}:${seiten.join('-')}:${geruest.length}`;
/** Woran die App merkt, dass genau dieses Themenblatt schon übernommen oder abgelehnt ist */
export const merkeBlatt = fach => { const b = themenblattVon(fach); return b ? { blattStand: blattStand(b, geruestVon(b).geruest) } : {}; };
/**
 * Weicht die gespeicherte Liste vom Themenblatt ab? → { seiten, soll (Anzahl, 0 = nicht sicher lesbar), ist } oder null.
 * Wer das Blatt einmal übernommen und danach selbst etwas geändert hat, wird nicht wieder gefragt.
 */
export function abweichung(fach, id, themen) {
  const b = themenblattVon(fach);
  if (!b || !themen.length || !textDa(b.e)?.size) return null;
  const { geruest, fest } = geruestVon(b), soll = eindeutig(geruest).map(t => norm(t.titel)), da = new Set(themen.map(t => norm(t.titel)));
  if (vorbereitung(fach, id)?.blattStand === blattStand(b, geruest) || (soll.length && soll.length === da.size && soll.every(t => da.has(t)))) return null;
  return { e: b.e, seiten: b.seiten, soll: fest ? soll.length : 0, ist: themen.length };
}

/**
 * → { themen: [{ bereich, titel, umfasst, quellen }], vielleicht: [Titel], blatt: { id, seiten } | null, hinweis }
 * Mit Themenblatt steht die Liste auch dann, wenn Gemini nicht antwortet: Dann fehlen nur die genauen Stellen.
 */
export async function erstelleThemen(fach, art, datum, sag = () => {}) {
  const blatt = themenblattVon(fach), q = themenAnfrage(fach, art, datum, { blatt }), B = q.blaetter, ohne = (e, n) => blatt?.e.id === e.id && blatt.seiten.includes(n);
  const { geruest, fest } = blatt ? geruestVon(blatt) : { geruest: [], fest: false };
  let a = null, fehler = null;
  sag(blatt ? 'Gemini ordnet die Blätter zu, eine Anfrage …' : 'Gemini sucht die Themen, eine Anfrage …');
  try {
    const bilder = [];
    for (const n of (blatt?.seiten ?? []).slice(0, 4)) {
      const [datei, nr] = wo(blatt.e, n);
      if (!datei) continue;
      let b;
      if (datei.endsWith('.pdf')) { const c = await pdfSeite(datei, nr, 1700); b = await alsJpeg(c, .85); c.width = 0; } else b = await holeDatei(datei);
      bilder.push({ ...await teil(b), mediaResolution: { level: 'MEDIA_RESOLUTION_ULTRA_HIGH' } });
    }
    const V = blatt ? THEMENBLATT : THEMENLISTE, vorlage = geruest.length ? `\nSO HAT DIE APP DAS THEMENBLATT GELESEN (im Zweifel gilt das Bild)\n${geruest.map((g, i) => `${i + 1}. ${g.bereich ? `[${g.bereich}] ` : ''}${g.titel}${g.umfasst ? `: ${g.umfasst}` : ''}`).join('\n')}` : '';
    a = await frage([...(bilder.length ? ['Das Themenblatt der Lehrkraft:', ...bilder] : []), q.text + vorlage], { art: 'klug', wofuer: 'Themenliste', denken: 'medium', schema: V.schema, system: V.system });
  } catch (x) { if (!geruest.length) throw x; fehler = x; }
  // Nebenbei bekommt jedes Blatt Titel, Themen und Kurzfassung, ohne eigene Anfrage. Was schon da ist, bleibt.
  for (const x of Array.isArray(a?.blaetter) ? a.blaetter : []) {
    const e = B[Number(x?.nr) - 1] && finde(ordnerPfad(fach), 'eintraege', B[Number(x.nr) - 1].id);
    if (!e?.text || e.themen?.length) continue;
    aendere(ordnerPfad(fach), 'eintraege', e.id, { themen: texte(x.themen).slice(0, 6), ...(!e.titel && x.titel && { titel: String(x.titel).slice(0, 80) }), ...(x.kurz && { inhalt: String(x.kurz).slice(0, 1600) }) });
  }
  let L = (Array.isArray(a?.themen) ? a.themen : []).map(t => (typeof t === 'string' ? { titel: t } : t)).filter(t => String(t?.titel ?? '').trim())
    .map(t => ({ bereich: String(t.bereich ?? '').trim(), titel: String(t.titel).trim(), umfasst: String(t.umfasst ?? '').trim(), quellen: pruefeQuellen(t.quellen, B, ohne) }));
  const hinweis = [];
  let vielleicht = [];
  if (geruest.length) {
    const g = gleicheAb(geruest, L);
    if (fest || !L.length) {
      L = g.themen;
      if (a && (g.ergaenzt.length || g.berichtigt.length || g.zusaetzlich.length)) protokolliere('Themenliste', `Mit dem Themenblatt abgeglichen: ${g.ergaenzt.length} ergänzt, ${g.berichtigt.length} berichtigt, ${g.zusaetzlich.length} nicht vom Blatt`);
    } else vielleicht = g.ergaenzt;                 // Das Blatt ist ein Foto: Da kann sich auch die App verlesen haben
  }
  L = eindeutig(L).map(t => (t.quellen?.length ? t : { ...t, quellen: quellenSelbst(t, B, ohne) }));
  if (blatt) hinweis.push(fest ? `${mehrzahl(L.length, 'Thema', 'Themen')}, Wort für Wort vom Themenblatt.` : 'Das Themenblatt ist ein Foto. Vergleich kurz, ob alles stimmt.');
  else hinweis.push(`Vorschlag aus ${mehrzahl(B.length, 'Blatt', 'Blättern')}, ohne Themenliste der Lehrkraft. Hast du eine, markier sie im Ordner.`);
  if (fehler) hinweis.push(`Die Stellen in deinen Blättern hat die App selbst gesucht, weil Gemini nicht geantwortet hat: ${fehler.message}`);
  if (a?.ausgelassen) hinweis.push(String(a.ausgelassen));
  return { themen: L, vielleicht, blatt: blatt && { id: blatt.e.id, seiten: blatt.seiten }, hinweis };
}
