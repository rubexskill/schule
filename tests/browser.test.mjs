// node --test tests/browser.test.mjs   (braucht Playwright mit Chromium)
import { test as einzeln, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, server, seite, FalschesGitHub, FalschesGemini } from './hilfen.mjs';
import { dokumente, alsDateien, ZEIT } from './platzhalter.mjs';
let b, S;
before(async () => { b = await chromium.launch(); S = await server(); });
after(async () => { await b.close(); S.zu(); });
const test = (name, f) => liste.push([name, f]), liste = [];
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };

test('Einrichten: Schlüssel eintragen, Daten kommen aus der Zentrale, Gesundheit bleibt ungelesen', async () => {
  const g = new FalschesGitHub({ ...alsDateien(dokumente()), 'dashboard-daten/gym.json': '{"geheim":1}', 'schule.md': 'x' });
  const s = await seite(b, S.url, { zeit: ZEIT, github: g });
  await s.click('.verbinden');
  await s.fill('[name=token]', 'falsch');
  await s.click('[data-token] .knopf.blau');
  await s.waitForSelector('[data-fehler]:not([hidden])');
  await s.fill('[name=token]', 'github_pat_test');
  await s.click('[data-token] .knopf.blau');
  await s.waitForSelector('text=Heute dran');
  await s.waitForFunction(() => /Klausur/.test(document.querySelector('.faecher').textContent));
  assert.ok(!g.gelesen.some(p => p.includes('gym')), 'gym.json wurde gelesen');
  assert.deepEqual(g.schreiben, []);     // Nur lesen darf nichts schreiben
  await fertig(s);
});

test('Hausaufgabe abhaken: in der Zentrale steht es danach, fremde Felder bleiben', async () => {
  const d = dokumente();
  d['dashboard-daten/schule.json'].fremd = { bleibt: true };
  const g = new FalschesGitHub(alsDateien(d)), s = await seite(b, S.url, { zeit: ZEIT, github: g, token: 'github_pat_test', hash: '#fach=mathe' });
  await s.click('.haken');
  await s.clock.runFor(5000);
  await s.waitForTimeout(300);
  const j = g.json('dashboard-daten/schule.json');
  assert.ok(j.hausaufgaben.find(h => h.id === 'h-1').erledigt);
  assert.deepEqual(j.fremd, { bleibt: true });
  assert.deepEqual([...new Set(g.schreiben.map(x => x[1]))], ['dashboard-daten/schule.json']);
  await fertig(s);
});

test('Klausur eintragen und Seiten wechseln, nichts verschiebt sich seitlich', async () => {
  for (const groesse of [[1180, 820], [820, 1180], [1366, 1024], [393, 793]]) {
    const s = await seite(b, S.url, { zeit: ZEIT, dokumente: dokumente(), groesse });
    await s.click('.fach >> nth=1');
    await s.waitForSelector('.fachseite');
    await s.click('[data-akt=klausurNeu]');
    await s.fill('[name=datum]', '2027-03-20');
    await s.click('.fertigknopf');
    await s.waitForSelector('text=in 10 T.');
    const breite = await s.evaluate(() => [document.querySelector('#app').scrollWidth, innerWidth]);
    assert.ok(breite[0] <= breite[1], groesse + ' läuft seitlich über');
    await s.click('[data-akt=zurueck]');
    await s.waitForSelector('.start');
    const klein = await s.evaluate(() => [...document.querySelectorAll('.start button')].filter(b => { const r = b.getBoundingClientRect(), a = getComputedStyle(b, '::after'); return r.height + (a.content !== 'none' ? -2 * parseFloat(a.top) || 0 : 0) < 43; }).map(b => b.textContent.trim().slice(0, 30)));
    assert.deepEqual(klein, []);
    await fertig(s);
  }
});

test('Link vom Dashboard: Daten sind noch nicht da, danach öffnet sich die richtige Stelle', async () => {
  const g = new FalschesGitHub(alsDateien(dokumente())), s = await seite(b, S.url, { zeit: ZEIT, github: g, token: 'github_pat_test', hash: '#fach=physik' });
  await s.waitForSelector('text=Arbeit vorbereiten');
  await fertig(s);
});

test('Startet offline aus dem Cache', async () => {
  const s = await seite(b, S.url, { sw: true });
  await s.evaluate(() => navigator.serviceWorker.ready);
  await s.waitForTimeout(500);
  await s.context().setOffline(true);
  await s.reload();
  await s.waitForSelector('.start');
  await fertig(s);
});

// Mehrere Tests gleichzeitig, jeder mit eigenem Browser-Kontext
describe('App', { concurrency: 4 }, () => { for (const [n, f] of liste) einzeln(n, f); });
