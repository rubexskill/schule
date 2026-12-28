// node --test tests/erlaubnis.test.mjs   Mikrofon und Kamera ablehnen, noch einmal fragen, nie hängen bleiben.
// Das Mikrofon ist nachgestellt und verhält sich wie auf iOS: Nach einem „Nicht erlauben“ wird nur aus einem Antippen heraus wieder gefragt.
import { test as einzeln, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { mitMikro, server, seite, FalschesGemini, FalschesLive, GERAETE } from './hilfen.mjs';
import { dokumente } from './platzhalter.mjs';
let b, S;
before(async () => { b = await mitMikro(); S = await server(); });
after(async () => { await b.close(); S.zu(); });
const liste = [], test = (name, f) => liste.push([name, f]), K = 'k'.repeat(30);
const bis = async (f, was, ms = 6000) => { const t = Date.now(); while (!(await f())) { if (Date.now() - t > ms) throw new Error('Nie eingetreten: ' + was); await new Promise(r => setTimeout(r, 50)); } };
const bild = async (s, name) => { if (process.env.BILDER) { fs.mkdirSync(process.env.BILDER, { recursive: true }); await s.waitForTimeout(350); await s.screenshot({ path: `${process.env.BILDER}/erl-${name}.png` }); } };
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };

/** window.wille: 'nein' | 'ja' | 'schweigt'. window.fragen: [Antippen?, gefragt?] je Aufruf */
const wieIOS = () => {
  const echt = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  let nein = false;
  Object.assign(window, { wille: 'nein', fragen: [], stroeme: [] });
  // Chrome merkt sich ein Antippen fünf Sekunden lang, WebKit nicht. Deshalb hier selbst mitzählen: nur was im selben Zug wie der Klick kommt, zählt.
  let imTipp = false;
  addEventListener('click', () => { imTipp = true; setTimeout(() => { imTipp = false; }, 0); }, true);
  navigator.mediaDevices.getUserMedia = c => {
    const fragt = imTipp || !nein;
    window.fragen.push([imTipp, fragt]);
    const ab = () => { nein = true; throw new DOMException('nein', 'NotAllowedError'); };
    if (!fragt) return Promise.reject(new DOMException('nein', 'NotAllowedError'));
    if (window.wille === 'schweigt') return new Promise(ok => { window.antworte = () => echt(c).then(s => { window.stroeme.push(s); ok(s); }); });
    if (window.wille === 'sofortnein') return Promise.reject(new DOMException('nein', 'NotAllowedError'));
    return new Promise(ok => setTimeout(ok, 500)).then(() => (window.wille === 'ja' ? echt(c).then(s => { window.stroeme.push(s); return s; }) : ab()));
  };
};
/** Spracherkennung zum Nachstellen: window.redet = 'nein' | 'ja' | 'schweigt' */
const mitSprache = () => {
  Object.assign(window, { redet: 'nein', starts: 0 });
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() {
      window.starts++;
      if (window.redet === 'schweigt') return;
      setTimeout(() => {
        if (window.redet === 'nein') { this.onerror?.({ error: 'not-allowed' }); this.onend?.(); return; }
        this.onstart?.(); this.onresult?.({ results: [[{ transcript: 'Beispielthema Neu' }]] }); this.onend?.();
      }, 500);
    }
    stop() {} abort() {}
  };
};
const alsApple = () => { const n = screen.width < 500 ? 'iPhone; CPU iPhone OS 26_1 like Mac OS X' : 'Macintosh; Intel Mac OS X 10_15_7'; Object.defineProperty(navigator, 'userAgent', { get: () => `Mozilla/5.0 (${n}) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Safari/605.1.15` }); Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 5 }); };
const zusammen = (...F) => async s => { for (const f of [alsApple, ...F]) await s.addInitScript(f); };
async function tafel(name = 'iPad 11 quer', mehr = {}) {
  const k = new FalschesGemini(() => ({})), live = new FalschesLive();
  k.beimVerbinden = ws => live.verbinde(ws);
  const s = await seite(b, S.url, { ...GERAETE[name], app: true, gemini: k, schluessel: K, dokumente: dokumente(), hash: '#fach=physik&tafel=t1&k=k-1', vorher: zusammen(wieIOS), ...mehr });
  await s.waitForSelector('.lehrerknopf');
  return [s, live];
}

for (const name of ['iPad 11 quer', 'iPad 11 hoch', 'iPhone 15', 'iPhone 15 quer']) test(`Mikrofon abgelehnt, dann doch erlaubt (${name})`, async () => {
  const [s, live] = await tafel(name);
  await s.click('.lehrerknopf');
  await s.waitForSelector('.blatt >> text=Mikrofon erlauben');
  await bild(s, `mikro-${name.replaceAll(' ', '-')}`);
  assert.equal(await s.locator('[data-l=ende]').count(), 0, 'Stunde ist sauber beendet');
  await s.click('[data-nochmal]');                                    // noch einmal nein
  await bis(async () => (await s.evaluate(() => window.fragen.length)) === 2, 'zweite Frage');
  await s.waitForTimeout(900);
  await s.waitForSelector('.blatt [data-nochmal]');
  await s.evaluate(() => { window.wille = 'ja'; });
  await s.click('[data-nochmal]');
  await bis(() => live.aufbau.length && live.ton > 3, 'Stunde läuft und der Ton kommt an');
  assert.deepEqual(await s.evaluate(() => window.fragen), [[true, true], [true, true], [true, true]], 'jede Frage kommt direkt aus dem Antippen');
  assert.equal(await s.locator('.blatt').count(), 0);
  await s.click('[data-l=ende]');
  await bis(() => s.evaluate(() => window.stroeme.every(x => x.getTracks().every(t => t.readyState === 'ended'))), 'Mikrofon wieder aus');
  await fertig(s);
});

