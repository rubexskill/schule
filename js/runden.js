// Stunden, Übungsrunden und Probeklausur-Versuche: Liste mit Wischen, „…“, Auswählen und Löschen (mit „Rückgängig“).
// Gelöscht wird erst, wenn „Rückgängig“ vorbei ist oder die App zugeht. Bis dahin sind die Einträge nur ausgeblendet.
import { html, ICON } from './hilfe.js';
import { hole, finde, entferne, geraet, lager, ordnerPfad, probenPfad, tafelPfad, setzeTafel, POOL, PLAN } from './speicher.js';
import { stunden } from './verlauf.js';
import { rechneNeu } from './vorbereitung.js';
import { aktionen, gehalten, schluckeKlick } from './akt.js';
import { menue, meldung } from './blatt.js';

const weg = new Set();                 // ausgeblendet, noch nicht gelöscht
const alles = new Set();               // Karten, die alle Einträge zeigen
let wahl = null;                       // { karte, ids: Set }
let wartend = [];
const neu = () => dispatchEvent(new Event('runden'));
addEventListener('hashchange', () => { wahl = null; alles.clear(); });
export const versteckt = k => weg.has(k);

/** keys: „t:<Whiteboard>“ und „v:<Versuch>“ */
export function loeschen(fach, keys) {
  const tafeln = keys.filter(k => k.startsWith('t:')).map(k => k.slice(2)), versuche = keys.filter(k => k.startsWith('v:')).map(k => k.slice(2));
  const V = hole(probenPfad(fach)).versuche.filter(v => versuche.includes(v.id) || tafeln.includes(v.tafel));
  const dazu = [...keys, ...V.flatMap(v => [`v:${v.id}`, `t:${v.tafel}`])];
  dazu.forEach(k => weg.add(k));
  wahl = null;
  neu();
  const p = { uhr: 0 };
  p.jetzt = () => { clearTimeout(p.uhr); wartend = wartend.filter(x => x !== p); wirklich(fach, tafeln, V).catch(e => console.warn(e)); };
  p.uhr = setTimeout(p.jetzt, 6500);
  wartend.push(p);
  meldung(keys.length === 1 ? 'Gelöscht' : `${keys.length} gelöscht`, { text: 'Rückgängig', tu: () => { clearTimeout(p.uhr); wartend = wartend.filter(x => x !== p); dazu.forEach(k => weg.delete(k)); neu(); } }, 6000);
}
const jetztAlle = () => [...wartend].forEach(p => p.jetzt());
addEventListener('pagehide', jetztAlle);
document.addEventListener('visibilitychange', () => { if (document.hidden) jetztAlle(); });

async function wirklich(fach, tafeln, V) {
  const p = ordnerPfad(fach), T = new Set([...tafeln, ...V.map(v => v.tafel).filter(Boolean)]);
  const R = stunden(fach).filter(r => T.has(r.tafel) || V.some(v => v.id === r.versuch));
  // Alles Synchrone zuerst: Geht die App gerade zu, ist das Wichtige schon gespeichert.
  for (const id of R.flatMap(r => r.pool ?? [])) {
    const a = finde(POOL, 'aufgaben', id);
    // Was schon erledigt oder in den Tagesplan verteilt ist, bleibt.
    if (a && !a.erledigt && !hole(PLAN).bloecke.some(b => b.pool === id)) entferne(POOL, 'aufgaben', id);
  }
  for (const v of V) entferne(probenPfad(fach), 'versuche', v.id);
  const Z = geraet.hole('probezeit', {}) ?? {};
  for (const v of V) delete Z[v.id];
  geraet.setze('probezeit', Object.keys(Z).length ? Z : null);
  for (const r of R) entferne(p, 'stunden', r.id);
  for (const id of T) if (finde(p, 'tafeln', id)) entferne(p, 'tafeln', id);
  for (const k of new Set(R.map(r => r.klausur).filter(Boolean))) rechneNeu(fach, k);
  // Noch nicht ausgewertete Mitschriften dazu, sonst käme die Stunde später zurück
  const sitzungen = lager('sitzungen');
  for (const id of await sitzungen.namen().catch(() => [])) { const s = await sitzungen.hole(id); if (T.has(s?.ziel?.tafel) || R.some(r => r.id === id)) await sitzungen.weg(id); }
  const { holeTafel } = await import('./sync.js');
  for (const id of T) {
    const pfad = tafelPfad(fach, id), d = await holeTafel(pfad);
    if (d.seiten.length) setzeTafel(pfad, [], d.seiten.map(s => s.id));
  }
}

