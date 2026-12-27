// node --test tests/lehrer-kern.test.mjs   Taktgeber, Stimme und Schriftsatz ohne Browser
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
const J = f => path.resolve(import.meta.dirname, '..', 'js', f);
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
const { Takt } = await import(J('takt.js')), { zeile, absaetze, tabelle, codeblock } = await import(J('satz.js')), { zusammensetzer } = await import(J('ton.js'));

/** Spielt eine Szene ab: Sekunde für Sekunde, viermal pro Sekunde wie in der Stunde. ereignisse: { Sekunde: f(takt, ms) } → [[Sekunde, was]] */
function szene(sek, ereignisse, lage = {}, antwortet = false) {
  const T = new Takt(), aus = [], E = Object.entries(ereignisse).map(([t, f]) => [t * 1000, f]).sort((a, b) => a[0] - b[0]);
  for (let j = 250; j <= sek * 1000; j += 250) {
    while (E.length && E[0][0] <= j) E.shift()[1](T, j);
    const w = T.entscheide(j, typeof lage === 'function' ? lage(j) : lage);
    if (w) aus.push([j / 1000, w.art === 'lies' ? 'lies' : w.text]);
    if (w?.art === 'sag' && antwortet) { E.unshift([j + 1000, t => t.lehrerBeginnt()], [j + 5000, (t, k) => t.lehrerFertig(k, 'Hm.')]); }
    if (w?.art === 'lies' && T.lies) T.gelesen(T.lies);
  }
  return aus;
}
const antwort = (text = 'Weiter.') => T => { T.lehrerBeginnt(); };
const fertig = text => (T, j) => T.lehrerFertig(j, text);

test('Führen: Er schreibt still die richtige Lösung, der Lehrer meldet sich von selbst und stellt die nächste Aufgabe', () => {
  const a = szene(20, { 1: (T, j) => { T.stellt({ text: 'x+3=7', loesung: '4' }); T.lehrerFertig(j, 'Probier das mal.'); }, 5: (T, j) => { T.lies = { zeilen: ['x=4'], passt: true, loesung: '4', fertig: true }; T.schreibt(j); }, 6: (T, j) => T.schreibt(j) });
  assert.deepEqual(a[0], [8.5, 'lies']);                                // 2,5 s nach dem letzten Strich
  assert.equal(a[1][0], 8.75); assert.match(a[1][1], /„x=4“.*passt zur Lösung 4.*nächste, etwas schwerere Aufgabe/s);
});
test('Führen: Falsches Ergebnis bekommt Rückmeldung, mitten in der Rechnung bleibt er still', () => {
  const lies = (r) => (T, j) => { T.lies = r; T.schreibt(j); };
  const falsch = szene(9, { 1: (T, j) => { T.stellt({ text: 'a', loesung: '11' }); T.lehrerFertig(j); }, 3: lies({ zeilen: ['17'], passt: false, fertig: true }) });
  assert.match(falsch[1][1], /„17“.*Deine Lösung ist 11.*markiere/s);
  const mitten = szene(14, { 1: (T, j) => { T.stellt({ text: 'a', loesung: '11' }); T.lehrerFertig(j); }, 3: lies({ zeilen: ['5+6='], passt: false, fertig: false }) });
  assert.equal(mitten.length, 2); assert.ok(mitten[1][0] >= 12, 'zu früh: ' + mitten[1][0]); assert.match(mitten[1][1], /mitten in der Aufgabe/);
  // Schreibt er weiter, wird nur neu gelesen
  const weiter = szene(8.5, { 1: (T, j) => { T.stellt({ text: 'a', loesung: '11' }); T.lehrerFertig(j); }, 2: lies({ zeilen: ['5+'], fertig: false }), 6: lies({ zeilen: ['5+6'], fertig: false }) });
  assert.deepEqual(weiter.map(x => x[1]), ['lies', 'lies']);
});
test('Führen: Unlesbares, Stille und keine Antwort auf einen Wink', () => {
  const kaputt = szene(10, { 1: fertig('Los.'), 3: (T, j) => { T.lies = { fehler: true }; T.schreibt(j); } });
  assert.match(kaputt.at(-1)[1], /Schau ins letzte Bild/);
  // Erklärt, ohne zu fragen: nach kurzer Pause weiter. Mit Frage: 12 s. Mit Aufgabe: 25 s.
  assert.equal(szene(5, { 1: fertig('Das nennt man Beispiel.') })[0][0], 3.5);
  assert.deepEqual(szene(12, { 1: fertig('Was kommt hier heraus?') }), []);
  assert.match(szene(14, { 1: fertig('Was kommt hier heraus?') })[0][1], /antwortet nicht auf deine Frage/);
  assert.equal(szene(40, { 1: (T, j) => { T.stellt({ text: 'a', loesung: '1' }); T.lehrerFertig(j, 'Rechne das. Klar?'); } })[0][0], 26);
  // Keine Reaktion von Google auf den Wink: genau einmal nachhaken
  const stumm = szene(24, { 1: fertig('Gut.') });
  assert.deepEqual(stumm.slice(0, 2).map(x => x[0]), [3.5, 10.5]); assert.match(stumm[1][1], /wartet auf dich/);
});
test('Führen: Nach drei Winken ohne Lebenszeichen ist Ruhe, und nie redet er dazwischen', () => {
  const E = { 1: (T, j) => { T.stellt({ text: 'a', loesung: '1' }); T.lehrerFertig(j); } };
  const w = szene(600, E, {}, true);
  assert.deepEqual(w.map(x => x[0]), [26, 76, 141]); assert.match(w[2][1], /ob er noch da ist/);
  assert.deepEqual(szene(60, { 1: fertig('x'), 2: (T, j) => T.schreibt(j) }, { frei: false }), []);
  // Er spricht gerade: Da antwortet Google von selbst
  const r = szene(20, Object.fromEntries([[1, fertig('Gut.')], ...Array.from({ length: 30 }, (_, i) => [2 + i * .5, (T, j) => T.spricht(j)])]));
  assert.ok(!r.length || r[0][0] > 18, JSON.stringify(r));
  // Schreiben und dazu sprechen: Die Antwort gilt für beides, kein zweiter Wink
  const b = szene(9, { 1: fertig('Los.'), 2: (T, j) => T.schreibt(j), 3: (T, j) => T.spricht(j), 4.5: antwort(), 8: (T, j) => { T.stellt({ text: 'n' }); T.lehrerFertig(j); } });
  assert.deepEqual(b, []);
  // Ohne Live nur nach dem Schreiben, nie wegen Stille
  assert.deepEqual(szene(90, { 1: fertig('x') }, { nurSchrift: true }), []);
  assert.equal(szene(12, { 1: fertig('x'), 2: (T, j) => T.schreibt(j) }, { nurSchrift: true }).length, 1);
});

