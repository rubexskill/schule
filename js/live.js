// Leitung zur Gemini Live API (WebSocket direkt aus dem Browser). Baut sich bei Netzwechsel und nach Ablauf von selbst wieder auf.
import { alsBase64, vonBase64 } from './hilfe.js';
import { KiFehler, LimitFehler, sperre, tagesende } from './gemini.js';
import { geraet } from './speicher.js';
import { zaehle, teileMit } from './zaehler.js';
import { protokolliere } from './protokoll.js';

const ADRESSE = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';
const WARTEN = [400, 1500, 4000, 8000];
/** „57s“ oder „9.5s“ → Millisekunden */
const dauer = t => { const n = parseFloat(t); return Number.isFinite(n) ? n * 1000 : 10e3; };

/** Warum hat Google aufgelegt? */
export function grund(code, text = '') {
  if (/quota|exceeded your|resource.?exhausted|rate.?limit|billing/i.test(text)) return 'limit';
  if (/api.?key|unauthenticated|permission|not authorized/i.test(text)) return 'schluessel';
  if (code === 1007 || /invalid argument|not found|not supported|unsupported/i.test(text)) return 'aufbau';
  return 'netz';
}

/**
 * h: { beiBereit(wieder, faden), beiTon(bytes, rate), beiText(wer, text), beiUnterbrochen(), beiFertig(), beiWerkzeug(aufruf), beiAbbruch(ids), beiWeg(), beiEnde(fehler) }
 */
export class Leitung {
  constructor({ schluessel, modell, aufbau, h }) { Object.assign(this, { schluessel, modell, aufbau, h, faden: null, offen: false, zu: false, versuch: 0, warBereit: false }); }

