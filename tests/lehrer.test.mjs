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
/** Die Stunde läuft „schon eine Weile“: Unter einer Minute wird nichts gespeichert. */
const gealtert = s => s.evaluate(() => import('./js/tafel.js').then(({ T }) => { T.stunde.start -= 70e3; }));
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

/** Der Taktgeber schweigt: für Tests, die nur Werkzeuge und Bilder prüfen */
const ohneTakt = s => s.evaluate(() => import('./js/tafel.js').then(({ T }) => { T.stunde.fuehre = () => {}; }));

test('Live-Stunde: sieht, hört, schreibt an; danach Lernstand und Lern-Pool; nichts Privates geht raus', async () => {
  const g = new FalschesGitHub(alsDateien(dokumente())), live = new FalschesLive((L, m) => { if (typeof m === 'string' && /beginnt/.test(m)) L.sprich('Hallo, los geht es.'); });
  const [s, k] = await auf({ github: g, token: 'github_pat_test', dokumente: {}, antwort: () => ({ kurz: 'Kraft sitzt, Energie noch nicht.', themen: [{ titel: 'beispielthema a', stand: 80 }], aufgaben: [{ titel: 'Zwei Aufgaben rechnen', minuten: 20, thema: 'A' }, { titel: 'Nicht gewollt', minuten: 15, thema: 'A' }] }) }, live);
  const z = await zeiger(s);
  await z.stift(Array.from({ length: 30 }, (_, i) => [400 + i * 4, 300 + 10 * Math.sin(i), .5]));
  await s.click('.lehrerknopf');
  await bis(() => live.bilder.length && live.ton > 5, 'Bild und Ton');
  const a = live.aufbau[0];
  assert.equal(a.model, 'models/gemini-3.8-live');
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
  await gealtert(s);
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
  await ohneTakt(s);
  // Zähler: jede Verbindung zählt, Antworten laufen nur mit
  live.sprich('Eins.'); live.sprich('Zwei.');
  const zaehler = () => s.evaluate(() => import('./js/zaehler.js').then(m => m.liveHeute()));
  await bis(async () => (await zaehler()).antworten === 3, 'Antworten gezählt');
  assert.deepEqual((({ rest, von, verbindungen }) => ({ rest, von, verbindungen }))(await zaehler()), { rest: 17, von: 20, verbindungen: 3 });
  await s.click('[data-l=ende]');
  await s.waitForSelector('.lehrerknopf >> text=noch 17 live');
  // Ein anderes Gerät hat heute auch 14 gebraucht, der Eintrag von gestern zählt nicht
  await s.evaluate(async () => {
    const [S, Z] = await Promise.all([import('./js/speicher.js'), import('./js/zaehler.js')]);
    S.speichereAlle(S.ANSICHT, 'liveZaehler', [{ id: 'iphone', tag: Z.googleTag(), verbindungen: 14, antworten: 5, live: { 'gemini-3.8-live': 14 } }, { id: 'alt', tag: Z.googleTag(Date.now() - 864e5), verbindungen: 9, antworten: 9 }]);
  });
  await s.waitForSelector('.lehrerknopf >> text=noch 3 live');
  assert.deepEqual(await s.evaluate(() => import('./js/speicher.js').then(S => { const l = S.hole(S.ANSICHT).liveZaehler, m = l.find(e => /^geraet-/.test(e.id)); return [l.length, m.verbindungen, m.antworten]; })), [3, 3, 3]);
  await s.click('.lehrerknopf');
  await bis(() => live.aufbau.length === 4, 'neue Stunde');
  await bis(async () => (await zaehler()).antworten === 9, 'Begrüßung'); await ohneTakt(s);
  // Zumachen beendet alles
  await s.evaluate(() => { location.hash = '#fach=physik'; });
  await s.waitForSelector('.lehrerknopf', { state: 'detached' });
  const n = live.ton; await s.waitForTimeout(400);
  assert.ok(live.ton - n < 4, 'Mikrofon läuft weiter');
  // In den Einstellungen steht dasselbe, beide Geräte zusammen
  await s.evaluate(() => { location.hash = ''; });
  await s.click('[data-akt=einstellungen]');
  assert.match(await s.locator('[data-live]').innerText(), /18 Verbindungen, 9 Antworten · neu ab \d+:00\s+noch 2 von 20/);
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
  await gealtert(s);
  voll = true;
  await s.evaluate(() => import('./js/tafel.js').then(m => { const t = m.T.stunde; if (!t.laeuft) t.frageErsatz(null, 'x'); }));
  await s.waitForSelector('.lehrerknopf');
  await s.waitForSelector('text=/später einmal nachgeholt|geht es weiter/');
  await s.evaluate(() => import('./js/gemini.js').then(g => g.liveModelle().forEach(m => g.sperre(m, g.tagesende()))));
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

/** Ein erfundenes Blatt mit drei Seiten in den Ordner legen, nur auf dem Gerät → Kennung */
const legeBlatt = async s => {
  const p = await (await b.newContext()).newPage();
  await p.setContent(['Knoten', 'Wind', 'Garten'].map((t, i) => `<section style="break-after:page;font:16px sans-serif"><h1>${t}</h1><p>Der ${i + 1}. Abschnitt handelt nur von diesem Thema.</p>${i === 1 ? '<p>Luv ist die Seite, von der der Wind kommt.</p><p>Lee ist die Seite, zu der er weht.</p>' : ''}<p>Ende vom Teil ${t}, mehr steht hier nicht.</p></section>`).join(''));
  const pdf = [...await p.pdf({ format: 'A4' })]; await p.context().close();
  await s.evaluate(async pdf => {
    const [S, D, L] = await Promise.all([import('./js/speicher.js'), import('./js/dateien.js'), import('./js/lesen.js')]), pfad = 'schule-daten/physik/dateien/q1-1.pdf';
    await D.legeAb(pfad, new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }));
    S.speichere('schule-daten/physik/index.json', 'eintraege', { id: 'q1', titel: 'Beispielskript', art: 'arbeitsblatt', datum: '2027-03-05', inhalt: '', themen: [], dateien: [pfad], ungelesen: true });
    await L.nachDemHinzufuegen('physik', ['q1']);
  }, pdf);
};

