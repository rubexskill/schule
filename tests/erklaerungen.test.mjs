// node --test tests/erklaerungen.test.mjs   Erklärungen von Claude: Bestellen, Ankommen, Lesen, Quellen, Übergang zum Lehrer. Alle Inhalte erfunden.
import { test, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { server, seite, FalschesGitHub, FalschesGemini, FalschesLive, mitMikro, bis } from './hilfen.mjs';
import { dokumente, alsDateien } from './platzhalter.mjs';

const P = 'schule-daten/physik/index.json', MD = 'schule-daten/physik/erklaerungen/knoten-und-schlingen.md';
const text = (mehr = '') => `---
thema: Knoten und Schlingen
thema_id: t1
vorbereitung: k-1
stand: 2027-03-08
blaetter: b1
---
# Knoten und Schlingen

## Worum es geht
Ein **Palstek** ist eine feste Schlinge. Wie stark er hält, sagt $F = m \\cdot g$. [Beispielblatt, S. 1](quelle:b1#1)

> **Merke:** Erst das Auge, dann der Baum. Die Zahl 1011_2 ist hier egal.

## So geht es
1. Auge legen
2. von unten durch
$$\\frac{a}{b} = \\sqrt{x^2 + y^2}$$

| Knoten | hält |
|---|---|
| Palstek | sehr gut |

\`\`\`skizze
{"titel":"So liegt das Seil","elemente":[{"art":"rechteck","x1":10,"y1":10,"x2":45,"y2":35,"text":"Auge"},{"art":"pfeil","x1":45,"y1":22,"x2":80,"y2":22}]}
\`\`\`

> **Typischer Fehler:** Das Ende bleibt zu kurz.

> **Zusatzwissen, steht nicht in deinen Blättern:** Bergsteiger nehmen den Achter.

\`\`\`sql
SELECT name FROM knoten WHERE haelt = 'gut' AND laenge > 100 ORDER BY name, haelt, laenge, farbe, erfinder;
\`\`\`

## Übungen
**Aufgabe 1** Wie heißt die feste Schlinge? [Weg](quelle:gibt-es-nicht#4)
:::loesung
Palstek. ${mehr}
:::
${'Noch ein erfundener Absatz zum Rollen. '.repeat(60)}
`;
const daten = () => {
  const d = dokumente();
  d['dashboard-daten/schule.json'].klausuren.find(k => k.id === 'k-1').themen = ['Knoten und Schlingen', 'Windrichtungen'];
  d[P].eintraege = [{ id: 'b1', titel: 'Beispielblatt', art: 'arbeitsblatt', datum: '2027-03-05', inhalt: 'x', themen: [], dateien: ['schule-daten/physik/dateien/b1-1.png'], seiten: 1, umfang: [1], fassung: 2 }];
  d[P].vorbereitungen = [{ id: 'k-1', themen: [{ id: 't1', titel: 'Knoten und Schlingen', stand: null, quellen: [{ id: 'b1', seite: 1 }] }, { id: 't2', titel: 'Windrichtungen', stand: null }], geaendert: '2027-03-01T08:00:00.000Z' }];
  return d;
};
let b, S, png;
before(async () => { b = await mitMikro(); S = await server(); const p = await b.newPage(); await p.setContent('<h1>Beispielblatt</h1>'); png = await p.screenshot(); await p.close(); });
after(async () => { await b.close(); S.zu(); });
const auf = (g, mehr = {}) => seite(b, S.url, { github: g, token: 'github_pat_test', schluessel: 's'.repeat(30), rechte: ['microphone'], hash: '#fach=physik&arbeit=k-1', ...mehr });
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };
const syn = s => s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));

