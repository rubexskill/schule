// Gemini, kostenlose Stufe: Anfragen mit Text, Bildern, PDFs und Ton. (Das Live-Gespräch steht in live.js.)
//
// Google zählt pro Modell und Tag. Ist eins aufgebraucht, nimmt die App das nächste.
// Der Schlüssel liegt nur im Gerät und geht nur als Kopfzeile an generativelanguage.googleapis.com.
import { geraet } from './speicher.js';
import { alsBase64 } from './hilfe.js';
import { uhr, tag } from './zeit.js';
import { zaehleAnfrage } from './zaehler.js';
import { protokolliere, arbeite } from './protokoll.js';

const API = 'https://generativelanguage.googleapis.com/v1beta';
/**
 * Modelle fürs Live-Gespräch, das erste zuerst. gemini-live-1 ist neuer, aber laut Google-Forum kippt seine Stimme nach einigen Minuten oft
 * in unverständliche Geräusche (Stand 27.12.2026, Quellen in FORTSCHRITT.md). gemini-3.8-live zeigte das dort in keinem Gespräch.
 */
const LIVE_MODELLE = ['gemini-3.8-live', 'gemini-live-1'];
export const liveModelle = () => (geraet.hole('liveNeu') ? LIVE_MODELLE.toReversed() : LIVE_MODELLE);
/** Reihenfolge = erst das beste, dann Ersatz. Stand Dezember 2026, alle in der kostenlosen Stufe. */
const KETTEN = {
  // Erklären, Rechnen prüfen, Stunde auswerten: das beste Modell, aber nur etwa 20 Anfragen am Tag
  klug: ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'],
  // Alles, was gelesen und sortiert wird (Ordner, Themen, Vokabeln, Aufnahmen): Flash-Lite hat mit etwa 500 am Tag das größte Limit
  viel: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
};

export const hatSchluessel = () => !!geraet.hole('gemini');
export class KiFehler extends Error {}
/** Limit erreicht. `bis` = Zeitpunkt (ms), ab dem es weitergeht. */
export class LimitFehler extends KiFehler {
  constructor(bis) { super(`Das kostenlose Limit ist für den Moment aufgebraucht. ${abWann(bis)} geht es weiter.`); this.bis = bis; }
}
const abWann = bis => { const d = new Date(bis); return bis - Date.now() < 90e3 ? 'In einer Minute' : tag(d) === tag() ? `Um ${uhr(d)}` : `Morgen um ${uhr(d)}`; };

/** Google setzt die Tageslimits um Mitternacht in Kalifornien zurück (bei uns meist 9 Uhr). */
export function tagesende(jetzt = Date.now()) {
  const t = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(jetzt).map(p => [p.type, Number(p.value)]));
  return Math.ceil((jetzt - jetzt % 1000 + (86400 - t.hour * 3600 - t.minute * 60 - t.second) * 1000) / 60e3) * 60e3;
}
const sperren = () => Object.fromEntries(Object.entries(geraet.hole('sperren', {})).filter(([, t]) => t > Date.now()));
export const sperre = (modell, bis) => geraet.setze('sperren', { ...sperren(), [modell]: bis });
export const gesperrtBis = modell => sperren()[modell] ?? 0;

/** Aus einer 429-Antwort lesen, wann es weitergeht. */
export function warteBis(fehler, jetzt = Date.now()) {
  const d = Array.isArray(fehler?.details) ? fehler.details : [], text = JSON.stringify(fehler ?? '');
  if (/PerDay|per day|quota_exceeded|RequestsPerDay/i.test(text)) return tagesende(jetzt);
  const s = parseFloat(d.find(x => x?.retryDelay)?.retryDelay ?? /retry in ([\d.]+)s/i.exec(text)?.[1]);
  return jetzt + (Number.isFinite(s) ? Math.min(s, 3600) + 1 : 61) * 1000;
}

const fehlerText = (status, f) => {
  const t = String(f?.message ?? '');
  if (status === 400 && /API key/i.test(t) || status === 401 || status === 403 && /key/i.test(t)) return 'Der Gemini-Schlüssel stimmt nicht mehr. Trag ihn in den Einstellungen neu ein.';
  if (status === 403) return 'Google lässt diesen Schlüssel gerade nicht zu. Schau in Google AI Studio nach, ob dort etwas bestätigt werden muss.';
  if (status === 413) return 'Das ist zu groß für eine Anfrage.';
  if (status >= 500) return 'Google ist gerade überlastet. Versuch es in ein paar Minuten noch einmal.';
  return 'Gemini konnte damit nichts anfangen. Versuch es noch einmal.';
};

/** Datei als Teil einer Anfrage */
export const teil = async blob => ({ inlineData: { mimeType: blob.type || 'application/octet-stream', data: alsBase64(new Uint8Array(await blob.arrayBuffer())) } });