test('Lehrer zeigt die Quelle neben dem Whiteboard, markiert die Stelle und sagt ehrlich, wenn sie nicht da steht', async () => {
  const live = new FalschesLive(), [s] = await auf({}, live), z = await zeiger(s);
  await legeBlatt(s);
  await s.click('.lehrerknopf'); await s.waitForSelector('[data-z=hoert]');
  const ruf = async (name, args) => { const n = live.antworten.length; live.werkzeug(name, args); await bis(() => live.antworten.length > n, 'Antwort auf ' + name); return live.antworten.at(-1).response; };
  // Falsche Seite genannt: die App findet die richtige
  const r = await ruf('zeige_quelle', { blatt: 'q1', seite: 1, stelle: 'Luv ist die Seite, von der der Wind kommt' });
  assert.match(r.ergebnis, /Seite 2 ist offen, die Stelle ist gelb markiert/); assert.match(r.achtung, /Seite 2, nicht auf Seite 1/);
  await s.waitForSelector('.quellelinks .quelle .stelle'); await s.waitForTimeout(600);
  const m = await s.locator('.quelle .stelle').boundingBox(), q = await s.locator('.quelle').boundingBox();
  assert.ok(m.x >= q.x && m.x + m.width <= q.x + q.width + 1 && m.height < 40, JSON.stringify([m, q]));
  // Daneben kann man weiterschreiben
  const vorher = (await seiten(s))[0].striche.length;
  await z.stift([[q.width + 150, 300], [q.width + 190, 330]]);
  assert.equal((await seiten(s))[0].striche.length, vorher + 1);
  assert.match((await ruf('zeige_quelle', { blatt: 'q1', seite: 3, stelle: 'Ein Satz über Vulkane und Lava, den niemand geschrieben hat' })).achtung, /nicht markiert/);
  assert.match((await ruf('zeige_quelle', { blatt: 'gibtsnicht', seite: 1 })).fehler, /erfinde keine/);
  await ruf('quelle_schliessen', {});
  await s.waitForSelector('.quelle', { state: 'detached' });
  assert.equal(await s.evaluate(() => import('./js/tafel.js').then(({ T }) => T.brett.ansicht.links)), 0);
  await fertig(s);
});

