// node --test tests/lehrer.test.mjs   Die Stunde mit dem Lehrer, gegen eine nachgebaute Live API
import { test as einzeln, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mitMikro, server, seite, FalschesGitHub, FalschesGemini, FalschesLive, zeiger } from './hilfen.mjs';
import { dokumente, alsDateien } from './platzhalter.mjs';
let b, S;
before(async () => { b = await mitMikro(); S = await server(); });
after(async () => { await b.close(); S.zu(); });
const liste = [], test = (name, f) => liste.push([name, f]);
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };
const K = 'k'.repeat(30), GEHEIM = ['GEHEIM-NOTIZ', 'github_pat', 'lernstand', K];
const seiten = s => s.evaluate(() => import('./js/tafel.js').then(m => m.T.brett.seiten));
const bis = async (f, was, ms = 6000) => { const t = Date.now(); while (!(await f())) { if (Date.now() - t > ms) throw new Error('Nie eingetreten: ' + was); await new Promise(r => setTimeout(r, 60)); } };
async function auf(mehr = {}, live) {
  const k = new FalschesGemini(mehr.antwort);
  if (live) k.beimVerbinden = ws => live.verbinde(ws);
  const s = await seite(b, S.url, { gemini: k, schluessel: K, dokumente: dokumente(), hash: '#fach=physik&tafel=t1&k=k-1', ...mehr });
  if (!mehr.auto) await s.waitForSelector('.lehrerknopf');
  return [s, k];
}

test('Live-Stunde: sieht, hört, schreibt an; danach Lernstand und Lern-Pool; nichts Privates geht raus', async () => {
  const g = new FalschesGitHub(alsDateien(dokumente())), live = new FalschesLive((L, m) => { if (typeof m === 'string' && /beginnt/.test(m)) L.sprich('Hallo, los geht es.'); });
  const [s, k] = await auf({ github: g, token: 'github_pat_test', dokumente: {}, antwort: () => ({ kurz: 'Kraft sitzt, Energie noch nicht.', themen: [{ titel: 'beispielthema a', stand: 80 }], aufgaben: [{ titel: 'Zwei Aufgaben rechnen', minuten: 20, thema: 'A' }, { titel: 'Nicht gewollt', minuten: 15, thema: 'A' }] }) }, live);
  const z = await zeiger(s);
  await z.stift(Array.from({ length: 30 }, (_, i) => [400 + i * 4, 300 + 10 * Math.sin(i), .5]));
  await s.click('.lehrerknopf');
  await bis(() => live.bilder.length && live.ton > 5, 'Bild und Ton');
  const a = live.aufbau[0];
  assert.equal(a.model, 'models/gemini-live-1');
  assert.ok(a.contextWindowCompression.slidingWindow && a.sessionResumption);
  const text = a.systemInstruction.parts[0].text;
  assert.match(text, /Beispielthema A; Beispielthema B/);
  assert.match(text, /Erfundener Inhalt zum Beispielthema A/);
  assert.doesNotMatch(text, /ALTER-STOFF/);         // vor der letzten Arbeit: nur der Titel
  assert.ok(a.tools[0].functionDeclarations.every(f => f.behavior === 'NON_BLOCKING'));
  // Die Striche liegen bei x 400–516, y 290–310. Die Angabe trifft nur ungefähr, der Kreis rückt zurecht.
  await s.waitForTimeout(300);
  live.werkzeug('markiere', { box_2d: [350, 345, 385, 430], art: 'fehler', text: 'Vorzeichen?' });
  live.werkzeug('zeige_formel', { latex: 'E=\\frac12 mv^2', text: 'Energie' });
  live.werkzeug('zeige_text', { text: 'Test <img src=x onerror="window.boese=1"> $x^2$' });
  live.werkzeug('zeige_graph', { funktionen: [{ term: 'alert(1)' }] });
  live.werkzeug('gibtsnicht', {});
  await bis(() => live.antworten.length === 5, 'Antworten auf Werkzeuge');
  assert.deepEqual(live.antworten.map(x => x.scheduling), ['SILENT', 'SILENT', 'SILENT', 'WHEN_IDLE', 'WHEN_IDLE']);
  assert.ok(live.antworten[3].response.fehler && live.antworten[4].response.fehler);
  const e = (await seiten(s)).flatMap(x => x.lehrer), u = await s.evaluate(() => import('./js/tafel.js').then(m => { const a = m.T.brett.ansicht; return [a.x, a.s]; }));
  assert.deepEqual(e.map(x => x.art), ['marke', 'text', 'formel', 'text']);
  const m = e[0], links = m.x * u[1] + u[0], rechts = links + m.b * u[1];
  assert.ok(links < 400 && links > 370 && rechts > 516 && rechts < 550, `Kreis ${links}–${rechts}`);
  assert.equal(await s.evaluate(() => [window.boese, document.querySelectorAll('.lehrerebene img').length].join()), ',0');
  // Nichts überdeckt sich
  for (const x of e) for (const y of e) if (x !== y && x.art !== 'marke' && y.art !== 'marke') assert.ok(x.x + x.b <= y.x || y.x + y.b <= x.x || x.y + x.h <= y.y || y.y + y.h <= x.y, 'überdeckt');
  live.hoere('Ich habe das gerechnet.'); live.sprich('Gut.'); live.hoere('Dann fertig.');
  await s.waitForTimeout(300);
  const vorher = live.bilder.length;
  await z.stift([[700, 600, .5], [760, 640, .5]]);
  await bis(() => live.bilder.length > vorher, 'neues Bild nach dem Schreiben');
  await s.click('[data-l=ende]');
  await s.waitForSelector('.themastand');
  await s.click('text=Nicht gewollt');
  await s.click('.blatt [data-ok]');
  await s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
  // Schnitt aus A (80) und B (noch nicht geübt, zählt mit dem alten Stand 35)
  const kl = g.json('dashboard-daten/schule.json').klausuren.find(x => x.id === 'k-1');
  assert.equal(kl.lernstand, 58); assert.equal(kl.notiz, 'GEHEIM-NOTIZ');
  const pool = JSON.stringify(g.json('dashboard-daten/lernpool.json'));
  assert.ok(pool.includes('Zwei Aufgaben rechnen') && !pool.includes('Nicht gewollt'));
  assert.equal(g.json('schule-daten/physik/index.json').vorbereitungen[0].themen[0].stand, 80);
  const alles = JSON.stringify([live.aufbau, live.texte, live.antworten, k.anfragen.map(x => x.daten)]);
  for (const x of GEHEIM) assert.ok(!alles.includes(x), x);
  assert.ok(!Object.values(g.dateien).some(d => String(d).includes('Ich habe das gerechnet')), 'Gespräch darf nicht in die Zentrale');
  await fertig(s);
});

