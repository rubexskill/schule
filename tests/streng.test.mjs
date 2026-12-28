// node --test tests/streng.test.mjs   Wie ein strenger Tester: doppelt tippen, zu schnell tippen, abbrechen, Netz und Speicher antworten nie.
import { test as einzeln, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mitMikro, server, seite, FalschesGitHub, FalschesGemini, FalschesLive, GERAETE } from './hilfen.mjs';
import { dokumente, alsDateien, ZEIT } from './platzhalter.mjs';
let b, S;
before(async () => { b = await mitMikro(); S = await server(); });
after(async () => { await b.close(); S.zu(); });
const liste = [], test = (name, f) => liste.push([name, f]), K = 'k'.repeat(30), PAD = GERAETE['iPad 11 quer'], FON = GERAETE['iPhone 15'];
const bis = async (f, was, ms = 6000) => { const t = Date.now(); while (!(await f())) { if (Date.now() - t > ms) throw new Error('Nie eingetreten: ' + was); await new Promise(r => setTimeout(r, 50)); } };
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };
/** Zwei echte Tipps an dieselbe Stelle, 90 ms auseinander */
async function doppelt(s, wo) { const r = await s.locator(wo).first().boundingBox(), P = [r.x + r.width / 2, r.y + r.height / 2]; await s.touchscreen.tap(...P); await s.waitForTimeout(90); await s.touchscreen.tap(...P); await s.waitForTimeout(700); }
/** Antwortet auf keine Anfrage */
const stumm = { route: () => new Promise(() => {}) };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

for (const [name, G] of [['iPad', PAD], ['iPhone', FON]]) test(`Doppelt getippt ist einmal gemeint (${name})`, async () => {
  const s = await seite(b, S.url, { ...G, app: true, dokumente: dokumente(), hash: '#fach=physik' });
  for (const [hash, akt] of [['fach=physik', 'klausurNeu'], ['fach=physik', 'aufgabeNeu'], ['fach=physik&ordner', 'eintragAuf'], ['fach=physik&ordner', 'marker'], ['klausur=k-1', 'themenAendern'], ['fach=englisch&vokabeln', 'vokTippen']]) {
    await s.evaluate(h => { location.hash = h; }, hash);
    await s.waitForSelector(`[data-akt=${akt}]`);
    await s.waitForTimeout(350);
    await doppelt(s, `[data-akt=${akt}]`);
    const n = await s.locator('.schleier:not(.geht)').count();
    assert.ok(n <= 1, `${akt}: ${n} Fenster offen`);
    if (n) { await s.locator('.schleier:not(.geht) [data-zu]').first().click(); await s.waitForTimeout(400); }
  }
  await fertig(s);
});

test('Doppelt auf „Fertig“: eine Hausaufgabe, und der zweite Tipp trifft nichts auf der Seite darunter', async () => {
  const s = await seite(b, S.url, { ...PAD, app: true, dokumente: dokumente(), hash: '#fach=physik' });
  await s.click('[data-akt=aufgabeNeu]');
  await s.fill('[name=aufgabe]', 'Doppelt getippt');
  await s.evaluate(() => { window.unten = 0; document.querySelector('#app').addEventListener('click', () => window.unten++); });
  await s.waitForTimeout(400);
  await doppelt(s, '.blatt [data-fertig]');
  assert.equal(await s.evaluate(() => import('./js/speicher.js').then(m => m.hole(m.SCHULE).hausaufgaben.filter(h => h.aufgabe === 'Doppelt getippt').length)), 1);
  assert.equal(await s.evaluate(() => window.unten), 0);
  await fertig(s);
});

