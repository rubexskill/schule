// Gemini, kostenlose Stufe: Anfragen mit Text, Bildern, PDFs und Ton. (Das Live-Gespräch steht in live.js.)
//
// Google zählt pro Modell und Tag. Ist eins aufgebraucht, nimmt die App von selbst das nächste.
// Der Schlüssel liegt nur im Gerät und geht nur als Kopfzeile an generativelanguage.googleapis.com.
import { geraet } from './speicher.js';
import { alsBase64 } from './hilfe.js';
import { uhr, tag } from './zeit.js';

const API = 'https://generativelanguage.googleapis.com/v1beta';
export const LIVE = ['gemini-live-1'];
/** Reihenfolge = erst das beste, dann Ersatz. Stand Dezember 2026, alle in der kostenlosen Stufe. */
const KETTEN = {
  klug: ['gemini-helium', 'gemini-4-hydrogen', 'gemini-3.8-flash', 'gemini-3.5-flash-lite'],
  schnell: ['gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'],
  // Fotos und Aufnahmen: Helium bleibt fürs Erklären übrig, Flash-Lite hat das größte Tageslimit
  blatt: ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-4-hydrogen'],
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
  if (status >= 500) return 'Google ist gerade überlastet. Versuch es gleich noch einmal.';
  return 'Gemini konnte damit nichts anfangen. Versuch es noch einmal.';
};

/** Datei als Teil einer Anfrage */
export const teil = async blob => ({ inlineData: { mimeType: blob.type || 'application/octet-stream', data: alsBase64(new Uint8Array(await blob.arrayBuffer())) } });

/**
 * Eine Anfrage. teile: Texte oder fertige Teile. schema: dann kommt ein geprüftes Objekt zurück, sonst Text.
 * art: 'klug' | 'schnell' | 'blatt'. denken: 'low' | 'medium' | 'high'. verlauf: frühere Beiträge [{ role, parts }]
 */
export async function frage(teile, { art = 'klug', schema, system, denken = 'low', verlauf = [], signal, schluessel = geraet.hole('gemini'), modelle = KETTEN[art] } = {}) {
  if (!schluessel) throw new KiFehler('Trag zuerst in den Einstellungen den kostenlosen Gemini-Schlüssel ein.');
  if (!navigator.onLine) throw new KiFehler('Du bist offline. Der Lehrer braucht Internet.');
  const daten = {
    contents: [...verlauf, { role: 'user', parts: teile.map(t => (typeof t === 'string' ? { text: t } : t)) }],
    ...(system && { systemInstruction: { parts: [{ text: system }] } }),
    generationConfig: { thinkingConfig: { thinkingLevel: denken }, ...(schema && { responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema } } }) },
  };
  let letzter = null;
  for (const m of modelle) {
    if (gesperrtBis(m)) continue;
    for (let versuch = 0; versuch < 2; versuch++) {
      let a;
      try {
        a = await fetch(`${API}/models/${m}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': schluessel }, body: JSON.stringify(daten), signal: signal ?? AbortSignal.timeout(180e3), referrerPolicy: 'no-referrer', credentials: 'omit' });
      } catch (e) {
        if (signal?.aborted) throw e;
        throw new KiFehler(e.name === 'TimeoutError' ? 'Google antwortet gerade nicht. Versuch es noch einmal.' : 'Keine Verbindung zu Google.');
      }
      const j = await a.json().catch(() => ({}));
      if (a.ok) {
        const k = j.candidates?.[0], text = (k?.content?.parts ?? []).filter(p => !p.thought).map(p => p.text ?? '').join('');
        if (!text) { letzter = new KiFehler('Gemini hat dazu keine Antwort gegeben. Versuch es noch einmal.'); break; }
        if (!schema) return text;
        try { return lies(text); } catch { letzter = new KiFehler('Die Antwort war unvollständig. Versuch es noch einmal.'); break; }
      }
      const f = j.error;
      if (a.status === 429) { sperre(m, warteBis(f)); break; }
      if (a.status === 404) { sperre(m, Date.now() + 3 * 864e5); break; }          // Modell gibt es nicht (mehr)
      letzter = new KiFehler(fehlerText(a.status, f));
      if (a.status >= 500) { if (versuch) break; await new Promise(ok => setTimeout(ok, 1200)); continue; }
      if (a.status === 400 && !/API key/i.test(f?.message ?? '')) break;            // passt diesem Modell nicht, das nächste probieren
      throw letzter;
    }
  }
  if (letzter) throw letzter;
  throw new LimitFehler(Math.min(...modelle.map(m => gesperrtBis(m) || Infinity)));
}
/** JSON aus der Antwort, auch wenn drumherum ``` steht */
const lies = t => { const o = JSON.parse(t.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '')); if (!o || typeof o !== 'object') throw new Error('kein Objekt'); return o; };

/** Schlüssel prüfen, ohne etwas vom Tageslimit zu verbrauchen. */
export async function teste(schluessel = geraet.hole('gemini')) {
  let a;
  try { a = await fetch(`${API}/models?pageSize=1`, { headers: { 'x-goog-api-key': schluessel }, referrerPolicy: 'no-referrer', credentials: 'omit' }); }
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
