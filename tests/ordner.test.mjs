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
const THEMEN = { themen: ['Netzwerke', 'Protokolle'], ausgelassen: '', blaetter: [] };
const TAGESLIMIT = { status: 429, json: { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota', details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } } };

test('Großes Text-PDF: alle Seiten auf dem Gerät gelesen, keine Anfrage; Themenliste mit genau einer', async () => {
  const g = new FalschesGitHub(alsDateien(dokumente())), k = new FalschesGemini(() => THEMEN);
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
  // Themenliste: eine Anfrage, Flash-Lite, alle Seiten drin
  await s.evaluate(() => { location.hash = '#fach=physik&arbeit=frei'; });
  await s.click('[data-akt=themenOrdner]');
  await s.waitForSelector('.themazeile');
  assert.deepEqual(k.anfragen.map(a => a.modell), ['gemini-3.5-flash-lite']);
  const anfrage = JSON.stringify(k.anfragen[0].daten).replaceAll('\\n', ' ');
  for (const n of [1, 30, TEXTSEITEN]) assert.ok(anfrage.includes(`Stichwort${n} `), 'Seite ' + n);
  for (const geheim of ['GEHEIM-NOTIZ', 'github_pat', 'lernstand', 's'.repeat(30)]) assert.ok(!anfrage.includes(geheim), geheim);
  // Der Lehrer bekommt die passende Seite, nicht nur den Anfang
  assert.match(await s.evaluate(() => import('./js/auftrag.js').then(m => m.stoff('physik', { themen: ['Stichwort47'] }))), /\(Seite 47\)/);
  // Zähler für normale Anfragen
  await s.keyboard.press('Escape'); await s.evaluate(() => import('./js/akt.js').then(m => m.aktionen.einstellungen()));
  assert.match(await s.locator('[data-normal]').innerText(), /Flash-Lite 3\.5: 1, noch etwa 499\s+1/);
  assert.match(await s.locator('[data-live]').innerText(), /noch 20 von 20/);
  await fertig(s);
});

test('Großer Scan: nichts geht ungefragt raus, dann 20 Seiten pro Anfrage, bis alles gelesen ist', async () => {
  const k = new FalschesGemini(d => gelesen(d)), s = await auf({ gemini: k });
  assert.ok(scanPdf.length > 8e6, 'Scan ist nur ' + scanPdf.length);
  await rein(s, [pdf('Scan.pdf', scanPdf)]);
  await s.waitForSelector(`.lstand.offen >> text=${SCANSEITEN} Bildseiten, noch nicht gelesen`);
  await s.waitForTimeout(500);
  assert.equal(k.anfragen.length, 0);
  assert.match(await s.locator('.bilderkarte').innerText(), /etwa 3 Anfragen/);
  await s.click('[data-akt=bilderLesen]');
  await s.waitForSelector('.lstand.gut', { timeout: 40e3 });
  assert.deepEqual(k.anfragen.map(a => a.daten.contents[0].parts.filter(p => p.inlineData).length), [20, 20, 5]);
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
  assert.match(k.anfragen[1].daten.contents[0].parts[0].text, /BLATT 1: Themenliste Klausur/);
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

test('Abgestürzt beim Lesen: keine Schleife, sondern Grund und neuer Versuch auf Knopfdruck', async () => {
  const k = new FalschesGemini(d => gelesen(d)), d = dokumente();
  d['schule-daten/physik/index.json'].eintraege.push({ id: 'x1', titel: 'Riesig', art: 'arbeitsblatt', datum: '2027-03-05', inhalt: '', themen: [], dateien: ['schule-daten/physik/dateien/x1-1.pdf'], ungelesen: true });
  const s = await auf({ gemini: k, dokumente: d, geraet: { arbeit: { 'lesen:physik:x1': { was: 'PDF lesen', text: 'Seite 12 von 43' }, Themenliste: { was: 'Themenliste', text: 'Anfrage an gemini-3.5-flash-lite, 0,1 MB' } } } });
  await s.waitForSelector('.lstand.fehler >> text=ging beim Lesen zu');
  assert.match((await protokoll(s)).join('\n'), /PDF lesen: App ging währenddessen zu \(Seite 12 von 43\)/);
  assert.equal(k.anfragen.length, 0);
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
describe('Ordner', { concurrency: 2 }, () => { for (const [n, f] of liste) if (!process.env.NUR || new RegExp(process.env.NUR).test(n)) einzeln(n, f); });