test('Schnell hin und her: Es steht immer die zuletzt gewählte Seite da', async () => {
  const s = await seite(b, S.url, { ...PAD, app: true, dokumente: dokumente(), hash: '#fach=physik&tafel=t1' });
  await s.waitForSelector('.werkzeuge');
  for (const W of [['fach=physik', 'fach=physik&ordner', ''], ['fach=physik&tafel=t1', 'fach=physik'], ['fach=physik&tafel=t2', 'fach=physik&tafel=t1', 'klausur=k-1'], ['fach=physik&tafel=t1', '', 'fach=physik&tafel=t1', 'fach=englisch&vokabeln']]) {
    await s.evaluate(W => { for (const w of W) { location.hash = w; dispatchEvent(new Event('hashchange')); } }, W);
    await s.waitForTimeout(900);
    const [hash, tafel, art] = await s.evaluate(() => [location.hash, !document.querySelector('#tafel').hidden, document.documentElement.dataset.seite]);
    assert.equal(tafel, false, `Whiteboard noch offen bei ${hash}`);
    assert.equal(art, W.at(-1) === '' ? 'start' : /ordner/.test(W.at(-1)) ? 'ordner' : /klausur/.test(W.at(-1)) ? 'vorbereiten' : /vokabeln/.test(W.at(-1)) ? 'vokabeln' : 'fach');
    assert.ok((await s.textContent('#seite')).trim().length > 5, 'Seite ist nicht leer');
  }
  await fertig(s);
});

test('GitHub antwortet nie: Der Abgleich gibt nach 30 Sekunden auf, Verbinden auch', async () => {
  const s = await seite(b, S.url, { ...PAD, app: true, dokumente: dokumente(), github: stumm, token: 'github_pat_test', zeit: ZEIT, vorher: s => s.addInitScript(() => { window.fristen = []; AbortSignal.timeout = ms => { window.fristen.push(ms); const c = new AbortController(); window.abgelaufen = () => c.abort(new DOMException('zu spät', 'TimeoutError')); return c.signal; }; }) });
  await s.waitForSelector('#fuss >> text=Gleicht ab');
  assert.equal(await s.evaluate(() => window.fristen[0]), 30e3);
  await s.evaluate(() => window.abgelaufen());
  await s.waitForSelector('#fuss >> text=Offline');
  await s.evaluate(() => import('./js/speicher.js').then(m => m.geraet.setze('token', null)));
  await s.click('#fuss button');
  await s.fill('[name=token]', 'github_pat_neu'); await s.click('text=Verbinden');
  await s.waitForTimeout(200);
  await s.evaluate(() => window.abgelaufen());
  await s.waitForSelector('[data-fehler] >> text=Keine Verbindung');
  assert.equal(await s.isEnabled('.knopf.blau >> text=Verbinden'), true);
  await fertig(s);
});

test('Gemini antwortet nie: „Verbindung testen“ und das Vokabelfoto haben ein Ende; Abbrechen stoppt die Anfrage', async () => {
  const k = new FalschesGemini(() => new Promise(() => {}));
  const s = await seite(b, S.url, { ...PAD, app: true, dokumente: dokumente(), gemini: k, schluessel: K, hash: '#fach=englisch&vokabeln', vorher: s => s.addInitScript(() => { window.fristen = []; AbortSignal.timeout = ms => { window.fristen.push(ms); const c = new AbortController(); window.abgelaufen = () => c.abort(new DOMException('zu spät', 'TimeoutError')); return c.signal; }; }) });
  const [wahl] = await Promise.all([s.waitForEvent('filechooser'), s.click('[data-akt=vokFoto]:not([data-kamera])').catch(() => {}) , 0]).catch(() => [null]);
  assert.ok(wahl, 'Dateiauswahl geht auf');
  const weg = new Promise(ok => s.on('requestfailed', r => /generateContent/.test(r.url()) && ok(r.failure().errorText)));
  await wahl.setFiles([{ name: 'a.png', mimeType: 'image/png', buffer: png }]);
  await s.waitForSelector('.rechnet');
  await bis(() => k.anfragen.length === 1, 'Anfrage');
  assert.ok((await s.evaluate(() => window.fristen)).includes(180e3), 'auch mit Abbrechen-Knopf gibt es ein Zeitlimit');
  await s.click('.blatt [data-zu]');
  assert.match(await Promise.race([weg, new Promise(ok => setTimeout(() => ok('läuft weiter'), 3000))]), /ABORTED/);
  await s.waitForTimeout(500);
  assert.equal(k.anfragen.length, 1, 'keine zweite Anfrage');
  await s.click('#fuss button'); await s.click('[data-gtest]'); await s.waitForSelector('text=Teste …');
  await bis(() => s.evaluate(() => window.fristen.at(-1) === 20e3), 'Zeitlimit für den Test');
  await s.evaluate(() => window.abgelaufen());
  await bis(async () => /Keine Verbindung zu Google/.test(await s.textContent('[data-gtest]')), 'Ergebnis des Tests');
  await s.context().close();
});

