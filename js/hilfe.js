// Kleine Helfer: sicheres HTML, IDs, Links, Text.

class Roh { constructor(s) { this.s = s; } toString() { return this.s; } }
export const roh = s => new Roh(s);

const ZEICHEN = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = s => String(s).replace(/[&<>"']/g, z => ZEICHEN[z]);

const wert = v =>
  v == null || v === false || v === true ? '' :
  Array.isArray(v) ? v.map(wert).join('') :
  v instanceof Roh ? v.s : esc(v);

/** Vorlage, die alle eingesetzten Werte automatisch maskiert. */
export function html(teile, ...werte) {
  let aus = '';
  teile.forEach((t, i) => { aus += t; if (i < werte.length) aus += wert(werte[i]); });
  return new Roh(aus);
}

export const neueId = () =>
  Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);

/** Links aus Daten: Web- und App-Links erlaubt, ausführbare Schemata nicht. */
export function sichererLink(url) {
  if (typeof url !== 'string') return '';
  const u = url.trim();
  const schema = /^([a-z][a-z0-9+.-]*):/i.exec(u)?.[1].toLowerCase();
  if (!schema || ['javascript', 'data', 'vbscript', 'file', 'blob', 'about', 'http'].includes(schema)) return '';
  return u;
}

/** Bytes → Base64, in Stücken (große Dateien würden sonst den Aufruf sprengen). */
export function alsBase64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export const vonBase64 = t => Uint8Array.from(atob(t), z => z.charCodeAt(0));
export const mehrzahl = (n, eins, viele) => `${n} ${n === 1 ? eins : viele}`;

export const klemme = (x, min, max) => Math.min(max, Math.max(min, x));
export const zahl = v => {
  if (v === '' || v == null) return null;
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
/** iPhone hochkant: eigene Ansicht mit Leiste unten und senkrechtem Tagesplan (gleiche Grenze wie im CSS). */
export const schmal = globalThis.matchMedia?.('(max-width:699.9px)') ?? { matches: false };
export const vibriere = ms => { try { navigator.vibrate?.(ms); } catch { /* iOS kann das nicht */ } };

/** Setzt innerHTML nur, wenn sich wirklich etwas geändert hat (kein Flackern). */
const letzte = new WeakMap();
export function zeige(el, inhalt) {
  const s = String(inhalt);
  if (letzte.get(el) === s) return false;
  letzte.set(el, s);
  const orte = orteIn(el);
  el.innerHTML = s;
  passend(el, orte);
  return true;
}

/** Zu lange einzeilige Texte enden nach einem ganzen Wort statt mitten darin. Der volle Text bleibt gemerkt. */
const ganz = new WeakMap();
function ganzeWoerter(wurzel) {
  const zuLang = [];
  for (const e of $$('.eine', wurzel)) {
    const t = [...e.childNodes].filter(n => n.nodeType === 3 && n.data.trim()).sort((a, b) => b.data.length - a.data.length)[0];
    if (!t) continue;
    if (ganz.has(t)) t.data = ganz.get(t); else ganz.set(t, t.data);
    zuLang.push([e, t]);
  }
  for (const [e, t] of zuLang.filter(([e]) => e.clientWidth && e.scrollWidth > e.clientWidth)) {
    const w = t.data.trimEnd().split(' ');
    let i = w.length;
    while (--i > 0) { t.data = w.slice(0, i).join(' ').replace(/[\s,;:·+&–-]+$/, '') + '…'; if (e.scrollWidth <= e.clientWidth) break; }
    if (i < 1) t.data = ganz.get(t);     // ein einziges langes Wort: normale Auslassungspunkte
  }
}

/**
 * Listen mit [data-passend]: Passt nicht alles hinein, rollt die Liste in ihrer Kachel und läuft am Rand weich aus.
 * Nichts wird versteckt. Erledigtes (data-weg) rutscht dann ans Ende. data-anfang="…" am Kind = hier fängt die Liste an.
 * data-passend="eng": Die Zeilen rücken erst zusammen, bevor gerollt wird.
 */
const anfang = new WeakMap();
const raender = box => { box.classList.toggle('oben', box.scrollTop > 2); box.classList.toggle('unten', box.scrollTop + box.clientHeight < box.scrollHeight - 2); };
const listen = wurzel => (wurzel ? $$('[data-passend]', wurzel) : []);
const orteIn = wurzel => listen(wurzel).map(b => [b.scrollTop, anfang.get(b)]);
export function passend(wurzel, orte = orteIn(wurzel)) {
  ganzeWoerter(wurzel);
  listen(wurzel).forEach((box, i) => {
    box.classList.remove('eng1', 'eng2', 'rollt', 'oben', 'unten');
    const zuHoch = () => box.scrollHeight > box.clientHeight + 1, erster = $('[data-anfang]', box), marke = erster?.dataset.anfang;
    anfang.set(box, marke);
    if (!box.clientHeight || !zuHoch()) return;
    if (box.dataset.passend === 'eng') {
      for (const k of ['eng1', 'eng2']) { box.classList.add(k); if (!zuHoch()) return; }
      box.classList.remove('eng2');     // Wenn ohnehin gerollt wird, dann in lesbarer Größe
    }
    box.classList.add('rollt');
    const lage = e => e.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop;
    // Wo man hingerollt hat, bleibt man beim Neuzeichnen. Fängt die Liste neu an (nächster Termin läuft), springt sie dorthin.
    const [ort, alt] = orte[i] ?? [];
    box.scrollTop = ort != null && alt === marke ? ort : erster ? lage(erster) - 8 : 0;
    const neu = $('[data-bleibt]', box);
    if (neu) { const y = lage(neu); if (y < box.scrollTop || y + neu.offsetHeight > box.scrollTop + box.clientHeight - 12) box.scrollTop = y + neu.offsetHeight - box.clientHeight + 24; }
    raender(box);
  });
}
globalThis.document?.addEventListener('scroll', e => { if (e.target.classList?.contains('rollt')) raender(e.target); }, true);

const svg = (innen, breite = 2) => roh(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${breite}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${innen}</svg>`);
export const ICON = {
  mikro: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  stumm: svg('<path d="M9 6a3 3 0 0 1 6 0v5M15 13.5A3 3 0 0 1 9 12V9M5 11a7 7 0 0 0 11.5 5.3M19 11a7 7 0 0 1-.6 2.8M12 18v3M4 3l16 18"/>'),
  haken: svg('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 3),
  mehr: roh('<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>'),
  zu: svg('<path d="M6 6l12 12M18 6L6 18"/>', 2.4),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 2.4),
  links: svg('<path d="M15 5l-7 7 7 7"/>', 2.4),
  rechts: svg('<path d="M9 5l7 7-7 7"/>', 2.4),
  runter: svg('<path d="M5 9l7 7 7-7"/>', 2.4),
  zahnrad: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.300"/><circle cx="9" cy="17" r="2.300"/>', 2.200),
  leiste: svg('<rect x="3" y="4.5" width="18" height="15" rx="3.5"/><path d="M9.5 4.5v15"/>'),
  stift: svg('<path d="M4 20l1-4.2L16.2 4.6a1.8 1.8 0 0 1 2.6 0l.6.6a1.8 1.8 0 0 1 0 2.6L8.2 19 4 20zM14 7l3 3"/>'),
  marker: svg('<path d="M9.5 14.5l-2 2L4 20h6l1.5-1.5M9.5 14.5l5 5L21 11l-7-7-8.500 6.500z"/>'),
  radierer: svg('<path d="M8.500 19.500l-4.300-4.300a2 2 0 0 1 0-2.800l8.200-8.200a2 2 0 0 1 2.800 0l4.600 4.600a2 2 0 0 1 0 2.800L12 19.500H8.500zM20 19.500h-8M8 8.600l7.400 7.400"/>'),
  lasso: svg('<path d="M12 4c5 0 9 2.500 9 6s-4 6-9 6c-1.600 0-3.100-.250-4.400-.700M5 14c-1.300-1-2-2.500-2-4 0-3.500 4-6 9-6" stroke-dasharray="3.200 2.600"/><circle cx="6" cy="16" r="2"/><path d="M6 18c0 1.500-.500 2.500-2 3"/>'),
  zurueck: svg('<path d="M8.500 5L4 9.500 8.500 14M4.500 9.500H14a5.500 5.500 0 0 1 0 11h-3"/>', 2.200),
  vor: svg('<path d="M15.500 5L20 9.500 15.500 14M19.500 9.500H10a5.500 5.500 0 0 0 0 11h3"/>', 2.200),
  seite: svg('<path d="M6 3h8l5 5v11.500a1.500 1.500 0 0 1-1.500 1.500h-11A1.500 1.500 0 0 1 5 19.500v-15A1.500 1.500 0 0 1 6.500 3M14 3v5h5M9 13h6M9 16.500h6"/>'),
  auge: svg('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'),
  kamera: svg('<path d="M4.500 7.500h3L9 5h6l1.500 2.500h3A1.500 1.500 0 0 1 21 9v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 18V9a1.500 1.500 0 0 1 1.500-1.500z"/><circle cx="12" cy="13" r="3.600"/>'),
  datei: svg('<path d="M12 15V4M8 8l4-4 4 4M4 15v3.500A1.500 1.500 0 0 0 5.500 20h13a1.500 1.500 0 0 0 1.500-1.500V15"/>'),
  welle: svg('<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 10.500v3"/>'),
  ordner: svg('<path d="M3 7.500A1.500 1.500 0 0 1 4.500 6h4l2 2.500h9A1.500 1.500 0 0 1 21 10v7.500a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17.500z"/>'),
  heft: svg('<path d="M6 3.500h11A1.500 1.500 0 0 1 18.500 5v14a1.500 1.500 0 0 1-1.500 1.500H6zM6 3.500v17M3.800 8H6M3.800 12H6M3.800 16H6M10 8.500h5M10 12h5"/>'),
  hut: svg('<path d="M2.500 9.500L12 5l9.500 4.500L12 14zM6.500 11.500V16c1.500 1.500 3.300 2.200 5.500 2.200s4-.700 5.500-2.200v-4.500M21.500 9.500V15"/>'),
  blitz: svg('<path d="M13 3L5 13.500h6L10.500 21 19 10.500h-6z"/>'),
  karten: svg('<rect x="3.500" y="7" width="12" height="13.500" rx="2.200"/><path d="M8 7V5.700A2.200 2.200 0 0 1 10.200 3.500h8A2.200 2.200 0 0 1 20.500 5.700v9.600a2.200 2.200 0 0 1-2.200 2.200h-2.800M7 12h5M7 15.500h3"/>'),
  lautsprecher: svg('<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.700 7.700 0 0 1 0 11"/>'),
  haus: svg('<path d="M4 11l8-7 8 7v8a1.500 1.500 0 0 1-1.500 1.500H15v-6H9v6H5.500A1.500 1.500 0 0 1 4 19z"/>'),
  muell: svg('<path d="M4.500 7h15M9.500 7V4.500h5V7M6.500 7l1 12.500a1.500 1.500 0 0 0 1.500 1h6a1.500 1.500 0 0 0 1.500-1l1-12.500"/>'),
  stern: svg('<path d="M12 3.500l2.500 5.600 6 .600-4.500 4.100 1.300 6L12 16.700 6.700 19.800l1.300-6L3.500 9.700l6-.600z"/>'),
};
/** Eigene Icons in derselben Strichart (Fächer) */
export const zeichen = svg;
export const PFEIL = roh('<span class="pfeil" aria-hidden="true">›</span>');