test('Handschrift: Bild zeigt groß, was gerade geschrieben wurde, ohne Karo; Markierungen treffen; unsichere Stellen werden nachgefragt', async () => {
  const live = new FalschesLive(), [s, k] = await auf({ antwort: () => ({ zeilen: [{ text: '4x' }], unsicher: [{ moeglich: ['4x', '4²'], frage: 'Steht da 4x oder 4 hoch 2?' }], skizze: '' }) }, live), z = await zeiger(s);
  await z.stift([[200, 200], [240, 230]]);
  await s.click('.lehrerknopf'); await s.waitForSelector('[data-z=hoert]'); await ohneTakt(s);
  await s.evaluate(() => import('./js/tafel.js').then(({ T }) => { const t = T.stunde, alt = t.macheBild.bind(t); window.arten = []; t.macheBild = async (...a) => { const r = await alt(...a); window.arten.push([a[0] ?? 'ueberblick', !!r]); return r; }; }));
  await z.stift([[800, 500], [820, 540], [840, 500]]); await z.stift([[860, 500], [900, 540]]);
  await bis(() => s.evaluate(() => window.arten.some(a => a[0] === 'schrift' && a[1])), 'Bild von der neuen Schrift', 9000);
  await s.waitForTimeout(300);
  const bild = await s.evaluate(async b => {
    const i = await createImageBitmap(new Blob([Uint8Array.from(atob(b), z => z.charCodeAt(0))], { type: 'image/jpeg' })), c = new OffscreenCanvas(i.width, i.height), g = c.getContext('2d'); g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 40, i.width, i.height - 40).data; let x0 = 1e9, x1 = 0, grau = 0, dunkel = 0;
    for (let n = 0; n < d.length; n += 4) { const x = (n / 4) % i.width; if (d[n] < 90) { dunkel++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); } else if (d[n] > 150 && d[n] < 246) grau++; }
    return { breit: (x1 - x0) / i.width, grau: grau / (d.length / 4), dunkel };
  }, live.bilder.at(-1));
  assert.ok(bild.breit > .15 && bild.dunkel > 500, 'Die Schrift ist zu klein: ' + JSON.stringify(bild));     // im ganzen Whiteboard wären es 8 %
  assert.ok(bild.grau < .02, 'Karo ist noch im Bild: ' + bild.grau);
  // box_2d bezieht sich auf dieses Bild und landet trotzdem an der richtigen Stelle
  const [K, soll] = await s.evaluate(() => import('./js/tafel.js').then(({ T }) => { const a = T.brett.ansicht; return [T.stunde.karte, [800, 500, 900, 540].map((v, i) => (v - (i % 2 ? a.y : a.x)) / a.s)]; }));
  const box = [(soll[1] - K.h0) / K.h, (soll[0] - K.w0) / K.w, (soll[3] - K.h0) / K.h, (soll[2] - K.w0) / K.w].map(v => Math.round(v * 1000));
  live.werkzeug('markiere', { box_2d: box, art: 'fehler' });
  await bis(async () => (await seiten(s))[0].lehrer?.length, 'Kreis');
  const e = (await seiten(s))[0].lehrer[0];
  assert.ok(e.x < soll[0] && e.x > soll[0] - 60 && e.x + e.b > soll[2] && e.x + e.b < soll[2] + 60, JSON.stringify([e, soll]));
  // Genau lesen: eine Anfrage an Flash-Lite, beim zweiten Mal keine, solange nichts dazukommt
  live.werkzeug('lies_handschrift', {}); await bis(() => live.antworten.length === 2, 'gelesen');
  assert.match(live.antworten[1].response.anweisung, /Steht da 4x oder 4 hoch 2\?/); assert.equal(live.antworten[1].scheduling, 'WHEN_IDLE');
  live.werkzeug('lies_handschrift', {}); await bis(() => live.antworten.length === 3, 'noch einmal gelesen');
  assert.deepEqual(k.anfragen.map(a => a.modell), ['gemini-3.5-flash-lite']);
  assert.equal(k.anfragen[0].daten.contents[0].parts.find(p => p.inlineData).mediaResolution.level, 'MEDIA_RESOLUTION_ULTRA_HIGH');
  await fertig(s);
});