test('Der Gerätespeicher antwortet nicht: verständliche Seite mit „Neu laden“ statt Schwarz', async () => {
  const s = await seite(b, S.url, { ...FON, app: true, zeit: ZEIT, vorher: s => s.addInitScript(() => { if (sessionStorage.getItem('heil')) return; indexedDB.open = () => ({}); }) });
  await s.clock.runFor(12e3);
  await s.waitForSelector('text=antwortet nicht');
  await s.evaluate(() => sessionStorage.setItem('heil', '1'));
  await s.click('text=Neu laden');
  await s.waitForSelector('.start');
  await s.context().close();
});

test('iOS trennt den Gerätespeicher im Hintergrund: Danach wird trotzdem gesichert', async () => {
  const s = await seite(b, S.url, { ...PAD, app: true, dokumente: dokumente(), hash: '#fach=physik', vorher: s => s.addInitScript(() => { const auf = indexedDB.open.bind(indexedDB); indexedDB.open = (...a) => { const r = auf(...a); r.addEventListener('success', () => { window.speicher = r.result; }); return r; }; }) });
  await s.evaluate(() => window.speicher.close());
  await s.click('[data-akt=aufgabeNeu]'); await s.fill('[name=aufgabe]', 'Nach dem Aufwachen'); await s.click('.blatt [data-fertig]');
  await s.waitForTimeout(400);
  await s.reload();
  await s.waitForSelector('text=Nach dem Aufwachen');
  await fertig(s);
});

test('Live-Verbindung kommt nie zustande: Es geht mit dem normalen Weg weiter statt „Verbindet …“ ohne Ende', async () => {
  const k = new FalschesGemini(() => ({ sagen: 'Hallo.', tafel: [] }));
  k.beimVerbinden = () => {};                       // nimmt an, sagt aber nie etwas
  const s = await seite(b, S.url, { ...PAD, app: true, dokumente: dokumente(), gemini: k, schluessel: K, hash: '#fach=physik&tafel=t1&k=k-1' });
  await s.click('.lehrerknopf');
  await s.waitForSelector('text=Verbindet …');
  await bis(async () => !/Verbindet/.test(await s.textContent('.lehrerleiste')), 'Ausweg aus „Verbindet …“', 40e3);
  await s.context().close();
});

test('Auswertung zugemacht, bevor sie fertig ist: Sie geht nicht verloren', async () => {
  let los; const k = new FalschesGemini(() => new Promise(ok => { los = () => ok({ kurz: 'Lief gut.', themen: [], aufgaben: [] }); }));
  const s = await seite(b, S.url, { ...PAD, app: true, dokumente: dokumente(), gemini: k, schluessel: K });
  await s.evaluate(() => import('./js/auswerten.js').then(m => { m.werteAus({ id: 'x', ziel: { fach: 'physik', klausur: 'k-1' }, zeit: new Date().toISOString(), text: 'Erfundenes Gespräch.' }); }));
  await s.waitForSelector('.rechnet'); await bis(() => los, 'Anfrage');
  await s.click('.blatt [data-zu]'); los();
  await s.click('#meldung >> text=Ansehen');
  await s.waitForSelector('text=Lief gut.');
  await fertig(s);
});

test('Schlüssel versehentlich entfernt: Rückgängig holt ihn wieder', async () => {
  const s = await seite(b, S.url, { ...PAD, app: true, github: new FalschesGitHub(alsDateien(dokumente())), token: 'github_pat_test', schluessel: K });
  await s.click('#fuss button');
  await s.click('[data-graus]'); await s.click('#meldung >> text=Rückgängig'); await s.waitForSelector('[data-gtest]');
  await s.click('[data-raus]'); await s.click('#meldung >> text=Rückgängig'); await s.waitForSelector('[data-jetzt]');
  assert.deepEqual(await s.evaluate(() => import('./js/speicher.js').then(m => [m.geraet.hole('token'), m.geraet.hole('gemini')])), ['github_pat_test', K]);
  await fertig(s);
});

describe('Streng', { concurrency: 3 }, () => { for (const [n, f] of liste) einzeln(n, { timeout: 60e3 }, f); });