const HOECHSTENS = 95e6;
/** Abbrechen per Knopf oder nach Ablauf der Zeit, je nachdem, was zuerst kommt. */
function mitFrist(signal, ms) {
  const zeit = AbortSignal.timeout(ms);
  if (!signal || AbortSignal.any) return signal ? AbortSignal.any([signal, zeit]) : zeit;
  const c = new AbortController();
  for (const s of [signal, zeit]) { if (s.aborted) c.abort(s.reason); s.addEventListener('abort', () => c.abort(s.reason), { once: true }); }
  return c.signal;
}
const warte = (ms, signal) => new Promise((ok, nein) => { const u = setTimeout(ok, ms); signal?.addEventListener('abort', () => { clearTimeout(u); nein(signal.reason); }, { once: true }); });
/** Merkt, ob die App zwischendurch im Hintergrund war: Dann bricht iOS laufende Anfragen ab. */
function hintergrund() {
  let war = document.hidden;
  const f = () => { war ||= document.hidden; }, zu = () => { war = true; };        // pagehide: Die App wird gerade geschlossen oder neu geladen
  document.addEventListener('visibilitychange', f); addEventListener('pagehide', zu); addEventListener('beforeunload', zu);
  return { get war() { return war; }, neu() { war = document.hidden; }, ende() { document.removeEventListener('visibilitychange', f); removeEventListener('pagehide', zu); removeEventListener('beforeunload', zu); } };
}
/** Bis die App wieder vorne ist und das Netz da ist (nach dem Aufwachen dauert das manchmal ein paar Sekunden) */
async function wiederDa(signal) {
  while (document.hidden) await new Promise((ok, nein) => { document.addEventListener('visibilitychange', ok, { once: true }); signal?.addEventListener('abort', () => nein(signal.reason), { once: true }); });
  for (let i = 0; i < 20 && !navigator.onLine; i++) await warte(500, signal);
  await warte(600, signal);
}
/** Bildschirm anlassen, solange etwas läuft. Geht er aus, bricht iOS die Anfrage ab. */
export async function wachBleiben() { try { const w = await navigator.wakeLock?.request('screen'); return () => w?.release().catch(() => {}); } catch { return () => {}; } }

/**
 * Eine Anfrage. teile: Texte oder fertige Teile. schema: dann kommt ein geprüftes Objekt zurück, sonst Text.
 * art: 'klug' | 'viel'. wofuer: steht im Fehlerprotokoll. denken: 'low' | 'medium' | 'high'. verlauf: frühere Beiträge [{ role, parts }]
 *
 * Sparsam: Pro Aufruf gehen höchstens zwei Anfragen raus. Die zweite gibt es nur, wenn Google überlastet ist (nach einer Pause)
 * oder das Limit eines Modells voll ist (dann gleich mit dem nächsten Modell), oder wenn iOS die erste abgebrochen hat, weil die App
 * im Hintergrund war (dann, sobald sie wieder vorne ist). Alles andere wird sofort als Fehler gemeldet.
 */
