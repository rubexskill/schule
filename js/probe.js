// Seite einer Probeklausur: Welche Aufgaben passen, schreiben, Ergebnis mit Erklärung pro Aufgabe. Dazu die Fragen „Ist das eine Probeklausur?“ und das Markieren im Ordner.
import { $, html, roh, zeige, ICON, neueId, mehrzahl } from './hilfe.js';
import { hole, ordnerPfad, probenPfad, tafelPfad, SCHULE, oeffne as ausGeraet } from './speicher.js';
import { fach as holeFach } from './faecher.js';
import { themenMitStand, vorbereitung, werteEin } from './vorbereitung.js';
import { rundenKarte, versteckt } from './runden.js';
import { proben, probe, aufgaben, waehle, punkteVon, zeitFuer, bereiteVor, versuche, versuch, setzeVersuch, korrigiere, standAus, probenVerdacht, markiere, keineProbe } from './proben.js';
import { schreibeSeiten, leseSeiten } from './probeseiten.js';
import { ladeKatex, absaetze, zeile, passeEin } from './satz.js';
import { ansicht, zeigeQuelle, seitenZahl } from './quelle.js';
import { hatSchluessel } from './gemini.js';
import { holeTafel } from './sync.js';
import { seitenkopf } from './fach.js';
import { aktionen } from './akt.js';
import { blatt, meldung, formular, menue } from './blatt.js';
import { merke, erledigt } from './weiter.js';
import { kurzesDatum } from './zeit.js';
import { geh, liesWeg } from './weg.js';

const punkte = n => String(n).replace('.', ',');
export const probenWeg = (fach, id, k = '', art = 'klausur', v = '') => `fach=${fach}&probe=${encodeURIComponent(id)}&k=${encodeURIComponent(k)}${art === 'test' ? '&test' : ''}${v ? `&versuch=${v}` : ''}`;
const lage = (w = liesWeg()) => { const themen = themenMitStand(w.fach, w.klausur), p = probe(w.fach, w.probe); return { w, fach: w.fach, id: w.probe, k: w.klausur, themen, p, A: aufgaben(w.fach, w.probe, themen), v: w.versuch && versuch(w.fach, w.versuch) }; };
const neu = () => { const w = liesWeg(); if (['probe', 'vorbereiten'].includes(w.seite)) dispatchEvent(new Event('proben')); if (w.seite === 'probe') zeichne($('#seite'), w); };
let katex = false;
export const dateien = (p, w) => [ordnerPfad(w.fach), probenPfad(w.fach), SCHULE].includes(p);
export function betritt() { katex = !!globalThis.katex; if (!katex) ladeKatex().catch(() => {}).finally(() => { katex = true; neu(); }); }

const offeneVersuche = (fach, id) => versuche(fach, id).filter(v => !versteckt('v:' + v.id));
const laeuft = new Map();                  // id → was gerade passiert
export const probenStand = id => laeuft.get(id) ?? '';
const text = t => roh(`<div class="etext">${absaetze(String(t ?? ''))}</div>`), kurz = t => roh(zeile(String(t ?? '')));
const MARKE = { ja: ['passt', 'Passt'], angepasst: ['angepasst', 'Angepasst'], nein: ['nein', 'Nicht dein Stoff'] };
const offen = new Set();                   // aufgeklappte Aufgaben bleiben beim Neuzeichnen offen