  verbinde() {
    if (this.zu) return;
    const ws = this.ws = new WebSocket(`${ADRESSE}?key=${encodeURIComponent(this.schluessel)}`);
    ws.binaryType = 'arraybuffer';
    // Safari meldet das Schließen einer hängenden Verbindung manchmal erst nach Minuten. Deshalb nicht darauf warten.
    const uhr = setTimeout(() => { if (this.ws !== ws || this.offen) return; ws.onclose = ws.onmessage = null; try { ws.close(); } catch { /* war nie offen */ } this.getrennt(1006, ''); }, 12e3);
    ws.onopen = () => ws.send(JSON.stringify({ setup: { ...this.aufbau, model: `models/${this.modell}`, sessionResumption: this.faden ? { handle: this.faden } : {} } }));
    // Nachrichten der Reihe nach, auch wenn manche als Blob kommen
    let kette = Promise.resolve();
    ws.onmessage = e => { kette = kette.then(async () => { if (this.ws !== ws) return; const t = typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data instanceof Blob ? await e.data.arrayBuffer() : e.data); this.nimm(JSON.parse(t)); }).catch(x => console.error('Live', x)); };
    ws.onclose = e => { clearTimeout(uhr); if (this.ws === ws) this.getrennt(e.code, e.reason); };
  }
  nimm(m) {
    if (m.setupComplete) { const wieder = this.warBereit; this.offen = this.warBereit = true; this.versuch = 0; this.wechselBis = 0; this.seit = Date.now(); zaehle('verbindungen', this.modell); this.h.beiBereit(wieder, !!this.faden); return; }
    const r = m.sessionResumptionUpdate;
    if (r?.resumable && r.newHandle) this.faden = r.newHandle;
    if (m.goAway) this.wechselBis = Date.now() + Math.max(0, dauer(m.goAway.timeLeft) - 2500);      // Google legt gleich auf: in der nächsten Pause selbst neu verbinden
    if (m.toolCallCancellation) this.h.beiAbbruch?.(m.toolCallCancellation.ids ?? []);
    for (const f of m.toolCall?.functionCalls ?? []) this.h.beiWerkzeug(f);
    const s = m.serverContent;
    if (!s) return;
    if (s.interrupted) this.h.beiUnterbrochen();
    if (s.inputTranscription?.text) this.h.beiText('schueler', s.inputTranscription.text);
    for (const p of s.modelTurn?.parts ?? []) if (p.inlineData?.data && /^audio\//.test(p.inlineData.mimeType ?? 'audio/')) this.h.beiTon(vonBase64(p.inlineData.data), Number(/rate=(\d+)/.exec(p.inlineData.mimeType ?? '')?.[1]) || 24000);
    if (s.outputTranscription?.text) this.h.beiText('lehrer', s.outputTranscription.text);
    if (s.turnComplete && s.interactionStatus !== 'IN_PROGRESS') zaehle('antworten');
    if (s.turnComplete) this.h.beiFertig(s.interactionStatus === 'IN_PROGRESS');
  }
  /** Jede Viertelsekunde: Steht ein Wechsel an, passiert er in einer Pause, spätestens kurz bevor Google auflegt. So reißt kein Satz ab. */
  pruefeWechsel(ruhig) { if (this.offen && this.wechselBis && (ruhig || Date.now() > this.wechselBis)) this.wechsle(); }
  /** Ganz neue Verbindung ohne den alten Faden: Danach weiß Google nichts mehr, der Verlauf muss als Text mit. */
  frisch() { this.faden = null; this.wechsle(); }
  wechsle() { this.wechselBis = 0; const alt = this.ws; this.offen = false; this.ws = null; try { alt?.close(1000); } catch { /* schon zu */ } this.h.beiWeg?.(); this.verbinde(); }
  getrennt(code, text) {
    const kurz = this.offen && Date.now() - this.seit < 5000;
    this.offen = false; this.ws = null;
    if (this.zu) return;
    const g = grund(code, text);
    console.warn('Live getrennt', code, text);
    protokolliere('Live-Gespräch', `${this.modell}: Verbindung getrennt (${code}, ${{ limit: 'Limit', schluessel: 'Schlüssel abgelehnt', aufbau: 'Aufbau abgelehnt', netz: this.warBereit ? 'Netz oder Google' : 'kam nicht zustande' }[g]})${text ? `: ${text}` : ''}`);
    if (g === 'limit') {
      // Google sagt hier nicht, ob es das Minuten- oder Tageslimit ist: erst eine Minute warten, beim zweiten Mal bis zum Rücksetzen.
      const vor = geraet.hole('liveLimit', 0), bis = /per day|daily/i.test(text) || Date.now() - vor < 10 * 60e3 ? tagesende() : Date.now() + 65e3;
      geraet.setze('liveLimit', Date.now());
      sperre(this.modell, bis);
      return this.ende(new LimitFehler(bis));
    }
    if (g === 'schluessel') return this.ende(new KiFehler('Google nimmt den Gemini-Schlüssel nicht an. Prüf ihn in den Einstellungen.'));
    if (g === 'aufbau') { if (this.faden) this.faden = null; else return this.ende(Object.assign(new KiFehler('Das Live-Gespräch startet gerade nicht.'), { aufbau: true })); }
    if (kurz && !this.faden) this.versuch++;
    if (this.versuch >= WARTEN.length || (!this.warBereit && this.versuch >= 2)) return this.ende(new KiFehler(navigator.onLine ? 'Die Verbindung zum Lehrer ist abgerissen.' : 'Du bist offline.'));
    this.h.beiWeg?.();
    setTimeout(() => this.verbinde(), WARTEN[this.versuch++]);
  }
  ende(fehler) { this.zu = true; teileMit(); this.h.beiEnde(fehler); }
  sende(o) { if (this.offen && this.ws?.readyState === 1) { this.ws.send(JSON.stringify(o)); return true; } return false; }
  ton(bytes) { return this.sende({ realtimeInput: { audio: { data: alsBase64(bytes), mimeType: 'audio/pcm;rate=16000' } } }); }
  bild(base64) { return this.sende({ realtimeInput: { video: { data: base64, mimeType: 'image/jpeg' } } }); }
  /** Ein Text, auf den der Lehrer antworten soll. Für das ältere Modell nennt Google dafür clientContent, für gemini-live-1 realtimeInput. */
  text(text) { return this.sende(/^gemini-live-/.test(this.modell) ? { realtimeInput: { text } } : { clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true } }); }
  /** Nur zur Kenntnis, darauf antwortet niemand */
  kontext(text) { return this.sende({ clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: false } }); }
  pause() { return this.sende({ realtimeInput: { audioStreamEnd: true } }); }
  antworte(aufruf, antwort, wann) { return this.sende({ toolResponse: { functionResponses: [{ id: aufruf.id, name: aufruf.name, response: antwort, ...(wann && { scheduling: wann }) }] } }); }
  schliesse() { if (!this.zu) teileMit(); this.zu = true; this.offen = false; try { this.ws?.close(1000); } catch { /* schon zu */ } this.ws = null; }
}
