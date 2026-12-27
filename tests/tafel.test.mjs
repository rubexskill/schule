// node --test tests/tafel.test.mjs   Whiteboard: Stift, Finger, Radierer, Lasso, Speichern, Tempo
import { test as einzeln, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, server, seite, FalschesGitHub, zeiger } from './hilfen.mjs';
import { dokumente, alsDateien } from './platzhalter.mjs';
let b, S;
before(async () => { b = await chromium.launch(); S = await server(); });
after(async () => { await b.close(); S.zu(); });
const liste = [], test = (name, f) => liste.push([name, f]);
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };
const auf = async (o = {}) => { const s = await seite(b, S.url, { dokumente: dokumente(), hash: '#fach=mathe&tafel=t1', ...o }); await s.waitForSelector('.werkzeuge button'); await s.waitForTimeout(350); return [s, await zeiger(s)]; };
const T = (s, f) => s.evaluate(`import('./js/tafel.js').then(m => { const T = m.T, brett = T.brett; return (${f})(T, brett); })`);
const striche = s => T(s, '(T, b) => b.seiten.map(x => x.striche.length)');
const welle = (x, y, n = 40, d = 6) => Array.from({ length: n }, (_, i) => [x + i * d, y + 25 * Math.sin(i / 4), .2 + .5 * i / n]);

test('Stift zeichnet, Finger schiebt, Handballen stört nicht', async () => {
  const [s, z] = await auf();
  await z.stift(welle(200, 200));
  assert.deepEqual(await striche(s), [1]);
  const v0 = await T(s, '(T, b) => b.ansicht.y');
  await z.finger([[600, 600], [600, 560], [600, 480], [600, 400]]);
  await s.waitForTimeout(2000);
  assert.ok(await T(s, '(T, b) => b.ansicht.y') < v0 - 150, 'Finger schiebt nicht');
  assert.deepEqual(await striche(s), [1]);
  // Ballen liegt auf, während der Stift schreibt: Ansicht bleibt, Strich entsteht
  const v1 = await T(s, '(T, b) => b.ansicht.y');
  await z.tippe('touchStart', [[900, 700]]);
  await z.stift(welle(300, 300));
  await z.tippe('touchMove', [[900, 640]]);
  await z.tippe('touchEnd', []);
  assert.equal(await T(s, '(T, b) => b.ansicht.y'), v1);
  assert.deepEqual(await striche(s), [2]);
  // Druck wird Breite
  const d = await s.evaluate(async () => { const m = await import('./js/tafel.js'), q = await import('./js/strich.js'), P = q.form(m.T.brett.seiten[0].striche[0]).P; return [P[2], P.at(-1)]; });
  assert.ok(d[1] > d[0] + .2, 'Druck fehlt: ' + d);
  await fertig(s);
});

test('Zwei Finger zoomen, danach ist es scharf; kurzes Tippen mit zwei Fingern macht rückgängig, mit drei wiederholt', async () => {
  const [s, z] = await auf();
  await z.stift(welle(400, 300));
  await s.waitForTimeout(250);
  await z.tippe('touchStart', [[500, 400], [600, 400]]);
  for (let i = 1; i <= 10; i++) await z.tippe('touchMove', [[500 - i * 10, 400], [600 + i * 10, 400]]);
  await z.tippe('touchEnd', []);
  await s.waitForTimeout(700);
  const a = await T(s, '(T, b) => b.ansicht.s / b.ansicht.basis');
  assert.ok(a > 2.5 && a < 3.5, 'Zoom ' + a);
  assert.equal(await s.evaluate(() => document.querySelector('.scharf').hidden), false);
  await z.tippe('touchStart', [[500, 400], [600, 400]]); await z.tippe('touchEnd', []);
  await s.waitForTimeout(500);
  assert.deepEqual(await striche(s), [0]);
  await z.tippe('touchStart', [[500, 400], [600, 400], [700, 400]]); await z.tippe('touchEnd', []);
  await s.waitForTimeout(500);
  assert.deepEqual(await striche(s), [1]);
  await fertig(s);
});

