// node --test tests/vokabeln.test.mjs   Vokabeltrainer, Aufnahme auswerten, Links vom Dashboard
import { test as einzeln, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, server, seite, FalschesGitHub, FalschesGemini } from './hilfen.mjs';
import { dokumente, alsDateien, ZEIT } from './platzhalter.mjs';
let b, S, png;
before(async () => {
  b = await chromium.launch(); S = await server();
  const p = await (await b.newContext({ viewport: { width: 800, height: 600 } })).newPage();
  await p.setContent('<h1>Unit 1</h1>'); png = await p.screenshot(); await p.context().close();
});
after(async () => { await b.close(); S.zu(); });
const liste = [], test = (name, f) => liste.push([name, f]);
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };
const K = 'k'.repeat(30), ab = s => s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
const waehle = async (s, knopf, d) => { const [f] = await Promise.all([s.waitForEvent('filechooser'), s.click(knopf)]); await f.setFiles(d); };
const PAARE = [['to borrow', 'leihen'], ['environment', 'Umwelt, Umgebung'], ['rarely', 'selten']];

test('Vokabeln: Foto → Paare → Abfrage mit Tippen; Stand steht beim Vokabeltest im Dashboard', async () => {
  const g = new FalschesGitHub(alsDateien(dokumente())), k = new FalschesGemini(() => ({ titel: 'Unit 1', paare: PAARE.map(([en, de]) => ({ en, de })) }));
  const s = await seite(b, S.url, { github: g, token: 'github_pat_test', gemini: k, schluessel: K, zeit: ZEIT, hash: '#klausur=k-2', geraet: { vokArt: 'tippen' } });
  await waehle(s, '[data-akt=vokFoto][data-kamera]', [{ name: 'a.png', mimeType: 'image/png', buffer: png }]);
  await s.waitForSelector('.paar');
  assert.equal(await s.locator('.paar').count(), 4);             // drei und eine leere zum Ergänzen
  await s.fill('[data-i="2"][data-s="de"]', 'selten, kaum');
  await s.click('.blatt [data-ok]');
  await s.waitForSelector('text=3 heute dran');
  await s.click('[data-akt=abfrage]');
  let falsch = 0, n = 0;
  while (await s.locator('.geschafft').count() === 0) {
    await s.waitForTimeout(320);                                  // schneller tippt kein Mensch, die App hält es sonst für einen Doppeltipp
    assert.ok(++n < 10, 'Abfrage endet nicht');
    const wort = await s.textContent('[data-wort]'), en = wort.startsWith('leihen') ? 'to borrow' : wort.startsWith('Umwelt') ? 'enviroment' : 'rarely';
    const daneben = en === 'rarely' && !falsch++;
    await s.fill('[data-feld]', daneben ? 'quickly' : en);
    await s.press('[data-feld]', 'Enter');
    assert.equal(await s.getAttribute('.wortkarte', 'data-u'), daneben ? 'schlecht' : 'gut');
    if (en === 'enviroment') assert.match(await s.textContent('[data-urteil]'), /Schreibweise/);
    assert.equal(await s.evaluate(() => document.activeElement.matches('[data-feld]')), true, 'Tastatur bleibt offen');
    await s.waitForTimeout(320);
    await s.press('[data-feld]', 'Enter');
  }
  assert.equal(n, 4);                                            // das falsche kam noch einmal
  assert.equal(await s.textContent('.geschafft b'), '2 von 3');
  await s.click('.blatt [data-zu]');
  await ab(s);
  const v = g.json('schule-daten/englisch/vokabeln.json');
  assert.deepEqual([v.listen[0].titel, v.listen[0].klausur, v.listen[0].test], ['Unit 1', 'k-2', '2027-03-19']);
  assert.deepEqual(v.vokabeln.map(x => [x.en, x.stufe, x.falsch]).sort(), [['environment', 1, 0], ['rarely', 1, 1], ['to borrow', 1, 0]]);
  assert.ok(v.vokabeln.every(x => x.faellig === '2027-03-11'));
  assert.equal(g.json('dashboard-daten/schule.json').klausuren.find(x => x.id === 'k-2').lernstand, 33);
  assert.ok(!Object.keys(g.dateien).some(p => /\.jpg/.test(p)), 'Foto der Liste wird nicht gesichert');
  // Karten: umdrehen, gewusst
  await s.click('[data-akt=abfrage]'); await s.click('[data-a=karten]');
  await s.click('[data-karte]'); await s.waitForSelector('[data-k=gewusst]'); await s.waitForTimeout(320); await s.click('[data-k=gewusst]');
  await s.waitForSelector('text=2 übrig');
  await fertig(s);
});

