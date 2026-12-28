// Vokabeltrainer: Liste fotografieren, täglich abfragen (Karten, tippen, sprechen), Stand für den Vokabeltest
import { $, html, zeige, ICON, PFEIL, mehrzahl, neueId, vibriere } from './hilfe.js';
import { hole, speichere, speichereAlle, aendere, entferne, finde, SCHULE, VOKABELN, ANSICHT, PLAN, POOL, geraet } from './speicher.js';
import { fach as holeFach, istVokabelTest } from './faecher.js';
import { kommende, inTagen, setzeLernstand, klausur } from './lernen.js';
import { alle, faellige, nachAntwort, anteilSicher, vergleiche, SITZT } from './vokabelplan.js';
import { frage, teil, S, hatSchluessel } from './gemini.js';
import { waehleDateien } from './hinzufuegen.js';
import { verkleinere } from './bilder.js';
import { seitenkopf } from './fach.js';
import { aktionen, gehalten } from './akt.js';
import { blatt, menue, meldung } from './blatt.js';
import { klausurForm } from './formulare.js';
import { hoereZu, kannSprache, sprachFehler } from './sprache.js';
import { kurzesDatum, tag } from './zeit.js';

export const dateien = p => [VOKABELN, SCHULE, ANSICHT, PLAN, POOL].includes(p);
const tests = () => kommende('englisch').filter(istVokabelTest);
const listen = () => hole(VOKABELN).listen.toSorted((a, b) => (b.datum ?? '').localeCompare(a.datum ?? ''));
/** Der Test einer Liste kommt aus dem Dashboard. In der Datei steht nur, zu welchem sie gehört, und dessen Datum für die Planung. */
function gleicheTests() {
  for (const l of hole(VOKABELN).listen) { const k = l.klausur && klausur(l.klausur); if (l.klausur && (k?.datum ?? '') !== (l.test ?? '')) aendere(VOKABELN, 'listen', l.id, { test: k?.datum ?? '' }); }
}
export const betritt = gleicheTests;
const zumTest = id => hole(VOKABELN).listen.filter(l => l.klausur === id).flatMap(l => alle(l.id));
/** Lernstand des Vokabeltests im Dashboard = wie viel sicher sitzt. */
const meldeStand = () => { for (const k of tests()) { const v = zumTest(k.id); if (v.length) setzeLernstand(k.id, anteilSicher(v)); } };

export function zeichne(el) {
  const f = holeFach('englisch'), V = alle(), D = faellige(), L = listen(), T = tests(), sicher = V.filter(v => (v.stufe ?? 0) >= SITZT).length;
  zeige(el, html`<div class="fachseite vorseite" style="--f:${f.farbe}">${seitenkopf('Vokabeltrainer', f.name)}
    ${!V.length ? html`<section class="karte mitte"><p class="leer"><b>Noch keine Vokabeln</b>Fotografier deine Liste. Die Wortpaare werden von selbst ausgelesen.</p></section>` : html`<section class="karte vkopf"><div class="vzeile"><span class="links"><b>${D.length ? `${D.length} heute dran` : 'Für heute fertig'}</b><small>${mehrzahl(V.length, 'Vokabel', 'Vokabeln')}, ${sicher} sitzen sicher</small></span></div>
      <div class="vstand"><span class="balken"><i style="width:${anteilSicher(V)}%"></i></span><b class="ziffern">${anteilSicher(V)} %</b></div></section>
      <button class="knopf blau los" data-akt="abfrage">${ICON.karten}<span>${D.length ? 'Abfrage starten' : 'Trotzdem üben'}</span></button>`}
    ${T.map(k => { const v = zumTest(k.id); return html`<button class="karte markerzeile" data-akt="vokTest" data-id="${k.id}"><span class="links"><b>Vokabeltest ${inTagen(k.datum).replace('T.', 'Tagen')}</b><small>${v.length ? `${mehrzahl(v.length, 'Vokabel', 'Vokabeln')} · ${anteilSicher(v)} % sicher` : 'Noch keine Liste dazu. Tipp hier und wähl eine aus.'}</small></span>${PFEIL}</button>`; })}
    <div class="ordnerknoepfe"><button class="knopf ${V.length ? 'zweit' : 'blau'}" data-akt="vokFoto" data-kamera="1">${ICON.kamera} Liste</button><button class="knopf zweit" data-akt="vokFoto">${ICON.datei} Datei</button><button class="knopf zweit" data-akt="vokTippen">${ICON.stift} Tippen</button></div>
    ${L.length ? html`<section class="karte"><span class="titel">Listen</span><div class="zeilen">${L.map(l => { const v = alle(l.id); return html`<button class="zeile" data-akt="vokListe" data-halten="vokListe" data-id="${l.id}"><span class="ztext"><b class="eine">${l.titel || 'Liste'}</b><small>${mehrzahl(v.length, 'Vokabel', 'Vokabeln')} · ${kurzesDatum(l.datum)}${l.test ? ` · Test ${kurzesDatum(l.test)}` : ''}</small></span><em class="ziffern">${anteilSicher(v)} %</em>${PFEIL}</button>`; })}</div></section>` : ''}
    ${T.length ? '' : html`<button class="neben gross mitte" data-akt="vokTestNeu">Vokabeltest eintragen</button>`}
  </div>`);
}

