// node --test tests/einheit.test.mjs
import { term, graphSvg } from '../js/graph.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.indexedDB = { open() { const r = {}; setTimeout(() => r.onerror?.(), 0); return r; } };
globalThis.location = { hash: '', pathname: '/', search: '' };
globalThis.addEventListener ??= () => {};
const W = path.resolve(import.meta.dirname, '..');
const { fachVon, istVokabelTest } = await import('../js/faecher.js');
const S = await import('../js/speicher.js');
const L = await import('../js/lernen.js');
const V = await import('../js/vokabelplan.js');
const { liesWeg } = await import('../js/weg.js');
console.warn = () => {};

const alleDateien = (d = W) => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (['.git', 'node_modules', 'tests', 'screenshots'].includes(e.name) ? [] : e.isDirectory() ? alleDateien(path.join(d, e.name)) : [path.relative(W, path.join(d, e.name))]));

test('Version steht in version.js und sw.js gleich, und der Service Worker kennt alle Dateien', () => {
  const sw = fs.readFileSync(path.join(W, 'sw.js'), 'utf8'), v = /VERSION = (\d+)/;
  assert.equal(v.exec(sw)[1], v.exec(fs.readFileSync(path.join(W, 'js/version.js'), 'utf8'))[1]);
  const liste = new Function(sw.slice(sw.indexOf('const DATEIEN'), sw.indexOf('self.addEventListener')) + 'return DATEIEN')();
  for (const d of liste) if (d !== './') assert.ok(fs.existsSync(path.join(W, d)), d + ' fehlt');
  for (const d of alleDateien().filter(d => /^(js|css|fonts)\/.*\.(js|css|woff2)$/.test(d))) assert.ok(liste.includes(d), d + ' steht nicht in sw.js');
});

test('Fächer erkennen', () => {
  for (const [t, f] of [['Englisch Vokabeln', 'englisch'], ['Informatik', 'info'], ['Info', 'info'], ['BK', 'kunst'], ['Gk', 'gemeinschaftskunde'], ['Mathematik', 'mathe'], ['Geschichte', 'geschichte'], ['Geografie', 'geografie']]) assert.equal(fachVon(t)?.id, f, t);
  assert.equal(fachVon('Hockey'), undefined);
  assert.ok(istVokabelTest({ fach: 'Englisch Vokabeln', art: 'test' }) && !istVokabelTest({ fach: 'Englisch', art: 'klausur' }));
});

test('Nur Schuldateien sind erlaubt, Gesundheit nie', () => {
  assert.ok(S.erlaubt(S.SCHULE) && S.erlaubt('schule-daten/info/index.json'));
  assert.ok(!S.erlaubt('dashboard-daten/gym.json') && !S.erlaubt('dashboard-daten/gesundheit.json'));
  for (const d of alleDateien().filter(d => d.endsWith('.js'))) assert.doesNotMatch(fs.readFileSync(path.join(W, d), 'utf8'), /gym\.json|gesundheit\.json/, d);
});

test('Lernstand: gleicher Wert wie im Dashboard, und zurückgerechnet', () => {
  const k = { id: 'k', lernstand: 10 }, b = (n, e) => ({ id: 'b' + n, art: 'lernen', klausur: 'k', start: '10:00', ende: '11:00', erledigt: e });
  assert.equal(L.rechneStand(k, [], 0), 10);
  assert.equal(L.rechneStand(k, [b(1, 'x'), b(2, null)], 0), 55);
  for (const [bl, off] of [[[], 0], [[b(1, 'x'), b(2, null)], 0], [[b(1, 'x')], 60]]) {
    const s = L.startFuer(70, k, bl, off);
    assert.ok(Math.abs(L.rechneStand({ ...k, lernstand: s }, bl, off) - 70) <= 1);
  }
});

test('Lern-Pool: nichts doppelt, Reihenfolge läuft weiter', () => {
  const a = L.inDenPool('Physik', [{ titel: 'Felder', minuten: 44 }, { titel: 'Üben', minuten: 30, thema: 'Felder' }], 'k-1');
  assert.deepEqual(a.map(x => [x.minuten, x.folge]), [[45, 1], [30, 2]]);
  assert.equal(a[1].schritte[0].thema, 'Felder');
  assert.deepEqual(L.inDenPool('Physik', [{ titel: 'felder ', minuten: 20 }, { titel: 'Neu', minuten: 20 }], 'k-1').map(x => [x.titel, x.folge]), [['Neu', 3]]);
});