// Einfache Striche für Zahlen, 36 Einheiten hoch: je Fall die gemalten Striche, die Lösung und was das Lese-Modell als zweite Möglichkeit nennen könnte
const EINS = x => [[x, 12], [x + 10, 0], [x + 10, 36]], SIEBEN = x => [[x, 0], [x + 18, 0], [x + 6, 36]], ZWEI = x => [[x, 6], [x + 9, 0], [x + 17, 8], [x, 36], [x + 19, 36]], DREI = x => [[x, 0], [x + 7, 2], [x + 2, 7], [x + 7, 12], [x, 15]];
const ZAHLEN = [
  ['11', [EINS(0), EINS(22)], ['11', '1 1']], ['17', [EINS(0), SIEBEN(20)], ['17', '11']], ['71', [SIEBEN(0), EINS(28)], ['71', '77']],
  ['1/7', [EINS(0), [[34, -4], [20, 40]], SIEBEN(38)], ['1/7', '117']], ['1,7', [EINS(0), [[18, 32], [16, 41]], SIEBEN(26)], ['1,7', '17']], ['2^3', [ZWEI(0), DREI(24).map(([x, y]) => [x, y - 8])], ['2^3', '23']],
];
test('Zahlen: 11, 17, 71, 1/7, 1,7 und 2³ sind ganz im Bild; passt es zur Aufgabe, gibt es keine Rückfrage', async () => {
  let antwort = null;
  const live = new FalschesLive(), [s, k] = await auf({ antwort: () => antwort }, live), z = await zeiger(s);
  await s.click('.lehrerknopf'); await s.waitForSelector('[data-z=hoert]'); await ohneTakt(s);
  const ruf = async (name, args) => { const n = live.antworten.length; live.werkzeug(name, args); await bis(() => live.antworten.length > n, 'Antwort auf ' + name); return live.antworten.at(-1).response; };
  const box = [0, 0, 1000, 1000], zeile = t => ({ zeilen: [{ text: t, box_2d: box }], skizze: '', unsicher: [] });
  for (const [n, [loesung, striche, lesarten]] of ZAHLEN.entries()) {
    await ruf('zeige_aufgabe', { text: `Erfundene Aufgabe ${n}`, loesung });
    const y = 90 + n * 95;
    for (const [i, P] of striche.entries()) { await z.stift(P.map(([a, b]) => [760 + a, y + b, .5])); if (!i) await s.waitForTimeout(n ? 60 : 1300); }     // Die erste Ziffer ging schon allein raus
    // Der Ausschnitt enthält alle Zeichen der Zahl, nicht nur das letzte
    const drin = await s.evaluate(async n => { const { T } = await import('./js/tafel.js'), { form } = await import('./js/strich.js'); await T.stunde.macheBild('schrift'); const K = T.stunde.karte; return T.brett.seiten[0].striche.slice(-n).map(x => form(x).rahmen).every(r => r[0] > K.w0 && r[1] > K.h0 && r[2] < K.w0 + K.w && r[3] < K.h0 + K.h); }, striche.length);
    assert.ok(drin, loesung + ' ist im Bild abgeschnitten');
    // Das Lese-Modell zweifelt, die Lösung klärt es
    antwort = { ...zeile(lesarten[1]), unsicher: [{ box_2d: box, moeglich: lesarten, frage: `Meinst du ${lesarten.join(' oder ')}?` }] };
    const r = await ruf('lies_handschrift', {});
    assert.match(r.anweisung, new RegExp(`Richtig, ${loesung.replace('^', '\\^')}`)); assert.ok(!r.unsicher, loesung);
  }
  // Das Lese-Modell bekommt die Aufgabe, aber nie die Lösung: Sonst liest es sie hinein
  const letzte = JSON.stringify(k.anfragen.at(-1).daten.contents);
  assert.match(letzte, /Erfundene Aufgabe 5/); assert.doesNotMatch(letzte, /2\^3/);
  // Und er sieht sie auch nicht
  assert.doesNotMatch(await s.locator('.lehrerebene').innerText(), /17|71|1,7/);
  assert.ok(!JSON.stringify((await seiten(s)).flatMap(x => x.lehrer)).includes('loesung'));
  // Klar etwas anderes: kein „Richtig“
  await ruf('zeige_aufgabe', { text: 'Noch eine', loesung: '11' });
  await z.stift(SIEBEN(0).map(([a, b]) => [900 + a, 300 + b, .5])); antwort = zeile('17');
  const falsch = await ruf('lies_handschrift', {});
  assert.deepEqual([falsch.da_steht, falsch.loesung_deiner_aufgabe], [['17'], '11']); assert.doesNotMatch(JSON.stringify(falsch), /Richtig/);
  // Weiter oben steht noch eine richtige Antwort, die neue ist falsch
  await z.stift(EINS(0).map(([a, b]) => [930 + a, 300 + b, .5])); antwort = { zeilen: [{ text: '11', box_2d: [0, 0, 300, 1000] }, { text: '12', box_2d: [600, 0, 900, 1000] }], unsicher: [], skizze: '' };
  assert.doesNotMatch(JSON.stringify(await ruf('lies_handschrift', {})), /Richtig/);
  // Wirklich mehrdeutig: konkret fragen
  await z.stift(EINS(0).map(([a, b]) => [960 + a, 300 + b, .5])); antwort = { ...zeile('4x'), unsicher: [{ box_2d: box, moeglich: ['4x', '4²'], frage: '' }] };
  assert.match((await ruf('lies_handschrift', {})).anweisung, /Meinst du 4x oder 4²\?/);
  await fertig(s);
});