export async function frage(teile, { art = 'klug', wofuer = 'Gemini', schema, system, denken = 'low', verlauf = [], signal, schluessel = geraet.hole('gemini'), modelle = KETTEN[art], pause = 5000 } = {}) {
  if (!schluessel) throw new KiFehler('Trag zuerst in den Einstellungen den kostenlosen Gemini-Schlüssel ein.');
  if (!navigator.onLine) throw new KiFehler('Du bist offline. Der Lehrer braucht Internet.');
  const daten = JSON.stringify({
    contents: [...verlauf, { role: 'user', parts: teile.map(t => (typeof t === 'string' ? { text: t } : t)) }],
    ...(system && { systemInstruction: { parts: [{ text: system }] } }),
    generationConfig: { thinkingConfig: { thinkingLevel: denken }, ...(schema && { responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema } } }) },
  });
  const gross = `${(daten.length / 1e6).toFixed(1).replace('.', ',')} MB`;
  const melde = (text, genau, m) => { protokolliere(wofuer, `${genau}${m ? ` · ${m} · ${gross}` : ''}`); return new KiFehler(text); };
  if (daten.length > HOECHSTENS) throw melde('Das ist zu groß für eine Anfrage.', `Zu groß (${gross}), nicht abgeschickt`);
  const arbeit = arbeite(wofuer), hg = hintergrund(), schlafe = wachBleiben();
  let letzter = null, uebrig = 2, unterbrochen = false;
  try {
    const M = [...modelle];
    for (let i = 0; i < M.length; i++) {
      const m = M[i];
      if (gesperrtBis(m)) continue;
      if (!uebrig--) break;
      if (letzter) await warte(pause, signal);
      const t0 = Date.now(), dauer = () => `nach ${Math.round((Date.now() - t0) / 1000)} s`;
      let a, j;
      zaehleAnfrage(m);          // vorher zählen: Stürzt die App ab, ist die Anfrage trotzdem verbraucht
      arbeit.stand(`Anfrage an ${m}, ${gross}`);
      try {
        a = await fetch(`${API}/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': schluessel }, body: daten, signal: mitFrist(signal, 180e3), referrerPolicy: 'no-referrer', credentials: 'omit' });
        j = await a.json();
      } catch (e) {
        if (signal?.aborted) throw e;
        if (!a?.ok && a) j = {};
        else if (hg.war && !unterbrochen && uebrig) { unterbrochen = true; protokolliere(wofuer, `Unterbrochen ${dauer()}, App war im Hintergrund. Einmal neu gestellt · ${m} · ${gross}`); await wiederDa(signal); hg.neu(); M.splice(i + 1, 0, m); letzter = null; continue; }
        else if (e.name === 'TimeoutError') throw melde('Google hat nach 3 Minuten nicht geantwortet. Versuch es später noch einmal.', `Zeitüberschreitung ${dauer()}`, m);
        else if (hg.war) throw melde('Zweimal abgebrochen, weil die App im Hintergrund war. Lass sie kurz offen und versuch es noch einmal.', `Abgebrochen ${dauer()}, App war im Hintergrund`, m);
        else throw melde('Die Verbindung zu Google ist abgerissen. Versuch es noch einmal.', `Verbindung abgerissen ${dauer()} (${e.name})`, m);
      }
      if (a.ok) {
        const k = j.candidates?.[0], text = (k?.content?.parts ?? []).filter(p => !p.thought).map(p => p.text ?? '').join(''), ende = k?.finishReason ?? j.promptFeedback?.blockReason ?? 'leer';
        if (!text) throw melde('Gemini hat dazu keine Antwort gegeben. Versuch es noch einmal.', `Leere Antwort (${ende})`, m);
        if (!schema) return text;
        try { return lies(text); } catch { throw melde('Die Antwort war unvollständig. Versuch es noch einmal.', `Antwort unvollständig (${ende})`, m); }
      }
      const f = j.error, code = `${a.status} ${/^[A-Z_]+$/.test(f?.status ?? '') ? f.status : ''}`.trim();
      if ([401, 403, 404, 429].includes(a.status)) zaehleAnfrage(m, -1);        // abgewiesen, nicht bearbeitet
      if (a.status === 429) { const bis = warteBis(f); sperre(m, bis); melde('', `Limit erreicht (${code}), wieder ${abWann(bis)}`, m); pause = 0; letzter = new LimitFehler(bis); continue; }
      if (a.status === 404) { sperre(m, Date.now() + 3 * 864e5); letzter = melde('Dieses Gemini-Modell gibt es nicht mehr. Sag Claude Bescheid.', `Modell gibt es nicht (${code})`, m); pause = 0; continue; }
      letzter = melde(fehlerText(a.status, f), `Google meldet ${code} ${dauer()}`, m);
      if (a.status < 500) throw letzter;
    }
  } finally { arbeit.ende(); hg.ende(); schlafe.then(f => f()); }
  if (letzter && !(letzter instanceof LimitFehler)) throw letzter;
  const frei = Math.min(...modelle.map(m => gesperrtBis(m) || Infinity));
  throw letzter && !Number.isFinite(frei) ? letzter : new LimitFehler(frei);
}
/** JSON aus der Antwort, auch wenn drumherum ``` steht */
const lies = t => { const o = JSON.parse(t.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '')); if (!o || typeof o !== 'object') throw new Error('kein Objekt'); return o; };

/** Schlüssel prüfen, ohne etwas vom Tageslimit zu verbrauchen. */
export async function teste(schluessel = geraet.hole('gemini')) {
  let a;
  try { a = await fetch(`${API}/models?pageSize=1`, { signal: AbortSignal.timeout(20e3), headers: { 'x-goog-api-key': schluessel }, referrerPolicy: 'no-referrer', credentials: 'omit' }); }
  catch { throw new KiFehler('Keine Verbindung zu Google.'); }
  if (!a.ok) throw new KiFehler(a.status === 400 || a.status === 401 ? 'Diesen Schlüssel kennt Google nicht. Hast du ihn ganz kopiert?' : fehlerText(a.status, (await a.json().catch(() => ({}))).error));
}

// Kürzel für die Beschreibung von Antworten (JSON Schema)
export const S = {
  text: beschreibung => ({ type: 'string', ...(beschreibung && { description: beschreibung }) }),
  zahl: beschreibung => ({ type: 'integer', ...(beschreibung && { description: beschreibung }) }),
  ja: beschreibung => ({ type: 'boolean', ...(beschreibung && { description: beschreibung }) }),
  eins: (werte, beschreibung) => ({ type: 'string', enum: werte, ...(beschreibung && { description: beschreibung }) }),
  liste: (items, beschreibung) => ({ type: 'array', items, ...(beschreibung && { description: beschreibung }) }),
  objekt: (properties, frei = []) => ({ type: 'object', properties, required: Object.keys(properties).filter(k => !frei.includes(k)) }),
};
