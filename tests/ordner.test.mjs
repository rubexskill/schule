// node --test tests/ordner.test.mjs   Ordner: Fotos, PDFs, Lesen lassen, Limit, Löschen
import { test as einzeln, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, server, seite, FalschesGitHub, FalschesGemini } from './hilfen.mjs';
import { dokumente, alsDateien } from './platzhalter.mjs';
let b, S, png, pdf;
before(async () => {
  b = await chromium.launch(); S = await server();
  const p = await (await b.newContext({ viewport: { width: 2400, height: 1600 } })).newPage();
  await p.setContent('<body style="background:#fff"><h1>Beispielblatt</h1>');
  png = await p.screenshot(); pdf = await p.pdf();
  await p.context().close();
});
after(async () => { await b.close(); S.zu(); });
const liste = [], test = (name, f) => liste.push([name, f]);
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };
const GUT = { titel: 'Erkanntes Blatt', art: 'heft', inhalt: 'Erfunden.', themen: ['Eins'], fach: 'physik', lesbar: true };
const datei = (name, mimeType, buffer) => ({ name, mimeType, buffer });
const waehle = async (s, knopf, dateien) => { const [f] = await Promise.all([s.waitForEvent('filechooser'), s.click(knopf)]); await f.setFiles(dateien); };

test('Foto und PDF: verkleinert, gelesen, in der Zentrale; nur Schulsachen gehen an Gemini', async () => {
  const g = new FalschesGitHub(alsDateien(dokumente())), k = new FalschesGemini(() => GUT);
  const s = await seite(b, S.url, { github: g, token: 'github_pat_test', gemini: k, schluessel: 's'.repeat(30), hash: '#fach=physik&ordner' });
  await s.waitForSelector('.blattkarte');
  await waehle(s, '.ordnerknoepfe .zweit', [datei('a.png', 'image/png', png), datei('b.pdf', 'application/pdf', pdf)]);
  await s.waitForSelector('.pdfbild');
  await s.click('[data-sichern]');
  await s.waitForSelector('text=Erkanntes Blatt');
  await s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
  const e = g.json('schule-daten/physik/index.json').eintraege.find(x => x.titel === 'Erkanntes Blatt');
  assert.deepEqual(e.dateien.map(p => p.split('.').pop()), ['jpg', 'pdf']);
  assert.equal(e.ungelesen, undefined);
  assert.ok(e.dateien.every(p => g.dateien[p]?.length > 500));
  const masse = await s.evaluate(async p => { const m = await import('./js/bilder.js'), x = await m.bildVon(p); return [x.width, x.height]; }, e.dateien[0]);
  assert.deepEqual(masse, [1600, 1067]);
  const text = JSON.stringify(k.anfragen);
  for (const geheim of ['GEHEIM-NOTIZ', 'github_pat', 'lernstand', 's'.repeat(30)]) assert.ok(!text.includes(geheim), geheim);
  // Löschen räumt auch die Dateien weg
  await s.click('text=Erkanntes Blatt'); await s.click('[data-mehr]'); await s.waitForTimeout(300); await s.click('.menue .rot');
  await s.waitForTimeout(6800);
  await s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
  assert.ok(e.dateien.every(p => !(p in g.dateien)));
  await fertig(s);
});

test('Tageslimit: nächstes Modell springt ein; sind alle voll, bleibt das Blatt gesichert und wird später gelesen', async () => {
  let voll = m => m === 'gemini-3.8-flash';
  const k = new FalschesGemini((d, m) => (voll(m) ? { status: 429, json: { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota', details: [{ violations: [{ quotaId: 'GenerateRequestsPerDayPerProjectPerModel-FreeTier' }] }] } } } : GUT));
  const s = await seite(b, S.url, { gemini: k, schluessel: 's'.repeat(30), dokumente: dokumente(), hash: '#fach=physik&ordner' });
  await waehle(s, '.ordnerknoepfe .zweit', [datei('a.png', 'image/png', png)]);
  await s.waitForSelector('.sbild img'); await s.click('[data-sichern]');
  await s.waitForSelector('text=Erkanntes Blatt');
  assert.deepEqual(k.anfragen.map(a => a.modell), ['gemini-3.8-flash', 'gemini-3.5-flash-lite']);
  voll = () => true;
  await s.waitForTimeout(400);
  await waehle(s, '.ordnerknoepfe .zweit', [datei('c.png', 'image/png', png)]);
  await s.waitForSelector('.sbild img'); await s.click('[data-sichern]');
  await s.waitForSelector('text=wird später gelesen');
  const text = await s.evaluate(() => import('./js/gemini.js').then(m => m.frage(['x'], { art: 'blatt' })).catch(e => e.message));
  assert.match(text, /Limit.*geht es weiter/);
  await fertig(s);
});

test('Blatt auf dem Whiteboard bearbeiten; kaputte und fremde Dateien werden erklärt', async () => {
  const s = await seite(b, S.url, { dokumente: dokumente(), hash: '#fach=physik&ordner' });
  await waehle(s, '.ordnerknoepfe .zweit', [datei('x.docx', 'application/vnd.openxmlformats', Buffer.from('x'))]);
  await s.waitForSelector('.hinweis.fehler >> text=als PDF');
  await waehle(s, '[data-datei]', [datei('b.pdf', 'application/pdf', pdf)]);
  await s.waitForSelector('.pdfbild'); await s.click('[data-sichern]');
  await s.click('.blattkarte >> text=Neues Blatt');
  await s.click('[data-tafel]');
  await s.waitForFunction(() => import('./js/tafel.js').then(m => /\.pdf#1$/.test(m.T?.brett.seiten[0].bild ?? '')));
  await s.waitForTimeout(900);
  await s.click('[data-t=leiste]'); await s.click('.sliste [data-weg="fach=physik"]');
  await s.waitForSelector('.fachseite >> text=Blatt');
  await fertig(s);
});

describe('Ordner', { concurrency: 3 }, () => { for (const [n, f] of liste) einzeln(n, f); });
