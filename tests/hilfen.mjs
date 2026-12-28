// Gemeinsames für die Browser-Tests: kleiner Webserver, nachgebautes GitHub und Gemini, feste Uhrzeit.
// Es geht nie eine echte Anfrage raus und es sind nie echte Daten im Spiel.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const lade = () => { try { return require('playwright'); } catch { return require(path.join(execSync('npm root -g').toString().trim(), 'playwright')); } };
export const { chromium, webkit } = lade();
export const WURZEL = path.resolve(import.meta.dirname, '..');
const ART = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', png: 'image/png', woff2: 'font/woff2' };

export function server(ersatz) {
  return new Promise(ok => {
    const s = http.createServer((q, a) => {
      const p = path.join(WURZEL, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
      if (!p.startsWith(WURZEL) || !fs.existsSync(p)) return a.writeHead(404).end();
      a.writeHead(200, { 'Content-Type': (ART[path.extname(p).slice(1)] ?? 'text/plain') + ';charset=utf-8' }).end(ersatz?.(path.relative(WURZEL, p), p) ?? fs.readFileSync(p));
    }).listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, zu: () => s.close() }));
  });
}

/** GitHub im Speicher: dateien = { pfad: Text oder Buffer } */
export class FalschesGitHub {
  constructor(dateien = {}, { token = 'github_pat_test' } = {}) { this.dateien = { ...dateien }; this.token = token; this.schreiben = []; this.gelesen = []; }
  sha(t) { return createHash('sha1').update(t).digest('hex'); }
  antwort(status, daten) { return { status, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(daten) }; }
  async route(r) {
    const q = r.request(), u = new URL(q.url());
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' } });
    return r.fulfill(this.bearbeite(q.method(), decodeURIComponent(u.pathname), q.postDataJSON?.(), (await q.allHeaders()).authorization));
  }
  bearbeite(m, p, daten, auth) {
    if (auth !== 'Bearer ' + this.token) return this.antwort(401, { message: 'Bad credentials' });
    const rest = p.replace(/^\/repos\/[^/]+\/[^/]+/, '');
    if (rest === '') return this.antwort(200, { private: true, permissions: { push: true } });
    if (rest.startsWith('/git/trees/')) return this.antwort(200, { tree: Object.entries(this.dateien).map(([path, t]) => ({ path, type: 'blob', sha: this.sha(t) })) });
    if (rest.startsWith('/git/blobs/')) {
      const e = Object.entries(this.dateien).find(([, x]) => this.sha(x) === rest.split('/').pop());
      if (!e) return this.antwort(404, {});
      this.gelesen.push(e[0]);
      return { status: 200, contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: e[1] };
    }
    const datei = rest.replace('/contents/', ''), da = this.dateien[datei];
    if (da != null && daten.sha !== this.sha(da)) return this.antwort(409, { message: 'sha passt nicht' });
    if (da == null && daten.sha) return this.antwort(409, { message: 'gibt es nicht' });
    this.schreiben.push([m, datei, daten.message]);
    if (m === 'DELETE') { delete this.dateien[datei]; return this.antwort(200, {}); }
    const b = Buffer.from(daten.content, 'base64');
    this.dateien[datei] = datei.endsWith('.json') ? b.toString('utf8') : b;
    return this.antwort(200, { content: { sha: this.sha(this.dateien[datei]) } });
  }
  json(p) { return JSON.parse(this.dateien[p]); }
}

/** Gemini zum Nachstellen: antwort(anfrage, modell) → Objekt (wird als JSON-Text geliefert) oder { status, ... } */
export class FalschesGemini {
  constructor(antwort = () => ({})) { this.antwort = antwort; this.anfragen = []; this.live = []; this.beimVerbinden = null; }
  async route(r) {
    const q = r.request(), cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
    if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: cors });
    const modell = /models\/([^:?]+)/.exec(q.url())?.[1], daten = q.postDataJSON?.();
    this.anfragen.push({ modell, daten, url: q.url() });
    const a = await this.antwort(daten, modell, q.url());
    if (a?.status) return r.fulfill({ status: a.status, headers: cors, json: a.json ?? {} });
    return r.fulfill({ headers: cors, json: { candidates: [{ content: { parts: [{ text: typeof a === 'string' ? a : JSON.stringify(a) }] }, finishReason: 'STOP' }] } });
  }
}

