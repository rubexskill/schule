// Whiteboard-Seite: füllt den ganzen Bildschirm. Darüber schweben unten nur kleine Leisten.
import { $, html, zeige, neueId, ICON, PFEIL, schmal } from './hilfe.js';
import { oeffne as ausGeraet, hole, setzeTafel, speichere, finde, beiAenderung, geraet, tafelPfad, ordnerPfad, SCHULE, PLAN } from './speicher.js';
import { holeTafel } from './sync.js';
import { mische } from './mischen.js';
import { erstelleBrett, neueSeite } from './brett.js';
import { TINTEN, MARKER } from './strich.js';
import { fach as holeFach, meineFaecher } from './faecher.js';
import { heuteDran, dranZeile } from './start.js';
import { frist, tag, kurzesDatum, wannWar } from './zeit.js';
import { aktionen } from './akt.js';
import { meldung, formular } from './blatt.js';
import { bildVon } from './bilder.js';
import { versteckt } from './runden.js';

const el = $('#tafel');
export let T = null;            // das offene Whiteboard: { w, fach, pfad, brett, eintrag, … }

// ── Werkzeuge (merkt sich das Gerät) ──────────────────────
const gross = Math.min(screen.width, screen.height) < 700;      // iPhone: Die Seite ist klein, also dickere Striche
const VOR = { art: 'stift', stift: { farbe: 'tinte', breite: gross ? 7 : 4.5 }, marker: { farbe: 'gelb', breite: 26 }, radierer: { breite: 14, genau: true }, lasso: {} };
let W = { ...VOR, ...geraet.hole('werkzeug', {}) };
const BREITEN = { stift: [2.5, 4.5, 7, 11], marker: [16, 26, 40], radierer: [7, 14, 32] };
const fingerZeichnet = () => geraet.hole('finger') ?? (gross || !matchMedia('(any-pointer:coarse)').matches);
function setzeWerkzeug(art, teil = {}) {
  W = { ...W, art, [art]: { ...W[art], ...teil } };
  geraet.setze('werkzeug', W);
  T?.brett.werkzeug({ art, ...W[art] });
  zeichneLeiste();
}
const hellFarbe = (art, f) => (art === 'marker' ? MARKER : TINTEN)[f]?.[grund() === 'dunkel' ? 'dunkel' : 'hell'];
const grund = () => T?.brett.seiten[T.brett.aktuelleSeite()]?.grund ?? 'hell';

// ── Öffnen ────────────────────────────────────────────────
const papierFuer = f => (['deutsch', 'englisch', 'ethik', 'geschichte', 'gemeinschaftskunde'].includes(f) ? 'liniert' : f === 'kunst' ? 'leer' : 'kariert');
export const erstePapiere = f => [geraet.hole('papier.' + f) ?? papierFuer(f), geraet.hole('grund') ?? 'hell'];