const aufgabeKarte = (a, v) => {
  const e = v?.ergebnis?.aufgaben.find(x => x.nr === a.nr);
  return html`<details class="karte paufgabe" data-nr="${a.nr}" ${v || offen.has(a.nr) ? 'open' : ''}><summary><span class="links"><b>${a.nr}${/\d$/.test(a.nr) ? '.' : ''} ${a.titel || 'Aufgabe'}</b><small>${[a.titelThema ?? a.thema, !v && a.punkte && `${punkte(a.punkte)} Punkte`].filter(Boolean).join(' · ')}</small></span>${v ? (e ? html`<span class="ppunkte ${e.punkte >= e.von * .8 ? 'gut' : e.punkte < e.von * .4 ? 'offen' : ''}">${punkte(e.punkte)} / ${punkte(e.von)}</span>` : '') : html`<span class="pmarke ${MARKE[a.art][0]}">${a.gilt ? (a.art === 'nein' ? 'Trotzdem dabei' : MARKE[a.art][1]) : a.art === 'nein' ? MARKE.nein[1] : 'Weggelassen'}</span>`}</summary>
    ${v ? html`${e?.richtig ? html`<div class="perkl gut">${ICON.haken}<div>${text(e.richtig)}</div></div>` : ''}${e?.fehler ? html`<div class="perkl fehl">${ICON.zu}<div>${text(e.fehler)}</div></div>` : ''}${e?.tipp ? html`<div class="perkl tipp">${ICON.blitz}<div>${text(e.tipp)}</div></div>` : ''}
      <details class="sloesung"><summary>Aufgabe</summary>${text(a.frage)}</details>${a.loesung ? html`<details class="sloesung"><summary>Lösung</summary>${text(a.loesung)}</details>` : ''}`
    : html`${a.grund ? html`<p class="hinweis">${kurz(a.grund)}</p>` : ''}${text(a.frage)}
      <div class="quellen">${a.gilt ? html`<button class="quellknopf" data-akt="probeUeben" data-nr="${a.nr}">${ICON.hut} Mit dem Lehrer üben</button>` : ''}${a.passt === 'angepasst' && a.angepasst ? html`<button class="quellknopf" data-akt="probeOriginal" data-nr="${a.nr}">${a.original ? 'Angepasst nehmen' : 'Original nehmen'}</button>` : ''}<button class="quellknopf" data-akt="probeWahl" data-nr="${a.nr}">${a.gilt ? 'Weglassen' : 'Trotzdem mitmachen'}</button><button class="quellknopf" data-akt="probeBlatt" data-seite="${a.seite}">${ICON.seite} Seite ${a.seite}</button></div>`}</details>`;
};