test('Wege: Links vom Dashboard', () => {
  S.speichereAlle(S.SCHULE, 'klausuren', [{ id: 'k 1', fach: 'Info', art: 'klausur', datum: '2027-01-01' }, { id: 'v', fach: 'Englisch Vokabeln', art: 'test', datum: '2027-01-01' }, { id: 't', fach: 'Mathe', art: 'test', datum: '2027-01-01' }]);
  S.speichere(S.SCHULE, 'hausaufgaben', { id: 'h', fach: 'Informatik', aufgabe: 'x' });
  assert.equal(liesWeg('#fach=info').seite, 'fach');
  assert.equal(liesWeg('#klausur=k%201').umleiten, 'fach=info&arbeit=k%201');
  assert.equal(liesWeg('#klausur=v').umleiten, 'fach=englisch&vokabeln');
  assert.equal(liesWeg('#klausur=t').umleiten, 'fach=mathe&test=t');
  assert.deepEqual([liesWeg('#hausaufgabe=h').seite, liesWeg('#hausaufgabe=h').fach], ['tafel', 'info']);
  assert.equal(liesWeg('#klausur=gibtsnicht').fehlt, 'klausur');
  assert.equal(liesWeg('').seite, 'start');
});

test('Vokabeln: Abstände wachsen, Falsches kommt heute noch einmal, vor dem Test alles', () => {
  const heute = '2027-03-10';
  let v = { id: 1, en: 'to run', de: 'laufen, rennen' };
  v = { ...v, ...V.nachAntwort(v, true, { heute }) };
  assert.deepEqual([v.stufe, v.faellig, v.erste], [1, '2027-03-11', heute]);
  v = { ...v, stufe: 4, ...V.nachAntwort({ ...v, stufe: 4 }, true, { heute, test: '2027-03-15' }) };
  assert.equal(v.faellig, '2027-03-14');
  assert.deepEqual([V.nachAntwort(v, false, { heute }).faellig, V.nachAntwort({ stufe: 5 }, false, { heute }).stufe], [heute, 1]);
  assert.equal(V.vergleiche('rennen', v.de), 'richtig');
  assert.equal(V.vergleiche('Run', 'to run'), 'richtig');
  assert.equal(V.vergleiche('enviroment', 'environment'), 'fast');
  assert.equal(V.vergleiche('gehen', v.de), 'falsch');
  assert.equal(V.vergleiche('', v.de), 'falsch');
});

test('Terme: rechnet richtig und nimmt nichts Fremdes an', () => {
  const nah = (t, x, y) => assert.ok(Math.abs(term(t)(x) - y) < 1e-9, `${t} bei ${x}: ${term(t)(x)}`);
  nah('0,5x^2 - 3·x + 1', 4, -3); nah('f(x) = -x^2', 3, -9); nah('2^-x', 2, .25); nah('2^3^2', 0, 512); nah('3(x+1)(x-1)', 2, 9); nah('sin(x)^2+cos(x)^2', .7, 1);
  nah('e^(-0.5x)', 2, Math.exp(-1)); nah('1/3*x³', 3, 9); nah('sqrt(x)/2', 16, 2); nah('sin^2(x)', 1, Math.sin(1) ** 2); nah('10/2/5', 0, 1); nah('√(x)', 9, 3);
  for (const t of ['alert(1)', 'x;y', 'constructor', '(x', '', 'x.y', 'fetch']) assert.throws(() => term(t), t);
  assert.ok(!graphSvg({ funktionen: [{ term: '1/x', name: '<b>f</b>' }] }).includes('<b>'));
  assert.doesNotMatch(graphSvg({ funktionen: [{ term: 'tan(x)' }, { term: 'ln(x)' }] }), /NaN|Infinity/);
});

test('Live-Zähler: Googles Tag beginnt um Mitternacht in Kalifornien', async () => {
  const { googleTag } = await import('../js/zaehler.js'), { tagesende } = await import('../js/gemini.js');
  assert.equal(googleTag(Date.UTC(2026, 11, 28, 7, 59)), '2026-12-27');
  assert.equal(googleTag(Date.UTC(2026, 11, 28, 8, 0)), '2026-12-28');
  assert.equal(googleTag(Date.UTC(2027, 6, 1, 7, 0)), '2027-07-01');       // Sommerzeit
  assert.equal(tagesende(Date.UTC(2026, 11, 28, 7, 30)), Date.UTC(2026, 11, 28, 8, 0));
  assert.equal(tagesende(Date.UTC(2026, 11, 28, 7, 30, 12, 345)), Date.UTC(2026, 11, 28, 8, 0));
});