export async function oeffne(w, vorher) {
  await weg();
  const f = holeFach(w.fach), pfadO = ordnerPfad(f.id);
  const h = w.hausaufgabe && hole(SCHULE).hausaufgaben.find(x => x.id === w.hausaufgabe);
  const alt = h ? hole(pfadO).tafeln.find(t => t.hausaufgabe === h.id) : w.tafel && finde(pfadO, 'tafeln', w.tafel);
  const id = alt?.id ?? (h ? 'ha-' + h.id.replace(/[^\w-]/g, '').slice(0, 60) : (w.tafel ?? '').replace(/[^\w-]/g, '')) ?? neueId();
  const pfad = tafelPfad(f.id, id), n = ++nr;
  el.hidden = false;
  el.style.setProperty('--f', f.farbe);
  el.innerHTML = String(html`<div class="brett"></div><aside class="seitenleiste" aria-hidden="true" inert></aside>
    <button class="schwebt leisteknopf" data-t="leiste" aria-label="Seitenleiste">${ICON.leiste}</button>
    <div class="werkzeuge schwebt" role="toolbar" aria-label="Werkzeuge"></div><div class="klappe schwebt" hidden></div>
    <div class="wahlleiste schwebt" hidden></div><div class="lehrerleiste"></div>`);
  document.documentElement.classList.add('tafelauf');
  const L = $('.brett', el);
  await ausGeraet(pfad);
  if (n !== nr) return;
  T = { w, f, pfad, id, hausaufgabe: h?.id ?? alt?.hausaufgabe, eintrag: alt, klausur: w.klausur || alt?.klausur, leiste: false, weg: [], zuletzt: [], offen: false, neu: false };
  T.brett = erstelleBrett(L, {
    fingerZeichnet,
    holeBild: bildVon,
    beiAenderung: (art, ids) => { if (ids) T.weg.push(...ids); if (art !== 'bild') sichereBald(); if (art === 'seiten' || art === 'seite') zeichneLeiste(); T.beiAenderung?.(art); },
    beiAnsicht: ruhe => { if (ruhe) zeichneLeiste(); T?.beiAnsicht?.(ruhe); },
    beiStift: an => { el.classList.toggle('schreibt', an); if (an) klappZu(); T.beiStift?.(an); },
    beiRueckgaengig: zeichneLeiste,
    beiAuswahl: legeWahl,
    radiereLehrer: (...a) => T?.radiereLehrer?.(...a),
    tipp: (...a) => { klappZu(); T?.tipp?.(...a); },
  });
  const auf = () => {
    let s = hole(pfad).seiten.toSorted((a, b) => (a.nr ?? 0) - (b.nr ?? 0));
    T.zuletzt = hole(pfad).seiten;
    if (!s.length) {
      const [p, g] = erstePapiere(f.id);
      s = [neueSeite(p, g, h ? { kopf: { klein: [f.name, frist(h.bis)].filter(Boolean).join(' · '), text: h.aufgabe || 'Hausaufgabe' } } : {})];
      T.leer = true;
    } else T.leer = false;
    T.brett.setze(s, { erste: true });
    T.nachSetzen?.();
  };
  auf();
  T.brett.werkzeug({ art: W.art, ...W[W.art] });
  zeichneLeiste();
  el.animate?.([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: vorher ? 260 : 1, easing: 'cubic-bezier(.32,.72,0,1)' });
  // Steht in der Zentrale etwas Neueres (vom anderen Gerät)? Kommt über beiAenderung herein.
  T.abhoerer = beiAenderung((p, quelle) => { if (p === pfad && quelle === 'sync') vonFern(); if (T?.leiste && [SCHULE, PLAN, pfadO].includes(p)) zeichneSeitenleiste(); });
  if (T.leer && w.blatt) blattAuflegen(w.blatt);
  const warLeer = T.leer;
  holeTafel(pfad).then(d => { if (T?.pfad === pfad && warLeer && T.leer && d.seiten.length) auf(); });
  const mehr = await import('./lehrer.js').catch(e => (console.error(e), null));
  if (T?.pfad === pfad) { T.leisteZu = () => leiste(false); T.sichere = sichere; T.verzeichne = () => { if (!T.eintrag) merke(); }; mehr?.richteEin(T, el); }
}
let nr = 0;

/** Ein Blatt aus dem Ordner als Seiten auflegen (Link „Auf dem Whiteboard bearbeiten“). */
async function blattAuflegen(id) {
  const t = T, e = finde(ordnerPfad(t.f.id), 'eintraege', id);
  if (!e) return;
  try {
    const { seitenAus, merkeBenutzt } = await import('./hinzufuegen.js'), s = await seitenAus(e, t.brett.seiten[0]);
    if (T !== t || !s.length) return;
    const erste = t.brett.seiten[0].id;
    s.forEach((x, i) => t.brett.neueSeite(x, i + 1, false));
    t.brett.entferneSeite(erste);
    merkeBenutzt(t.f.id, id);
  } catch (x) { meldung(x.message); }
}
/** Vom anderen Gerät ist etwas gekommen: mit dem mischen, was hier noch nicht gesichert ist. */
function vonFern() {
  if (!T) return;
  if (T.brett.zeichnet) return void setTimeout(vonFern, 600);
  const fern = hole(T.pfad).seiten;
  if (T.leer && !T.offen) { if (fern.length) { T.leer = false; T.zuletzt = fern; T.brett.setze(fern, { erste: true }); T.nachSetzen?.(); } return; }
  const neu = T.offen ? mische({ seiten: T.zuletzt }, { seiten: T.brett.seiten }, { seiten: fern }).seiten.filter(s => !T.weg.includes(s.id)) : fern;
  T.zuletzt = fern;
  if (neu.length) { T.brett.setze(neu.toSorted((a, b) => (a.nr ?? 0) - (b.nr ?? 0))); T.nachSetzen?.(); }
}