test('Verbindung reißt ab: gleicher Faden, keine neue Begrüßung', async () => {
  const live = new FalschesLive(), [s] = await auf({}, live);
  await s.click('.lehrerknopf');
  await bis(() => live.texte.length === 1, 'Begrüßung');
  live.ws[0].close({ code: 1001, reason: '' });
  await bis(() => live.aufbau.length === 2, 'zweite Verbindung');
  assert.equal(live.aufbau[1].sessionResumption.handle, 'faden-1');
  live.sende({ goAway: { timeLeft: '10s' } });
  await bis(() => live.aufbau.length === 3, 'Wechsel vor dem Ende');
  assert.equal(live.aufbau[2].sessionResumption.handle, 'faden-2');
  await s.waitForTimeout(300);
  assert.equal(live.texte.length, 1);
  await s.waitForSelector('[data-z=hoert]');
  // Zumachen beendet alles
  await s.evaluate(() => { location.hash = '#fach=physik'; });
  await s.waitForSelector('.lehrerknopf', { state: 'detached' });
  const n = live.ton; await s.waitForTimeout(400);
  assert.ok(live.ton - n < 4, 'Mikrofon läuft weiter');
  await fertig(s);
});

test('Live-Limit: geht ohne Live weiter, ist auch das voll, kommt eine klare Meldung und die Auswertung später', async () => {
  let voll = false;
  const live = new FalschesLive();
  live.beimAufbau = ws => { ws.close({ code: 1011, reason: 'You exceeded your current quota' }); return false; };
  const LIMIT = { status: 429, json: { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota', details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } } };
  const [s, k] = await auf({ antwort: () => (voll ? LIMIT : { gehoert: 'Wie leite ich das ab?', sprechen: 'Schau, der Exponent kommt nach vorne.', tafel: [{ werkzeug: 'zeige_formel', latex: "(x^n)'=n x^{n-1}" }] }) }, live);
  await s.evaluate(() => { window.gesagt = []; speechSynthesis.speak = u => { if (u.text) window.gesagt.push(u.text); setTimeout(() => u.onend?.(), 20); }; });
  await s.click('.lehrerknopf');
  await s.waitForSelector('text=Live-Limit erreicht');
  await s.waitForSelector('.l-formel');
  assert.deepEqual(await s.evaluate(() => window.gesagt), ['Schau, der Exponent kommt nach vorne.']);
  // Das künstliche Mikrofon piept: Das zählt als Sprechen, danach geht Ton + Bild raus.
  await s.evaluate(() => import('./js/tafel.js').then(m => { const t = m.T.stunde; t.redet = 20; t.puffer = [new Uint8Array(3200)]; t.abschicken(); }));
  await bis(() => k.anfragen.length === 2, 'zweite Frage');
  const teile = k.anfragen[1].daten.contents.at(-1).parts.map(p => p.inlineData?.mimeType).filter(Boolean);
  assert.deepEqual(teile, ['audio/wav', 'image/jpeg']);
  await bis(() => s.evaluate(() => window.gesagt.length === 2), 'Antwort');
  await s.waitForSelector('[data-z=hoert]');
  voll = true;
  await s.evaluate(() => import('./js/tafel.js').then(m => { const t = m.T.stunde; if (!t.laeuft) t.frageErsatz(null, 'x'); }));
  await s.waitForSelector('.lehrerknopf');
  await s.waitForSelector('text=/kommt später von selbst|geht es weiter/');
  // Gesichert für später, und beim nächsten Öffnen nachgeholt
  assert.equal(await s.evaluate(() => import('./js/speicher.js').then(m => m.lager('sitzungen').namen()).then(n => n.length)), 1);
  const alles = JSON.stringify(k.anfragen.map(x => x.daten));
  for (const x of GEHEIM) assert.ok(!alles.includes(x), x);
  await fertig(s);
});

test('Falscher Schlüssel und kein Schlüssel: klare Meldung statt Schleife', async () => {
  const live = new FalschesLive();
  live.beimAufbau = ws => { ws.close({ code: 1008, reason: 'API key not valid. Please pass a valid API key.' }); return false; };
  const [s] = await auf({}, live);
  await s.click('.lehrerknopf');
  await s.waitForSelector('text=nimmt den Gemini-Schlüssel nicht an');
  await s.waitForSelector('.lehrerknopf');
  assert.equal(live.ws.length, 1);
  await fertig(s);
  const [t] = await auf({ schluessel: undefined });
  await t.click('.lehrerknopf');
  await t.waitForSelector('text=Trag zuerst deinen Gemini-Schlüssel ein');
  await fertig(t);
});

describe('Lehrer', { concurrency: 2 }, () => { for (const [n, f] of liste) einzeln(n, { timeout: 45e3 }, f); });