test('Aufnahme: Themen, Hinweise und Termin landen bei der Klausur, die Tondatei nirgends', async () => {
  const g = new FalschesGitHub(alsDateien(dokumente()));
  const k = new FalschesGemini(() => ({ passt: true, titel: 'Zur Beispielarbeit', art: 'klausur', datum: '2027-03-18', themen: ['Beispielthema B', 'Beispielthema C', 'Doch nicht'], aufbau: 'Zwei Teile', aufgabentypen: '', hilfsmittel: 'Taschenrechner', tipps: '', mitschrift: 'Erfundene Mitschrift.' }));
  const s = await seite(b, S.url, { github: g, token: 'github_pat_test', gemini: k, schluessel: K, zeit: ZEIT, hash: '#fach=physik&ordner' });
  await waehle(s, '[data-akt=aufnahme]', [{ name: 'Memo.m4a', mimeType: 'audio/x-m4a', buffer: Buffer.from('TONINHALT') }]);
  await s.waitForSelector('text=Termin auf 18. März ändern');
  await s.click('text=Doch nicht');
  await s.click('.blatt [data-ok]');
  await s.waitForSelector('text=Zur Beispielarbeit');
  await ab(s);
  const kl = g.json('dashboard-daten/schule.json').klausuren.find(x => x.id === 'k-1');
  assert.deepEqual(kl.themen, ['Beispielthema A', 'Beispielthema B', 'Beispielthema C']);
  assert.equal(kl.datum, '2027-03-18');
  assert.match(kl.notiz, /^GEHEIM-NOTIZ\n\nAus der Aufnahme vom 10\. März\nAufbau: Zwei Teile\nHilfsmittel: Taschenrechner$/);
  const e = g.json('schule-daten/physik/index.json').eintraege.find(x => x.art === 'hinweis');
  assert.match(e.inhalt, /Erfundene Mitschrift/); assert.deepEqual(e.dateien, []);
  assert.equal(k.anfragen[0].daten.contents[0].parts[0].inlineData.mimeType, 'audio/m4a');
  assert.ok(!JSON.stringify(k.anfragen).includes('GEHEIM-NOTIZ'));
  const ton = Buffer.from('TONINHALT').toString('base64');
  assert.ok(!Object.values(g.dateien).some(d => String(d).includes('TONINHALT') || String(d).includes(ton)));
  assert.equal(await s.evaluate(() => import('./js/speicher.js').then(m => m.lager('dateien').namen()).then(n => n.length)), 0);
  await fertig(s);
});

test('Links vom Dashboard öffnen die richtige Stelle, Zurück führt ins Fach', async () => {
  const s = await seite(b, S.url, { dokumente: dokumente(), zeit: ZEIT, hash: '#hausaufgabe=h-1' });
  await s.waitForSelector('#tafel .brett');
  assert.match(await s.evaluate(() => import('./js/tafel.js').then(m => JSON.stringify([m.T.hausaufgabe, m.T.brett.seiten[0].kopf]))), /h-1.*Beispielaufgabe 1 bis 3/);
  await s.evaluate(() => { location.hash = '#klausur=k-1'; }); await s.waitForSelector('text=Klausur in 7 Tagen');
  await s.evaluate(() => { location.hash = '#klausur=k-2'; }); await s.waitForSelector('text=Vokabeltest in 9 Tagen');
  await s.evaluate(() => { location.hash = '#fach=info'; }); await s.waitForSelector('text=Arbeiten und Tests');
  await s.evaluate(() => { location.hash = '#klausur=weg'; }); await s.waitForSelector('.start');
  await fertig(s);
});

describe('Vokabeln, Aufnahme, Links', { concurrency: 3 }, () => { for (const [n, f] of liste) einzeln(n, { timeout: 45e3 }, f); });
