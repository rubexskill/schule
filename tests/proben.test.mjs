// node --test tests/proben.test.mjs   Probe- und Altklausuren: erkennen, markieren, Abgleich mit dem Stoff, schreiben, abgeben, Korrektur. Alle Inhalte erfunden.
import { test, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { server, seite, FalschesGitHub, FalschesGemini, FalschesLive, mitMikro, bis } from './hilfen.mjs';
import { dokumente, alsDateien } from './platzhalter.mjs';
import { findeProben, seitenArt, leseSeiten, schreibeSeiten } from '../js/probeseiten.js';

const P = 'schule-daten/physik/index.json', K = 'schule-daten/physik/probeklausuren.json';
const KLAUSUR1 = 'Probeklausur Segelkunde\nBearbeitungszeit: 60 Minuten  Gesamt: 30 BE\nName: ________\n1 | Knoten (10 BE)\na) Beschreibe einen Palstek. [4 BE]\nb) Nenne drei Knoten. [6 BE]';
const KLAUSUR2 = '2 | Wind (12 BE)\nBerechne die Kraft. [12 BE]\n3 | Sterne (8 BE)\nNenne zwei Sternbilder. [8 BE]';
const LOESUNG = 'Musterlösung\nProbeklausur Segelkunde\n1a) Auge, dann Baum. [4 BE]';
const BLATT = 'Übungsblatt Segel\nAufgabe 1\nZeichne ein Vorsegel.\nAufgabe 2\nZeichne ein Großsegel.';

describe('Erkennen', () => {
  test('Klausur mit Lösung in einer Sammlung, normale Blätter bleiben draußen', () => {
    const T = new Map([[1, BLATT], [2, 'Lösungen zum Übungsblatt\n1) Dreieck'], [3, KLAUSUR1], [4, KLAUSUR2], [5, 'Material zu Aufgabe 3: Eine Sternkarte.'], [6, LOESUNG], [7, BLATT]]);
    assert.deepEqual(findeProben(T), [{ titel: 'Probeklausur Segelkunde', seiten: [3, 4], loesung: [6] }]);
    assert.equal(seitenArt(BLATT).art, '');
    assert.equal(seitenArt('Themenübersicht zur Klausur\n• Knoten: Palstek\n• Wind: Stärke\n• Sterne: Bilder').art, '');
    assert.equal(seitenArt('Schreib alles auf dein Lösungsblatt.\n4 | Wind (3 BE)\na) Rechne. [3 BE]').art, 'weiter');
    assert.equal(findeProben(new Map([[1, '2. Klassenarbeit Mathe\nAufgabe 1 (3 P)\nAufgabe 2 (4 P)']])).length, 1);
    assert.equal(findeProben(new Map([[1, 'Vor der Klausur solltest du diesen Text lesen.\nEr handelt von Segeln.']])).length, 0);
  });
  test('Seiten eingeben und zeigen', () => { assert.deepEqual(leseSeiten('3, 5-7 und 90', 79), [3, 5, 6, 7]); assert.equal(schreibeSeiten([3, 5, 6, 7, 9, 10]), '3, 5–7, 9, 10'); });
});

const daten = (mehr = {}) => {
  const d = dokumente();
  d['dashboard-daten/schule.json'].klausuren.find(k => k.id === 'k-1').themen = ['Knoten', 'Wind'];
  d[P].eintraege = [{ id: 'b1', titel: 'Sammlung', art: 'arbeitsblatt', datum: '2027-03-05', inhalt: 'x', themen: [], dateien: ['schule-daten/physik/dateien/b1-1.png', 'schule-daten/physik/dateien/b1-2.png', 'schule-daten/physik/dateien/b1-3.png'], text: 'schule-daten/physik/dateien/b1-text-1.txt', seiten: 3, umfang: [1, 1, 1], fassung: 9, ...mehr }];
  d[P].vorbereitungen = [{ id: 'k-1', themen: [{ id: 't1', titel: 'Knoten', stand: 80 }, { id: 't2', titel: 'Wind', stand: 80 }], geaendert: '2027-03-01T08:00:00.000Z' }];
  return d;
};
const AUFGABEN = { titel: 'Probeklausur Segelkunde', zeit: 60, aufgaben: [
  { nr: '1', titel: 'Knoten', text: 'a) Beschreibe einen Palstek.\nb) Nenne drei Knoten.\n\n| Knoten | Zweck |\n|---|---|\n| Palstek | Schlinge |', punkte: 10, seite: 1, thema: 'Knoten', passt: 'ja', loesung: 'Auge, dann Baum.' },
  { nr: '2', titel: 'Wind', text: 'Berechne die Kraft bei Sturm.', punkte: 12, seite: 2, thema: 'Wind', passt: 'angepasst', grund: 'Sturm hattet ihr nicht.', angepasst: 'Berechne $F = 3 \\cdot 4$.', loesung: '$12$' },
  { nr: '3', titel: 'Sterne', text: 'Nenne zwei Sternbilder.', punkte: 8, seite: 2, thema: 'Sterne', passt: 'nein', grund: 'Sterne stehen nicht auf deiner Liste.', loesung: 'Großer Wagen, Orion' }] };
let b, S, png;
before(async () => { b = await mitMikro(); S = await server(); const p = await b.newPage(); await p.setContent('<h1>Beispielblatt</h1>'); png = await p.screenshot(); await p.close(); });
after(async () => { await b.close(); S.zu(); });
const text = `=== Seite 1 ===\n${KLAUSUR1}\n\n=== Seite 2 ===\n${KLAUSUR2}\n\n=== Seite 3 ===\n${LOESUNG}\n`;
const alles = d => ({ ...alsDateien(d), 'schule-daten/physik/dateien/b1-1.png': png, 'schule-daten/physik/dateien/b1-2.png': png, 'schule-daten/physik/dateien/b1-3.png': png, 'schule-daten/physik/dateien/b1-text-1.txt': text });
const auf = (g, mehr = {}) => seite(b, S.url, { github: g, token: 'github_pat_test', schluessel: 's'.repeat(30), rechte: ['microphone'], zeit: undefined, geraet: { finger: true }, hash: '#fach=physik&arbeit=k-1', ...mehr });
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };
const dok = (s, p = K) => s.evaluate(p => import('./js/speicher.js').then(m => m.hole(p)), p);
const markiert = { proben: [{ titel: 'Probeklausur Segelkunde', seiten: [1, 2], loesung: [3] }], probeGesucht: 1 };
const mitAufgaben = () => { const d = daten(markiert); d[K] = { klausuren: [{ id: 'b1-1', quelle: { id: 'b1', seiten: [1, 2] }, ...AUFGABEN, geaendert: '2027-03-01T08:00:00.000Z' }], wahl: [], versuche: [] }; return d; };
const WEG = '#fach=physik&probe=b1-1&k=k-1';
const strich = async (s, x = 400, y = 500) => { const r = await s.locator('.brett').boundingBox(); await s.mouse.move(r.x + x, r.y + y); await s.mouse.down(); await s.mouse.move(r.x + x + 60, r.y + y + 40, { steps: 6 }); await s.mouse.up(); await s.waitForTimeout(120); };