/**
 * Eine Karte mit löschbaren Zeilen. rows: [{ key, weg, titel, unter, rechts? }]
 * rechts: Knopf oben rechts (nur ohne Auswahl), leer: Text ohne Einträge
 */
export function rundenKarte({ name, fach, titel, rows, rechts = '', leer = '' }) {
  const W = wahl?.karte === name ? wahl : null, sichtbar = W || alles.has(name) ? rows : rows.slice(0, 6);
  if (W) for (const k of W.ids) if (!rows.some(r => r.key === k)) W.ids.delete(k);
  return html`<section class="karte runden" data-karte="${name}" data-fach="${fach}">
    <div class="kopfzeile"><span class="titel">${titel}</span><span class="kopfknoepfe">${rows.length ? html`<button class="neben gross" data-akt="rundenWahl">${W ? 'Fertig' : 'Auswählen'}</button>` : ''}${W ? '' : rechts}</span></div>
    ${rows.length ? html`<div class="zeilen">${sichtbar.map(r => (W
      ? html`<button class="zeile waehlbar" data-akt="rundeTipp" data-key="${r.key}" aria-pressed="${W.ids.has(r.key)}"><span class="kreis ${W.ids.has(r.key) ? 'an' : ''}">${ICON.haken}</span><span class="ztext"><b class="eine">${r.titel}</b><small>${r.unter}</small></span>${r.rechts ?? ''}</button>`
      : html`<div class="wisch" data-key="${r.key}"><div class="wischinhalt"><button class="zeile" data-akt="geh" data-weg="${r.weg}" data-halten="runde" data-key="${r.key}"><span class="ztext"><b class="eine">${r.titel}</b><small>${r.unter}</small></span>${r.rechts ?? ''}</button><button class="rundenmehr" data-akt="rundeMehr" data-key="${r.key}" aria-label="Mehr zu ${r.titel}">${ICON.mehr}</button><button class="wischweg" data-akt="rundeWeg" data-key="${r.key}">Löschen</button></div></div>`))}</div>`
      : html`<p class="leer">${leer}</p>`}
    ${rows.length > sichtbar.length ? html`<button class="textknopf alleknopf" data-akt="rundenAlleZeigen">Alle ${rows.length} ansehen</button>` : ''}
    ${W ? html`<div class="eleiste"><div class="schwebt"><button class="knopf zweit" data-akt="rundenAlle">Alle</button><button class="knopf zweit rot" data-akt="rundenWeg" ${W.ids.size ? '' : 'disabled'}>${W.ids.size ? `${W.ids.size} löschen` : 'Löschen'}</button></div></div>` : ''}
  </section>`;
}
const karteVon = el => el.closest('.runden'), schluessel = el => karteVon(el).dataset.karte;
function zaehleNeu(karte) {
  const k = karte.querySelector('[data-akt=rundenWeg]');
  for (const z of karte.querySelectorAll('.waehlbar')) { const an = wahl.ids.has(z.dataset.key); z.setAttribute('aria-pressed', an); z.firstElementChild.classList.toggle('an', an); }
  k.disabled = !wahl.ids.size;
  k.textContent = wahl.ids.size ? `${wahl.ids.size} löschen` : 'Löschen';
}
function mehr(el, x, y) {
  const fach = karteVon(el).dataset.fach, key = el.dataset.key, t = key.startsWith('t:') && finde(ordnerPfad(fach), 'tafeln', key.slice(2));
  menue(x, y, t ? t.titel || 'Whiteboard' : 'Versuch', [
    ...(t ? [{ text: 'Umbenennen', tu: () => import('./tafeln.js').then(m => m.umbenennen(fach, t.id)) }] : []),
    { text: 'Löschen', rot: true, tu: () => loeschen(fach, [key]) },
  ]);
}
Object.assign(aktionen, {
  rundenWahl(el) { wahl = wahl?.karte === schluessel(el) ? null : { karte: schluessel(el), ids: new Set() }; neu(); },
  rundenAlleZeigen(el) { alles.add(schluessel(el)); neu(); },
  rundeTipp(el) { const k = el.dataset.key; if (wahl.ids.has(k)) wahl.ids.delete(k); else wahl.ids.add(k); zaehleNeu(karteVon(el)); },
  rundenAlle(el) { const K = [...karteVon(el).querySelectorAll('.waehlbar')].map(z => z.dataset.key), voll = K.every(k => wahl.ids.has(k)); wahl.ids = new Set(voll ? [] : K); zaehleNeu(karteVon(el)); },
  rundenWeg(el) { if (wahl.ids.size) loeschen(karteVon(el).dataset.fach, [...wahl.ids]); },
  rundeWeg(el) { loeschen(karteVon(el).dataset.fach, [el.dataset.key]); },
  rundeMehr(el) { const r = el.getBoundingClientRect(); mehr(el, r.right - 220, r.bottom + 4); },
});
gehalten.runde = mehr;

