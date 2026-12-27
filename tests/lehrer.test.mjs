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
  // Zähler: jede Verbindung zählt, Antworten laufen nur mit
  live.sprich('Eins.'); live.sprich('Zwei.');
  const zaehler = () => s.evaluate(() => import('./js/zaehler.js').then(m => m.liveHeute()));
  await bis(async () => (await zaehler()).antworten === 2, 'Antworten gezählt');
  assert.deepEqual((({ rest, von, verbindungen }) => ({ rest, von, verbindungen }))(await zaehler()), { rest: 17, von: 20, verbindungen: 3 });
  await s.click('[data-l=ende]');
  await s.waitForSelector('.lehrerknopf >> text=noch 17 live');
  // Ein anderes Gerät hat heute auch 14 gebraucht, der Eintrag von gestern zählt nicht
  await s.evaluate(async () => {
    const [S, Z] = await Promise.all([import('./js/speicher.js'), import('./js/zaehler.js')]);
    S.speichereAlle(S.ANSICHT, 'liveZaehler', [{ id: 'iphone', tag: Z.googleTag(), verbindungen: 14, antworten: 5 }, { id: 'alt', tag: Z.googleTag(Date.now() - 864e5), verbindungen: 9, antworten: 9 }]);
  });
  await s.waitForSelector('.lehrerknopf >> text=noch 3 live');
  assert.deepEqual(await s.evaluate(() => import('./js/speicher.js').then(S => { const l = S.hole(S.ANSICHT).liveZaehler, m = l.find(e => /^geraet-/.test(e.id)); return [l.length, m.verbindungen, m.antworten]; })), [3, 3, 2]);
  await s.click('.lehrerknopf');
  await bis(() => live.aufbau.length === 4, 'neue Stunde');
  await s.waitForSelector('[data-z=hoert]');
  // Zumachen beendet alles
  await s.evaluate(() => { location.hash = '#fach=physik'; });
  await s.waitForSelector('.lehrerknopf', { state: 'detached' });
  const n = live.ton; await s.waitForTimeout(400);
  assert.ok(live.ton - n < 4, 'Mikrofon läuft weiter');
  // In den Einstellungen steht dasselbe, beide Geräte zusammen
  await s.evaluate(() => { location.hash = ''; });
  await s.click('[data-akt=einstellungen]');
  assert.match(await s.locator('[data-live]').innerText(), /18 Verbindungen, 7 Antworten · neu ab \d+:00\s+noch 2 von 20/);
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
  // Eine abgelehnte Verbindung zählt nicht. Erst wenn Google bis morgen sperrt, steht der Zähler auf 0.
  const rest = () => s.evaluate(() => import('./js/zaehler.js').then(m => m.liveHeute().rest));
  assert.equal(await rest(), 20);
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
  await s.waitForSelector('text=/später einmal nachgeholt|geht es weiter/');
  await s.evaluate(() => Promise.all([import('./js/gemini.js')]).then(([g]) => g.sperre('gemini-live-1', g.tagesende())));
  assert.equal(await rest(), 0);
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

test('Schreiben bleibt flüssig, während der Lehrer zusieht (volle Seite, gedrosselter Prozessor)', async () => {
  const live = new FalschesLive(), [s] = await auf({ dichte: 2 }, live), z = await zeiger(s);
  await s.evaluate(async () => {
    const { T } = await import('./js/tafel.js'), { packe } = await import('./js/strich.js');
    T.brett.setze([{ ...T.brett.seiten[0], striche: Array.from({ length: 900 }, (_, i) => ({ id: 's' + i, w: 'stift', f: 'tinte', b: 4.5, p: packe(Array.from({ length: 25 }, (_, k) => [40 + (i % 30) * 31 + k, 50 + Math.floor(i / 30) * 44 + 12 * Math.sin(k / 3 + i), .5]).flat()) })) }], { erste: true });
  });
  await s.click('.lehrerknopf'); await s.waitForSelector('[data-z=hoert]'); await s.waitForTimeout(500);
  const cdp = await s.context().newCDPSession(s);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const n = live.bilder.length;
  await s.evaluate(() => import('./js/tafel.js').then(({ T }) => { const t = T.stunde, alt = t.macheBild.bind(t); window.zeiten = []; t.macheBild = async k => { if (T.brett.zeichnet) window.dabei = true; const a = performance.now(); const p = alt(k); window.zeiten.push(performance.now() - a); return p; }; }));
  await z.stift(Array.from({ length: 160 }, (_, i) => [200 + i * 4, 500 + 40 * Math.sin(i / 6), .5]));
  await bis(() => live.bilder.length > n, 'Bild nach dem Schreiben', 9000);
  const t = await s.evaluate(() => window.zeiten);
  console.log(`Bild für den Lehrer: ${t.map(x => x.toFixed(0)).join(', ')} ms bei 4-fach gedrosseltem Prozessor`);
  // Entscheidend: nie ein Bild, während der Stift aufliegt. Die Dauer ist hier zu hoch, weil im Test der Prozessor malt und nicht der Grafikchip.
  assert.equal(await s.evaluate(() => window.dabei ?? false), false);
  assert.ok(Math.max(...t) < 400, 'Das Bild dauert zu lange: ' + t);
  await fertig(s);
});

describe('Lehrer', { concurrency: 2 }, () => { for (const [n, f] of liste) einzeln(n, { timeout: 45e3 }, f); });