test('Zweifel, ob 11 eine Zahl ist: eng geschrieben keine Frage, weit auseinander schon', async () => {
  const live = new FalschesLive(), frage = 'Meinst du 11 oder 1 und 1?', [s] = await auf({ antwort: () => ({ zeilen: [{ text: '11' }], unsicher: [{ box_2d: [0, 0, 1000, 1000], moeglich: ['11', '1 1'], frage }], skizze: '' }) }, live), z = await zeiger(s);
  await s.click('.lehrerknopf'); await s.waitForSelector('[data-z=hoert]'); await ohneTakt(s);
  const ruf = async () => { const n = live.antworten.length; live.werkzeug('lies_handschrift', {}); await bis(() => live.antworten.length > n, 'gelesen'); return live.antworten.at(-1).response; };
  for (const x of [500, 522]) await z.stift(EINS(x).map(([a, b]) => [a, b + 300, .5]));
  const eng = await ruf(); assert.ok(!eng.unsicher, JSON.stringify(eng)); assert.match(eng.hinweis, /nicht nachfragen/);
  await z.stift(EINS(620).map(([a, b]) => [a, b + 300, .5]));
  assert.equal((await ruf()).unsicher?.[0], frage);
  await fertig(s);
});

test('Führen: Er schreibt nur und sagt nichts, der Lehrer bekommt von selbst einen Wink mit dem Gelesenen', async () => {
  const live = new FalschesLive(), [s, k] = await auf({ antwort: () => ({ zeilen: [{ text: 'x = 4', box_2d: [0, 0, 1000, 1000] }], unsicher: [], skizze: '', fertig: true }) }, live), z = await zeiger(s);
  await s.click('.lehrerknopf'); await bis(() => live.texte.length === 1, 'Begrüßung');
  live.werkzeug('zeige_aufgabe', { text: 'Löse $x + 3 = 7$.', loesung: '4' }); await s.waitForSelector('.lplatz');
  const p = await s.locator('.lplatz').boundingBox(), n = live.texte.length;
  await z.stift([[p.x + 40, p.y + 40], [p.x + 80, p.y + 80]]); await z.stift([[p.x + 80, p.y + 40], [p.x + 40, p.y + 80]]);
  await bis(() => live.texte.slice(n).some(t => /^\[App\] Er hat geschrieben: „x = 4“\. Das passt zur Lösung 4/.test(t)), 'Wink nach dem Schreiben', 9000);
  assert.equal(k.anfragen.length, 1);                 // genau eine kleine Lese-Anfrage
  // Hört er danach nichts mehr, macht der Lehrer von sich aus weiter
  const m = live.texte.length;
  await bis(() => live.texte.length > m && /Mach von dir aus weiter/.test(live.texte.at(-1)), 'nächster Schritt', 9000);
  await fertig(s);
});