// ── Nach links wischen zeigt „Löschen“ ────────────────────
const BREITE = () => parseFloat(getComputedStyle(document.documentElement).fontSize) * 5.5;
let g = null;
// Die Zeile bleibt stehen, damit man sieht, was man löscht: Nur der Knopf schiebt sich von rechts herein.
const zu = ausser => { for (const w of document.querySelectorAll('.wisch.offen')) if (w !== ausser) w.classList.remove('offen'); };
document.addEventListener('pointerdown', e => {
  const w = e.target.closest?.('.wisch'), i = e.target.closest?.('.wischinhalt');
  zu(w);
  if (!i || !e.isPrimary || e.button || e.target.closest('.wischweg')) return;
  g = { w, i, knopf: w.querySelector('.wischweg'), pid: e.pointerId, x: e.clientX, y: e.clientY, von: w.classList.contains('offen') ? -BREITE() : 0, x2: 0, an: false };
});
document.addEventListener('pointermove', e => {
  if (!g || e.pointerId !== g.pid) return;
  const dx = e.clientX - g.x, dy = e.clientY - g.y;
  if (!g.an) {
    if (Math.hypot(dx, dy) < 8) return;
    if (Math.abs(dy) > Math.abs(dx)) { g = null; return; }
    g.an = true; g.w.classList.add('zieht');
    try { g.i.setPointerCapture(g.pid); } catch { /* egal */ }
  }
  g.x2 = Math.max(-BREITE() * 1.25, Math.min(0, g.von + dx));
  g.knopf.style.transform = `translate3d(${Math.max(0, BREITE() + g.x2)}px,0,0)`;
});
const ende = e => {
  if (!g || e.pointerId !== g.pid) return;
  if (g.an) { g.w.classList.remove('zieht'); g.knopf.style.transform = ''; g.w.classList.toggle('offen', g.x2 < -BREITE() / 2); schluckeKlick(); }
  else if (g.von && e.type === 'pointerup') { g.w.classList.remove('offen'); schluckeKlick(); }   // Antippen der offenen Zeile schließt sie nur
  g = null;
};
document.addEventListener('pointerup', ende);
document.addEventListener('pointercancel', ende);