export function zeichne(el, w) {
  const f = holeFach(w.fach), { p, A, v, id } = lage(w), seite = (titel, sub, inhalt, rechts = '') => { zeige(el, html`<div class="fachseite pseite" style="--f:${f.farbe}">${seitenkopf(titel, sub, rechts)}${inhalt}</div>`); for (const t of el.querySelectorAll('.etext')) passeEin(t, .8); };
  if (!p) return seite('Probeklausur', f.name, html`<p class="leer"><b>Diese Klausur ist nicht mehr markiert</b>Markier sie im Ordner noch einmal.</p>`);
  if (w.versuch) return seite('Ergebnis', p.titel, v ? ergebnis(v, p) : html`<p class="leer"><b>Diesen Versuch gibt es nicht mehr.</b></p>`);
  const mehr = html`<button class="rund gross" data-akt="probeMehr" aria-label="Mehr">${ICON.mehr}</button>`, was = probenStand(id), V = offeneVersuche(f.id, id), lauf = V.find(x => x.stand === 'laeuft');
  const anders = p.fertig && p.fertig.quelle?.seiten && p.fertig.quelle.seiten.join() !== p.seiten.join();
  if (!p.fertig || !katex && p.fertig && !globalThis.katex) return seite(p.titel, f.name, p.fertig ? '' : html`<section class="karte"><b>Die Aufgaben sind noch nicht herausgelöst</b><p class="hinweis">Claude macht das beim nächsten Lauf des geplanten Auftrags mit und vergleicht jede Aufgabe mit deiner Themenliste. Oder du nimmst jetzt eine Gemini-Anfrage dafür.</p>${was ? html`<p class="rechnet klein"><i></i>${was}</p>` : html`<button class="knopf blau" data-akt="probeVorbereiten">Jetzt vorbereiten</button>`}</section>
    <button class="karte markerzeile" data-akt="probeBlatt" data-seite="${p.seiten[0]}"><span class="links"><b>${p.e?.titel || 'Blatt'}</b><small>Seite ${schreibeSeiten(p.seiten)}${p.loesung?.length ? ` · Lösung auf Seite ${schreibeSeiten(p.loesung)}` : ''}</small></span>${ICON.rechts}</button>`, mehr);
  const da = A.filter(a => a.gilt), weg = A.filter(a => !a.gilt), zeit = zeitFuer(p.fertig, da), P = punkteVon(da);
  seite(p.titel, f.name, html`<section class="karte pstart"><div class="pzahlen"><span><b class="ziffern">${da.length}</b><small>${da.length === 1 ? 'Aufgabe' : 'Aufgaben'}</small></span>${P ? html`<span><b class="ziffern">${punkte(P)}</b><small>Punkte</small></span>` : ''}<span><b class="ziffern">${zeit}</b><small>Minuten</small></span></div>
      <button class="knopf blau los" data-akt="${lauf ? 'probeFort' : 'probeSchreiben'}" ${da.length ? '' : 'disabled'}>${ICON.stift}<span class="eine">${lauf ? 'Weiterschreiben' : 'Probeklausur schreiben'}</span></button>
      ${anders ? html`<p class="hinweis">Du hast die Seiten geändert. <button class="textknopf" data-akt="probeVorbereiten">Aufgaben neu herauslösen</button></p>` : ''}${was ? html`<p class="rechnet klein"><i></i>${was}</p>` : ''}</section>
    ${V.length ? rundenKarte({ name: 'versuche', fach: f.id, titel: 'Versuche', rows: V.map(x => ({ key: 'v:' + x.id,
      weg: x.stand === 'laeuft' ? tafelWeg({ fach: f.id, k: w.klausur }, x.tafel, `&thema=${encodeURIComponent(p.titel)}&versuch=${x.id}`) : probenWeg(f.id, id, w.klausur, w.art, x.id),
      titel: kurzesDatum((x.start ?? '').slice(0, 10)), unter: x.stand === 'laeuft' ? 'Noch nicht abgegeben' : x.gebraucht ? `${Math.max(1, Math.round(x.gebraucht / 60))} Min` : 'Abgegeben',
      rechts: x.stand === 'laeuft' ? '' : html`<span class="ppunkte">${x.ergebnis ? `${punkte(x.ergebnis.punkte)} / ${punkte(x.ergebnis.von)}` : 'nicht korrigiert'}</span>` })) }) : ''}
    <h2 class="ab">Aufgaben</h2>${da.map(a => aufgabeKarte(a))}
    ${weg.length ? html`<h2 class="ab">Nicht dabei</h2><p class="hinweis">${weg.every(a => a.art === 'nein') ? 'Gehören nicht zu deinem aktuellen Stoff.' : 'Nicht dein Stoff oder von dir weggelassen.'} Du kannst sie trotzdem dazunehmen.</p>${weg.map(a => aufgabeKarte(a))}` : ''}`, mehr);
}
$('#seite').addEventListener('toggle', e => { const n = e.target.dataset?.nr; if (n) { if (e.target.open) offen.add(n); else offen.delete(n); } }, true);

function ergebnis(v, p) {
  const was = probenStand(v.id), E = v.ergebnis, stand = E && standAus(v).filter(t => t.titel), uebernommen = v.uebernommen;
  return html`<section class="karte pstart">${E ? html`<div class="pzahlen"><span><b class="ziffern">${punkte(E.punkte)}</b><small>von ${punkte(E.von)} Punkten</small></span><span><b class="ziffern">${Math.round(E.punkte / Math.max(1, E.von) * 100)} %</b><small>richtig</small></span><span><b class="ziffern">${Math.max(1, Math.round((v.gebraucht ?? 0) / 60))}</b><small>von ${v.minuten} Min</small></span></div>${E.kurz ? html`<p class="stundentext">${kurz(E.kurz)}</p>` : ''}
      <button class="knopf blau" data-akt="probeLehrer">${ICON.hut} Mit dem Lehrer durchgehen</button>
      <div class="zweiknoepfe"><button class="knopf zweit" data-akt="probeAnsehen">Whiteboard</button>${stand.length && !uebernommen ? html`<button class="knopf zweit" data-akt="probeStand">Lernstand übernehmen</button>` : ''}</div>`
    : was ? html`<p class="rechnet klein"><i></i>${was}</p><p class="hinweis">Du kannst die App kurz verlassen, es geht nichts verloren.</p>`
    : html`<b>Noch nicht korrigiert</b><p class="hinweis">${v.panne ? v.panne : 'Die Korrektur braucht eine Gemini-Anfrage.'} Die Lösungen stehen schon unten.</p><button class="knopf blau" data-akt="probeKorrektur">Korrigieren lassen</button><button class="knopf zweit" data-akt="probeAnsehen">Whiteboard ansehen</button>`}</section>
    ${v.aufgaben.map(a => aufgabeKarte(a, v))}`;
}