test('Radierer genau und ganzer Strich, Lasso verschiebt, färbt und löscht', async () => {
  const [s, z] = await auf();
  await z.stift(Array.from({ length: 50 }, (_, i) => [200 + i * 8, 300, .5]));
  await s.click('[data-wert=radierer]');
  await z.stift([[400, 260, .5], [400, 300, .5], [400, 340, .5]]);
  assert.deepEqual(await striche(s), [2], 'nicht zerteilt');
  await s.click('[data-t=zurueck]');
  assert.deepEqual(await striche(s), [1]);
  await s.click('[data-wert=radierer]'); await s.click('[data-t=genau]:not([data-wert])');
  await z.stift([[400, 260, .5], [400, 340, .5]]);
  assert.deepEqual(await striche(s), [0]);
  await s.click('[data-t=zurueck]');
  await s.click('[data-wert=lasso]');
  await z.stift([[180, 260, .5], [640, 260, .5], [640, 340, .5], [180, 340, .5], [180, 262, .5]]);
  await s.waitForSelector('.wahlleiste:not([hidden])');
  const x0 = await T(s, '(T, b) => b.auswahl.rahmen[0]');
  await z.stift([[400, 300, .5], [420, 330, .5], [500, 400, .5]]);
  const x1 = await T(s, '(T, b) => b.auswahl.rahmen[0]');
  assert.ok(Math.abs((x1 - x0) * 1.18 - 100) < 3, 'verschoben um ' + (x1 - x0));
  await s.click('.wahlleiste [data-wert=rot]');
  assert.equal(await T(s, '(T, b) => b.seiten[0].striche[0].f'), 'rot');
  await s.click('[data-t=loeschen]');
  assert.deepEqual(await striche(s), [0]);
  await fertig(s);
});

test('Stillhalten macht den Strich gerade', async () => {
  const [s, z] = await auf();
  await z.stift(Array.from({ length: 40 }, (_, i) => [200 + i * 8, 300 + 6 * Math.sin(i / 3), .5]), 700);
  assert.equal(await s.evaluate(async () => { const m = await import('./js/tafel.js'), q = await import('./js/strich.js'); return q.form(m.T.brett.seiten[0].striche[0]).P.length; }), 6);
  await fertig(s);
});

test('Bleibt gespeichert, kommt in die Zentrale, zwei Geräte überschreiben sich nicht', async () => {
  const g = new FalschesGitHub(alsDateien(dokumente())), opt = { github: g, token: 'github_pat_test', dokumente: {}, hash: '#hausaufgabe=h-1' };
  const s = await seite(b, S.url, opt);
  await s.waitForSelector('.werkzeuge button');
  await s.waitForTimeout(400);
  let z = await zeiger(s);
  await z.stift(welle(200, 300));
  await s.waitForTimeout(800);
  await s.reload(); await s.waitForSelector('.werkzeuge button'); await s.waitForTimeout(500);
  assert.deepEqual(await striche(s), [1]);
  await s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
  const pfad = Object.keys(g.dateien).find(p => p.includes('/tafeln/'));
  assert.equal(pfad, 'schule-daten/mathe/tafeln/ha-h-1.json');
  assert.equal(g.json('schule-daten/mathe/index.json').tafeln[0].hausaufgabe, 'h-1');
  // Zweites Gerät öffnet dieselbe Aufgabe und schreibt dazu, während auch hier weitergeschrieben wird
  const s2 = await seite(b, S.url, opt);
  await s2.waitForFunction(() => import('./js/tafel.js').then(m => m.T?.brett.seiten[0]?.striche.length === 1));
  await (await zeiger(s2)).stift(welle(500, 400));
  await z.stift(welle(200, 500));
  await s2.waitForTimeout(800); await s.waitForTimeout(800);
  await s2.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
  await s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
  assert.equal(g.json(pfad).seiten[0].striche.length, 3);
  assert.deepEqual(await striche(s), [3]);
  await fertig(s); await fertig(s2);
});