test('PDF-Text: kaputte Doppelbuchstaben werden repariert, Zeichensalat erkannt, Heiles bleibt', async () => {
  const P = await import('../js/pdftext.js');
  const satz = t => [[t, 'F1', true]], S = [satz('Die Posi(on des Schi>s (auf der Karte)'), satz('Informa(onen zur Produk(on'), satz('Ein Begri> für Sto>e'), satz('Die Kra8 der Reak(on'), satz('Scha8 und Kra8'), satz('Bei https://beispiel.de/a(b bleibt alles')], g = P.lerneSchrift(S);
  assert.equal(P.seitenText(S[0], g), 'Die Position des Schiffs (auf der Karte)');
  assert.equal(P.seitenText(S[1], g), 'Informationen zur Produktion');
  assert.equal(P.seitenText(S[5], g), 'Bei https://beispiel.de/a(b bleibt alles');
  const heil = satz('Es gilt f(x) = 3x und m:n, siehe TeamNr 4'); assert.equal(P.seitenText(heil, P.lerneSchrift([heil])), heil[0][0]);
  assert.ok(P.pruefe('ŽŽƚƐďĂƵ ŝŵ ,ĂĨĞŶ ƵŶĚ ĂŶ ĚĞƌ <ƺƐƚĞ '.repeat(6)).kaputt);
  assert.ok(!P.pruefe('Der Wert α ist größer als β, also x → ∞. '.repeat(20)).kaputt);
});

test('Stelle auf der Seite finden: auch ungenau zitiert, aber nichts Erfundenes', async () => {
  const P = await import('../js/pdftext.js');
  const Z = ['Der Palstek ist eine feste Schlinge.', 'Er zieht sich unter Last nicht zu.', 'Der Achterknoten sichert das Ende der Leine.'].map((t, i) => ({ t, x0: .1, y0: .1 + i * .05, x1: .8, y1: .13 + i * .05 }));
  assert.equal(P.findeStelle(Z, 'Er zieht sich unter Last nicht zu')?.von, 1);
  assert.equal(P.findeStelle(Z, 'Achterknoten sichert das Ende einer Leine')?.von, 2);
  assert.equal(P.findeStelle(Z, 'Der Mond umkreist die Erde in einem Monat'), null);
});

test('Themenblatt: erkennen, wörtlich auslesen, Fehler der KI berichtigen', async () => {
  const T = await import('../js/themenblatt.js');
  const blatt = 'Themenübersicht zur Klausur\nDas solltet ihr können.\n1 Segeln\n• Knoten: Achterknoten und Pal-\nstek\n• Wind: Luv und Lee\n2 Küche\n• Teigarten: Hefe- und\nMürbeteig\n• Garmethoden: Dünsten, Braten';
  assert.equal(T.istThemenblatt(blatt), 2);
  assert.equal(T.istThemenblatt('Inhaltsverzeichnis\nThemenübersicht\n1 Eins ........ 3\n2 Zwei ........ 4\n3 Drei ........ 5'), 0);
  assert.equal(T.istThemenblatt('Arbeitsblatt 4\nDer Wind weht aus Westen.\nAufgabe 1 (3 P)\nAufgabe 2 (4 P)'), 0);
  const g = T.leseGeruest(blatt);
  assert.deepEqual(g.map(x => [x.bereich, x.titel, x.umfasst]), [['Segeln', 'Knoten', 'Achterknoten und Palstek'], ['Segeln', 'Wind', 'Luv und Lee'], ['Küche', 'Teigarten', 'Hefe- und Mürbeteig'], ['Küche', 'Garmethoden', 'Dünsten, Braten']]);
  const r = T.gleicheAb(g, [{ titel: 'Die Garmethoden', umfasst: '', quellen: [{ id: 'a', seite: 3 }] }, { titel: 'Knotenkunde', umfasst: 'Achterknoten und Palstek', quellen: [] }, { titel: 'Raumfahrt', umfasst: '', quellen: [] }]);
  assert.deepEqual(r.themen.map(t => t.titel), ['Knoten', 'Wind', 'Teigarten', 'Garmethoden']);
  assert.deepEqual([r.ergaenzt, r.zusaetzlich], [['Wind', 'Teigarten'], ['Raumfahrt']]);
  assert.equal(r.themen[3].quellen[0].seite, 3);
});

