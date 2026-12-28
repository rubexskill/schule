// node --test tests/loeschen.test.mjs   Stunden, Übungsrunden und Versuche löschen. Alle Inhalte erfunden.
// Mit TESTBROWSER=webkit läuft alles in WebKit.
import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, webkit, server, seite, bis, FalschesGitHub, FalschesGemini, FalschesLive, GERAETE } from './hilfen.mjs';
import { dokumente, alsDateien } from './platzhalter.mjs';

const WEBKIT = process.env.TESTBROWSER === 'webkit', IPAD = { ...GERAETE['iPad 11 quer'], app: true };
const P = 'schule-daten/physik/index.json', K = 'schule-daten/physik/probeklausuren.json', T = id => `schule-daten/physik/tafeln/${id}.json`;
const g = '2027-03-01T08:00:00.000Z', KEY = 'k'.repeat(30);
let b, S;
before(async () => { b = WEBKIT ? await webkit.launch() : await chromium.launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'] }); S = await server(); });
after(async () => { await b.close(); S.zu(); });
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };

/** Drei Runden zur Arbeit k-1; die erste und zweite sind bewertet und haben Aufgaben in den Pool gelegt. */
function daten() {
  const d = dokumente(), tafel = (id, titel, tag) => ({ id, titel, anzahl: 1, klausur: 'k-1', geaendert: `2027-03-0${tag}T10:00:00.000Z` });
  d['dashboard-daten/schule.json'].klausuren.find(k => k.id === 'k-1').lernstand = 90;
  d[P].tafeln = [tafel('t-a', 'Runde Alpha', 4), tafel('t-b', 'Runde Beta', 3), tafel('t-c', 'Runde Gamma', 2)];
  d[P].vorbereitungen = [{ id: 'k-1', basisLern: 35, themen: [{ id: 'th1', titel: 'Beispielthema A', stand: 87, basis: 30, geuebt: g }, { id: 'th2', titel: 'Beispielthema B', stand: null }], geaendert: g }];
  d[P].stunden = [
    { id: 's-a', tafel: 't-a', klausur: 'k-1', zeit: '2027-03-04T10:00:00.000Z', bewertung: [{ id: 'th1', stand: 100 }], pool: ['schule-p1'], geaendert: g },
    { id: 's-b', tafel: 't-b', klausur: 'k-1', zeit: '2027-03-03T10:00:00.000Z', bewertung: [{ id: 'th1', stand: 90 }], pool: ['schule-p2'], geaendert: g },
  ];
  const auf = (id, titel) => ({ id, fach: 'Physik', titel, minuten: 20, klausur: 'k-1', folge: 1, erledigt: null, geaendert: g });
  d['dashboard-daten/lernpool.json'] = { aufgaben: [auf('schule-p1', 'Aufgabe aus Alpha'), auf('schule-p2', 'Aufgabe aus Beta')] };
  for (const id of ['t-a', 't-b', 't-c']) d[T(id)] = { seiten: [{ id: 'p-' + id, nr: 1, papier: 'kariert', grund: 'hell', striche: [{ id: 'z-' + id, w: 'stift', farbe: 'tinte', b: 4.5, p: [100, 100, .5, 200, 200, .5] }], lehrer: [] }] };
  return d;
}
const auf = async (hash, { github = new FalschesGitHub(alsDateien(daten())), ...mehr } = {}) => [await seite(b, S.url, { ...IPAD, github, token: 'github_pat_test', hash, ...mehr }), github];
const dok = (s, p) => s.evaluate(p => import('./js/speicher.js').then(m => m.hole(p)), p);
const titel = s => s.locator('[data-karte=tafeln] .ztext b').allTextContents();
const da = (s, ...n) => bis(s, n => JSON.stringify([...document.querySelectorAll('[data-karte=tafeln] .ztext b')].map(x => x.textContent)) === JSON.stringify(n), n);
const abgleich = s => s.evaluate(() => import('./js/sync.js').then(m => m.gleicheAlles()));
const lernstand = s => dok(s, 'dashboard-daten/schule.json').then(d => d.klausuren.find(k => k.id === 'k-1').lernstand);
const stand = s => dok(s, P).then(d => d.vorbereitungen[0].themen[0].stand);
/** Nach dem „Rückgängig“-Fenster ist wirklich gelöscht */
const endgueltig = s => s.waitForTimeout(6900);

test('„…“ → Löschen: Rückgängig holt zurück; danach ist alles weg, neu gerechnet und kommt nicht wieder', async () => {
  const [s, gh] = await auf('#fach=physik');
  await da(s, 'Runde Alpha', 'Runde Beta', 'Runde Gamma');
  const alt = structuredClone(gh.dateien);
  const weg = async () => { await s.click('.rundenmehr[data-key="t:t-a"]'); await s.click('text=Löschen >> nth=-1'); await da(s, 'Runde Beta', 'Runde Gamma'); };
  await weg();
  await s.click('#meldung button');
  await da(s, 'Runde Alpha', 'Runde Beta', 'Runde Gamma');
  assert.equal(await stand(s), 87);
  await weg();
  await endgueltig(s);
  const o = await dok(s, P);
  assert.deepEqual(o.tafeln.map(x => x.id), ['t-b', 't-c']);
  assert.deepEqual(o.stunden.map(x => x.id), ['s-b']);
  assert.equal(await stand(s), 70);                       // 30 → nur noch die Runde mit 90
  assert.equal(await lernstand(s), 53);                   // Schnitt aus 70 und dem alten 35
  assert.deepEqual((await dok(s, 'dashboard-daten/lernpool.json')).aufgaben.map(a => a.id), ['schule-p2']);
  assert.deepEqual((await dok(s, T('t-a'))).seiten, []);
  await abgleich(s);
  assert.deepEqual(gh.json(P).tafeln.map(x => x.id), ['t-b', 't-c']);
  assert.ok(gh.json(P).geloescht.some(x => x.id === 't-a'));
  // Ein anderes Gerät schreibt den alten Stand zurück (samt Vermerk, wie beim Mischen üblich): nichts taucht auf
  const zurueck = JSON.parse(alt[P]); zurueck.geloescht = gh.json(P).geloescht;
  gh.dateien[P] = JSON.stringify(zurueck);
  await abgleich(s);
  assert.deepEqual((await dok(s, P)).tafeln.map(x => x.id), ['t-b', 't-c']);
  assert.deepEqual(s.fehler, []);
  await s.reload();
  await da(s, 'Runde Beta', 'Runde Gamma');
  s.fehler = s.fehler.filter(f => !/access control checks/.test(f));   // WebKit meldet die beim Neuladen abgeschnittene Abfrage
  await fertig(s);
});

test('Nach links wischen zeigt „Löschen“; Antippen der Zeile öffnet weiter das Whiteboard', async () => {
  const [s] = await auf('#fach=physik');
  await da(s, 'Runde Alpha', 'Runde Beta', 'Runde Gamma');
  const r = await s.locator('.wisch[data-key="t:t-b"] .zeile').boundingBox(), y = r.y + r.height / 2;
  if (WEBKIT) {
    await s.mouse.move(r.x + r.width - 20, y); await s.mouse.down(); await s.mouse.move(r.x + r.width - 170, y, { steps: 8 }); await s.mouse.up();
  } else {                                                  // echte Berührung: prüft auch, dass Safari/Chrome das Wischen nicht als Rollen nimmt
    const c = await s.context().newCDPSession(s), t = (type, x) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    await t('touchStart', r.x + r.width - 20); for (let i = 1; i <= 8; i++) await t('touchMove', r.x + r.width - 20 - i * 20); await t('touchEnd');
  }
  await s.waitForSelector('.wisch.offen[data-key="t:t-b"]');
  await s.waitForTimeout(400);
  await s.screenshot({ path: `${process.env.BILDER ?? '/tmp'}/wischen-${WEBKIT ? 'webkit' : 'chromium'}.png` });
  assert.ok(!(await s.url()).includes('tafel='), 'Wischen öffnet nichts');
  await s.click('.wisch[data-key="t:t-b"] .wischweg');
  await da(s, 'Runde Alpha', 'Runde Gamma');
  await s.click('.wisch[data-key="t:t-a"] .zeile');
  await bis(s, () => location.hash.includes('tafel=t-a'));
  await fertig(s);
});

test('Mehrere auf einmal, auch in der Vorbereitung; Wechsel aus der App löscht sofort', async () => {
  const [s] = await auf('#fach=physik&arbeit=k-1');
  const K1 = '[data-karte=uebungen]';
  await s.click(`${K1} [data-akt=rundenWahl]`);
  await s.click(`${K1} .waehlbar[data-key="t:t-a"]`);
  await s.click(`${K1} .waehlbar[data-key="t:t-b"]`);
  await s.locator(`${K1} [data-akt=rundenWeg]`).scrollIntoViewIfNeeded();
  await s.screenshot({ path: `${process.env.BILDER ?? '/tmp'}/auswahl-${WEBKIT ? 'webkit' : 'chromium'}.png` });
  assert.equal(await s.textContent(`${K1} [data-akt=rundenWeg]`), '2 löschen');
  await s.click(`${K1} [data-akt=rundenWeg]`);
  await bis(s, () => document.querySelectorAll('[data-karte=uebungen] .wisch').length === 1);
  await s.evaluate(() => dispatchEvent(new Event('pagehide')));
  await bis(s, () => import('./js/speicher.js').then(m => m.hole('schule-daten/physik/index.json').tafeln.length === 1));
  assert.equal(await stand(s), 30);                       // wie vor allen Runden
  assert.equal(await lernstand(s), 35);
  assert.deepEqual((await dok(s, 'dashboard-daten/lernpool.json')).aufgaben, []);
  await fertig(s);
});

test('Stand zurücksetzen für Stunden von früher', async () => {
  const d = daten(); d[P].stunden = []; delete d[P].vorbereitungen[0].themen[0].basis;
  const [s] = await auf('#fach=physik&arbeit=k-1', { github: new FalschesGitHub(alsDateien(d)) });
  await s.click('[data-akt=themaMenue][data-thema="Beispielthema A"]');
  await s.click('text=Stand zurücksetzen');
  await bis(s, () => import('./js/speicher.js').then(m => m.hole('schule-daten/physik/index.json').vorbereitungen[0].themen[0].stand === null));
  await s.click('#meldung button');
  assert.equal(await stand(s), 87);
  await fertig(s);
});

test('Probeklausur-Versuche löschen, auch einen abgebrochenen; die Korrektur zählt dann nicht mehr', async () => {
  const d = daten();
  d[P].eintraege = [{ id: 'b1', titel: 'Sammlung', art: 'arbeitsblatt', datum: '2027-03-05', inhalt: 'x', themen: [], dateien: [], seiten: 1, umfang: [1], fassung: 9, proben: [{ titel: 'Probeklausur Segelkunde', seiten: [1], loesung: [] }], probeGesucht: 1 }];
  const auf1 = { nr: '1', titel: 'Knoten', text: 'Nenne einen Knoten.', punkte: 4, seite: 1, thema: 'Beispielthema A', passt: 'ja', loesung: 'Palstek' };
  const v = (id, mehr) => ({ id, klausur: 'b1-1', vorbereitung: 'k-1', tafel: 'pk-' + id, minuten: 30, start: '2027-03-05T10:00:00.000Z', aufgaben: [], geaendert: g, ...mehr });
  d[K] = { klausuren: [{ id: 'b1-1', quelle: { id: 'b1', seiten: [1] }, titel: 'Probeklausur Segelkunde', zeit: 30, aufgaben: [auf1], geaendert: g }], wahl: [],
    versuche: [v('v1', { stand: 'korrigiert', uebernommen: true, gebraucht: 600, ergebnis: { kurz: 'x', punkte: 4, von: 4, aufgaben: [] } }), v('v2', { stand: 'laeuft', gebraucht: 0 })] };
  d[P].tafeln.push({ id: 'pk-v1', titel: 'Probeklausur Segelkunde', anzahl: 1, klausur: 'k-1', geaendert: g });
  d[P].stunden.push({ id: 'probe-v1', versuch: 'v1', tafel: 'pk-v1', klausur: 'k-1', zeit: '2027-03-05T11:00:00.000Z', bewertung: [{ id: 'th1', stand: 100 }], geaendert: g });
  const [s, gh] = await auf('#fach=physik&probe=b1-1&k=k-1', { github: new FalschesGitHub(alsDateien(d)) });
  await s.waitForSelector('[data-karte=versuche] .wisch');
  assert.match(await s.textContent('[data-akt=probeFort]'), /Weiterschreiben/);
  await s.click('[data-karte=versuche] [data-akt=rundenWahl]');
  await s.click('[data-karte=versuche] [data-akt=rundenAlle]');
  await s.click('[data-karte=versuche] [data-akt=rundenWeg]');
  await s.waitForSelector('[data-akt=probeSchreiben]');
  await s.evaluate(() => dispatchEvent(new Event('pagehide')));
  await bis(s, () => import('./js/speicher.js').then(m => !m.hole('schule-daten/physik/probeklausuren.json').versuche.length));
  assert.equal(await stand(s), 90);                       // ohne die Probeklausur: von 30 über Beta (90) und Alpha (100)
  assert.ok(!(await dok(s, P)).tafeln.some(x => x.id === 'pk-v1'));
  await abgleich(s);
  assert.deepEqual(gh.json(K).versuche, []);
  await fertig(s);
});

async function stunde(alt) {
  const live = new FalschesLive(), k = new FalschesGemini(() => ({ kurz: 'Lief.', themen: [{ titel: 'Beispielthema A', stand: 80 }], aufgaben: [] }));
  k.beimVerbinden = ws => live.verbinde(ws);
  const gh = new FalschesGitHub(alsDateien(dokumente()));
  const s = await seite(b, S.url, { ...IPAD, gemini: k, schluessel: KEY, github: gh, token: 'github_pat_test', dokumente: dokumente(), rechte: ['microphone'], hash: '#fach=physik&tafel=neu1&k=k-1&thema=Beispielthema A' });
  await s.click('.lehrerknopf');
  await s.waitForSelector('[data-z=hoert]');
  live.werkzeug('zeige_text', { titel: 'Merke', text: 'Ein Satz.' });
  live.hoere('Ich habe das gerechnet.'); live.sprich('Gut.'); live.hoere('Dann bin ich fertig.');
  await s.waitForSelector('.lehrerebene [data-id]');
  await s.waitForTimeout(900);
  if (alt) await s.evaluate(() => import('./js/tafel.js').then(({ T }) => { T.stunde.start -= 70e3; }));
  await s.click('[data-l=ende]');
  return [s, k, gh];
}
const sitzungen = s => s.evaluate(() => import('./js/speicher.js').then(m => m.lager('sitzungen').namen()));

test('Gleich am Anfang abgebrochen (unter 1 Minute): nichts wird gespeichert', async () => {
  const [s, k, gh] = await stunde(false);
  await s.waitForSelector('.lehrerknopf');
  await s.waitForTimeout(900);
  assert.equal(await s.locator('.themastand').count(), 0);
  assert.deepEqual(await sitzungen(s), []);
  await s.evaluate(() => { location.hash = 'fach=physik'; });
  await s.waitForSelector('.fachseite');
  await s.waitForTimeout(900);
  await abgleich(s);
  assert.deepEqual((await dok(s, P)).tafeln, []);
  assert.ok(!gh.dateien[T('neu1')], 'auch das Whiteboard nicht');
  assert.equal(k.anfragen.length, 0, 'keine Auswertung, keine Anfrage');
  await fertig(s);
});

test('Nach einer Minute wird gespeichert und steht in der Liste', async () => {
  const [s] = await stunde(true);
  await s.waitForSelector('.themastand');
  await s.click('.blatt [data-ok]');
  await bis(s, () => import('./js/speicher.js').then(m => (m.hole('schule-daten/physik/index.json').stunden ?? []).length === 1));
  const o = await dok(s, P);
  assert.equal(o.stunden[0].tafel, 'neu1');
  assert.deepEqual(o.tafeln.map(x => x.id), ['neu1']);
  await fertig(s);
});