// ── Knöpfe ────────────────────────────────────────────────
const ohneSchluessel = () => !hatSchluessel() && (meldung('Trag zuerst deinen Gemini-Schlüssel ein.', { text: 'Einstellungen', tu: () => aktionen.einstellungen() }), true);
export async function laufVorbereiten(fach, id, k) {
  if (laeuft.has(id)) return;
  laeuft.set(id, 'Gemini löst die Aufgaben heraus und vergleicht sie mit deinen Themen …'); neu();
  merke(`probe:${fach}:${id}`, { fach, id, k });
  try { await bereiteVor(fach, id, k); if (liesWeg().probe !== id) meldung('Deine Probeklausur ist bereit.', { text: 'Ansehen', tu: () => geh(probenWeg(fach, id, k)) }, 9000); }
  catch (e) { meldung(e.message, null, 8000); }
  finally { erledigt(`probe:${fach}:${id}`); laeuft.delete(id); neu(); }
}
export async function laufKorrektur(fach, vid) {
  const v = versuch(fach, vid);
  if (!v || laeuft.has(vid) || v.stand === 'korrigiert') return;
  laeuft.set(vid, 'Gemini korrigiert deine Klausur, eine Anfrage …'); neu();
  merke(`korrektur:${fach}:${vid}`, { fach, id: vid });
  try {
    const { bilderFuer } = await import('./probelauf.js'), pfad = tafelPfad(fach, v.tafel);
    await ausGeraet(pfad);
    if (!hole(pfad).seiten.length) await holeTafel(pfad);
    await korrigiere(fach, vid, await bilderFuer(v, hole(pfad).seiten));
    if (liesWeg().versuch !== vid) meldung('Deine Probeklausur ist korrigiert.', { text: 'Ansehen', tu: () => geh(probenWeg(fach, v.klausur, v.vorbereitung, '', vid)) }, 12000);
  } catch (e) { setzeVersuch(fach, vid, { panne: e.message }); meldung(e.message, null, 8000); }
  finally { erledigt(`korrektur:${fach}:${vid}`); laeuft.delete(vid); neu(); }
}
const stelle = nr => lage().A.find(a => a.nr === nr);
const tafelWeg = ({ fach, k }, tafel, mehr) => `fach=${fach}&tafel=${tafel}&k=${encodeURIComponent(k)}${mehr}`;
Object.assign(aktionen, {
  probeVorbereiten() { const { fach, id, k } = lage(); if (!ohneSchluessel()) laufVorbereiten(fach, id, k); },
  probeKorrektur() { const { fach, v } = lage(); if (!ohneSchluessel()) laufKorrektur(fach, v.id); },
  probeWahl(el) { const { fach, id } = lage(), a = stelle(el.dataset.nr); waehle(fach, id, a.nr, { an: !a.gilt }); },
  probeOriginal(el) { const { fach, id } = lage(), a = stelle(el.dataset.nr); waehle(fach, id, a.nr, { original: !a.original }); },
  probeBlatt(el) { const { fach, p } = lage(); if (p.e) zeigeQuelle(fach, { id: p.e.id, seite: Number(el.dataset.seite) }); },
  probeUeben(el) { const L = lage(); if (!ohneSchluessel()) geh(tafelWeg(L, neueId(), `&thema=${encodeURIComponent(stelle(el.dataset.nr).titelThema)}&modus=aufgabe&aufgabe=${encodeURIComponent(`${L.id}:${el.dataset.nr}`)}&session`)); },
  probeSchreiben() {
    const { fach, id, k, p, A } = lage(), da = A.filter(a => a.gilt), minuten = zeitFuer(p.fertig, da);
    const b = blatt({ titel: 'Probeklausur schreiben', abbruch: true, rechts: '', inhalt: html`<p class="hinweis">${mehrzahl(da.length, 'Aufgabe', 'Aufgaben')} auf dem Whiteboard, wie in der echten Klausur ohne Hilfe. Die Zeit hält an, wenn du die App verlässt. Danach wird jede Aufgabe korrigiert und erklärt.</p>
      <div class="gruppe"><div class="gzl"><span class="links">Zeit</span><button class="chipknopf ziffern" data-min>${minuten} Min</button></div></div><button class="knopf blau" data-los>Los geht’s</button>` });
    let m = minuten;
    b.el.addEventListener('click', e => {
      if (e.target.closest('[data-min]')) { const S = [...new Set([minuten, 15, 30, 45, 60, 90, 120, 180])].sort((a, b) => a - b); m = S.find(x => x > m) ?? S[0]; e.target.closest('[data-min]').textContent = `${m} Min`; }
      if (!e.target.closest('[data-los]')) return;
      const vid = neueId(), tafel = 'pk-' + vid;
      setzeVersuch(fach, vid, { klausur: id, titel: p.titel, vorbereitung: k, tafel, minuten: m, start: new Date().toISOString(), stand: 'laeuft', gebraucht: 0, aufgaben: da.map(a => ({ nr: a.nr, titel: a.titel, thema: a.titelThema, frage: a.frage, punkte: a.punkte, loesung: a.loesung, seite: a.seite })) });
      b.zu();
      geh(tafelWeg({ fach, k }, tafel, `&thema=${encodeURIComponent(p.titel)}&versuch=${vid}`));
    });
  },
  probeFort() { const { fach, id, k, p } = lage(), v = offeneVersuche(fach, id).find(x => x.stand === 'laeuft'); if (v) geh(tafelWeg({ fach, k }, v.tafel, `&thema=${encodeURIComponent(p.titel)}&versuch=${v.id}`)); },
  probeAnsehen() { const { fach, k, v } = lage(); geh(tafelWeg({ fach, k }, v.tafel, `&versuch=${v.id}`)); },
  probeLehrer() { const { fach, k, v } = lage(); if (!ohneSchluessel()) geh(tafelWeg({ fach, k }, v.tafel, `&versuch=${v.id}&modus=probe&session`)); },
  probeStand() {
    const { fach, k, v } = lage(), s = werteEin(fach, k, standAus(v), { id: 'probe-' + v.id, versuch: v.id, tafel: v.tafel, zeit: v.abgegeben ?? v.start });
    setzeVersuch(fach, v.id, { uebernommen: true });
    meldung(s ? `Lernstand ${s[1]} %` : vorbereitung(fach, k) ? 'Lernstand übernommen ✓' : 'Dafür brauchst du erst eine Themenliste.');
  },
  probeMehr(el) {
    const { fach, p } = lage(), r = el.getBoundingClientRect();
    menue(r.right - 250, r.bottom + 6, p.titel, [
      { text: 'Seiten ändern', tu: () => seitenForm(fach, p.e, p) },
      { text: 'Aufgaben neu herauslösen', tu: () => aktionen.probeVorbereiten() },
      { text: 'Ist keine Probeklausur', rot: true, tu: () => { keineProbe(fach, p.e.id, p); meldung('Nicht mehr als Probeklausur markiert', { text: 'Rückgängig', tu: () => markiere(fach, p.e.id, { titel: p.titel, seiten: p.seiten, loesung: p.loesung ?? [] }) }); } },
    ]);
  },
  probeFrage(el) { const v = probenVerdacht(el.dataset.fach); if (v) fragProbe(el.dataset.fach, v); },
});