test('Seitenleiste schiebt das Whiteboard zur Seite, alle Größen ohne Überlauf, Knöpfe groß genug', async () => {
  for (const groesse of [[1180, 820], [820, 1180], [1366, 1024], [393, 793]]) {
    const [s] = await auf({ groesse, rand: { top: 24, bottom: 20, left: 0, right: 0 } });
    const klein = await s.evaluate(() => [...document.querySelectorAll('#tafel button')].filter(b => b.offsetParent && !b.closest('.seitenleiste') && b.offsetHeight < 43).map(b => b.ariaLabel));
    assert.deepEqual(klein, []);
    const drin = await s.evaluate(() => [...document.querySelectorAll('.schwebt:not([hidden])')].every(e => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight - 20 && r.top > 40; }));
    assert.ok(drin, groesse + ' Leiste ragt hinaus');
    await s.click('[data-t=leiste]');
    await s.waitForTimeout(700);
    if (groesse[0] > 700) assert.ok(await T(s, '(T, b) => Math.abs(b.ansicht.x - document.querySelector(".seitenleiste").offsetWidth) < 1'));
    await s.click('.sliste [data-weg="fach=mathe"]');
    await s.waitForSelector('.fachseite');
    await fertig(s);
  }
});

test('Volle Seite, gedrosselter Prozessor: Schreiben und Schieben bleiben flüssig', async () => {
  const [s, z] = await auf({ dichte: 2 });
  await s.evaluate(async () => {
    const { T } = await import('./js/tafel.js'), { packe } = await import('./js/strich.js');
    const seite = n => ({ ...T.brett.seiten[0], id: 'v' + n, nr: n, striche: Array.from({ length: 900 }, (_, i) => ({ id: `${n}-${i}`, w: 'stift', f: 'tinte', b: 4.5, p: packe(Array.from({ length: 25 }, (_, k) => [40 + (i % 30) * 31 + k, 50 + Math.floor(i / 30) * 44 + 12 * Math.sin(k / 3 + i), .3 + .3 * Math.sin(k / 5)]).flat()) })) });
    T.brett.setze([seite(1), seite(2), seite(3)], { erste: true });
  });
  await s.waitForTimeout(800);
  const cdp = await s.context().newCDPSession(s);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  // Gezählt wird nur die eigene Rechenzeit. Das Malen selbst macht am iPad der Grafikchip, hier im Test der Prozessor.
  const rechenzeit = async f => {
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.start');
    await f();
    const { profile: p } = await cdp.send('Profiler.stop'), n = new Map(p.nodes.map(x => [x.id, x.callFrame.functionName]));
    return p.samples.reduce((m, id, i) => m + (['(program)', '(idle)', '(garbage collector)'].includes(n.get(id)) ? 0 : p.timeDeltas[i]), 0) / 1000;
  };
  const schreiben = await rechenzeit(async () => { await z.stift(welle(200, 300, 80, 4)); await s.waitForTimeout(300); }) / 80;
  const schieben = await rechenzeit(async () => { await z.finger(Array.from({ length: 20 }, (_, i) => [600, 700 - i * 12])); await s.waitForTimeout(400); }) / 20;
  console.log(`eigene Rechenzeit bei 4-fach gedrosseltem Prozessor: ${schreiben.toFixed(1)} ms pro Stiftbewegung, ${schieben.toFixed(1)} ms pro Fingerbewegung`);
  assert.ok(schreiben < 5 && schieben < 14, 'zu langsam');
  await fertig(s);
});

describe('Whiteboard', { concurrency: 3 }, () => { for (const [n, f] of liste) einzeln(n, f); });