describe('Erklärungen', { concurrency: 3 }, () => {
  test('Bestellen landet in der Zentrale; kommt die Datei, öffnet „Erklären“ sie zuerst, ohne Gemini', async () => {
    const g = new FalschesGitHub({ ...alsDateien(daten()), 'schule-daten/physik/dateien/b1-1.png': png }), k = new FalschesGemini(), s = await auf(g, { gemini: k });
    await s.waitForSelector('.bilderkarte >> text=Erklärungen von Claude');
    await s.click('[data-akt=erklaerungenHolen]'); await s.waitForSelector('text=Erklärungen sind bestellt'); await syn(s);
    const [a] = g.json('schule-daten/auftraege.json').auftraege;
    assert.deepEqual([a.art, a.fach, a.vorbereitung, a.stand, a.themen], ['erklaerungen', 'physik', 'k-1', 'offen', []]);
    // Der geplante Auftrag hat geschrieben
    g.dateien[MD] = text(); g.dateien['schule-daten/auftraege.json'] = JSON.stringify({ auftraege: [{ ...a, stand: 'fertig', geaendert: new Date(Date.now() + 5000).toISOString() }] });
    await syn(s); await s.waitForSelector('.quellknopf.erkl'); await s.waitForSelector('text=Erklärungen: 1 von 2 da');
    await s.click('.los'); await s.waitForSelector('.etext h2');
    assert.equal(await s.locator('.etext .katex').count() >= 2, true); assert.equal(await s.locator('.etext .sbildchen svg').count(), 1);
    assert.equal(await s.locator('.skasten.fehler').count() + await s.locator('.skasten.extra').count(), 2);
    assert.equal(await s.locator('.etext details[open]').count(), 0); await s.click('.sloesung summary'); await s.waitForSelector('.sloesung[open] >> text=Palstek.');
    assert.deepEqual(await s.locator('.etext .quellenchip').evaluateAll(l => l.map(x => x.disabled)), [false, true]);
    await s.locator('.etext .quellenchip').first().click(); await s.waitForSelector('.quellblatt .ablatt img'); await s.keyboard.press('Escape'); await s.waitForTimeout(400);
    assert.equal(k.anfragen.length, 0);
    // Neue Fassung aus der Zentrale kommt an, auch unter demselben Namen
    g.dateien[MD] = text('Zweite Fassung.'); await syn(s); await s.evaluate(() => import('./js/erklaerungen.js').then(m => m.ladeErklaerungen('physik')));
    await s.waitForSelector('.etext >> text=Zweite Fassung', { state: 'attached' });
    // Bis zum Ende gelesen → Üben ist dran. Kein Lernstand.
    await s.evaluate(() => { const a = document.querySelector('#app'); a.scrollTop = a.scrollHeight; });
    await bis(s, () => import('./js/speicher.js').then(m => !!m.hole('schule-daten/physik/index.json').vorbereitungen[0].themen[0].gelesen));
    assert.equal(await s.evaluate(() => import('./js/speicher.js').then(m => m.hole('schule-daten/physik/index.json').vorbereitungen[0].themen[0].stand)), null);
    // Offline neu gestartet: Die Erklärung liegt im Gerät, an derselben Stelle
    g.aus = true; await s.reload(); await s.waitForSelector('.etext >> text=Zweite Fassung', { state: 'attached' }); await s.waitForTimeout(300);
    assert.ok(await s.evaluate(() => document.querySelector('#app').scrollTop) > 300);
    await fertig(s);
  });

  test('„Lehrer fragen“: Er bekommt die Erklärung als Grundlage', async () => {
    const g = new FalschesGitHub({ ...alsDateien(daten()), [MD]: text(), 'schule-daten/physik/dateien/b1-1.png': png }), live = new FalschesLive(), k = new FalschesGemini(); k.beimVerbinden = ws => live.verbinde(ws);
    const s = await auf(g, { gemini: k, hash: '#fach=physik&erklaerung=t1&k=k-1' });
    await s.waitForSelector('.etext'); await s.click('[data-akt=erklLehrer]');
    for (let i = 0; i < 100 && !live.aufbau.length; i++) await s.waitForTimeout(80);
    const a = live.aufbau[0].systemInstruction.parts[0].text;
    assert.match(a, /DIESE ERKLÄRUNG HAT ER SCHON GELESEN[\s\S]*Erst das Auge, dann der Baum/);
    await fertig(s);
  });

  for (const [name, groesse] of [['iPad quer', [1180, 820]], ['iPad hochkant', [820, 1180]], ['iPhone', [393, 852]]]) test(`Lesen sieht ordentlich aus: ${name}`, async () => {
    const g = new FalschesGitHub({ ...alsDateien(daten()), [MD]: text(), 'schule-daten/physik/dateien/b1-1.png': png }), s = await auf(g, { groesse, hash: '#fach=physik&erklaerung=t1&k=k-1' });
    await s.waitForSelector('.etext .katex'); await s.waitForTimeout(300);
    const aus = await s.evaluate(() => { const box = document.querySelector('.etext').getBoundingClientRect(), app = document.querySelector('#app'), a = []; if (app.scrollWidth > app.clientWidth) a.push('Seite lässt sich quer schieben'); for (const e of document.querySelectorAll('.etext>*')) { const r = e.getBoundingClientRect(); if (r.right > box.right + 1 || r.left < box.left - 1) a.push(e.className + ' ragt hinaus'); } const l = document.querySelector('.eleiste .schwebt').getBoundingClientRect(); if (l.bottom > innerHeight || l.top < innerHeight * .7) a.push('Leiste ' + l.top); return a; });
    assert.deepEqual(aus, []);
    if (process.env.BILDER) { await s.screenshot({ path: `${process.env.BILDER}/erkl-${groesse[0]}.png` }); await s.evaluate(() => { document.querySelector('#app').scrollTop += 620; }); await s.waitForTimeout(500); await s.screenshot({ path: `${process.env.BILDER}/erkl-${groesse[0]}-2.png` }); await s.evaluate(() => { location.hash = '#fach=physik&arbeit=k-1'; }); await s.waitForSelector('.vthema'); await s.waitForTimeout(500); await s.screenshot({ path: `${process.env.BILDER}/vor-${groesse[0]}.png` }); }
    await fertig(s);
  });
});