// ── Listen ────────────────────────────────────────────────
const LISTE = {
  system: 'Du liest eine Vokabelliste Englisch–Deutsch aus einem Foto (Buch, Heft oder Arbeitsblatt). Gib jedes Wortpaar genau so wieder, wie es dasteht. Übersetze nur, wenn eine Seite fehlt. Mehrere Bedeutungen mit Komma trennen. Lautschrift, Beispielsätze, Seitenzahlen und Nummern lässt du weg. Was unleserlich ist, lass weg.',
  schema: S.objekt({ titel: S.text('Überschrift der Liste, z. B. „Unit 3“. Sonst leer.'), paare: S.liste(S.objekt({ en: S.text('Englisch, Verben mit „to“'), de: S.text('Deutsch') })) }),
};
/** Paare prüfen, ändern, ergänzen, einem Test zuordnen. l = vorhandene Liste oder leer */
function listenBlatt({ titel = '', paare = [], l } = {}) {
  let P = paare.map(p => ({ ...p })), name = titel, test = l ? l.klausur ?? '' : tests()[0]?.id ?? '', anders = !l && P.length > 0;
  const frisch = () => { if (P.at(-1)?.en || P.at(-1)?.de || !P.length) P.push({ en: '', de: '' }); };
  frisch();
  const T = tests();
  const b = blatt({
    titel: l ? 'Liste' : 'Neue Liste', abbruch: true, art: 'breit', geaendert: () => anders, rechts: html`<button class="fertigknopf" data-ok>Sichern</button>`,
    inhalt: () => html`<div class="gruppe"><label class="zfeld"><span>Name</span><input name="titel" value="${name}" placeholder="z. B. Unit 3" autocomplete="off"></label></div>
      ${T.length ? html`<div class="feld"><span>Für den Test</span><div class="auswahl">${T.map(k => html`<button type="button" data-test="${k.id}" aria-pressed="${test === k.id ? 'true' : 'false'}">${kurzesDatum(k.datum)}</button>`)}<button type="button" data-test="" aria-pressed="${test ? 'false' : 'true'}">keinen</button></div></div>` : ''}
      <div class="gruppe paare">${P.map((p, i) => html`<div class="gzl paar"><input data-i="${i}" data-s="en" value="${p.en}" placeholder="Englisch" lang="en" autocomplete="off" autocapitalize="off" autocorrect="off"><input data-i="${i}" data-s="de" value="${p.de}" placeholder="Deutsch" autocomplete="off" autocapitalize="off"><button class="wegx" data-weg="${i}" aria-label="Entfernen">${ICON.zu}</button></div>`)}</div>
      <button class="knopf zweit" data-dazu>${ICON.plus} Zeile</button>`,
  });
  const auf = (i, s) => $(`[data-i="${i}"][data-s="${s}"]`, b.el)?.focus({ preventScroll: false });
  b.el.addEventListener('input', e => { anders = true; if (e.target.name === 'titel') name = e.target.value; else if (e.target.dataset.i) P[e.target.dataset.i][e.target.dataset.s] = e.target.value; });
  b.el.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.dataset.i) return; e.preventDefault(); const i = Number(e.target.dataset.i); if (e.target.dataset.s === 'en') return auf(i, 'de'); if (i === P.length - 1) { frisch(); b.neu(); } auf(i + 1, 'en'); });
  b.el.addEventListener('click', e => {
    const z = s => e.target.closest(s);
    if (z('[data-weg]')) { P.splice(Number(z('[data-weg]').dataset.weg), 1); anders = true; b.neu(); }
    if (z('[data-dazu]')) { frisch(); b.neu(); auf(P.length - 1, 'en'); }
    if (z('[data-test]')) { test = z('[data-test]').dataset.test; anders = true; b.neu(); }
    if (!z('[data-ok]')) return;
    const gut = P.map(p => ({ ...p, en: p.en.trim(), de: p.de.trim() })).filter(p => p.en && p.de);
    if (!gut.length) return meldung('Trag mindestens ein Wortpaar ein.');
    const id = l?.id ?? neueId(), da = new Set(gut.map(p => p.id).filter(Boolean));
    speichere(VOKABELN, 'listen', { ...l, id, titel: name.trim() || `Liste vom ${kurzesDatum(tag())}`, datum: l?.datum ?? tag(), klausur: test || undefined, test: klausur(test)?.datum ?? '' });
    for (const v of alle(id)) if (!da.has(v.id)) entferne(VOKABELN, 'vokabeln', v.id);
    // Was es schon gibt, behält seine Stufe
    speichereAlle(VOKABELN, 'vokabeln', gut.map(p => ({ ...(p.id ? finde(VOKABELN, 'vokabeln', p.id) : {}), id: p.id ?? neueId(), en: p.en, de: p.de, liste: id })));
    meldeStand();
    b.zu();
    meldung(l ? 'Gesichert ✓' : `${mehrzahl(gut.length, 'Vokabel', 'Vokabeln')} gesichert`);
  });
}
aktionen.vokTippen = () => listenBlatt();
aktionen.vokListe = el => { const l = finde(VOKABELN, 'listen', el.dataset.id); if (l) listenBlatt({ titel: l.titel, paare: alle(l.id).map(({ id, en, de }) => ({ id, en, de })), l }); };
gehalten.vokListe = (el, x, y) => {
  const id = el.dataset.id, l = finde(VOKABELN, 'listen', id);
  menue(x, y, l?.titel, [{ text: 'Nur diese üben', tu: () => abfrage(alle(id)) }, { text: 'Löschen', rot: true, tu: () => {
    const v = alle(id), z = [entferne(VOKABELN, 'listen', id), ...v.map(x => entferne(VOKABELN, 'vokabeln', x.id))];
    meldung('Liste gelöscht', { text: 'Rückgängig', tu: () => z.forEach(f => f?.()) });
  } }]);
};
aktionen.vokFoto = async el => {
  if (!hatSchluessel()) return meldung('Trag zuerst deinen Gemini-Schlüssel ein.', { text: 'Einstellungen', tu: () => aktionen.einstellungen() });
  const D = await waehleDateien({ kamera: !!el.dataset.kamera });
  if (!D.length) return;
  let weg = false;
  const stopp = new AbortController();
  const b = blatt({ titel: 'Neue Liste', abbruch: true, beimZu: () => { weg = true; stopp.abort(); }, inhalt: html`<div class="rechnet"><i></i><p class="hinweis">Die Wortpaare werden gelesen …</p></div>` });
  try {
    const teile = [];
    for (const d of D.slice(0, 8)) teile.push(await teil(d.type === 'application/pdf' ? new Blob([await d.arrayBuffer()], { type: d.type }) : await verkleinere(d)));
    const a = await frage([...teile, 'Lies die Vokabelliste aus.'], { art: 'viel', wofuer: 'Vokabelliste lesen', schema: LISTE.schema, system: LISTE.system, signal: stopp.signal });
    if (weg) return;
    const paare = (a.paare ?? []).filter(p => p?.en && p?.de).map(p => ({ en: String(p.en), de: String(p.de) }));
    if (!paare.length) throw new Error('Da waren keine Wortpaare zu erkennen. Mach das Foto gerade und bei gutem Licht.');
    b.zu();
    listenBlatt({ titel: a.titel ?? '', paare });
  } catch (e) { if (!weg) { b.zu(); meldung(e.message, null, 6000); } }
};
aktionen.vokTestNeu = () => klausurForm({ art: 'test', fach: 'Englisch Vokabeln' }, holeFach('englisch'));
aktionen.vokTest = el => {
  const r = el.getBoundingClientRect(), k = klausur(el.dataset.id), v = zumTest(k.id);
  menue(r.left + 24, r.top + 50, 'Vokabeltest', [
    ...(v.length ? [{ text: 'Alles dazu abfragen', tu: () => abfrage(v) }] : []),
    ...listen().filter(l => l.klausur !== k.id).slice(0, 6).map(l => ({ text: `„${l.titel}“ dazunehmen`, tu: () => { aendere(VOKABELN, 'listen', l.id, { klausur: k.id, test: k.datum }); meldeStand(); } })),
    { text: 'Termin ändern', tu: () => klausurForm(k, null, gleicheTests) },
  ]);
};

