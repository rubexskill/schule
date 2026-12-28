// node --test tests/rundgang.test.mjs   Alle Seiten in allen Größen: nichts läuft über, Knöpfe groß genug, nichts überdeckt sich
import { test as einzeln, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { mitMikro, server, seite, FalschesGemini, FalschesLive } from './hilfen.mjs';
import { dokumente, ZEIT } from './platzhalter.mjs';
let b, S;
before(async () => { b = await mitMikro(); S = await server(); });
after(async () => { await b.close(); S.zu(); });
const GROESSEN = { 'iPad quer': [1180, 820], 'iPad hoch': [820, 1180], 'iPad mini': [744, 1133], 'iPad geteilt': [590, 820], iPhone: [393, 793], 'iPhone klein': [375, 667], 'iPhone quer': [852, 393] };
const LANG = 'Untersuchung ganzrationaler Funktionenscharen';
function daten() {
  const d = dokumente(), g = '2027-03-01T08:00:00.000Z';
  d['dashboard-daten/schule.json'].klausuren[0].themen = ['Beispielthema A', LANG];
  d['schule-daten/physik/index.json'].eintraege.push({ id: 'e-9', titel: LANG + ' mit Lösungen', art: 'hinweis', datum: '2027-03-05', inhalt: 'x', themen: [LANG], dateien: [], geaendert: g });
  d['schule-daten/englisch/vokabeln.json'] = { listen: [{ id: 'l', titel: LANG, datum: '2027-03-08', klausur: 'k-2', test: '2027-03-19', geaendert: g }], vokabeln: [['environmental responsibility', 'Verantwortung für die Umwelt'], ['rare', 'selten']].map(([en, de], i) => ({ id: 'v' + i, en, de, liste: 'l', geaendert: g })) };
  return d;
}
/** Findet in der Seite: seitlichen Überlauf, zu kleine Knöpfe, Text, der aus seinem Knopf ragt. */
const pruefe = wurzel => {
  const W = document.querySelector(wurzel), aus = [], sicht = e => { const r = e.getBoundingClientRect(); return r.width && r.height && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[inert],[hidden]'); };
  if (document.documentElement.scrollWidth > innerWidth || document.querySelector('#app').scrollWidth > innerWidth) aus.push('Seite läuft seitlich über');
  for (const e of W.querySelectorAll('button,input,select')) {
    if (!sicht(e)) continue;
    const r = e.getBoundingClientRect(), n = getComputedStyle(e, '::after'), v = getComputedStyle(e, '::before'), dazu = p => (p.content !== 'none' && p.position === 'absolute' ? -(parseFloat(p.top) || 0) - (parseFloat(p.bottom) || 0) : 0), h = r.height + Math.max(0, dazu(n), dazu(v)), name = (e.getAttribute('aria-label') || e.textContent || e.name).trim().slice(0, 30);
    if (h < 43 && !e.closest('label')) aus.push(`zu niedrig (${Math.round(h)}): ${name}`);
    const t = document.createRange(); t.selectNodeContents(e);
    if (e.tagName === 'BUTTON' && getComputedStyle(e).overflow !== 'hidden' && [...t.getClientRects()].some(x => x.width && (x.right > r.right + 2 || x.left < r.left - 2))) aus.push(`ragt heraus: ${name}`);
    if ((r.left < -1 || r.right > innerWidth + 1) && !e.closest('.seitenwahl,.auswahl')) aus.push(`außerhalb: ${name}`);
  }
  return aus;
};
const ORTE = [['', '.start'], ['#fach=physik', '.fachseite'], ['#fach=physik&ordner', '.ordnerseite'], ['#klausur=k-1', '.vthema'], ['#fach=mathe&test', '.grosse.zwei'], ['#fach=englisch&vokabeln', '.los']];
/** Ein gemaltes Beispielbild als Blatt im Ordner */
const blattDazu = s => s.evaluate(async () => {
  const [S, D] = await Promise.all([import('./js/speicher.js'), import('./js/dateien.js')]), c = Object.assign(document.createElement('canvas'), { width: 800, height: 1130 }), pfad = 'schule-daten/physik/dateien/bild-1.png';
  c.getContext('2d').fillRect(80, 80, 400, 30);
  await D.legeAb(pfad, await new Promise(ok => c.toBlob(ok)));
  S.speichere('schule-daten/physik/index.json', 'eintraege', { id: 'bild', titel: 'Beispielblatt mit langem Namen', art: 'arbeitsblatt', datum: '2027-03-05', inhalt: 'x', themen: ['x'], dateien: [pfad] });
});
const liste = [];
for (const [name, groesse] of Object.entries(GROESSEN)) liste.push([name, async () => {
  const live = new FalschesLive(), k = new FalschesGemini(); k.beimVerbinden = ws => live.verbinde(ws);
  const s = await seite(b, S.url, { groesse, dokumente: daten(), gemini: k, schluessel: 'k'.repeat(30), rand: { top: 24, bottom: 20, left: 0, right: 0 } }), fehler = [];
  const schau = async (ort, wurzel = '#app') => { await s.waitForTimeout(380); await s.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {}))), new Promise(ok => setTimeout(ok, 1500))])); for (const f of await s.evaluate(pruefe, wurzel)) fehler.push(`${ort}: ${f}`); };
  await s.clock?.setFixedTime?.(new Date(ZEIT)).catch(() => {});
  for (const [hash, da] of ORTE) { await s.evaluate(h => { location.hash = h || '#'; }, hash); await s.waitForSelector(da); await schau(hash || 'Start'); }
  await s.click('[data-akt=abfrage]'); await s.click('[data-a=sprechen]'); await schau('Abfrage', '.blatt');
  await s.click('.blatt [data-zu]'); await s.waitForTimeout(350);
  await s.click('[data-akt=vokListe]'); await schau('Liste', '.blatt'); await s.click('.blatt [data-zu]'); await s.waitForTimeout(350);
  await s.evaluate(() => { location.hash = '#klausur=k-1'; }); await s.waitForSelector('.vthema');
  await s.click('[data-akt=lernplanZeigen]'); await schau('Lernplan', '.blatt'); await s.click('.blatt [data-zu]'); await s.waitForTimeout(350);
  await s.click('[data-akt=themenAendern]'); await schau('Themen', '.blatt'); await s.click('.blatt [data-zu]'); await s.waitForTimeout(350);
  // Themenliste neben dem Original
  await blattDazu(s);
  await s.evaluate(() => { import('./js/themenliste.js').then(m => m.themenBlatt({ fach: 'physik', start: [{ bereich: 'Beispielbereich', titel: 'Untersuchung ganzrationaler Funktionenscharen', umfasst: 'Beispiel und noch ein Beispiel', quellen: [{ id: 'bild', seite: 1, stelle: '' }] }, { titel: 'Zwei', quellen: [] }], vielleicht: ['Drei'], blatt: { id: 'bild', seiten: [1] }, hinweis: ['Hinweis'], sichere() {} })); });
  await s.waitForSelector('.vergleich .themazeile'); await schau('Themenliste', '.blatt'); await s.click('.blatt [data-zu]'); await s.waitForTimeout(350);
  await s.click('[data-akt=einstellungen]'); await schau('Einstellungen', '.blatt'); await s.click('.blatt [data-zu]'); await s.waitForTimeout(350);
  // Whiteboard mit laufender Stunde und offener Seitenleiste
  await s.click('.vkopf ~ .los'); await s.waitForSelector('[data-z=hoert]');
  const enge = async was => {
    await schau(was, '#tafel');
    const l = await s.evaluate(() => { const r = ['.leisteknopf', '.werkzeuge', '.stunde'].map(q => [q, document.querySelector('#tafel ' + q)]).filter(x => getComputedStyle(x[1]).visibility !== 'hidden').map(([q, e]) => [q, e.getBoundingClientRect()]), a = []; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const [x, y] = [r[i][1], r[j][1]]; if (x.left < y.right - 1 && y.left < x.right - 1 && x.top < y.bottom - 1 && y.top < x.bottom - 1) a.push(`${r[i][0]} überdeckt ${r[j][0]}`); } if (r.some(x => x[1].top < 44)) a.push('Bedienung im oberen Rand'); return a; });
    for (const f of l) fehler.push(`${was}: ${f}`);
  };
  await enge('Whiteboard');
  // Blatt aus dem Ordner daneben oder darüber
  await blattDazu(s);
  await s.evaluate(() => Promise.all([import('./js/tafel.js'), import('./js/speicher.js')]).then(([{ T }, S]) => T.quelle.zeige(S.finde('schule-daten/physik/index.json', 'eintraege', 'bild'), 1, '')));
  await s.waitForSelector('.quelle img'); await s.waitForTimeout(500); await enge('Whiteboard mit Quelle');
  const frei = await s.evaluate(() => { const q = document.querySelector('.quelle').getBoundingClientRect(), oben = document.querySelector('.quelle').classList.contains('oben'); return oben ? (innerHeight - q.bottom) / innerHeight : (innerWidth - q.right) / innerWidth; });
  if (frei < .4) fehler.push('Quelle lässt zu wenig Platz: ' + frei);
  await s.click('[data-quellezu]'); await s.waitForSelector('.quelle', { state: 'detached' }); await s.waitForTimeout(450);
  await s.click('[data-t=leiste]'); await enge('Whiteboard mit Seitenleiste');
  assert.deepEqual([...new Set(fehler)], []);
  assert.deepEqual(s.fehler, []);
  await s.context().close();
}]);
describe('Rundgang', { concurrency: 4 }, () => { for (const [n, f] of liste) einzeln(n, { timeout: 60e3 }, f); });