// ── Sichern ───────────────────────────────────────────────
let uhr = 0;
function sichereBald() { T.offen = T.neu = true; T.leer = false; clearTimeout(uhr); uhr = setTimeout(sichere, 600); if (!T.eintrag) merke(); }
export function sichere() {
  clearTimeout(uhr);
  if (!T?.offen || T.still?.()) return;
  if (T.brett.zeichnet) return void (uhr = setTimeout(sichere, 400));
  T.offen = false;
  // Die Reihenfolge steckt in `nr`, damit sie auch nach dem Mischen zweier Geräte stimmt.
  const s = T.brett.seiten;
  let vor = 0, anders = false;
  const mit = s.map(x => { if (x.nr > vor) { vor = x.nr; return x; } anders = true; return { ...x, nr: ++vor }; });
  if (anders) T.brett.setze(mit);
  T.zuletzt = T.brett.seiten;
  setzeTafel(T.pfad, T.brett.seiten, T.weg.splice(0));
}
/** Eintrag im Verzeichnis des Fachs. Nur beim ersten Strich und beim Verlassen, sonst gäbe es ständig neue Commits. */
function merke() {
  if (T.still?.()) return;
  const h = T.hausaufgabe && hole(SCHULE).hausaufgaben.find(x => x.id === T.hausaufgabe), da = finde(ordnerPfad(T.f.id), 'tafeln', T.id);
  T.eintrag = speichere(ordnerPfad(T.f.id), 'tafeln', {
    titel: h?.aufgabe || T.w.thema || `Whiteboard vom ${kurzesDatum(tag())}`, ...da, id: T.id, anzahl: T.brett.seiten.length,
    ...(T.hausaufgabe && { hausaufgabe: T.hausaufgabe }), ...(T.klausur && { klausur: T.klausur }),
  });
  T.neu = false;
}
function festhalten() { if (!T) return; sichere(); if (T.neu) merke(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) festhalten(); });
addEventListener('pagehide', festhalten);

export async function weg() {
  nr++;
  if (!T) { el.hidden = true; return; }
  const t = T;
  try { await t.schliesse?.(); } catch (e) { console.warn(e); }
  if (T !== t) return;
  if (t.brett.zeichnet) t.brett.werkzeug({});
  festhalten();
  t.abhoerer?.();
  T = null;
  clearTimeout(uhr);
  t.brett.weg();
  el.hidden = true;
  el.innerHTML = '';
  el.className = '';
  document.documentElement.classList.remove('tafelauf');
}