// ── Stimme ────────────────────────────────────────────────
/** Der Ton-Thread, nachgestellt. liefere: [[ms, Nachricht]] → { aus: Float32Array, post } bei 48 kHz */
function spiele(ms, liefere, rate = 48000) {
  const klassen = {}, ctx = vm.createContext({ sampleRate: rate, AudioWorkletProcessor: class { constructor() { this.port = { postMessage: m => klassen.post.push([klassen.t, m]) }; } }, registerProcessor: (n, k) => { klassen[n] = k; }, Int16Array, Math });
  vm.runInContext(fs.readFileSync(J('ton-werk.js'), 'utf8'), ctx);
  klassen.post = []; klassen.t = 0;
  const s = new klassen.stimme(), n = Math.ceil(ms / 1000 * rate / 128), aus = new Float32Array(n * 128), L = [...liefere].sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < n; i++) { klassen.t = i * 128 / rate * 1000; while (L.length && L[0][0] <= klassen.t) s.port.onmessage({ data: L.shift()[1] }); s.process([], [[aus.subarray(i * 128, i * 128 + 128)]]); }
  return { aus, post: klassen.post, s };
}
const ton = (ms, ab = 0) => { const a = new Int16Array(24 * ms); for (let i = 0; i < a.length; i++) a[i] = 12000 * Math.sin((i + ab * 24) / 24000 * 2 * Math.PI * 300); return { ton: a, rate: 24000 }; };
/** Wie viele Unterbrechungen (Stille ab 8 ms) liegen zwischen erstem und letztem Ton, und der größte Sprung zwischen zwei Werten */
function hoere(aus) {
  let a = aus.findIndex(v => Math.abs(v) > .01), b = aus.findLastIndex(v => Math.abs(v) > .01), stille = 0, luecken = 0, sprung = 0;
  for (let i = a; i <= b; i++) { if (Math.abs(aus[i]) < .002) { if (++stille === 384) luecken++; } else stille = 0; sprung = Math.max(sprung, Math.abs(aus[i] - (aus[i - 1] ?? 0))); }
  return { luecken, sprung, dauer: (b - a) / 48 };
}
test('Stimme: gleichmäßig, lückenlos und ohne Knacken, auch wenn die Stücke ruckelnd ankommen', () => {
  const T = Array.from({ length: 50 }, (_, i) => [i * 40 + (i % 3) * 30, ton(40, i * 40)]);
  const r = hoere(spiele(3000, [...T, [2100, { ende: true }]]).aus);
  assert.equal(r.luecken, 0); assert.ok(r.sprung < .03, 'knackt: ' + r.sprung); assert.ok(Math.abs(r.dauer - 2000) < 15, 'Dauer ' + r.dauer);
  // Andere Abtastrate (Bluetooth): gleiche Tonhöhe und Dauer
  const n = spiele(3000, [...T, [2100, { ende: true }]], 16000).aus, d = (n.findLastIndex(v => Math.abs(v) > .01) - n.findIndex(v => Math.abs(v) > .01)) / 16;
  assert.ok(Math.abs(d - 2000) < 20, 'Dauer bei 16 kHz ' + d);
});
test('Stimme: Kommt das Netz nicht nach, sammelt sie neu, statt zu zerhacken', () => {
  // Jedes Stück kommt zu spät: 40 ms Ton alle 60 ms. Vorher war danach jedes Stückchen einzeln zu hören.
  const { aus, post } = spiele(6000, [...Array.from({ length: 60 }, (_, i) => [i * 60, ton(40, i * 40)]), [3700, { ende: true }]]), r = hoere(aus);
  assert.ok(r.luecken <= 5, `${r.luecken} Unterbrechungen`); assert.ok(r.sprung < .03, 'knackt: ' + r.sprung);
  assert.equal(post.filter(([, m]) => 'an' in m).length, 2, 'spricht nur einmal an und aus');
});
test('Stimme: Unterbrechen hört sofort auf, der nächste Beitrag klingt normal, auch nach langer Zeit', () => {
  const L = [];
  for (let k = 0; k < 40; k++) { for (let i = 0; i < 20; i++) L.push([k * 700 + i * 10, ton(40, i * 40)]); L.push([k * 700 + 300, k % 2 ? 'still' : { ende: true }]); if (!(k % 2)) L.push([k * 700 + 650, 'still']); }
  const { aus, s } = spiele(28500, L);
  assert.equal(s.da, 0); assert.equal(s.liste.length, 0);
  assert.ok(hoere(aus.subarray(27.3 * 48000, 27.45 * 48000)).sprung < .03);
  const nach = aus.subarray(.68 * 48000 | 0, .69 * 48000 | 0); assert.ok(Math.max(...nach.map(Math.abs)) < .001, 'klingt nach dem Unterbrechen weiter');
});
test('Stimme: Ein halber Wert am Ende eines Stücks verschiebt nicht alles danach', () => {
  const ganz = new Int16Array(1000).map((_, i) => Math.round(9000 * Math.sin(i / 9))), b = new Uint8Array(ganz.buffer), z = zusammensetzer(), aus = [];
  for (let i = 0; i < b.length;) { const n = 1 + (i * 7) % 173; aus.push(...z.nimm(b.slice(i, i + n))); i += n; }
  assert.deepEqual(aus, [...ganz]);
});

