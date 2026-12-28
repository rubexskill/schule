// node --test tests/lernen.test.mjs   Arbeit und Test vorbereiten, Lernplan in den Lern-Pool
import { test as einzeln, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mitMikro, server, seite, FalschesGitHub, FalschesGemini, FalschesLive } from './hilfen.mjs';
import { dokumente, alsDateien, ZEIT } from './platzhalter.mjs';
let b, S;
before(async () => { b = await mitMikro(); S = await server(); });
after(async () => { await b.close(); S.zu(); });
const liste = [], test = (name, f) => liste.push([name, f]);
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };
const K = 'k'.repeat(30), ab = s => s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));

test('Themen aus dem Ordner: abhaken, ändern, ergänzen; stehen danach auch im Dashboard', async () => {
  const d = dokumente(); d['dashboard-daten/schule.json'].klausuren[0].themen = [];
  const g = new FalschesGitHub(alsDateien(d)), k = new FalschesGemini(() => ({ themen: ['Eins', 'Zwei', 'Drei'], ausgelassen: '' }));
  const s = await seite(b, S.url, { github: g, token: 'github_pat_test', gemini: k, schluessel: K, zeit: ZEIT, hash: '#klausur=k-1' });
  await s.click('[data-akt=themenOrdner]');
  await s.waitForSelector('.themazeile');
  const text = JSON.stringify(k.anfragen);
  assert.match(text, /Hefteintrag Zwei/); assert.doesNotMatch(text, /ALTER-STOFF|GEHEIM-NOTIZ|lernstand|github_pat/);
  await s.click('.themazeile [data-weg="1"]');
  await s.fill('.themazeile [data-i="1"]', 'Drei, genauer');
  await s.fill('[data-neu]', 'Vier, Fünf');
  await s.click('.blatt [data-ok]');
  await s.waitForSelector('.vthema');
  await ab(s);
  const kl = g.json('dashboard-daten/schule.json').klausuren.find(x => x.id === 'k-1');
  assert.deepEqual(kl.themen, ['Eins', 'Drei, genauer', 'Vier', 'Fünf']);
  assert.equal(kl.notiz, 'GEHEIM-NOTIZ');
  // Lernplan: eine Aufgabe weg, Minuten ändern, in den Pool; ein zweites Mal kommt nichts doppelt
  await s.click('[data-akt=lernplanZeigen]');
  await s.click('.blatt [data-an="0"]'); await s.click('.blatt [data-min="1"]');
  await s.click('.blatt [data-ok]'); await s.waitForTimeout(400); await ab(s);
  const pool = () => g.json('dashboard-daten/lernpool.json').aufgaben;
  assert.equal(pool().length, 8);
  assert.deepEqual([pool()[0].titel, pool()[0].minuten, pool()[0].fach, pool()[0].klausur, pool()[0].folge], ['Eins: Aufgaben üben', 45, 'Physik', 'k-1', 1]);
  assert.ok(pool().at(-1).wiederholung && /^Wiederholung/.test(pool().at(-1).titel));
  await s.click('[data-akt=lernplanZeigen]'); await s.click('.blatt [data-ok]'); await s.waitForTimeout(400); await ab(s);
  assert.equal(pool().length, 9);      // nur die vorhin weggelassene
  await fertig(s);
});

test('Test ohne Termin: Themen tippen, Stunde startet mit Thema; Termin eintragen nimmt den Stand mit', async () => {
  const live = new FalschesLive(), k = new FalschesGemini(() => ({ kurz: 'Gut.', themen: [{ titel: 'Vektoren', stand: 90 }], aufgaben: [] })); k.beimVerbinden = ws => live.verbinde(ws);
  const s = await seite(b, S.url, { gemini: k, schluessel: K, dokumente: dokumente(), hash: '#fach=mathe&test' });
  await s.click('[data-akt=themenSelbst]');
  await s.fill('[data-neu]', 'Vektoren und Ebenen'); await s.click('.blatt [data-ok]');
  await s.waitForSelector('.vthema');
  assert.equal(await s.locator('.vthema').count(), 2);
  await s.click('.vthema >> nth=0 >> .knopf');
  await s.waitForSelector('[data-z=hoert]');
  const text = live.aufbau[0].systemInstruction.parts[0].text;
  assert.match(text, /Thema jetzt: Vektoren/); assert.match(text, /von Grund auf/);
  live.hoere('Eine Antwort von mir'); live.sprich('Ja.'); live.hoere('Noch eine Antwort');
  await s.waitForTimeout(300);
  await s.evaluate(() => import('./js/tafel.js').then(({ T }) => { T.stunde.start -= 70e3; }));
  await s.click('[data-l=ende]'); await s.waitForSelector('.themastand'); await s.click('.blatt [data-ok]');
  await s.waitForTimeout(400);
  await s.goBack();
  await s.waitForSelector('.vthema >> text=90 %');
  await s.click('[data-akt=terminForm]');
  await s.fill('[name=datum]', '2099-05-05'); await s.click('.blatt [data-fertig]');
  await s.waitForSelector('text=Test in');
  await s.waitForSelector('.vthema >> text=90 %');
  await fertig(s);
});

describe('Vorbereiten', { concurrency: 2 }, () => { for (const [n, f] of liste) einzeln(n, { timeout: 45e3 }, f); });