// ── Markieren ─────────────────────────────────────────────
/** Seiten von Hand angeben, auch für einzelne Seiten aus einer großen Sammlung */
export function seitenForm(fach, e, p = null, fertig) {
  const max = seitenZahl(e) || 1;
  formular({
    titel: 'Probe- oder Altklausur', text: 'Merken', werte: { titel: p?.titel ?? '', seiten: p ? schreibeSeiten(p.seiten) : max === 1 ? '1' : '', loesung: schreibeSeiten(p?.loesung) },
    oben: html`<p class="hinweis">Welche Seiten von „${e.titel || 'diesem Blatt'}“ gehören dazu? ${max === 1 ? 'Es hat eine Seite.' : `Es sind ${max} Seiten.`}</p>`,
    felder: [{ name: 'titel', text: 'Name', platz: 'z. B. Probeklausur 2024' }, { name: 'seiten', text: 'Aufgaben auf Seite', platz: 'z. B. 3–7' }, { name: 'loesung', text: 'Lösungen auf Seite (wenn es welche gibt)', platz: 'z. B. 8, 9' }],
    speichern: w => {
      const S = leseSeiten(w.seiten, max), L = leseSeiten(w.loesung, max).filter(n => !S.includes(n));
      if (!S.length) return `Gib Seiten zwischen 1 und ${max} an, z. B. 3–7.`;
      markiere(fach, e.id, { titel: w.titel.trim() || p?.titel || 'Probeklausur', seiten: S, loesung: L }, p);
      fertig?.(); meldung('Als Probeklausur gemerkt ✓');
    },
  });
}
/** „Ist das eine Probeklausur?“ mit der ersten Seite im Bild */
export function fragProbe(fach, { e, p }) {
  let A = null;
  const b = blatt({
    titel: 'Ist das eine Probeklausur?', art: 'breit quellblatt', beimZu: () => A?.weg(),
    inhalt: html`<p class="hinweis">„${p.titel}“ in „${e.titel || 'Blatt'}“${(e.seiten ?? 1) > 1 ? `, Seite ${schreibeSeiten(p.seiten)}` : ''}${p.loesung?.length ? `, Lösung auf Seite ${schreibeSeiten(p.loesung)}` : ''}. Wenn ja, übst du auf genau solche Aufgaben hin, passend zu deinem Stoff.</p>
      <div class="zweiknoepfe"><button class="knopf zweit" data-nein>Nein</button><button class="knopf blau" data-ja>Ja</button></div><div class="qbox"></div><button class="knopf zweit" data-andere>Andere Seiten</button>`,
  });
  A = ansicht($('.qbox', b.el), { titel: false });
  A.zeige(e, p.seiten[0]).catch(x => meldung(x.message));
  b.el.addEventListener('click', ev => {
    if (ev.target.closest('[data-ja]')) { markiere(fach, e.id, p); b.zu(); meldung('Als Probeklausur gemerkt ✓'); }
    if (ev.target.closest('[data-nein]')) { keineProbe(fach, e.id, p); b.zu(); }
    if (ev.target.closest('[data-andere]')) seitenForm(fach, e, p, () => b.zu());
  });
}
/** Karte „Ist das eine Probeklausur?“ für Ordner und Vorbereitung */
export function frageKarte(fach) {
  const v = probenVerdacht(fach);
  return v ? html`<section class="karte bilderkarte"><span class="links"><b>Ist das eine Probeklausur?</b><small>„${v.p.titel}“${(v.e.seiten ?? 1) > 1 ? `, Seite ${schreibeSeiten(v.p.seiten)}` : ''}. Dann übst du auf genau solche Aufgaben hin.</small></span><button class="knopf zweit" data-akt="probeFrage" data-fach="${fach}">Ansehen</button></section>` : '';
}
/** Abschnitt in der Vorbereitung */
export function probenKarte(fach, k, art) {
  const P = proben(fach), T = themenMitStand(fach, k);
  if (!P.length) return '';
  return html`<section class="karte"><span class="titel">Probeklausuren</span><div class="zeilen">${P.map(p => {
    const A = aufgaben(fach, p.id, T), da = A.filter(a => a.gilt), V = offeneVersuche(fach, p.id), l = V.find(x => x.ergebnis);
    return html`<button class="zeile pzeile" data-akt="geh" data-weg="${probenWeg(fach, p.id, k, art)}"><span class="ztext"><b>${p.titel}</b><small>${probenStand(p.id) ? 'Wird vorbereitet …' : !p.fertig ? 'Aufgaben noch nicht herausgelöst' : `${da.length === A.length ? mehrzahl(A.length, 'Aufgabe', 'Aufgaben') : `${da.length} von ${A.length} Aufgaben passen`} · ${zeitFuer(p.fertig, da)} Min`}</small></span>${V.some(x => x.stand === 'laeuft') ? html`<span class="ppunkte">läuft</span>` : l ? html`<span class="ppunkte">${punkte(l.ergebnis.punkte)} / ${punkte(l.ergebnis.von)}</span>` : ''}${ICON.rechts}</button>`;
  })}</div></section>`;
}