// ── Schriftsatz ───────────────────────────────────────────
test('Schriftsatz: Hoch- und Tiefzahlen, Listen, Kästen, Tabellen, Code, nichts Ausführbares', () => {
  assert.equal(zeile('1011_2 und x^2, a_1, kunden_nr'), '1011<sub>2</sub> und x<sup>2</sup>, a<sub>1</sub>, kunden_nr');
  assert.equal(zeile('3F_{16} mal 2^{10} \\cdot 3'), '3F<sub>16</sub> mal 2<sup>10</sup> · 3');
  assert.equal(zeile('**fett** und `a_1 < 2`'), '<b>fett</b> und <code>a_1 &lt; 2</code>');
  assert.equal(absaetze('- eins\n- zwei\n\nText'), '<ul><li>eins</li><li>zwei</li></ul><p>Text</p>');
  assert.equal(absaetze('1. eins\\n2. zwei'), '<ol start="1"><li>eins</li><li>zwei</li></ol>');
  assert.match(absaetze('> **Merke:** so'), /class="skasten merke"/); assert.match(absaetze('> **Typischer Fehler:** so'), /skasten fehler/);
  assert.match(absaetze('| a | b |\n|---|---|\n| 1 | 2 |'), /<th>a<\/th>.*<td>2<\/td>/s);
  assert.match(tabelle(['*nr*', 'name'], [['1']]), /<u>nr<\/u>.*<td><\/td>/s);
  assert.match(codeblock("SELECT name FROM t WHERE x = 'a'", 'sql'), /<span class="cw">SELECT<\/span>.*<span class="cs">&#39;a&#39;<\/span>/s);
  assert.match(absaetze(':::loesung\nx = 4\n:::'), /<details class="sloesung"><summary>Lösung<\/summary><p>x = 4<\/p><\/details>/);
  assert.match(zeile('[Blatt, Seite 3](quelle:e-1#3)'), /data-quelle="e-1" data-seite="3"/);
  assert.doesNotMatch(absaetze('<img src=x onerror=alert(1)> [x](javascript:alert(1))\n```skizze\n{kaputt\n```\n[a](quelle:"><script>)'), /<img|<script|href/);
  assert.match(absaetze('```skizze\n{"elemente":[{"art":"rechteck","x1":1,"y1":1,"x2":20,"y2":10,"text":"A"}]}\n```'), /<svg/);
});