test('Zahlen: 11, 17, 71, 1/7, 1,7 und Hochzahlen werden als Ganzes mit der Lösung verglichen', async () => {
  const { passt, nurAbstand, engBeieinander } = await import('../js/zahlen.js');
  const F = ['11', '17', '71', '1/7', '1,7', '2^3', '23', '111', '1,1'];
  for (const a of F) for (const b of F) assert.equal(passt(a, b), a === b, `${a} gegen ${b}`);
  for (const [a, b] of [['5 + 6 = 11', '11'], ['x = 11', '11'], ['11', 'x=11'], ['$11$', '11'], ['1 1', '11'], ['1.7', '1,7'], ['1{,}7', '1,7'], ['\\frac{1}{7}', '1/7'], ['\\frac17', '1/7'], ['2^{3}', '2³'], ['x^{10}', 'x¹⁰'], ['−4', '-4'], ['f(x)=2x^{2}', '2x²']]) assert.ok(passt(a, b), `${a} ist ${b}`);
  assert.ok(!passt('5+6', '11') && !passt('', '11') && !passt('11', '') && !passt(undefined, '11'));
  assert.ok(nurAbstand(['11', '1 1']) && !nurAbstand(['11', '17']) && !nurAbstand(['4x', '4²']) && !nurAbstand(['11', '1 und 1']));
  assert.ok(engBeieinander([[0, 0, 3, 36], [14, 0, 17, 36]]) && !engBeieinander([[0, 0, 3, 36], [70, 0, 73, 36]]));
});

test('Themen neu setzen: gleicher Name behält den Stand, Weggefallenes bleibt gesichert und kommt mit dem Namen zurück', async () => {
  const P = await import('../js/vorbereitung.js'), stand = () => P.themenMitStand('physik', 'frei').map(t => [t.titel, t.stand]);
  P.setzeThemen('physik', 'frei', [{ titel: 'Knoten', stand: 65 }, { titel: 'Wind und Wetter', stand: 40 }, 'Teig']);
  const ids = P.vorbereitung('physik', 'frei').themen.map(t => t.id);
  P.setzeThemen('physik', 'frei', [{ titel: 'Knoten', quellen: [], bereich: 'Segeln' }, { titel: 'Wind', quellen: [] }]);
  assert.deepEqual(stand(), [['Knoten', 65], ['Wind', null]]);
  assert.equal(P.vorbereitung('physik', 'frei').themen[0].id, ids[0]);
  assert.deepEqual(P.vorbereitung('physik', 'frei').frueher.map(t => t.titel), ['Wind und Wetter']);        // Teig hatte keinen Stand
  P.setzeThemen('physik', 'frei', []); assert.deepEqual(stand(), []);
  P.setzeThemen('physik', 'frei', ['wind und wetter', 'Knoten']);
  assert.deepEqual(stand(), [['wind und wetter', 40], ['Knoten', 65]]);
  assert.equal(P.vorbereitung('physik', 'frei').frueher, undefined);
});

test('Der Lehrer bekommt die Regeln für Zahlen, live und ohne Live', async () => {
  const A = await import('../js/auftrag.js');
  for (const live of [true, false]) { const t = A.anweisung({ fach: 'physik', modus: 'ueben', thema: 'Beispiel' }, { live }); for (const x of ['nie „zwei Einsen“', 'IM ZUSAMMENHANG', '„Richtig, 11.“', '„Meinst du 11 oder 1 und 1?“', '1,7', '1/7', '2³']) assert.ok(t.includes(x), x); }
  for (const x of [A.HANDSCHRIFT, A.PRUEFUNG]) assert.match(x.system, /11 ist elf und nicht „1 1“/);
});

test('Kein Schlüssel im Code', () => {
  for (const d of alleDateien().filter(d => /\.(js|mjs|html|md|json|css)$/.test(d) && !d.startsWith('vendor'))) assert.doesNotMatch(fs.readFileSync(path.join(W, d), 'utf8'), /AIza[\w-]{20,}|github_pat_\w{20,}|ghp_\w{20,}/, d);
});
