// node --test tests/ordner.test.mjs   Ordner: Fotos, PDFs (groß, Text, Scan, gemischt), ganzer Ordner, Lesen, Limits, Fehler, Themenliste
// Die PDFs werden hier erzeugt, der Inhalt ist erfunden.
import { test as einzeln, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, server, seite, FalschesGitHub, FalschesGemini, gelesen, istBilder, bis } from './hilfen.mjs';
import { dokumente as alle, alsDateien } from './platzhalter.mjs';
// Ohne „letzte Arbeit“, sonst zählen heute hinzugefügte Blätter als alter Stoff
const dokumente = () => { const d = alle(); d['schule-daten/physik/index.json'].letzteArbeit = {}; return d; };
let b, S, png, textPdf, scanPdf, mischPdf, ordner;
const TEXTSEITEN = 60, SCANSEITEN = 45;
const absatz = n => `Kapitel ${n}: Erfundenes Beispiel über Netzwerke. Stichwort${n} steht nur hier. `.repeat(12);
before(async () => {
  b = await chromium.launch(); S = await server();
  const p = await (await b.newContext({ viewport: { width: 1200, height: 1600 } })).newPage();
  await p.setContent('<body style="background:#fff"><h1>Beispielblatt</h1>');
  png = await p.screenshot();
  const blatt = i => `<section style="break-after:page;font:14px sans-serif">${absatz(i)}</section>`;
  await p.setContent(Array.from({ length: TEXTSEITEN }, (_, i) => blatt(i + 1)).join(''));
  textPdf = await p.pdf({ format: 'A4' });
  // Scan: jede Seite nur ein Bild mit Rauschen, dadurch wird die Datei richtig groß
  const bilder = await p.evaluate(n => Array.from({ length: n }, (_, i) => {
    const c = Object.assign(document.createElement('canvas'), { width: 1000, height: 1400 }), g = c.getContext('2d'), d = g.createImageData(1000, 1400);
    for (let k = 0; k < d.data.length; k += 4) { const w = 205 + Math.random() * 50; d.data[k] = d.data[k + 1] = d.data[k + 2] = w; d.data[k + 3] = 255; }
    g.putImageData(d, 0, 0); g.font = '60px sans-serif'; g.fillText('Gescannte Seite ' + (i + 1), 100, 300);
    return c.toDataURL('image/jpeg', .8);
  }), SCANSEITEN);
  const bild = u => `<div style="break-after:page"><img src="${u}" style="width:100%;display:block"></div>`;
  await p.setContent(bilder.map(bild).join('')); scanPdf = await p.pdf({ format: 'A4', printBackground: true });
  await p.setContent(blatt(1) + bild(bilder[0]) + '<div style="break-after:page;height:10px"></div>' + blatt(4)); mischPdf = await p.pdf({ format: 'A4', printBackground: true });
  await p.context().close();
  ordner = fs.mkdtempSync(path.join(os.tmpdir(), 'ordner-'));
  fs.mkdirSync(path.join(ordner, 'unter'));
  for (let i = 1; i <= 12; i++) fs.writeFileSync(path.join(ordner, i > 9 ? 'unter' : '', `Blatt ${i}.pdf`), Buffer.concat([mischPdf, Buffer.from('\n%' + 'x'.repeat(i))]));
  fs.writeFileSync(path.join(ordner, 'Themenliste Klausur.pdf'), textPdf);
  fs.writeFileSync(path.join(ordner, 'kaputt.pdf'), 'kein pdf');
  fs.writeFileSync(path.join(ordner, 'Notizen.docx'), 'x');
  fs.writeFileSync(path.join(ordner, '.DS_Store'), 'x');
});
after(async () => { await b.close(); S.zu(); fs.rmSync(ordner, { recursive: true }); });
const liste = [], test = (name, f) => liste.push([name, f]);
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };
const datei = (name, mimeType, buffer) => ({ name, mimeType, buffer }), pdf = (name, x) => datei(name, 'application/pdf', x);
const waehle = async (s, knopf, dateien) => { const [f] = await Promise.all([s.waitForEvent('filechooser'), s.click(knopf)]); await f.setFiles(dateien); };
const DATEI = '.ordnerknoepfe [data-akt=blattDazu]:not([data-kamera]):not([data-ordner])', ORDNER = '.ordnerknoepfe [data-ordner]';
const rein = async (s, dateien, knopf = DATEI) => { await waehle(s, knopf, dateien); await s.waitForSelector('.sbild:not(.dazu):not(.laedt)'); await s.click('[data-sichern]'); };
const eintraege = s => s.evaluate(() => import('./js/speicher.js').then(m => m.hole('schule-daten/physik/index.json').eintraege.filter(e => e.dateien?.length)));
const text = (s, id) => s.evaluate(id => Promise.all([import('./js/speicher.js'), import('./js/texte.js')]).then(async ([S, T]) => [...await T.ladeText(S.hole('schule-daten/physik/index.json').eintraege.find(e => e.id === id))]), id);
const protokoll = s => s.evaluate(() => import('./js/protokoll.js').then(m => m.protokoll().map(e => `${e.wo}: ${e.grund}`)));
const auf = (mehr = {}) => seite(b, S.url, { schluessel: 's'.repeat(30), dokumente: dokumente(), hash: '#fach=physik&ordner', ...mehr });
// Wie Gemini antwortet: blatt ist die Nummer aus der Anfrage
const T1 = (titel, seite, bereich = '', umfasst = '') => ({ bereich, titel, umfasst, quellen: seite ? [{ blatt: 1, seite, stelle: `Stichwort${seite} steht nur hier.` }] : [] });
const THEMEN = { themen: [T1('Netzwerke', 47), T1('Protokolle')], ausgelassen: '', blaetter: [] };
const TAGESLIMIT = { status: 429, json: { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota', details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } } };

test('Großes Text-PDF: alle Seiten auf dem Gerät gelesen, keine Anfrage; Themenliste mit genau einer', async () => {
  const g = new FalschesGitHub(alsDateien(dokumente())), k = new FalschesGemini(d => { const nr = Number(/BLATT (\d+): Skript/.exec(JSON.stringify(d))[1]); return { ...THEMEN, themen: THEMEN.themen.map(t => ({ ...t, quellen: t.quellen.map(q => ({ ...q, blatt: nr })) })) }; });
  const s = await auf({ github: g, token: 'github_pat_test', dokumente: {}, gemini: k });
  await rein(s, [pdf('Skript.pdf', textPdf)]);
  await s.waitForSelector(`.lstand.gut >> text=Gelesen · ${TEXTSEITEN} Seiten`);
  assert.equal(k.anfragen.length, 0);
  const [e] = await eintraege(s), T = await text(s, e.id);
  assert.equal(e.titel, 'Skript'); assert.equal(T.length, TEXTSEITEN);
  assert.match(T.at(-1)[1], new RegExp(`Stichwort${TEXTSEITEN}\\s`));
  // In der Zentrale liegen PDF und Text
  await s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
  assert.match(String(g.dateien[e.text]), /=== Seite 60 ===/);
  assert.equal(g.json('schule-daten/physik/index.json').eintraege.find(x => x.id === e.id).seiten, TEXTSEITEN);
  // Themenliste: eine Anfrage an das starke Modell, alle Seiten drin
  await s.evaluate(() => { location.hash = '#fach=physik&arbeit=frei'; });
  await s.click('[data-akt=themenOrdner]');
  await s.waitForSelector('.themazeile');
  assert.deepEqual(k.anfragen.map(a => a.modell), ['gemini-helium']);
  const anfrage = JSON.stringify(k.anfragen[0].daten).replaceAll('\\n', ' ');
  for (const n of [1, 30, TEXTSEITEN]) assert.ok(anfrage.includes(`Stichwort${n} `), 'Seite ' + n);
  for (const geheim of ['GEHEIM-NOTIZ', 'github_pat', 'lernstand', 's'.repeat(30)]) assert.ok(!anfrage.includes(geheim), geheim);
  // Die Quelle lässt sich antippen, die Stelle ist markiert
  assert.match(await s.locator('.themazeile .quellknopf').first().innerText(), /Seite 47/);
  await s.locator('.themazeile .quellknopf').first().click();
  await s.waitForSelector('.vergleich .stelle');
  // Der Lehrer bekommt die passende Seite, nicht nur den Anfang
  assert.match(await s.evaluate(() => import('./js/auftrag.js').then(m => m.stoff('physik', { themen: ['Stichwort47'] }))), /\(Seite 47\)/);
  // Zähler für normale Anfragen
  await s.keyboard.press('Escape'); await s.evaluate(() => import('./js/akt.js').then(m => m.aktionen.einstellungen()));
  assert.match(await s.locator('[data-normal]').innerText(), /noch etwa 19\s+1/);
  assert.match(await s.locator('[data-live]').innerText(), /noch 20 von 20/);
  await fertig(s);
});

test('Großer Scan: nichts geht ungefragt raus, dann 25 Seiten pro Anfrage, bis alles gelesen ist', async () => {
  const k = new FalschesGemini(d => gelesen(d)), s = await auf({ gemini: k });
  assert.ok(scanPdf.length > 8e6, 'Scan ist nur ' + scanPdf.length);
  await rein(s, [pdf('Scan.pdf', scanPdf)]);
  await s.waitForSelector(`.lstand.offen >> text=${SCANSEITEN} Bildseiten, noch nicht gelesen`);
  await s.waitForTimeout(500);
  assert.equal(k.anfragen.length, 0);
  assert.match(await s.locator('.bilderkarte').innerText(), /etwa 2 Anfragen/);
  await s.click('[data-akt=bilderLesen]');
  await s.waitForSelector('.lstand.gut', { timeout: 40e3 });
  assert.deepEqual(k.anfragen.map(a => a.daten.contents[0].parts.filter(p => p.inlineData).length), [25, 20]);
  assert.ok(k.anfragen.every(a => JSON.stringify(a.daten).length < 18e6 && a.modell === 'gemini-3.5-flash-lite'));
  assert.equal((await text(s, (await eintraege(s))[0].id)).length, SCANSEITEN);
  await fertig(s);
});

test('Ganzer Ordner: jede Datei ein Blatt, Bildseiten gebündelt, Kaputtes mit Grund, nichts doppelt', async () => {
  const k = new FalschesGemini(d => (istBilder(d) ? gelesen(d) : THEMEN)), s = await auf({ gemini: k });
  await waehle(s, ORDNER, ordner);
  await s.waitForSelector('text=Notizen.docx'); await s.click('[data-sichern]');
  await s.waitForFunction(() => document.querySelectorAll('.lstand.gut').length === 13 && document.querySelectorAll('.lstand.fehler').length === 1, null, { timeout: 40e3 });
  assert.match(await s.locator('.lstand.fehler').innerText(), /beschädigt/);
  // 12 gemischte PDFs mit je einer Bildseite und einer leeren: eine Anfrage, die leeren gehen nicht mit
  assert.equal(k.anfragen.length, 1);
  assert.equal(k.anfragen[0].daten.contents[0].parts.filter(p => p.inlineData).length, 12);
  const E = await eintraege(s);
  assert.equal(E.length, 14);
  assert.deepEqual((await text(s, E.find(e => e.titel === 'Blatt 12').id)).map(x => x[0]), [1, 2, 4]);
  await waehle(s, ORDNER, ordner); await s.waitForSelector('text=Notizen.docx'); await s.click('[data-sichern]');
  await s.waitForSelector('#meldung >> text=14 waren schon da');
  assert.equal((await eintraege(s)).length, 14);
  // Themenliste: die Liste der Lehrkraft steht vorn, und es bleibt bei einer weiteren Anfrage
  await s.evaluate(() => { location.hash = '#fach=physik&arbeit=frei'; });
  await s.click('[data-akt=themenOrdner]'); await s.waitForSelector('.themazeile');
  assert.equal(k.anfragen.length, 2);
  assert.match(JSON.stringify(k.anfragen[1].daten.contents), /BLATT 1: Themenliste Klausur/);
  await fertig(s);
});

test('Fotos: ein Blatt, verkleinert, eine Anfrage; Löschen räumt alles weg', async () => {
  const g = new FalschesGitHub(alsDateien(dokumente())), k = new FalschesGemini(d => gelesen(d));
  const s = await auf({ github: g, token: 'github_pat_test', dokumente: {}, gemini: k });
  const gross = await s.evaluate(async () => { const c = Object.assign(document.createElement('canvas'), { width: 2400, height: 1600 }); c.getContext('2d').fillRect(9, 9, 900, 900); const b = await new Promise(ok => c.toBlob(ok)); return [...new Uint8Array(await b.arrayBuffer())]; });
  await rein(s, [datei('a.png', 'image/png', Buffer.from(gross)), datei('b.png', 'image/png', png)]);
  await s.waitForSelector('.blattkarte >> text=Erkanntes Blatt');
  assert.equal(k.anfragen.length, 1);
  await s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
  const e = g.json('schule-daten/physik/index.json').eintraege.find(x => x.titel === 'Erkanntes Blatt');
  assert.deepEqual([e.dateien.length, e.ungelesen, e.bildSeiten, e.art], [2, undefined, undefined, 'heft']);
  assert.ok([...e.dateien, e.text].every(p => g.dateien[p]?.length > 20));
  assert.deepEqual(await s.evaluate(async p => { const x = await (await import('./js/bilder.js')).bildVon(p); return [x.width, x.height]; }, e.dateien[0]), [1600, 1067]);
  await s.click('.blattkarte >> text=Erkanntes Blatt'); await s.click('[data-mehr]'); await s.waitForTimeout(300); await s.click('.menue .rot');
  await s.waitForTimeout(6800);
  await s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
  assert.ok([...e.dateien, e.text].every(p => !(p in g.dateien)));
  await fertig(s);
});

test('Fehler: höchstens zwei Anfragen, klarer Grund am Blatt und im Protokoll, nach dem Neuladen keine neue', async () => {
  let antwort = () => ({ status: 503, json: { error: { code: 503, status: 'UNAVAILABLE', message: 'INHALT-GEHEIM' } } });
  const k = new FalschesGemini((d, m) => antwort(d, m)), s = await auf({ gemini: k });
  await rein(s, [datei('a.png', 'image/png', png)]);
  await s.waitForSelector('.lstand.fehler >> text=überlastet', { timeout: 15e3 });
  assert.deepEqual(k.anfragen.map(a => a.modell), ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite']);
  // Neu laden, Seiten wechseln: nichts wird von selbst wiederholt
  await s.reload(); await s.waitForSelector('.lstand.fehler'); await s.waitForTimeout(700);
  await s.evaluate(() => { location.hash = '#fach=physik'; }); await s.waitForTimeout(300); await s.evaluate(() => { location.hash = '#fach=physik&ordner'; }); await s.waitForTimeout(500);
  assert.equal(k.anfragen.length, 2);
  // Tageslimit beim ersten Modell: das zweite springt sofort ein
  antwort = (d, m) => (m === 'gemini-3.5-flash-lite' ? TAGESLIMIT : gelesen(d));
  await s.click('[data-akt=bilderLesen]');
  await s.waitForSelector('.lstand.gut');
  assert.equal(k.anfragen.length, 4);
  // Beide voll: Meldung mit Uhrzeit, Limit-Antworten zählen nicht als verbraucht
  antwort = () => TAGESLIMIT;
  await rein(s, [datei('c.png', 'image/png', png)]);
  await s.waitForSelector('.lstand.fehler >> text=/Limit.*geht es weiter/');
  assert.equal(k.anfragen.length, 5);
  assert.equal(await s.evaluate(() => import('./js/zaehler.js').then(m => m.anfragenHeute().summe)), 3);
  const P = (await protokoll(s)).join('\n');
  assert.match(P, /Bildseiten lesen: Google meldet 503 UNAVAILABLE nach \d+ s · gemini-3\.5-flash-lite/);
  assert.match(P, /Limit erreicht \(429 RESOURCE_EXHAUSTED\)/);
  assert.doesNotMatch(P, /INHALT-GEHEIM|sssss|a\.png/);
  await s.evaluate(() => import('./js/akt.js').then(m => m.aktionen.einstellungen()));
  await s.click('[data-protokoll]'); await s.waitForSelector('[data-kopie]');
  await fertig(s);
});

const lage = s => s.evaluate(() => new Promise(ok => { const r = indexedDB.open('schule'); r.onsuccess = () => { const q = r.result.transaction('dateien').objectStore('dateien').getAllKeys(); q.onsuccess = () => { r.result.close(); ok(q.result.filter(k => k.startsWith('zwischen:')).length); }; }; }));
test('App geht beim PDF-Lesen zu: macht auf derselben Seite weiter, kein Neustart; zweimal dieselbe Seite: Schluss', async () => {
  const k = new FalschesGemini(d => gelesen(d)), s = await auf({ gemini: k });
  // Ab Seite 31 hängt das Lesen, als hätte iOS die App angehalten
  await s.route(/js\/bilder\.js/, async r => { const a = await r.fetch(); await r.fulfill({ response: a, body: (await a.text()).replace("export const pdfInhalt = (pfad, nr) => mitPdf(", "export const pdfInhalt = (pfad, nr) => (window.gelesen = [...(window.gelesen ?? []), nr], nr >= (window.halt ?? 31)) ? new Promise(() => {}) : mitPdf(") }); });
  await s.reload(); await s.waitForSelector('.ordnerknoepfe');
  await rein(s, [pdf('Skript.pdf', textPdf)]);
  await s.waitForSelector('.lstand.laeuft >> text=Liest Seite 31 von 60', { timeout: 15e3 });
  assert.equal(await lage(s), 30);
  await s.addInitScript(() => { window.halt = 99; });
  await s.reload();
  await s.waitForSelector('#meldung >> text=Mache weiter, wo ich aufgehört habe (Seite 31 von 60)');
  await s.waitForSelector('.lstand.gut >> text=Gelesen · 60 Seiten', { timeout: 15e3 });
  assert.equal(await s.evaluate(() => Math.min(...window.gelesen)), 31);       // 1 bis 30 kommen aus dem Zwischenstand
  assert.equal(k.anfragen.length, 0); assert.equal(await lage(s), 0);
  const T = await text(s, (await eintraege(s))[0].id); assert.equal(T.length, TEXTSEITEN); assert.match(T[29][1], /Stichwort30 /);
  await fertig(s);
  const d = dokumente(), x = { was: 'PDF lesen', text: 'Seite 12 von 43' };
  d['schule-daten/physik/index.json'].eintraege.push({ id: 'x1', titel: 'Riesig', art: 'arbeitsblatt', datum: '2027-03-05', inhalt: '', themen: [], dateien: ['schule-daten/physik/dateien/x1-1.pdf'], ungelesen: true });
  const s2 = await auf({ dokumente: d, geraet: { arbeit: { 'lesen:physik:x1': x }, abstuerze: { x1: 'Seite 12 von 43' } } });
  await s2.waitForSelector('.lstand.fehler >> text=zweimal an derselben Stelle zu');
  assert.match((await protokoll(s2)).join('\n'), /PDF lesen: App ging währenddessen zu \(Seite 12 von 43\)/);
  await fertig(s2);
});

test('App geht beim Bilderlesen zu: fertige Seiten nicht noch einmal, die offene Anfrage genau einmal neu', async () => {
  let haengt = true;
  const k = new FalschesGemini(d => (haengt && k.anfragen.length === 2 ? new Promise(() => {}) : gelesen(d))), s = await auf({ gemini: k });
  await rein(s, [pdf('Scan.pdf', scanPdf)]);
  await s.waitForSelector(`.lstand.offen >> text=${SCANSEITEN} Bildseiten`); await s.click('[data-akt=bilderLesen]');
  await bis(s, () => JSON.parse(localStorage.getItem('schule.geraet.arbeit') ?? '{}')['Bildseiten lesen']?.text?.startsWith('Anfrage') && JSON.parse(localStorage.getItem('schule.geraet.auftraege'))['bilder:physik'].hoechstens === 1, null, 30e3);
  while (k.anfragen.length < 2) await s.waitForTimeout(50);
  haengt = false;
  await s.reload();
  await s.waitForSelector('#meldung >> text=Mache weiter, wo ich aufgehört habe (noch 20 Bildseiten)');
  await s.waitForSelector('.lstand.gut', { timeout: 30e3 });
  assert.deepEqual(k.anfragen.map(a => a.daten.contents[0].parts.filter(p => p.inlineData).length), [25, 20, 20]);
  await s.reload(); await s.waitForTimeout(1500);
  assert.equal(k.anfragen.length, 3); assert.equal(await s.evaluate(() => localStorage.getItem('schule.geraet.auftraege')), null);
  await fertig(s);
  // Schon einmal neu gestellt und wieder unterbrochen: nicht noch einmal
  const d = dokumente(); d['schule-daten/physik/index.json'].eintraege.push({ id: 'x1', titel: 'Scan', art: 'heft', datum: '2027-03-05', inhalt: '', themen: [], dateien: ['schule-daten/physik/dateien/x1-1.png'], seiten: 1, umfang: [1], bildSeiten: [1], fassung: 2, ungelesen: true });
  const s2 = await auf({ gemini: k, dokumente: d, geraet: { arbeit: { 'Bildseiten lesen': { was: 'Bildseiten lesen', text: 'Anfrage an gemini-3.5-flash-lite, 0,1 MB' } }, auftraege: { 'bilder:physik': { neu: 1, starts: 1, hoechstens: 1, zeit: Date.now() } } } });
  await s2.waitForSelector('#meldung >> text=zweimal unterbrochen');
  assert.equal(k.anfragen.length, 3); await fertig(s2);
});

test('App im Hintergrund: iOS bricht die Anfrage ab, sie geht genau einmal neu raus, sobald die App wieder vorne ist', async () => {
  const k = new FalschesGemini(d => gelesen(d)), s = await auf({ gemini: k });
  await s.evaluate(() => { const echt = window.fetch; window.weg = 0; window.abbrueche = 1; window.fetch = (u, o) => (/generateContent/.test(u) && window.abbrueche-- > 0 ? new Promise((_, nein) => { window.weg++; Object.defineProperty(document, 'hidden', { configurable: true, get: () => window.zu }); window.zu = true; document.dispatchEvent(new Event('visibilitychange')); setTimeout(() => nein(new TypeError('Load failed')), 100); }) : echt(u, o)); });
  await rein(s, [datei('a.png', 'image/png', png)]);
  await bis(s, () => window.weg === 1); await s.waitForTimeout(900);
  assert.equal(k.anfragen.length, 0);                              // solange sie im Hintergrund ist, passiert nichts
  await s.evaluate(() => { window.zu = false; document.dispatchEvent(new Event('visibilitychange')); });
  await s.waitForSelector('.lstand.gut'); assert.equal(k.anfragen.length, 1);
  assert.match((await protokoll(s)).join('\n'), /Unterbrochen nach \d+ s, App war im Hintergrund\. Einmal neu gestellt/);
  // Zweimal hintereinander unterbrochen: klare Meldung, keine dritte Anfrage
  await s.evaluate(() => { window.abbrueche = 9; window.weg = 0; setInterval(() => { window.zu = false; document.dispatchEvent(new Event('visibilitychange')); }, 700); });
  await rein(s, [datei('b.png', 'image/png', png)]);
  await s.waitForSelector('.lstand.fehler >> text=Zweimal abgebrochen'); assert.equal(await s.evaluate(() => window.weg), 2);
  await fertig(s);
});

test('App geht während der Themenliste zu: macht von selbst weiter, das Ergebnis wartet, bis es gesichert ist', async () => {
  let haengt = true;
  const k = new FalschesGemini(d => (haengt ? new Promise(() => {}) : THEMEN)), s = await auf({ gemini: k });
  await rein(s, [pdf('Skript.pdf', textPdf)]); await s.waitForSelector('.lstand.gut');
  await s.evaluate(() => { location.hash = '#fach=physik&arbeit=frei'; }); await s.click('[data-akt=themenOrdner]');
  while (!k.anfragen.length) await s.waitForTimeout(50);
  haengt = false;
  await s.goto(S.url + '?neu');                                       // iOS öffnet die App danach auf der Startseite
  await s.waitForSelector('#meldung >> text=Deine Themenliste ist fertig'); assert.equal(k.anfragen.length, 2);
  await s.click('#meldung button'); await s.waitForSelector('.abgleich >> text=Deine neue Themenliste ist fertig: 2 Themen');
  await s.click('[data-akt=entwurfAuf]'); await s.waitForSelector('.themazeile'); await s.click('.blatt [data-zu]'); await s.waitForTimeout(400);
  await s.reload(); await s.click('[data-akt=entwurfAuf]'); await s.click('.blatt [data-ok]'); await s.waitForSelector('.vthema');
  assert.equal(await s.locator('.abgleich').count(), 0); assert.equal(k.anfragen.length, 2);
  await fertig(s);
});

test('Altes, nie gelesenes PDF aus der Zentrale: Ordner öffnen reicht, ohne Anfrage', async () => {
  const d = dokumente(), p = 'schule-daten/physik/dateien/alt-1.pdf';
  d['schule-daten/physik/index.json'].eintraege.push({ id: 'alt', titel: '', art: 'arbeitsblatt', datum: '2027-03-05', inhalt: '', themen: [], dateien: [p], ungelesen: true });
  const g = new FalschesGitHub({ ...alsDateien(d), [p]: textPdf }), k = new FalschesGemini(() => THEMEN);
  const s = await auf({ github: g, token: 'github_pat_test', dokumente: {}, gemini: k });
  await s.waitForSelector(`.lstand.gut >> text=Gelesen · ${TEXTSEITEN} Seiten`, { timeout: 20e3 });
  assert.equal(k.anfragen.length, 0);
  assert.equal(g.gelesen.filter(x => x === p).length, 1);
  await s.reload(); await s.waitForSelector('.lstand.gut');
  assert.equal(k.anfragen.length, 0);
  await fertig(s);
});

// Erfundenes Themenblatt: drei Bereiche, neun Themen, dazu zwei Seiten Stoff
const BLATT = [['Segeln und Wind', ['Knoten: Achterknoten und Palstek', 'Windrichtungen: Luv und Lee unterscheiden', 'Vorfahrtsregeln (Binnen)']], ['Küche', ['Teigarten: Hefe- und Mürbeteig', 'Garmethoden', 'Vorrat und Lagerung']], ['Garten', ['Kompost', 'Fruchtfolge: vier Felder', 'Werkzeugpflege']]], NAMEN = BLATT.flatMap(x => x[1].map(t => t.split(':')[0]));
let themenPdf;
const baueThemenPdf = async () => {
  if (themenPdf) return themenPdf;
  const p = await (await b.newContext()).newPage();
  await p.setContent(`<style>section{break-after:page;font:15px sans-serif}</style><section>${absatz(1)}<p>Der Palstek ist eine feste Schlinge, die sich nicht zuzieht.</p></section><section><h1>Themenübersicht zur Klausur</h1><p>Das solltet ihr können.</p>${BLATT.map(([t, P], i) => `<h2>${i + 1} ${t}</h2>${P.map(x => `<p>• ${x}</p>`).join('')}`).join('')}</section><section>${absatz(3)}<p>Bei der Fruchtfolge wechseln vier Felder jedes Jahr.</p></section>`);
  themenPdf = await p.pdf({ format: 'A4' }); await p.context().close();
  return themenPdf;
};
const listeIn = s => s.locator('.themazeile textarea').evaluateAll(l => l.map(x => x.value));

test('Themenblatt: selbst erkannt, kurz gefragt, wörtlich und vollständig, auch wenn Gemini schlampt', async () => {
  // Gemini lässt weg, benennt um, vertauscht und erfindet eine Seite
  const k = new FalschesGemini((d, m, u, BLATTNR = Number(/BLATT (\d+): Skript/.exec(JSON.stringify(d))[1])) => ({ ausgelassen: '', blaetter: [], themen: [T1('Fruchtfolge im Garten', 0, 'Garten'), { ...T1('Knotenkunde', 0, 'Segeln und Wind', 'Achterknoten und Palstek'), quellen: [{ blatt: BLATTNR, seite: 1, stelle: 'Der Palstek ist eine feste Schlinge' }, { blatt: BLATTNR, seite: 99, stelle: '' }] }, T1('Raumfahrt', 0)] }));
  const s = await auf({ gemini: k });
  await rein(s, [pdf('Skript.pdf', await baueThemenPdf())]); await s.waitForSelector('.lstand.gut');
  await s.waitForSelector('text=Ist das eure Themenliste?');
  assert.equal(k.anfragen.length, 0);                       // Erkennen kostet nichts
  await s.evaluate(() => { location.hash = '#fach=physik&arbeit=frei'; });
  await s.click('[data-akt=themenOrdner]');
  await s.click('[data-ja]'); await s.waitForSelector('.themazeile');
  assert.deepEqual(await listeIn(s), NAMEN);
  assert.equal(k.anfragen.length, 1);
  const teile = k.anfragen[0].daten.contents[0].parts, bild = teile.find(p => p.inlineData);
  assert.equal(bild.mediaResolution.level, 'MEDIA_RESOLUTION_ULTRA_HIGH');
  assert.match(await s.locator('.vergleich').innerText(), /Seite 2 von 3/);        // das Original liegt daneben
  const q = await s.locator('.themazeile').first().locator('.quellknopf').allInnerTexts();
  assert.deepEqual(q.map(x => x.trim()), ['Seite 1']);                                // Seite 99 gibt es nicht
  // Löschen, umbenennen, ergänzen
  await s.locator('.themazeile [data-weg]').first().click();
  await s.waitForTimeout(400);
  assert.equal((await listeIn(s)).length, NAMEN.length - 1);
  await s.fill('[data-neu]', 'Ganz neu'); await s.click('.blatt [data-ok]'); await s.waitForSelector('.vthema');
  const kl = await s.evaluate(() => import('./js/speicher.js').then(m => JSON.stringify(m.hole('schule-daten/physik/index.json').vorbereitungen)));
  for (const n of [...NAMEN.slice(1), 'Ganz neu']) assert.ok(kl.includes(n), n + ' fehlt nach dem Sichern');
  // Beim nächsten Mal wird nicht wieder gefragt, welches Blatt es ist
  await s.evaluate(() => import('./js/themen-ki.js').then(m => { window.tb = m.themenblattVon('physik'); }));
  assert.deepEqual(await s.evaluate(() => window.tb.seiten), [2]);
  await fertig(s);
});

test('Themenblatt, aber Gemini antwortet nicht: Die Liste steht trotzdem vollständig da', async () => {
  const k = new FalschesGemini(() => ({ status: 503, json: { error: { code: 503, status: 'UNAVAILABLE' } } })), s = await auf({ gemini: k });
  await rein(s, [pdf('Skript.pdf', await baueThemenPdf())]); await s.waitForSelector('.lstand.gut');
  await s.evaluate(() => { location.hash = '#fach=physik&arbeit=frei'; });
  await s.click('[data-akt=themenOrdner]'); await s.click('[data-ja]');
  await s.waitForSelector('.themazeile', { timeout: 20e3 });
  assert.deepEqual(await listeIn(s), NAMEN);
  assert.ok(k.anfragen.length <= 2);
  await fertig(s);
});

test('Alte Themenliste: Hinweis mit Anzahl, neu aus dem Ordner, Lernstand bleibt, alles löschen geht', async () => {
  const d = dokumente(), P = 'schule-daten/physik/index.json', alt = [['Garmethoden', 70], ['Alles über Segel', 55], ['Backen', null]];
  d['dashboard-daten/schule.json'].klausuren.find(k => k.id === 'k-1').themen = alt.map(a => a[0]);
  d[P].vorbereitungen = [{ id: 'k-1', themen: alt.map(([titel, stand], i) => ({ id: 't' + i, titel, stand })), geaendert: '2027-03-01T08:00:00.000Z' }];
  const g = new FalschesGitHub(alsDateien(d)), k = new FalschesGemini(() => ({ blaetter: [], themen: [] })), s = await auf({ github: g, token: 'github_pat_test', dokumente: {}, gemini: k });
  const da = () => s.evaluate(async () => { const [S, V] = await Promise.all([import('./js/speicher.js'), import('./js/vorbereitung.js')]); return { liste: V.themenMitStand('physik', 'k-1').map(t => [t.titel, t.stand]), klausur: S.hole('dashboard-daten/schule.json').klausuren.find(k => k.id === 'k-1').themen }; });
  await rein(s, [pdf('Skript.pdf', await baueThemenPdf())]); await s.waitForSelector('.lstand.gut');
  await s.evaluate(() => Promise.all([import('./js/themen-ki.js'), import('./js/speicher.js')]).then(([m, S]) => m.setzeThemenblatt('physik', S.hole('schule-daten/physik/index.json').eintraege.find(e => e.titel === 'Skript').id, [2])));
  await s.evaluate(() => { location.hash = '#fach=physik&arbeit=k-1'; });
  await s.reload();                                          // auch frisch gestartet, wenn der Text noch nicht geladen ist
  await s.waitForSelector('.abgleich >> text=Deine Themenliste (S. 2) hat 9 Themen, hier stehen 3. Aktualisieren?');
  assert.equal(k.anfragen.length, 0);
  // Abbrechen ändert nichts
  await s.click('.abgleich [data-akt=themenOrdner]'); await s.waitForSelector('.themazeile');
  assert.deepEqual(await listeIn(s), NAMEN); assert.equal(k.anfragen.length, 1);
  await s.click('.blatt [data-zu]'); await s.waitForTimeout(400);
  assert.deepEqual((await da()).liste, alt);
  // Über „Ändern“ → „Neu aus dem Ordner“, mit Nachfrage
  await s.click('[data-akt=themenAendern]'); await s.click('[data-neuholen]');
  await s.waitForSelector('text=Alte Liste ersetzen?'); assert.equal(k.anfragen.length, 1);
  await s.click('[data-ersetzen]'); await s.waitForSelector('[data-bisher]'); await s.waitForTimeout(500);          // bis das alte Fenster weg ist
  assert.deepEqual(await listeIn(s), NAMEN); assert.equal(k.anfragen.length, 2);
  assert.deepEqual(await s.locator('[data-bisher]').allInnerTexts(), ['＋ Alles über Segel · 55 %']);
  await s.click('.blatt [data-ok]'); await s.waitForTimeout(400);
  const neu = await da();
  assert.deepEqual(neu.liste, NAMEN.map(n => [n, n === 'Garmethoden' ? 70 : null])); assert.deepEqual(neu.klausur, NAMEN);
  assert.equal(await s.locator('.abgleich').count(), 0);
  // Selbst etwas löschen: Die App fragt nicht wieder nach
  await s.click('[data-akt=themenAendern]'); await s.locator('.themazeile [data-weg]').first().click(); await s.click('.blatt [data-ok]'); await s.waitForTimeout(400);
  assert.equal((await da()).liste.length, NAMEN.length - 1); assert.equal(await s.locator('.abgleich').count(), 0);
  // Alles löschen: Die Auswahl ist wieder da, der Stand kommt mit dem Namen zurück
  await s.click('[data-akt=themenAendern]'); await s.click('[data-leeren]'); await s.click('.blatt [data-ok]');
  await s.waitForSelector('.grosse [data-akt=themenOrdner]'); await s.waitForSelector('.grosse [data-akt=themenSelbst]');
  assert.deepEqual((await da()).klausur, []);
  await s.click('.grosse [data-akt=themenOrdner]'); await s.waitForSelector('.themazeile'); await s.waitForTimeout(300); await s.click('.blatt [data-ok]'); await s.waitForSelector('.vthema');
  assert.deepEqual((await da()).liste.find(t => t[0] === 'Garmethoden'), ['Garmethoden', 70]);
  await s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
  assert.deepEqual(g.json(P).vorbereitungen.find(v => v.id === 'k-1').frueher.map(t => [t.titel, t.stand]), [['Alles über Segel', 55]]);
  await fertig(s);
  // Frisch verbundenes Gerät, direkt auf der Seite: Ordner und Text kommen erst danach an
  const h = g.json(P); h.vorbereitungen[0].themen = [{ id: 'x', titel: 'Backen', stand: null }]; delete h.vorbereitungen[0].blattStand;
  const S2 = g.json('dashboard-daten/schule.json'); S2.klausuren.find(k => k.id === 'k-1').themen = ['Backen'];
  const s2 = await auf({ github: new FalschesGitHub({ ...g.dateien, [P]: JSON.stringify(h), 'dashboard-daten/schule.json': JSON.stringify(S2) }), token: 'github_pat_test', dokumente: {}, gemini: k, hash: '#fach=physik&arbeit=k-1' });
  await s2.waitForSelector('.abgleich >> text=hat 9 Themen, hier steht 1. Aktualisieren?'); await s2.click('[data-akt=abgleichNein]'); await s2.waitForSelector('.abgleich', { state: 'detached' });
  await fertig(s2);
});

test('Themenliste ohne lesbaren Inhalt: sagt warum und verbraucht nichts', async () => {
  const k = new FalschesGemini(() => THEMEN), d = dokumente();
  d['schule-daten/physik/index.json'].eintraege = [];
  const s = await auf({ gemini: k, dokumente: d });
  await rein(s, [pdf('kaputt.pdf', Buffer.from('kein pdf'))]);
  await s.waitForSelector('.lstand.fehler >> text=beschädigt');
  await s.evaluate(() => { location.hash = '#fach=physik&arbeit=frei'; });
  await s.click('[data-akt=themenOrdner]');
  await s.waitForSelector('#meldung >> text=nicht gelesen: Das PDF ist beschädigt');
  assert.equal(k.anfragen.length, 0);
  await fertig(s);
});

test('Blatt auf dem Whiteboard: ganzes PDF, aber nur die Seiten in der Nähe liegen im Speicher', async () => {
  const s = await auf({});
  await waehle(s, DATEI, [datei('x.docx', 'application/vnd.openxmlformats', Buffer.from('x'))]);
  await s.waitForSelector('.hinweis.fehler >> text=als PDF');
  await waehle(s, '[data-datei]', [pdf('b.pdf', textPdf)]);
  await s.waitForSelector('.pdfbild'); await s.click('[data-sichern]');
  await s.waitForSelector('.lstand.gut');
  await s.click('.blattkarte >> text="b"'); await s.waitForSelector('.blattbilder img[src]');
  assert.ok(await s.locator('.blattbilder img').count() === TEXTSEITEN && await s.locator('.blattbilder img[src]').count() < 8);
  await s.click('[data-tafel]');
  await bis(s, () => import('./js/tafel.js').then(m => m.T?.brett.seiten.length === 60 && /\.pdf#1$/.test(m.T.brett.seiten[0].bild) && m.T.brett.bilder.get(m.T.brett.seiten[0].bild)?.width > 1000), null, 15e3);
  for (const n of [20, 40, 59]) { await s.evaluate(n => import('./js/tafel.js').then(m => m.T.brett.zuSeite(n)), n); await bis(s, n => import('./js/tafel.js').then(m => m.T.brett.bilder.get(m.T.brett.seiten[n].bild)?.width > 1000), n); }
  assert.ok(await s.evaluate(() => import('./js/tafel.js').then(m => m.T.brett.bilder.size)) < 7);
  await fertig(s);
});

// Einzelne Tests: NUR=Ordner node --test tests/ordner.test.mjs
describe('Ordner', { concurrency: 3 }, () => { for (const [n, f] of liste) if (!process.env.NUR || new RegExp(process.env.NUR).test(n)) einzeln(n, f); });