describe('Probeklausuren', { concurrency: 3 }, () => {
  test('App erkennt sie selbst und fragt; eine Anfrage löst die Aufgaben heraus; Abgleich, eigene Wahl, geänderte Themenliste', async () => {
    const g = new FalschesGitHub(alles(daten())), k = new FalschesGemini(() => AUFGABEN), s = await auf(g, { gemini: k });
    await s.click('[data-akt=probeFrage]'); await s.waitForSelector('text=Seite 1, 2, Lösung auf Seite 3'); await s.click('.quellblatt [data-ja]');
    await s.click('.pzeile'); await s.click('[data-akt=probeVorbereiten]');
    await s.waitForSelector('.paufgabe >> nth=2');
    assert.equal(k.anfragen.length, 1);
    const q = JSON.stringify(k.anfragen[0].daten); assert.match(q, /THEMENLISTE\\n- Knoten/); assert.match(q, /MUSTERLÖSUNG/); assert.doesNotMatch(q, /GEHEIM|stand/);
    assert.deepEqual(await s.locator('.pmarke').allTextContents(), ['Passt', 'Angepasst', 'Nicht dein Stoff']);
    assert.deepEqual(await s.locator('.pzahlen b').allTextContents(), ['2', '22', '45']);
    await s.click('.paufgabe[data-nr="2"] summary'); await s.waitForSelector('.paufgabe[data-nr="2"] .katex');
    await s.click('[data-akt=probeOriginal]'); await s.waitForSelector('.paufgabe[data-nr="2"] >> text=bei Sturm');
    await s.click('.paufgabe[data-nr="3"] summary'); await s.click('.paufgabe[data-nr="3"] [data-akt=probeWahl]');
    await s.waitForSelector('.pmarke >> text=Trotzdem dabei'); assert.equal(await s.locator('.pzahlen b').first().textContent(), '3');
    // Fällt ein Thema aus der Liste, passen seine Aufgaben von selbst nicht mehr
    await s.evaluate(() => import('./js/speicher.js').then(m => m.aendere('dashboard-daten/schule.json', 'klausuren', 'k-1', { themen: ['Wind'] })));
    await s.waitForSelector('text=Das Thema steht nicht mehr auf deiner Liste', { state: 'attached' });
    assert.equal(k.anfragen.length, 1);
    await fertig(s);
  });

  test('Schreiben mit Zeit, Pause, Neustart, Abgeben; Korrektur mit Erklärung pro Aufgabe; Lernstand erst auf Knopfdruck', async () => {
    const k = new FalschesGemini(() => ({ kurz: 'Knoten sitzen.', aufgaben: [{ nr: '1', gelesen: 'Auge', punkte: 7.5, richtig: 'Der Palstek stimmt.', fehler: 'Bei b) fehlt ein Knoten.', tipp: 'Lern den Achter.' }, { nr: 'Aufgabe 2', punkte: 99, richtig: 'Alles.', fehler: '', tipp: '' }] }));
    const g = new FalschesGitHub(alles(mitAufgaben())), s = await auf(g, { gemini: k });
    await s.waitForSelector('.los >> text=Probeklausur schreiben');      // Alle Themen sitzen: Jetzt sind die Probeklausuren dran
    await s.click('.los'); await s.click('[data-akt=probeSchreiben]'); await s.click('[data-los]');
    await s.waitForSelector('.pleiste'); await s.waitForSelector('.lz.l-aufgabe >> nth=1');
    assert.equal(await s.locator('.lehrerknopf').count(), 0, 'Der Lehrer hilft in der Klausur nicht');
    await strich(s, 500, 560);
    await s.waitForTimeout(1600); await s.click('[data-p=pause]'); await s.waitForSelector('.ppause');
    const zeit = await s.locator('.puhr b').textContent(); assert.match(zeit, /^44:5\d$/);
    await s.waitForTimeout(1200); assert.equal(await s.locator('.puhr b').textContent(), zeit, 'In der Pause steht die Zeit');
    await s.click('.ppause .knopf'); await s.waitForTimeout(700);
    await s.reload(); await s.waitForSelector('.pleiste'); assert.match(await s.locator('.puhr b').textContent(), /^44:5\d$/);
    assert.equal(await s.evaluate(() => import('./js/tafel.js').then(m => m.T.brett.seiten.reduce((n, x) => n + x.striche.length, 0))), 1);
    await s.click('[data-p=liste]'); await s.click('.menue button >> text=2. Wind'); await s.waitForTimeout(600); await s.waitForSelector('.pleiste >> text=2 / 2');
    await s.click('[data-p=ab]'); await s.waitForSelector('text=Zu 1 von 2 Aufgaben'); await s.click('[data-ab]');
    await s.waitForSelector('.ppunkte >> text=7,5 / 10'); await s.waitForSelector('text=Bei b) fehlt ein Knoten.');
    assert.equal(k.anfragen.length, 1);
    const q = k.anfragen[0].daten; assert.equal(JSON.stringify(q).match(/inlineData/g).length, 1, 'nur beschriebene Seiten'); assert.match(JSON.stringify(q), /Er hat hier nichts geschrieben/);
    const v = (await dok(s)).versuche[0]; assert.deepEqual([v.stand, v.ergebnis.punkte, v.ergebnis.von], ['korrigiert', 19.5, 22]);
    assert.equal((await dok(s, P)).vorbereitungen[0].themen[0].stand, 80, 'ohne Knopf ändert sich nichts');
    await s.click('[data-akt=probeStand]'); assert.equal((await dok(s, P)).vorbereitungen[0].themen[0].stand, 77);
    await fertig(s);
  });

  test('Limit bei der Korrektur: Nichts geht verloren, Lösungen sind schon da, später noch einmal; der Lehrer bespricht sie ohne Punkte', async () => {
    let geht = false;
    const k = new FalschesGemini(() => (geht ? { kurz: 'Gut.', aufgaben: [{ nr: '1', punkte: 3, richtig: '', fehler: 'Der Baum fehlt.', tipp: '' }] } : { status: 400, json: { error: { message: 'kaputt' } } })), live = new FalschesLive(); k.beimVerbinden = ws => live.verbinde(ws);
    const d = mitAufgaben(); d[K].versuche = [{ id: 'v1', klausur: 'b1-1', titel: 'Probeklausur Segelkunde', vorbereitung: 'k-1', tafel: 'pk-v1', minuten: 45, start: '2027-03-09T10:00:00.000Z', stand: 'abgegeben', gebraucht: 600, aufgaben: [{ nr: '1', titel: 'Knoten', thema: 'Knoten', frage: 'Beschreibe einen Palstek.', punkte: 10, loesung: 'Auge, dann Baum.' }], geaendert: '2027-03-09T10:00:00.000Z' }];
    d['schule-daten/physik/tafeln/pk-v1.json'] = { seiten: [{ id: 's1', nr: 1, papier: 'kariert', grund: 'hell', aufgabe: '1', striche: [], lehrer: [] }] };
    const s = await auf(new FalschesGitHub(alles(d)), { gemini: k, hash: WEG + '&versuch=v1' });
    await s.click('[data-akt=probeKorrektur]'); await s.waitForSelector('.pstart >> text=Noch nicht korrigiert'); await s.click('.sloesung >> text=Lösung'); await s.waitForSelector('text=Auge, dann Baum.');
    await s.waitForSelector('[data-akt=probeKorrektur]'); geht = true; await s.waitForTimeout(350); await s.click('[data-akt=probeKorrektur]'); await s.waitForSelector('text=Der Baum fehlt.');
    await s.click('[data-akt=probeLehrer]');
    for (let i = 0; i < 100 && !live.aufbau.length; i++) await s.waitForTimeout(80);
    const a = live.aufbau[0].systemInstruction.parts[0].text;
    assert.match(a, /DIE PROBEKLAUSUR[\s\S]*Der Baum fehlt/); assert.doesNotMatch(a, /3 ?\/ ?10|"punkte"/);
    await fertig(s);
  });

  test('Üben zielt auf die Aufgaben der Probeklausur; Lernplan endet mit ihr', async () => {
    const live = new FalschesLive(), k = new FalschesGemini(); k.beimVerbinden = ws => live.verbinde(ws);
    const s = await auf(new FalschesGitHub(alles(mitAufgaben())), { gemini: k });
    await s.click('[data-akt=lernplanZeigen]'); await s.waitForSelector('.blatt .gzl');
    assert.match((await s.locator('.blatt .gzl').allTextContents()).at(-1), /Probeklausur schreiben: Probeklausur Segelkunde.*45 Min/); await s.keyboard.press('Escape'); await s.waitForTimeout(400);
    await s.click('[data-akt=themaMenue][data-thema=Wind]'); await s.click('text=Aufgaben üben');
    for (let i = 0; i < 100 && !live.aufbau.length; i++) await s.waitForTimeout(80);
    const a = live.aufbau[0].systemInstruction.parts[0].text;
    assert.match(a, /DAS ZIEL: Aufgaben aus Probeklausuren/); assert.match(a, /Berechne \$F = 3/); assert.doesNotMatch(a.split('DAS ZIEL')[1].split('AUS SEINEM ORDNER')[0], /Sternbilder|bei Sturm/);
    await fertig(s);
  });

  test('Von Hand markieren: einzelne Seiten im Blatt und über Seitenzahlen', async () => {
    const s = await auf(new FalschesGitHub(alles(daten({ probeGesucht: 1 }))), { hash: '#fach=physik&ordner=b1' });
    await s.waitForSelector('[data-pk="3"]'); await s.click('[data-pk="1"]'); await s.click('[data-pk="2"]');
    await s.waitForSelector('[data-pk="2"][aria-pressed=true]');
    assert.deepEqual((await dok(s, P)).eintraege[0].proben, [{ titel: 'Probeklausur', seiten: [1, 2], loesung: [] }]);
    await s.click('[data-pk="1"]'); assert.deepEqual((await dok(s, P)).eintraege[0].proben[0].seiten, [2]);
    await fertig(s);
  });

  for (const [name, groesse] of [['iPad quer', [1180, 820]], ['iPad hochkant', [820, 1180]], ['iPhone', [393, 852]]]) test(`Sieht ordentlich aus: ${name}`, async () => {
    const d = mitAufgaben(); d[K].klausuren[0].aufgaben[0].text += '\n\n' + 'Ein langer erfundener Absatz zum Lesen. '.repeat(60);
    const s = await auf(new FalschesGitHub(alles(d)), { groesse, hash: WEG }), bild = async n => { if (process.env.BILDER) await s.screenshot({ path: `${process.env.BILDER}/probe-${groesse[0]}-${n}.png` }); };
    await s.waitForSelector('.paufgabe'); await s.click('.paufgabe[data-nr="2"] summary'); await s.waitForTimeout(300); await bild(1);
    assert.equal(await s.evaluate(() => { const a = document.querySelector('#app'); return a.scrollWidth > a.clientWidth; }), false);
    await s.click('[data-akt=probeSchreiben]'); await s.click('[data-los]'); await s.waitForSelector('.lz.l-aufgabe'); await s.waitForTimeout(900); await bild(2);
    const drin = await s.evaluate(() => { const r = document.querySelector('.pleiste').getBoundingClientRect(), w = document.querySelector('.werkzeuge').getBoundingClientRect(); return [r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, r.bottom <= w.top || r.left >= w.right || w.bottom <= r.top]; });
    assert.deepEqual(drin, [true, true], 'Leiste im Bild und nicht über den Werkzeugen');
    const S2 = await s.evaluate(() => import('./js/tafel.js').then(m => m.T.brett.seiten.map(x => x.aufgabe + ':' + (x.lehrer?.length ?? 0)))); assert.ok(S2.length >= 3 && S2.at(-1).startsWith('2:1'), S2.join());
    await fertig(s);
  });
});