export async function seite(browser, url, { groesse = [1180, 820], dichte = 1, zeit, dokumente = {}, github, gemini, touch = true, token, schluessel, sw = false, vorher, rand, hash = '', geraet = {}, rechte = [], app = false } = {}) {
  const k = await browser.newContext({ viewport: { width: groesse[0], height: groesse[1] }, deviceScaleFactor: dichte, hasTouch: touch, isMobile: touch, locale: 'de-DE', timezoneId: 'Europe/Berlin', serviceWorkers: sw ? 'allow' : 'block', permissions: rechte, ...(app ? { screen: { width: Math.min(...groesse), height: Math.max(...groesse) } } : {}) });
  const s = await k.newPage();
  s.fehler = []; s.setDefaultTimeout(8000);
  s.on('pageerror', e => s.fehler.push(String(e.stack ?? e)));
  s.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) s.fehler.push(m.text()); });
  await k.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => {
    const u = r.request().url();
    if (u.startsWith('https://api.github.com')) return github && !github.aus ? github.route(r) : r.abort();
    if (u.startsWith('https://generativelanguage.googleapis.com')) return gemini ? gemini.route(r) : r.abort();
    return r.abort();
  });
  await k.routeWebSocket(/generativelanguage/, ws => (gemini?.beimVerbinden ? gemini.beimVerbinden(ws) : ws.close({ code: 1008, reason: 'kein Test-Gemini' })));
  if (zeit) await s.clock.install({ time: new Date(zeit) });
  await s.addInitScript(({ token, schluessel, geraet }) => {
    if (localStorage.getItem('schule.test')) return;
    localStorage.setItem('schule.test', '1');
    if (token) localStorage.setItem('schule.geraet.token', JSON.stringify(token));
    if (schluessel) localStorage.setItem('schule.geraet.gemini', JSON.stringify(schluessel));
    for (const [n, v] of Object.entries(geraet)) localStorage.setItem('schule.geraet.' + n, JSON.stringify(v));
  }, { token, schluessel, geraet });
  // Wie vom Home-Bildschirm gestartet: So meldet es Safari, der Bildschirm ist immer im Hochformat angegeben.
  if (app) await s.addInitScript(() => Object.defineProperty(navigator, 'standalone', { get: () => true }));
  if (rand && browser.browserType().name() === 'chromium') await (await k.newCDPSession(s)).send('Emulation.setSafeAreaInsetsOverride', { insets: rand });
  if (Object.keys(dokumente).length) {
    // Daten vor dem Start in den Gerätespeicher legen
    await s.goto(url + 'manifest.json');
    await s.evaluate(d => new Promise((ok, nein) => {
      const r = indexedDB.open('schule', 1);
      r.onupgradeneeded = () => { for (const n of ['dokumente', 'dateien', 'sitzungen']) r.result.createObjectStore(n); };
      r.onerror = () => nein(r.error);
      r.onsuccess = () => { const t = r.result.transaction('dokumente', 'readwrite'); for (const [p, stand] of Object.entries(d)) t.objectStore('dokumente').put({ stand, basis: null, sha: null }, p); t.oncomplete = () => { r.result.close(); ok(); }; };
    }), dokumente);
  }
  if (vorher) await vorher(s);
  await s.goto(url + hash);
  await s.evaluate(() => document.fonts.ready);
  if (zeit) await s.clock.runFor(600);
  await s.waitForTimeout(300);
  return s;
}

/** Rubens Geräte als App vom Home-Bildschirm, mit den echten Maßen und sicheren Rändern */
export const GERAETE = {
  'iPad 11 quer': { groesse: [1210, 834], rand: { top: 24, bottom: 20, left: 0, right: 0 } },
  'iPad 11 hoch': { groesse: [834, 1210], rand: { top: 24, bottom: 20, left: 0, right: 0 } },
  'iPad 13 quer': { groesse: [1376, 1032], rand: { top: 24, bottom: 20, left: 0, right: 0 } },
  'iPad 13 hoch': { groesse: [1032, 1376], rand: { top: 24, bottom: 20, left: 0, right: 0 } },
  'iPhone 15': { groesse: [393, 852], rand: { top: 59, bottom: 34, left: 0, right: 0 } },
  'iPhone 15 quer': { groesse: [852, 393], rand: { top: 0, bottom: 21, left: 59, right: 59 } },
  'iPhone SE': { groesse: [375, 667], rand: { top: 20, bottom: 0, left: 0, right: 0 } },
};

/** Bildschirmtastatur wie auf iOS: Das Fenster bleibt gleich groß, nur visualViewport wird kleiner. hoehe 0 = Tastatur weg. */
export const tastatur = (s, hoehe, ganz) => s.evaluate(([hoehe, ganz]) => {
  const v = visualViewport;
  Object.defineProperty(v, 'height', { configurable: true, get: () => innerHeight - hoehe });
  let t = document.getElementById('tastaturbild');
  if (!t) { t = Object.assign(document.createElement('div'), { id: 'tastaturbild' }); document.documentElement.append(t); }
  t.style.cssText = `position:fixed;left:0;right:0;bottom:0;height:${hoehe}px;background:#5b5b60;z-index:9999;pointer-events:none`;
  if (ganz !== false) v.dispatchEvent(new Event('resize'));
}, [hoehe, ganz]);