test('Gesperrt: iOS fragt gar nicht, dann stehen die Schritte offen da', async () => {
  const [s] = await tafel('iPhone 15');
  await s.evaluate(() => { window.wille = 'sofortnein'; });
  await s.click('.lehrerknopf');
  await s.waitForSelector('.erlhilfe[open]');
  await bild(s, 'gesperrt');
  assert.match(await s.textContent('.erlhilfe'), /Einstellungen › Apps › Safari › Mikrofon/);
  await fertig(s);
});

test('Frage bleibt unbeantwortet: Die Leiste sagt es, nach einer Minute kommt das Fenster, ein spätes Ja lässt nichts laufen', async () => {
  const [s] = await tafel('iPad 11 quer', { zeit: '2027-03-10T15:00:00+01:00' });
  await s.evaluate(() => { window.wille = 'schweigt'; });
  await s.click('.lehrerknopf');
  await s.clock.runFor(1500);
  await s.waitForSelector('text=Mikrofon erlauben');
  await bild(s, 'wartet');
  await s.clock.runFor(61e3);
  await s.waitForSelector('.blatt [data-nochmal]');
  await s.evaluate(() => window.antworte());
  await s.clock.runFor(500);
  assert.equal(await s.evaluate(() => window.stroeme[0].getTracks()[0].readyState), 'ended');
  await fertig(s);
});

test('Während der Frage abbrechen: Mikrofon geht danach nicht heimlich an', async () => {
  const [s, live] = await tafel();
  await s.evaluate(() => { window.wille = 'schweigt'; });
  await s.click('.lehrerknopf');
  await s.click('[data-l=ende]');
  await s.evaluate(() => window.antworte());
  await bis(() => s.evaluate(() => window.stroeme[0]?.getTracks()[0].readyState === 'ended'), 'Mikrofon aus');
  assert.equal(live.aufbau.length, 0);
  await s.evaluate(() => { window.wille = 'ja'; });
  await s.click('.lehrerknopf');
  await bis(() => live.aufbau.length === 1, 'neue Stunde');
  await fertig(s);
});

test('Themen sprechen: abgelehnt, noch einmal fragen, dann klappt es; stumme Erkennung endet von selbst', async () => {
  const s = await seite(b, S.url, { ...GERAETE['iPad 11 quer'], app: true, dokumente: dokumente(), hash: '#klausur=k-1', vorher: zusammen(mitSprache) });
  await s.click('[data-akt=themenAendern]');
  assert.equal(await s.evaluate(() => document.activeElement.matches('input,textarea')), false, 'Tastatur geht nicht von selbst auf');
  await s.focus('[data-neu]');
  await s.click('[data-mikro]');
  assert.equal(await s.evaluate(() => document.activeElement.matches('input,textarea')), false, 'Tastatur zu beim Sprechen');
  await s.waitForSelector('[data-nochmal]');
  await bild(s, 'themen');
  await s.evaluate(() => { window.redet = 'ja'; });
  await s.click('[data-nochmal]');
  await bis(() => s.evaluate(() => [...document.querySelectorAll('.blatt input, .blatt')].some(x => /Beispielthema Neu/.test(x.value ?? x.textContent))), 'Thema steht in der Liste');
  assert.equal(await s.evaluate(() => window.starts), 2);
  await fertig(s);
});

test('Spracherkennung meldet sich nie: nach 20 Sekunden ist Schluss, mit Ausweg', async () => {
  const s = await seite(b, S.url, { ...GERAETE['iPhone 15'], app: true, dokumente: dokumente(), hash: '#klausur=k-1', zeit: '2027-03-10T15:00:00+01:00', vorher: zusammen(mitSprache) });
  await s.evaluate(() => { window.redet = 'schweigt'; });
  await s.click('[data-akt=themenAendern]');
  await s.click('[data-mikro]');
  await s.waitForSelector('text=Ich höre');
  await s.clock.runFor(21e3);
  await s.waitForSelector('#meldung >> text=Nochmal');
  assert.equal(await s.locator('[data-mikro].rot').count(), 0);
  await fertig(s);
});

test('Kamera: Fenster mit Schritten', async () => {
  const s = await seite(b, S.url, { ...GERAETE['iPhone 15'], app: true, dokumente: dokumente(), vorher: zusammen() });
  await s.evaluate(() => { HTMLInputElement.prototype.click = function () { setTimeout(() => this.dispatchEvent(new Event('cancel')), 50); }; });
  await s.click('[data-akt=blattFoto]');
  await s.click('text=Kamera geht nicht?');
  await s.waitForSelector('.blatt >> text=Kamera erlauben');
  assert.match(await s.textContent('.erlhilfe[open]'), /Safari › Kamera/);
  await s.waitForTimeout(500);
  await bild(s, 'kamera');
  await fertig(s);
});

describe('Erlaubnis', { concurrency: 3 }, () => { for (const [n, f] of liste) einzeln(n, { timeout: 45e3 }, f); });