// ── Leiste unten ──────────────────────────────────────────
const NAMEN = { stift: 'Stift', marker: 'Marker', radierer: 'Radierer', lasso: 'Lasso' };
const farbPunkt = (art, f) => html`<button class="farbe" data-t="farbe" data-wert="${f}" aria-label="${(art === 'marker' ? MARKER : TINTEN)[f].name}" aria-pressed="${W[art].farbe === f ? 'true' : 'false'}"><i style="background:${hellFarbe(art, f)}"></i></button>`;
export function zeichneLeiste() {
  if (!T) return;
  const l = $('.werkzeuge', el), zu = !!T.zu, a = W.art, farben = a === 'stift' ? Object.keys(TINTEN) : a === 'marker' ? Object.keys(MARKER) : [];
  l.classList.toggle('zu', zu);
  el.classList.toggle('dunkelpapier', grund() === 'dunkel');
  zeige(l, zu ? html`<button class="wz an" data-t="auf" aria-label="Werkzeuge zeigen" style="--w:${hellFarbe(a, W[a]?.farbe) ?? '#fff'}">${ICON[a]}</button>` : html`
    ${Object.keys(NAMEN).map(k => html`<button class="wz ${a === k ? 'an' : ''}" data-t="werkzeug" data-wert="${k}" aria-label="${NAMEN[k]}" aria-pressed="${a === k ? 'true' : 'false'}" style="--w:${hellFarbe(k, W[k].farbe) ?? '#fff'}">${ICON[k]}</button>`)}
    ${farben.length ? html`<span class="trenner nurbreit"></span><span class="farben nurbreit">${farben.map(f => farbPunkt(a, f))}</span>` : ''}<span class="trenner"></span>
    <button class="wz" data-t="zurueck" aria-label="Rückgängig" ${T.brett?.kannZurueck() ? '' : 'disabled'}>${ICON.zurueck}</button><button class="wz nurbreit" data-t="vor" aria-label="Wiederholen" ${T.brett?.kannVor() ? '' : 'disabled'}>${ICON.vor}</button>
    <button class="wz" data-t="mehr" aria-label="Seite und Papier">${ICON.mehr}</button><button class="wz klein" data-t="zu" aria-label="Werkzeuge einklappen">${ICON.runter}</button>`);
}
const klappe = () => $('.klappe', el);
export function klappZu() { const k = klappe(); if (k && !k.hidden) { k.hidden = true; k.dataset.art = ''; } }
function klappAuf(art, inhalt, an) {
  const k = klappe();
  if (!k.hidden && k.dataset.art === art) return klappZu();
  k.dataset.art = art; k.hidden = false;
  k.innerHTML = String(inhalt);
  const r = an.getBoundingClientRect(), b = k.offsetWidth, l = $('.werkzeuge', el).getBoundingClientRect();
  k.style.left = `max(calc(env(safe-area-inset-left,0px) + 12px),min(${Math.round(r.left + r.width / 2 - b / 2)}px,calc(100% - env(safe-area-inset-right,0px) - ${b + 12}px)))`;
  const unten = Math.round(el.offsetHeight - l.top + 10);
  k.style.bottom = unten + 'px';
  k.style.maxHeight = `calc(100% - ${unten + 8}px - var(--oben))`;      // iPhone quer: rollt, statt oben abgeschnitten zu sein
  k.animate?.([{ opacity: 0, transform: 'translateY(8px) scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.32,.72,0,1)' });
}
function feinheiten(a) {
  if (a === 'lasso') return html`<p class="ktext">Kringel etwas ein. Dann kannst du es verschieben, größer machen, färben oder löschen.</p>`;
  const max = Math.max(...BREITEN[a]), farben = a === 'stift' ? Object.keys(TINTEN) : a === 'marker' ? Object.keys(MARKER) : [];
  return html`${farben.length ? html`<div class="farben nurschmal">${farben.map(f => farbPunkt(a, f))}</div>` : ''}
    <div class="breiten">${BREITEN[a].map(b => html`<button data-t="breite" data-wert="${b}" aria-label="Breite ${b}" aria-pressed="${W[a].breite === b ? 'true' : 'false'}"><i style="width:${8 + b / max * 20}px;height:${8 + b / max * 20}px;background:${hellFarbe(a, W[a].farbe) ?? 'transparent'}" class="${a === 'radierer' ? 'hohl' : ''}"></i></button>`)}</div>
    ${a === 'radierer' ? html`<div class="umschalter"><button data-t="genau" data-wert="1" aria-pressed="${W[a].genau ? 'true' : 'false'}">Genau</button><button data-t="genau" aria-pressed="${W[a].genau ? 'false' : 'true'}">Ganzer Strich</button></div><button class="kzeile rottext" data-t="leeren">Seite leeren</button>` : ''}`;
}
const PAPIERE = [['kariert', 'Kariert'], ['liniert', 'Liniert'], ['punkte', 'Punkte'], ['leer', 'Leer']];
function mehrInhalt() {
  const i = T.brett.aktuelleSeite(), s = T.brett.seiten[i];
  return html`<p class="ktitel">Seite ${i + 1} von ${T.brett.seiten.length}</p>
    <div class="umschalter">${PAPIERE.map(([k, t]) => html`<button data-t="papier" data-wert="${k}" aria-pressed="${s.papier === k && !s.bild ? 'true' : 'false'}">${t}</button>`)}</div>
    <div class="umschalter"><button data-t="grund" data-wert="hell" aria-pressed="${s.grund !== 'dunkel' ? 'true' : 'false'}">Hell</button><button data-t="grund" data-wert="dunkel" aria-pressed="${s.grund === 'dunkel' ? 'true' : 'false'}">Dunkel</button></div>
    <button class="kzeile" data-t="foto">${ICON.kamera} Foto oder PDF als Seite</button>
    ${(T.mehrPunkte ?? []).map((p, n) => html`<button class="kzeile" data-t="extra" data-wert="${n}">${p.icon} ${p.text()}</button>`)}
    <label class="kzeile">${ICON.stift}<span>Mit dem Finger zeichnen</span><input type="checkbox" role="switch" class="schalter" data-t="finger" ${fingerZeichnet() ? 'checked' : ''}></label>
    <button class="kzeile" data-t="name">${ICON.seite} Whiteboard umbenennen</button>
    <button class="kzeile rottext" data-t="seiteWeg">${ICON.muell} Diese Seite löschen</button>`;
}

const TUN = {
  leiste: () => leiste(!T.leiste),
  werkzeug(k, b) { if (W.art === k) return klappAuf(k, feinheiten(k), b); klappZu(); setzeWerkzeug(k); },
  farbe(f) { setzeWerkzeug(W.art, { farbe: f }); if (!klappe().hidden) klappe().innerHTML = String(feinheiten(W.art)); },
  breite(b) { setzeWerkzeug(W.art, { breite: Number(b) }); klappe().innerHTML = String(feinheiten(W.art)); },
  genau(an) { setzeWerkzeug('radierer', { genau: !!an }); klappe().innerHTML = String(feinheiten('radierer')); },
  leeren() { klappZu(); const s = T.brett.seiten[T.brett.aktuelleSeite()]; T.brett.leere(s.id); T.leereLehrer?.(s.id); meldung('Seite geleert', { text: 'Rückgängig', tu: () => T?.brett.rueckgaengig() }); },
  zurueck() { T.brett.rueckgaengig(); zeichneLeiste(); }, vor() { T.brett.wiederholen(); zeichneLeiste(); },
  mehr: (_, b) => klappAuf('mehr', mehrInhalt(), b),
  zu() { klappZu(); T.zu = true; zeichneLeiste(); }, auf() { T.zu = false; zeichneLeiste(); },
  papier(k) { const s = T.brett.seiten[T.brett.aktuelleSeite()]; geraet.setze('papier.' + T.f.id, k); T.brett.aendere(s.id, { papier: k }); klappe().innerHTML = String(mehrInhalt()); },
  grund(k) { geraet.setze('grund', k); for (const s of T.brett.seiten) if (s.grund !== k) T.brett.aendere(s.id, { grund: k }); klappe().innerHTML = String(mehrInhalt()); zeichneLeiste(); },
  finger(_, b) { geraet.setze('finger', b.checked); },
  extra(n) { klappZu(); T.mehrPunkte[n].tu(); },
  async foto() { klappZu(); (await import('./hinzufuegen.js')).alsSeiten(T); },
  name() {
    klappZu();
    T.still = null;
    if (!T.eintrag) merke();
    formular({ titel: 'Whiteboard', felder: [{ name: 'titel', text: 'Name' }], werte: T.eintrag, speichern: w => { if (!w.titel) return 'Gib einen Namen ein.'; T.eintrag = speichere(ordnerPfad(T.f.id), 'tafeln', { ...finde(ordnerPfad(T.f.id), 'tafeln', T.id), titel: w.titel }); } });
  },
  seiteWeg() { klappZu(); const z = T.brett.entferneSeite(T.brett.seiten[T.brett.aktuelleSeite()].id); if (z) meldung('Seite gelöscht', { text: 'Rückgängig', tu: () => T && z() }); },
  verdoppeln: () => T.brett.verdoppleAuswahl(), loeschen: () => T.brett.loescheAuswahl(), faerben: f => T.brett.faerbeAuswahl(f),
  start: () => aktionen.geh({ dataset: { weg: '' } }),
};
el.addEventListener('click', e => {
  if (!T) return;
  const b = e.target.closest('[data-t]');
  if (b && !(b.matches('input') && e.type !== 'click')) return TUN[b.dataset.t]?.(b.dataset.wert, b);
  if (!e.target.closest('.klappe,.schwebt')) klappZu();
});
el.addEventListener('pointerdown', e => { if (T && !e.target.closest('.schwebt,.seitenleiste')) klappZu(); }, true);

/** Kleine Leiste über dem, was mit dem Lasso eingefangen ist. */
function legeWahl(a, r) {
  const l = $('.wahlleiste', el);
  if (!a) { l.hidden = true; return; }
  if (l.hidden) { l.hidden = false; zeige(l, html`${Object.keys(TINTEN).map(f => html`<button class="farbe" data-t="faerben" data-wert="${f}" aria-label="${TINTEN[f].name}"><i style="background:${TINTEN[f][grund()]}"></i></button>`)}<span class="trenner"></span><button class="wz text" data-t="verdoppeln">Kopieren</button><button class="wz text rottext" data-t="loeschen">Löschen</button>`); }
  if (!r) return;
  const b = l.offsetWidth, h = l.offsetHeight, y = r[1] - h - 14;
  l.style.left = Math.max(12, Math.min(innerWidth - b - 12, r[0] + r[2] / 2 - b / 2)) + 'px';
  l.style.top = Math.max(T.brett.ansicht.oben + 44, y > T.brett.ansicht.oben + 44 ? y : Math.min(innerHeight - h - 90, r[1] + r[3] + 14)) + 'px';
}

// ── Seitenleiste ──────────────────────────────────────────
export function leiste(an) {
  if (!T || an === T.leiste) return;
  if (an) T.quelle?.zu();
  T.leiste = an;
  klappZu();
  const s = $('.seitenleiste', el);
  if (an) zeichneSeitenleiste();
  el.classList.toggle('mitleiste', an);
  s.inert = !an;
  s.setAttribute('aria-hidden', String(!an));
  if (!schmal.matches) T.brett.rand(an ? s.offsetWidth : 0);
}
function zeichneSeitenleiste() {
  const D = heuteDran(), boards = hole(ordnerPfad(T.f.id)).tafeln.filter(t => t.id !== T.id && !versteckt('t:' + t.id)).toSorted((a, b) => (b.geaendert ?? '').localeCompare(a.geaendert ?? '')).slice(0, 5);
  zeige($('.seitenleiste', el), html`<div class="sliste">
    <button class="szeile" data-akt="geh" data-weg=""><span class="fzeichen">${ICON.haus}</span><b>Startseite</b></button>
    <button class="szeile" data-akt="geh" data-weg="fach=${T.f.id}" style="--f:${T.f.farbe}"><span class="fzeichen">${T.f.icon}</span><b class="eine">${T.f.name}</b>${PFEIL}</button>
    <h3>Heute dran</h3>${D.length ? D.slice(0, 5).map(dranZeile) : html`<p class="leer">Alles erledigt.</p>`}
    ${boards.length ? html`<h3>Whiteboards in ${T.f.kurz ?? T.f.name}</h3>${boards.map(t => html`<button class="szeile klein" data-akt="geh" data-weg="fach=${T.f.id}&tafel=${t.id}"><b class="eine">${t.titel || 'Whiteboard'}</b><small>${wannWar(t.geaendert)}</small></button>`)}` : ''}
    <h3>Fächer</h3><div class="sfaecher">${meineFaecher().map(f => html`<button class="sfach" data-akt="geh" data-weg="fach=${f.id}" style="--f:${f.farbe}"><span class="fzeichen">${f.icon}</span><small>${f.kurz ?? f.name}</small></button>`)}</div></div>`);
}
let breitVor = innerWidth;
addEventListener('resize', () => { if (T && innerWidth !== breitVor) klappZu(); breitVor = innerWidth; });
addEventListener('masse', () => { if (T?.leiste) T.brett.rand(schmal.matches ? 0 : $('.seitenleiste', el).offsetWidth, 0); });

addEventListener('keydown', e => {
  if (!T || e.target.matches?.('input,textarea')) return;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) T.brett.wiederholen(); else T.brett.rueckgaengig(); zeichneLeiste(); }
  if ((e.key === 'Backspace' || e.key === 'Delete') && T.brett.auswahl) T.brett.loescheAuswahl();
});