test('Stimme: Geräusche statt Sprache werden erkannt, Antippen beendet den Satz ganz, Verbindungswechsel wartet auf das Satzende', async () => {
  const live = new FalschesLive(), [s] = await auf({}, live), protokoll = () => s.evaluate(() => import('./js/protokoll.js').then(m => m.protokoll()));
  await s.click('.lehrerknopf'); await bis(() => live.texte.length === 1, 'Begrüßung'); await s.waitForTimeout(400); await ohneTakt(s);
  // Antippen mitten im Satz: Was noch nachkommt, bleibt stumm
  live.sprich('Das ist ein langer Satz, der noch weitergeht.', 1500, false); await s.waitForSelector('[data-z=spricht]');
  await s.click('.orb'); await s.waitForSelector('[data-z=hoert]');
  live.sprich('und weiter und weiter', 1500, false); await s.waitForTimeout(350);
  assert.equal(await s.locator('[data-z=spricht]').count(), 0);
  live.sprich('', 50); await s.waitForTimeout(150);
  // goAway mitten im Satz: erst fertig sprechen
  live.sprich('Noch ein ganzer Satz bis zum Schluss.', 1200, false); await s.waitForSelector('[data-z=spricht]');
  await s.evaluate(() => import('./js/tafel.js').then(({ T }) => { delete T.stunde.fuehre; }));
  live.sende({ goAway: { timeLeft: '20s' } }); await s.waitForTimeout(400);
  assert.equal(live.aufbau.length, 1, 'zu früh gewechselt');
  live.sprich('', 100);
  await bis(() => live.aufbau.length === 2, 'Wechsel in der Pause', 6000);
  assert.equal(live.aufbau[1].sessionResumption.handle, 'faden-1');
  await ohneTakt(s);
  // Gestörte Stimme: viel Ton, aber keine Mitschrift mehr
  live.sprich('Der Anfang ist noch', 800, false);
  for (let i = 0; i < 16 && live.aufbau.length === 2; i++) { live.sprich('', 700, false); await s.waitForTimeout(250); }
  await bis(() => live.aufbau.length === 3, 'frische Verbindung');
  assert.deepEqual(live.aufbau[2].sessionResumption, {});
  await bis(() => /kam nicht richtig an.*Der Anfang ist noch/s.test(live.texte.at(-1)), 'Satz wird wiederholt');
  assert.match((await protokoll())[0].grund, /gemini-3\.8-live: Google schickte Geräusche statt Sprache/);
  await fertig(s);
});

test('Nimmt Google das erste Live-Modell nicht an, geht es mit dem zweiten weiter', async () => {
  const live = new FalschesLive();
  live.beimAufbau = (ws, m) => { if (/3\.8/.test(m.model)) { ws.close({ code: 1008, reason: 'models/gemini-3.8-live is not found' }); return false; } };
  const [s] = await auf({}, live);
  await s.click('.lehrerknopf'); await bis(() => live.texte.length === 1, 'Begrüßung');
  assert.deepEqual(live.aufbau.map(a => a.model), ['models/gemini-3.8-live', 'models/gemini-live-1']);
  assert.match(live.texte[0], /Die Stunde beginnt/);
  await fertig(s);
});