// ── Abfrage ───────────────────────────────────────────────
const sage = (text, spr) => { try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/\([^)]*\)/g, '')); u.lang = spr; const v = speechSynthesis.getVoices().find(v => v.lang.replace('_', '-') === spr); if (v) u.voice = v; speechSynthesis.speak(u); } catch { /* ohne Ton */ } };
const mische = l => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
aktionen.abfrage = () => { const d = faellige(); abfrage(d.length ? d : mische(alle()).sort((a, b) => (a.stufe ?? 0) - (b.stufe ?? 0)).slice(0, 20)); };

export function abfrage(vok) {
  if (!vok.length) return;
  const S = mische(vok).map(v => v.id), anzahl = S.length, erst = new Map();
  let art = geraet.hole('vokArt', 'karten'), richtung = geraet.hole('vokRichtung', 'en'), v = null, nach = 'en', stand = 'frage', urteil = '', stopp = null, letzter = '';
  const b = blatt({
    titel: 'Abfrage', art: 'abfrage', beimZu: () => { stopp?.(); try { speechSynthesis.cancel(); } catch { /* egal */ } meldeStand(); },
    inhalt: html`<div class="vstand"><span class="balken"><i data-fort></i></span><b class="ziffern" data-zahl></b></div>
      <button class="wortkarte" data-karte><small data-sprache></small><b data-wort></b><span data-loesung></span><em data-urteil></em></button>
      <div class="tippzeile" data-tippen hidden><input class="eingabe" data-feld aria-label="Antwort" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="go"></div>
      <div class="knoepfe" data-knoepfe></div>
      <div class="vwahl"><div class="auswahl" data-art>${[['karten', 'Karten'], ['tippen', 'Tippen'], ['sprechen', 'Sprechen']].map(([k, t]) => html`<button data-a="${k}">${t}</button>`)}</div>
        <div class="auswahl" data-richtung>${[['en', 'DE → EN'], ['de', 'EN → DE'], ['beide', 'Gemischt']].map(([k, t]) => html`<button data-r="${k}">${t}</button>`)}</div></div>`,
  });
  const q = s => $(`[data-${s}]`, b.el), feld = q('feld');
  const naechste = () => {
    stopp?.();
    v = null;
    while (S.length && !(v = finde(VOKABELN, 'vokabeln', S[0]))) S.shift();
    if (!v) return ende();
    nach = richtung === 'beide' ? (Math.random() < .5 ? 'en' : 'de') : richtung;
    stand = 'frage'; urteil = ''; letzter = ''; feld.value = '';
    male();
    if (art === 'sprechen') hoere();
  };
  const male = () => {
    const vor = nach === 'en' ? 'de' : 'en', offen = stand === 'frage', gut = urteil === 'richtig' || urteil === 'fast';
    q('fort').style.width = `${(anzahl - new Set(S).size) / anzahl * 100}%`; q('zahl').textContent = `${new Set(S).size} übrig`;
    q('sprache').textContent = nach === 'en' ? 'Auf Englisch?' : 'Auf Deutsch?';
    q('wort').textContent = v[vor]; q('loesung').textContent = offen ? '' : v[nach];
    q('urteil').textContent = offen ? '' : art === 'karten' ? '' : urteil === 'richtig' ? 'Richtig' : urteil === 'fast' ? 'Fast, achte auf die Schreibweise' : letzter ? `Du: ${letzter}` : 'Merk es dir';
    q('karte').dataset.u = offen || art === 'karten' ? '' : gut ? 'gut' : 'schlecht';
    q('tippen').hidden = art !== 'tippen';
    for (const x of b.el.querySelectorAll('[data-a]')) x.setAttribute('aria-pressed', x.dataset.a === art);
    for (const x of b.el.querySelectorAll('[data-r]')) x.setAttribute('aria-pressed', x.dataset.r === richtung);
    zeige(q('knoepfe'), offen ? (art === 'karten' ? html`<button class="knopf blau" data-k="umdrehen">Umdrehen</button>` : art === 'tippen' ? html`<button class="knopf zweit" data-k="weissnicht">Weiß ich nicht</button><button class="knopf blau" data-k="pruefen">Prüfen</button>` : html`<button class="knopf zweit" data-k="weissnicht">Weiß ich nicht</button><button class="knopf ${stopp ? 'rot' : 'blau'}" data-k="mikro">${ICON.mikro} ${stopp ? 'Fertig' : 'Sprechen'}</button>`)
      : art === 'karten' ? html`<button class="knopf rot" data-k="falsch">Nicht gewusst</button><button class="knopf gruen" data-k="gewusst">Gewusst</button>`
        : gut ? html`<button class="knopf blau" data-k="weiter">Weiter</button>` : html`<button class="knopf zweit" data-k="doch">War richtig</button><button class="knopf blau" data-k="weiter">Weiter</button>`);
  };
  // Doppelt getippt? Der zweite Tipp träfe sonst schon den nächsten Knopf und wertet, ohne dass man die Antwort gesehen hat.
  let ab = 0;
  const zuFrueh = () => performance.now() - ab < 300;
  const decke = u => { ab = performance.now(); stopp?.(); urteil = u; stand = 'antwort'; vibriere(u === 'falsch' ? 30 : 10); male(); sage(v.en, 'en-GB'); };
  const werte = ok => {
    ab = performance.now();
    const l = finde(VOKABELN, 'listen', v.liste);
    if (!erst.has(v.id)) erst.set(v.id, ok);
    aendere(VOKABELN, 'vokabeln', v.id, nachAntwort(v, ok, { test: l?.test }));
    S.shift();
    if (!ok) S.splice(Math.min(S.length, 3 + Math.floor(Math.random() * 3)), 0, v.id);      // gleich noch einmal, aber nicht direkt danach
    naechste();
  };
  const pruefe = () => { letzter = feld.value.trim(); if (!letzter) return feld.focus(); decke(vergleiche(letzter, v[nach])); };
  function hoere() {
    if (stopp) return stopp();
    if (!kannSprache()) { art = 'tippen'; meldung('Sprechen geht auf diesem Gerät nicht. Tipp stattdessen.'); return male(); }
    const fuer = v, aus = hoereZu({
      sprache: nach === 'en' ? 'en-GB' : 'de-DE',
      zwischen: t => { if (v === fuer && stand === 'frage') { q('urteil').textContent = t; if (vergleiche(t, v[nach]) === 'richtig') { letzter = t; decke('richtig'); } } },
      fertig: ({ text, fehler, sofort }) => {
        stopp = null;
        if (v !== fuer || stand !== 'frage' || !b.el.isConnected) return;
        if (fehler && !text) { male(); return sprachFehler({ fehler, sofort }, () => { if (b.el.isConnected && !stopp && v && stand === 'frage') hoere(); }, { text: 'Lieber tippen', tu: () => $('[data-a=tippen]', b.el)?.click() }); }
        if (!text) return male();
        letzter = text; decke(vergleiche(text, v[nach]));
      },
    });
    stopp = () => { stopp = null; aus(); };
    male();
  }
  function ende() {
    const gut = [...erst.values()].filter(Boolean).length, schwer = [...erst].filter(([, ok]) => !ok).map(([id]) => finde(VOKABELN, 'vokabeln', id)).filter(Boolean);
    b.flaeche.innerHTML = String(html`<div class="geschafft"><b>${gut} von ${erst.size}</b><p>${gut === erst.size ? 'Alles gleich gewusst.' : 'gleich beim ersten Mal gewusst.'}</p></div>
      ${schwer.length ? html`<h3>Kommt bald wieder</h3><div class="gruppe">${schwer.slice(0, 12).map(v => html`<div class="gzl"><span class="links">${v.en}<small>${v.de}</small></span></div>`)}</div>` : ''}`);
    meldeStand();
  }
  // Ein Tippen auf einen Knopf darf dem Feld nicht den Fokus nehmen, sonst rutscht der Knopf unter dem Finger weg.
  b.el.addEventListener('mousedown', e => { if (e.target.closest('[data-a],[data-r],[data-k]')) e.preventDefault(); });
  feld.addEventListener('keydown', e => { if (e.key !== 'Enter') return; e.preventDefault(); if (e.repeat || zuFrueh()) return; if (stand === 'frage') pruefe(); else werte(urteil !== 'falsch'); });
  b.el.addEventListener('click', e => {
    const k = e.target.closest('[data-k]')?.dataset.k, a = e.target.closest('[data-a]'), r = e.target.closest('[data-r]');
    if (a) { stopp?.(); art = a.dataset.a; geraet.setze('vokArt', art); if (v) naechste(); if (art === 'tippen') feld.focus({ preventScroll: true }); else feld.blur(); return; }
    if (r) { richtung = r.dataset.r; geraet.setze('vokRichtung', richtung); if (v) naechste(); return; }
    if (!v) return;
    if (e.target.closest('[data-karte]')) { if (zuFrueh()) return; if (stand === 'frage' && art === 'karten') decke('karte'); else if (stand === 'antwort') sage(v.en, 'en-GB'); return; }
    if (!k || zuFrueh()) return;
    if (art === 'tippen') feld.focus({ preventScroll: true });       // Tastatur offen lassen, sonst springt alles
    ({ umdrehen: () => decke('karte'), pruefen: pruefe, weissnicht: () => { letzter = ''; decke('falsch'); }, mikro: hoere, weiter: () => werte(urteil !== 'falsch'), doch: () => werte(true), gewusst: () => werte(true), falsch: () => werte(false) })[k]?.();
  });
  naechste();
  if (art === 'tippen') feld.focus({ preventScroll: true });
}