/** Wartet, bis f im Browser wahr liefert. waitForFunction wartet nicht auf Promises, ein import() darin wäre sofort „wahr“. */
export async function bis(s, f, arg, ms = 10e3) {
  const ende = Date.now() + ms;
  while (!await s.evaluate(f, arg)) { if (Date.now() > ende) throw new Error('Nicht eingetreten: ' + f); await s.waitForTimeout(50); }
}
/** Antwort auf „Bildseiten lesen“: jede verlangte Seite kommt zurück. */
export function gelesen(daten, mehr = {}) {
  const B = new Map();
  for (const t of daten.contents.at(-1).parts) { const m = /^Blatt (\d+), Seite (\d+):$/.exec(t.text ?? ''); if (m) B.set(Number(m[1]), [...(B.get(Number(m[1])) ?? []), Number(m[2])]); }
  return { blaetter: [...B].map(([nr, S]) => ({ nr, titel: 'Erkanntes Blatt', art: 'heft', themen: ['Eins'], seiten: S.map(seite => ({ seite, absaetze: [{ text: `Erfundener Text der Bildseite ${seite}.`, oben: 100, unten: 160, hand: true }], themenliste: false, lesbar: true })), ...mehr })) };
}
export const istBilder = d => /Es folgen \d+ Seite/.test(d?.contents?.at(-1).parts[0]?.text ?? '');

/** Echter Apple-Pencil-Ersatz (Zeiger „pen“ mit Druck) und mehrere Finger. */
export async function zeiger(s) {
  const c = await s.context().newCDPSession(s), warte = ms => s.waitForTimeout(ms);
  const maus = (type, [x, y, force = .5], buttons) => c.send('Input.dispatchMouseEvent', { type, x, y, force, pointerType: 'pen', button: 'left', buttons, clickCount: 1 });
  const tippe = (type, P) => c.send('Input.dispatchTouchEvent', { type, touchPoints: P.map(([x, y], id) => ({ x, y, id })) });
  return {
    tippe,
    async stift(P, halten = 0) { await maus('mousePressed', P[0], 1); for (const p of P.slice(1)) await maus('mouseMoved', p, 1); if (halten) await warte(halten); await maus('mouseReleased', P.at(-1), 0); },
    async finger(P) { await warte(400); await tippe('touchStart', [P[0]]); for (const p of P.slice(1)) { await tippe('touchMove', [p]); await warte(12); } await tippe('touchEnd', []); },
  };
}

/** Browser mit künstlichem Mikrofon (piept einmal pro Sekunde) */
export const mitMikro = () => chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] });

/** Nachgebaute Live API. ablauf(server, nachricht, nr) antwortet auf Texte und Werkzeug-Antworten des Browsers. */
export class FalschesLive {
  constructor(ablauf = (L, m) => { if (typeof m === 'string') L.sprich('Gut.', 120); }) { this.ablauf = ablauf; this.aufbau = []; this.bilder = []; this.texte = []; this.antworten = []; this.kontext = []; this.ton = 0; this.ws = []; }
  verbinde(ws) {
    this.ws.push(ws);
    const nr = this.ws.length;
    ws.onMessage(t => {
      const m = JSON.parse(t);
      if (m.setup) { this.aufbau.push(m.setup); if (this.beimAufbau?.(ws, m.setup, nr) === false) return; ws.send(Buffer.from(JSON.stringify({ setupComplete: {} }))); ws.send(JSON.stringify({ sessionResumptionUpdate: { newHandle: 'faden-' + nr, resumable: true } })); return; }
      const r = m.realtimeInput;
      if (r?.audio) this.ton++;
      if (r?.video) this.bilder.push(r.video.data);
      const C = m.clientContent, ct = C?.turns?.at(-1)?.parts?.[0]?.text, text = r?.text ?? ct;
      if (ct && !C.turnComplete) this.kontext.push(ct); else if (text) { this.texte.push(text); this.ablauf(this, text, nr); }
      for (const a of m.toolResponse?.functionResponses ?? []) { this.antworten.push(a); this.ablauf(this, a, nr); }
    });
  }
  sende(o) { this.ws.at(-1).send(JSON.stringify(o)); }
  /** ms Ton mit Mitschrift. ende: false = der Beitrag geht noch weiter */
  sprich(text, ms = 400, ende = true) { const b = Buffer.alloc(24 * ms * 2); for (let i = 0; i < b.length / 2; i++) b.writeInt16LE(Math.round(6000 * Math.sin(i / 12)), i * 2); this.sende({ serverContent: { modelTurn: { parts: [{ inlineData: { mimeType: 'audio/pcm;rate=24000', data: b.toString('base64') } }] }, ...(text && { outputTranscription: { text } }) } }); if (ende) this.sende({ serverContent: { turnComplete: true } }); }
  hoere(text) { this.sende({ serverContent: { inputTranscription: { text } } }); }
  werkzeug(name, args, id = name + Math.random()) { this.sende({ toolCall: { functionCalls: [{ id, name, args }] } }); return id; }
}