for (const [name, groesse] of [['iPad quer', [1180, 820]], ['iPad hochkant', [820, 1180]], ['iPhone', [390, 844]]]) test(`Whiteboard-Schrift: nichts überdeckt sich oder Rubens Schrift, nichts ragt hinaus (${name})`, async () => {
  const live = new FalschesLive(), [s] = await auf({ groesse, geraet: { finger: false } }, live), z = await zeiger(s);
  await s.click('.lehrerknopf'); await bis(() => live.texte.length === 1, 'Begrüßung'); await ohneTakt(s);
  const ruf = async (name, args) => { const n = live.antworten.length; live.werkzeug(name, args); await bis(() => live.antworten.length > n, name, 9000); assert.ok(!live.antworten.at(-1).response.fehler, JSON.stringify(live.antworten.at(-1))); };
  await z.stift(Array.from({ length: 20 }, (_, i) => [120 + i * 9, 150 + 14 * Math.sin(i), .5]));
  await ruf('zeige_text', { titel: 'Merke', kasten: 'merke', text: 'Die Zahl $1011_2$ hat vier Stellen, 1011_2 = 11_{10}.\n- erste Stelle zählt $2^3$\n- letzte zählt $2^0$' });
  await ruf('zeige_formel', { text: 'Schritt für Schritt', latex: '\\begin{aligned}1011_2&=1\\cdot 2^3+0\\cdot 2^2+1\\cdot 2^1+1\\cdot 2^0\\\\&=8+0+2+1\\\\&=11\\end{aligned}' });
  await ruf('zeige_tabelle', { titel: 'Beispieltabelle', kopf: ['*nr*', 'name', 'ort'], zeilen: [['1', 'Erfunden A', 'Dorf'], ['2', 'Erfunden B', 'Stadt']] });
  await ruf('zeige_code', { sprache: 'sql', code: "SELECT name, ort\nFROM beispiel\nWHERE ort = 'Dorf' AND nr > 1 ORDER BY name;" });
  await ruf('zeige_aufgabe', { text: 'Rechne $1101_2$ ins Zehnersystem um.', loesung: '13' });
  await s.waitForTimeout(700);
  const p = await s.locator('.lplatz').boundingBox();
  assert.ok(p && p.y + 60 < groesse[1], 'Kein sichtbarer Platz zum Schreiben: ' + JSON.stringify(p));
  await z.stift(Array.from({ length: 30 }, (_, i) => [p.x + 30 + i * 6, p.y + 40 + 14 * Math.sin(i), .5]));
  await ruf('zeige_text', { text: 'Tipp: Schreib unter jede Stelle ihren Wert.', kasten: 'tipp' });
  await ruf('zeige_formel', { latex: Array.from({ length: 14 }, (_, i) => `a_{${i}}\\cdot x^{${i}}`).join('+') });
  await ruf('zeige_graph', { funktionen: [{ term: 'x^2-2', name: 'f' }], titel: 'Parabel' });
  await s.waitForTimeout(300);
  const r = await s.evaluate(async () => {
    const { T } = await import('./js/tafel.js'), { form } = await import('./js/strich.js'), aus = [], u = T.brett.ansicht.s;
    T.brett.seiten.forEach((q, i) => {
      const L = (q.lehrer ?? []).map(e => { const el = document.querySelector(`[data-id="${e.id}"]`); return { ...e, echt: el.offsetHeight / u, voll: [...el.querySelectorAll('.formel,.stabelle,.scode')].map(f => [Math.max(f.scrollWidth, ...[...f.querySelectorAll('.katex-html,table,code')].map(x => x.getBoundingClientRect().right - f.getBoundingClientRect().left)), f.clientWidth]) }; });
      for (const e of L) {
        if (Math.abs(e.echt - e.h) > 6) aus.push(`${e.art}: Höhe ${e.h} statt ${e.echt.toFixed(0)}`);
        if (e.x < 0 || e.x + e.b > 1000 || e.y < 0 || e.y + e.h > 1414) aus.push(`${e.art} ragt über die Seite`);
        for (const [a, b] of e.voll) if (a > b + 2) aus.push(`${e.art} ist breiter als sein Feld: ${a} > ${b}`);
        for (const f of L) if (f !== e && f.y < e.y + e.h && e.y < f.y + f.h) aus.push(`${e.art} überdeckt ${f.art}`);
        for (const x of q.striche) { const R = form(x).rahmen; if (R[0] < e.x + e.b && R[2] > e.x && R[1] < e.y + e.h && R[3] > e.y) aus.push(`${e.art} überdeckt Handschrift`); }
      }
    });
    return [aus, T.brett.seiten.length];
  });
  assert.deepEqual(r[0], []);
  if (process.env.BILDER) for (const i of [0, 1]) { await s.evaluate(i => import('./js/tafel.js').then(({ T }) => T.brett.zuSeite(i)), i); await s.waitForTimeout(700); await s.screenshot({ path: `${process.env.BILDER}/tafel-${groesse[0]}-${i}.png` }); }
  await fertig(s);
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

describe('Lehrer', { concurrency: 3 }, () => { for (const [n, f] of liste) if (!process.env.NUR || new RegExp(process.env.NUR).test(n)) einzeln(n, { timeout: 45e3 }, f); });
