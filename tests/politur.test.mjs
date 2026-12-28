// node --test tests/politur.test.mjs   Fühlt sich an wie eine native App: echte Gerätemaße als Home-Bildschirm-App, Tastatur, Drehen, Zurückkommen. Bilder: BILDER=ordner
import { test, describe, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { server, seite, chromium, GERAETE, tastatur, FalschesGitHub } from './hilfen.mjs';
import { dokumente, alsDateien } from './platzhalter.mjs';
let b, S;
before(async () => { b = await chromium.launch(); S = await server(); });
after(async () => { await b.close(); S.zu(); });
const g = '2027-03-01T08:00:00.000Z', LANG = 'Arbeitsblatt zur Untersuchung ganzrationaler Funktionenscharen fertig rechnen und abheften';
function daten(viele = 0) {
  const d = dokumente(), P = 'schule-daten/physik/index.json';
  d['dashboard-daten/schule.json'].hausaufgaben.push(...[LANG, 'Kurz'].map((aufgabe, i) => ({ id: 'l' + i, fach: 'Physik', aufgabe, bis: '2027-03-11', minuten: 20, link: '', erledigt: null, geaendert: g })));
  d[P].eintraege.push(...Array.from({ length: viele }, (_, i) => ({ id: 'm' + i, titel: 'Beispielblatt ' + i, art: 'arbeitsblatt', datum: '2027-03-01', inhalt: 'x', themen: [], dateien: [], geaendert: g })));
  d['schule-daten/englisch/vokabeln.json'] = { listen: [{ id: 'l', titel: 'Unit', datum: '2027-03-08', geaendert: g }], vokabeln: Array.from({ length: 12 }, (_, i) => ({ id: 'v' + i, en: 'word ' + i, de: 'Wort ' + i, liste: 'l', geaendert: g })) };
  return d;
}
const auf = (name, mehr = {}) => seite(b, S.url, { ...GERAETE[name], app: true, dokumente: daten(mehr.viele), geraet: { finger: true }, ...mehr });
const fertig = async s => { assert.deepEqual(s.fehler, []); await s.context().close(); };
const hin = async (s, h, da) => { await s.evaluate(h => { location.hash = h || '#'; }, h); await s.waitForSelector(da); await s.waitForTimeout(450); };
const TASTEN = { 'iPad 11 quer': 430, 'iPad 11 hoch': 340, 'iPad 13 quer': 440, 'iPad 13 hoch': 350, 'iPhone 15': 335, 'iPhone 15 quer': 200, 'iPhone SE': 260 };
const SEITEN = [['', '.start'], ['#fach=physik', '.fachseite'], ['#fach=physik&ordner', '.ordnerseite'], ['#klausur=k-1', '.vthema'], ['#fach=englisch&vokabeln', '.los']];
/** Merkt sich Bild für Bild, wo das Fenster oben anfängt. */
const spur = s => s.evaluate(() => { const L = window.__spur = []; const f = () => { const e = document.querySelector('.blatt'); if (e) L.push(Math.round(e.getBoundingClientRect().top)); if (L.length < 40 && e) requestAnimationFrame(f); }; f(); });
const lies = async s => { await s.waitForTimeout(750); return s.evaluate(() => window.__spur); };
const eineRichtung = (L, was) => { const D = L.slice(1).map((x, i) => x - L[i]).filter(x => Math.abs(x) > 1); assert.ok(D.every(x => x > 0) || D.every(x => x < 0), `${was} springt: ${L.join(' ')}`); };

describe('Politur', { concurrency: 3 }, () => {
  for (const name of Object.keys(GERAETE)) test(name + ': Ränder, Rollen, Kopf und Fuß', async () => {
    const s = await auf(name), { rand } = GERAETE[name], F = [];
    for (const [h, da] of SEITEN) {
      await hin(s, h, da);
      if (process.env.BILDER) await s.screenshot({ path: `${process.env.BILDER}/${name.replaceAll(' ', '-')}-${da.slice(1)}.png` });
      F.push(...await s.evaluate(async ([h, r]) => {
        const a = document.querySelector('#app'), aus = [], kopf = document.querySelector('.kopf'), k = kopf.getBoundingClientRect(), ganz = a.scrollHeight - a.clientHeight;
        if (a.offsetHeight !== innerHeight) aus.push(`Höhe ${a.offsetHeight} statt ${innerHeight}`);
        if (document.documentElement.scrollHeight > innerHeight || scrollY) aus.push('ganze Seite rollt');
        if (a.scrollWidth > a.clientWidth) aus.push('rollt seitlich');
        if (k.top < r.top + 8 || k.top > r.top + 40) aus.push(`Kopf bei ${k.top}, Rand ${r.top}`);
        if (k.left < r.left || k.right > innerWidth - r.right) aus.push('Kopf im seitlichen Rand');
        a.scrollTop = 1e6; await new Promise(ok => requestAnimationFrame(ok));
        const f = document.querySelector('#fuss button').getBoundingClientRect(), frei = innerHeight - f.bottom;
        if (frei < r.bottom - 1 || frei > r.bottom + 24) aus.push(`Fuß endet ${frei} über dem Rand, sicher sind ${r.bottom}`);
        if (ganz > 0 && ganz < 24) aus.push(`rollt nur ${ganz} Punkte: Das wirkt wie ein Wackeln`);
        a.scrollTop = 0;
        return aus.map(x => `${h || 'Start'}: ${x}`);
      }, [h, rand]));
    }
    assert.deepEqual(F, []);
    await fertig(s);
  });

  for (const name of ['iPad 11 quer', 'iPad 11 hoch', 'iPhone 15', 'iPhone 15 quer', 'iPhone SE']) test(name + ': Tastatur verdeckt nie das Feld, Fenster gleiten ohne Sprung', async () => {
    const s = await auf(name), T = TASTEN[name];
    const tippe = async (was, sel) => {
      await s.locator(sel).last().focus(); await spur(s); await tastatur(s, T);
      eineRichtung(await lies(s), was + ' auf');
      const [oben, unten, kopf] = await s.evaluate(() => { const r = document.activeElement.getBoundingClientRect(); return [r.top, Math.min(r.bottom, r.top + 60), document.querySelector('.blattkopf').getBoundingClientRect().bottom]; });
      assert.ok(oben >= kopf - 2 && unten <= innenhoehe - T, `${was}: Feld ${oben}–${unten}, Kopf bis ${kopf}, Tastatur ab ${innenhoehe - T}`);
      if (process.env.BILDER) await s.screenshot({ path: `${process.env.BILDER}/${name.replaceAll(' ', '-')}-tast-${was}.png` });
    }, innenhoehe = GERAETE[name].groesse[1];
    await hin(s, '#fach=physik', '.fachseite');
    await s.click('[data-akt=aufgabeNeu]'); await s.waitForTimeout(650);
    await tippe('Aufgabe', '.blatt input[name=aufgabe],.blatt input[type=text]');
    await spur(s); await tastatur(s, 0); eineRichtung(await lies(s), 'Tastatur zu');
    // Zu, während die Tastatur noch offen ist: Das Fenster darf nicht erst nach unten springen
    await s.locator('.blatt input').first().focus(); await tastatur(s, T); await s.waitForTimeout(400);
    await spur(s); await s.click('.blatt [data-zu]'); await s.waitForTimeout(50); await tastatur(s, 0); eineRichtung(await lies(s), 'Schließen');
    await s.click('[data-akt=klausurNeu]'); await s.waitForTimeout(650); await tippe('Klausur', '.blatt textarea'); await tastatur(s, 0); await s.click('.blatt [data-zu]'); await s.waitForTimeout(400);
    await hin(s, '#fach=englisch&vokabeln', '.los');
    await s.click('[data-akt=vokListe]'); await s.waitForTimeout(650); await tippe('Liste', '.blatt .paare input'); await tastatur(s, 0); await s.click('.blatt [data-zu]'); await s.waitForTimeout(400);
    await s.click('[data-akt=abfrage]'); await s.waitForTimeout(650); await s.click('[data-a=tippen]'); await tippe('Abfrage', '.blatt [data-feld]');
    const wort = await s.locator('[data-wort]').boundingBox(), feld = await s.locator('.blatt [data-feld]').boundingBox(), kopf = await s.locator('.blattkopf').boundingBox();
    assert.ok(wort.y >= kopf.y + kopf.height - 4 && wort.y + wort.height <= feld.y, 'Beim Tippen sieht man das gesuchte Wort nicht mehr');
    await fertig(s);
  });

  test('Drehen: Layout steht im selben Bild, Menüs und Leisten bleiben im sicheren Bereich', async () => {
    for (const [v, n] of [['iPad 11 quer', 'iPad 11 hoch'], ['iPhone 15', 'iPhone 15 quer']]) {
      const s = await auf(v), c = await s.context().newCDPSession(s);
      const drehe = async G => { await s.setViewportSize({ width: G.groesse[0], height: G.groesse[1] }); await c.send('Emulation.setSafeAreaInsetsOverride', { insets: G.rand }); };
      const drin = (sel, r) => s.evaluate(([sel, r]) => [...document.querySelectorAll(sel)].filter(e => e.offsetWidth && getComputedStyle(e).visibility !== 'hidden').map(e => { const x = e.getBoundingClientRect(); return x.left < r.left - 1 || x.right > innerWidth - r.right + 1 || x.top < r.top - 1 || x.bottom > innerHeight - r.bottom + 1 ? `${e.className}: ${[x.left, x.top, x.right, x.bottom].map(Math.round)}` : ''; }).filter(Boolean), [sel, r]);
      await hin(s, '#fach=physik', '.fachseite');
      await drehe(GERAETE[n]);
      const L = await s.evaluate(() => new Promise(ok => { const L = []; const f = () => { const r = document.querySelector('.fachraster').getBoundingClientRect(); L.push([r.left, r.top, r.width].map(Math.round).join()); if (L.length < 25) requestAnimationFrame(f); else ok([...new Set(L)]); }; requestAnimationFrame(f); }));
      assert.equal(L.length, 1, 'springt nach dem Drehen: ' + L.join(' | '));
      await s.click('[data-akt=hausaufgaben]'); await s.waitForTimeout(350);
      assert.deepEqual(await drin('.menue', GERAETE[n].rand), []);
      assert.ok((await s.locator('.menue').boundingBox()).width <= 360, 'Menü zu breit');
      await drehe(GERAETE[v]); await s.waitForTimeout(100); assert.equal(await s.locator('.menue').count(), 0, 'Menü hängt nach dem Drehen an der falschen Stelle');
      await hin(s, '#fach=physik&tafel=neu', '.werkzeuge .wz');
      for (const G of [n, v]) {
        await drehe(GERAETE[G]); await s.waitForTimeout(600);
        assert.deepEqual(await drin('#tafel .schwebt', GERAETE[G].rand), [], G);
        const [breit, hoch] = await s.evaluate(() => { const t = document.querySelector('#tafel'); return [t.offsetWidth - innerWidth, t.offsetHeight - innerHeight]; }); assert.deepEqual([breit, hoch], [0, 0]);
        await s.click('[data-t=mehr]'); await s.waitForTimeout(350); assert.deepEqual(await drin('.klappe', GERAETE[G].rand), [], G);
        if (process.env.BILDER) await s.screenshot({ path: `${process.env.BILDER}/${G.replaceAll(' ', '-')}-klappe.png` });
        await s.click('[data-t=mehr]');
      }
      if (v === 'iPad 11 quer') {
        await drehe(GERAETE[n]); await s.waitForTimeout(500);
        const streifen = await s.evaluate(() => { const r = [...document.querySelectorAll('.bseite')].at(-1).getBoundingClientRect(); return innerHeight - r.bottom; });
        assert.ok(streifen <= 0 || streifen > 30, `dunkler Streifen unter dem Whiteboard: ${streifen}`);
      }
      await fertig(s);
    }
  });

  test('Zurück aus dem Hintergrund: nichts wird neu gebaut, nichts verschiebt sich, eine hängende Tastatur ist weg', async () => {
    const d = daten(), s = await seite(b, S.url, { ...GERAETE['iPad 11 quer'], app: true, github: new FalschesGitHub(alsDateien(d)), token: 'github_pat_test' });
    const weg = an => s.evaluate(an => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => an }); Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (an ? 'hidden' : 'visible') }); document.dispatchEvent(new Event('visibilitychange')); }, an);
    for (const [h, da] of [...SEITEN, ['#fach=physik&tafel=neu', '.werkzeuge .wz']]) {
      await hin(s, h, da); await s.waitForTimeout(300);
      await s.evaluate(() => { window.__neu = []; window.__mo?.disconnect(); window.__mo = new MutationObserver(l => l.forEach(m => { if (m.type === 'childList' && m.addedNodes.length && !m.target.closest?.('#fuss')) window.__neu.push(m.target.className || m.target.id || m.target.nodeName); })); for (const q of ['#app', '#tafel']) window.__mo.observe(document.querySelector(q), { childList: true, subtree: true }); });
      const lage = () => s.evaluate(() => [...document.querySelectorAll('#seite *, #tafel .schwebt')].filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return Math.round(r.left) + ',' + Math.round(r.top); }).join(' '));
      const vorher = await lage(); await weg(true); await s.waitForTimeout(120); await weg(false); await s.waitForTimeout(700);
      assert.deepEqual(await s.evaluate(() => window.__neu), [], (h || 'Start') + ' wird neu gebaut'); assert.equal(await lage(), vorher, (h || 'Start') + ' verschiebt sich');
    }
    await hin(s, '#fach=physik', '.fachseite'); await s.click('[data-akt=aufgabeNeu]'); await s.waitForTimeout(600); await s.locator('.blatt input').first().fill('Angefangen'); await tastatur(s, 430); await s.waitForTimeout(400);
    await weg(true); await tastatur(s, 0, false); await weg(false); await s.waitForTimeout(500);
    const r = await s.evaluate(() => { const r = document.querySelector('.blatt').getBoundingClientRect(); return [Math.round(innerHeight - r.bottom), document.querySelector('.blatt input').value]; }); assert.deepEqual(r, [0, 'Angefangen']);
    await fertig(s);
  });

  test('Sehr viele Einträge und sehr lange Namen: Knöpfe behalten ihre Größe, nichts ragt heraus', async () => {
    const W = 'Donaudampfschifffahrtsgesellschaftskapitänsmützenabzeichen', d = daten();
    d['dashboard-daten/schule.json'].hausaufgaben.push(...Array.from({ length: 20 }, (_, i) => ({ id: 'v' + i, fach: 'Physik', aufgabe: i % 2 ? W + W : LANG, bis: '2027-03-11', minuten: 20, link: '', erledigt: null, geaendert: g })));
    for (const name of ['iPad 11 quer', 'iPad 13 quer', 'iPhone 15']) {
      const normal = await auf(name, { hash: '#fach=mathe' }), s = await auf(name, { dokumente: d, hash: '#fach=physik' }), hoch = x => x.locator('.grossknopf').first().evaluate(e => e.offsetHeight);
      await s.waitForSelector('.grossknopf');
      const [a, n] = [await hoch(s), await hoch(normal)]; assert.ok(Math.abs(a - n) <= 24, `${name}: Knopf ${a} statt ${n} hoch`);
      await s.evaluate(W => import('./js/blatt.js').then(m => m.meldung('Lange Meldung mit ' + W + W, { text: 'Rückgängig', tu() {} })), W); await s.waitForTimeout(500);
      assert.deepEqual(await s.evaluate(() => [...document.querySelectorAll('#meldung,#meldung *,.zeile *')].filter(e => e.offsetWidth && (e.getBoundingClientRect().right > innerWidth || e.getBoundingClientRect().left < 0)).map(e => e.outerHTML.slice(0, 60))), []);
      await fertig(normal); await fertig(s);
    }
  });

  test('Suche im Ordner: Das Feld bleibt beim Tippen dasselbe, auch wenn nebenbei neu gezeichnet wird', async () => {
    const s = await auf('iPad 11 quer', { viele: 30 });
    await hin(s, '#fach=physik&ordner', '.suche');
    await s.locator('.suche').focus(); await s.evaluate(() => { window.__feld = document.activeElement; });
    await s.keyboard.type('Beispielblatt 1', { delay: 15 });
    await s.evaluate(() => import('./js/speicher.js').then(m => m.speichere('schule-daten/physik/index.json', 'eintraege', { id: 'neu', titel: 'Beispielblatt 1 neu', art: 'heft', datum: '2027-03-09', inhalt: 'x', themen: [], dateien: [] })));
    await s.waitForSelector('text=Beispielblatt 1 neu');
    assert.deepEqual(await s.evaluate(() => [document.activeElement === window.__feld, window.__feld.value]), [true, 'Beispielblatt 1']);
    assert.equal(await s.locator('.blattkarte:visible').count(), 12);
    await s.keyboard.type(' gibt es nicht'); await s.waitForSelector('text=Nichts gefunden'); assert.deepEqual([await s.locator('.blattkarte:visible').count(), await s.locator('.ordnerseite h2:visible').count()], [0, 0]);
    await s.locator('.suche').fill(''); await s.waitForSelector('text=Beispielblatt 2'); assert.ok(await s.locator('.blattkarte:visible').count() > 30);
    await fertig(s);
  });

  test('Fenster gehen auf und zu, ohne das Layout zu bewegen: nur transform und opacity, kein Weichzeichner', async () => {
    const s = await auf('iPad 11 quer');
    await hin(s, '#fach=physik', '.fachseite');
    await s.evaluate(() => { window.__sprung = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__sprung += e.value; }).observe({ type: 'layout-shift' }); });
    await s.click('[data-akt=einstellungen]'); await s.waitForTimeout(60);
    const A = await s.evaluate(() => document.getAnimations().filter(a => a.effect.target.closest('.schleier')).flatMap(a => a.effect.getKeyframes().flatMap(k => Object.keys(k))).filter(k => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)));
    assert.deepEqual([...new Set(A)].sort(), ['opacity', 'transform']);
    assert.equal(await s.evaluate(() => getComputedStyle(document.querySelector('.dunkel')).backdropFilter), 'none');
    await s.waitForTimeout(600); await s.click('.blatt [data-zu]'); await s.waitForTimeout(500);
    assert.equal(await s.evaluate(() => window.__sprung), 0);
    await fertig(s);
  });
});
