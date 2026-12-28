// Arbeit oder Test vorbereiten: Themen festlegen, dann pro Thema erklären → üben → abfragen. Dazu der Lernplan fürs Dashboard.
import { $, html, zeige, ICON, PFEIL, mehrzahl, neueId } from './hilfe.js';
import { hole, aendere, SCHULE, PLAN, POOL, AUFTRAEGE, ordnerPfad, probenPfad } from './speicher.js';
import { ladeErklaerungen, erklaerungZu, beiErklaerungen, bestellung, bestelle, storniere } from './erklaerungen.js';
import { erklaerungsWeg } from './erklaeren.js';
import { fach as holeFach, istVokabelTest } from './faecher.js';
import { klausur, kommende, lernstand, inTagen, artName, wochentag, letzteArbeit, inDenPool, rueckeVor } from './lernen.js';
import { themenMitStand, setzeThemen, vorbereitung, ohnePlatz, naechster, SCHRITT, lernplan, vergissStand } from './vorbereitung.js';
import { hatSchluessel } from './gemini.js';
import { themenBlatt, fragThemenblatt, quellenKnoepfe } from './themenliste.js';
import { themenblattVon, neueBlaetter, abweichung, merkeBlatt } from './themen-ki.js';
import { holeThemen, themenStand, beiThemen, entwurf, setzeEntwurf } from './themenlauf.js';
import { zeigeQuelle } from './quelle.js';
import { seitenkopf, tafelZeilen } from './fach.js';
import { rundenKarte, versteckt } from './runden.js';
import { aktionen } from './akt.js';
import { blatt, menue, meldung } from './blatt.js';
import { klausurForm } from './formulare.js';
import { kurzesDatum, kurzZeit, tageBis } from './zeit.js';
import { geh, liesWeg } from './weg.js';
import { frageKarte, probenKarte, probenWeg } from './probe.js';
import { proben, zeitFuer, aufgaben } from './proben.js';
import { suchProben, liesOffene, offeneBilder, beiLesen, leseStand, liest } from './lesen.js';
import { ladeText, textDa } from './texte.js';

export const dateien = (p, w) => [SCHULE, PLAN, POOL, AUFTRAEGE, probenPfad(w.fach), ordnerPfad(w.fach)].includes(p);
export const betritt = w => { versucht.clear(); rueckeVor(w.fach); liesOffene().then(() => suchProben(w.fach)); ladeErklaerungen(w.fach); };
/** Der Text des Themenblatts wird gebraucht, um die gespeicherte Liste damit zu vergleichen. Der Ordner kann auch erst nach dem Öffnen der Seite ankommen. */
const versucht = new Set();
function ladeThemenblatt(fach) {
  const e = themenblattVon(fach)?.e;
  if (!e?.text || textDa(e) || versucht.has(e.text)) return;
  versucht.add(e.text);
  ladeText(e).then(() => { const n = liesWeg(); if ($('.vorseite') && n.fach === fach) zeichne($('#seite'), n); }, () => {});
}

/** Ohne eingetragenen Termin liegen die Themen unter einer festen Kennung im Fach. */
const kennung = w => (klausur(w.klausur) ? w.klausur : w.art === 'test' ? 'frei-test' : 'frei');
const lage = () => { const w = liesWeg(), id = kennung(w), k = klausur(id); return { w, id, k, fach: w.fach, test: w.art === 'test', themen: themenMitStand(w.fach, id) }; };

/** Text am Knopf „Aus dem Ordner“, während die Themenliste entsteht. Überlebt das Neuzeichnen. */
const neu = () => { const el = $('#seite'), w = liesWeg(); if (w.seite === 'vorbereiten' && $('.vorseite', el)) zeichne(el, w); };
beiThemen(neu);
beiErklaerungen(neu);
addEventListener('proben', neu);
beiLesen(() => { const { fach, id } = lage(); if (fach && themenStand(fach, id)) neu(); });

/** Karte über den Themen: Erklärungen bestellen oder sehen, wie viele da sind. Sind alle da, verschwindet sie. */
function erklaerKarte(fach, id, themen) {
  const da = themen.filter(t => erklaerungZu(fach, t)).length, b = bestellung(fach, id);
  if (b) return html`<section class="karte bilderkarte"><span class="links"><b>Erklärungen sind bestellt${da ? ` · ${da} von ${themen.length} da` : ''}</b><small>Claude schreibt sie beim nächsten Lauf aus deinen Blättern. Kostet keine Gemini-Anfragen.</small></span><button class="knopf zweit" data-akt="erklaerungenDoch">Abbestellen</button></section>`;
  if (da === themen.length) return '';
  return html`<section class="karte bilderkarte"><span class="links"><b>${da ? `Erklärungen: ${da} von ${themen.length} da` : 'Erklärungen von Claude'}</b><small>${da ? 'Die anderen schreibt Claude auf Bestellung dazu.' : 'Ausführlich, aus deinen Blättern, mit Beispielen und Übungen. Kostet keine Gemini-Anfragen.'}</small></span><button class="knopf zweit" data-akt="erklaerungenHolen">Holen</button></section>`;
}
export function zeichne(el, w) {
  const f = holeFach(w.fach), { id, k, test, themen } = lage(), sucht = themenStand(f.id, id), wartet = !sucht && entwurf(f.id, id), name = test ? 'Test' : 'Arbeit';
  // Zum Schluss: Sitzt jedes Thema halbwegs, sind die Probeklausuren dran
  const ziel = themen.length && themen.every(t => t.stand >= 70) ? proben(f.id).find(p => p.fertig) ?? proben(f.id)[0] : null;
  const andere = kommende(f.id).filter(x => (x.art === 'test') === test && !istVokabelTest(x) && x.id !== id), stand = k ? lernstand(k) : themen.length ? Math.round(themen.reduce((n, t) => n + (t.stand ?? 0), 0) / themen.length) : 0;
  const weiter = themen.length ? themen.reduce((a, t) => ((t.stand ?? -1) < (a.stand ?? -1) ? t : a)) : null, B = neueBlaetter(f.id), hinweise = B.filter(e => e.art === 'hinweis');
  const kopf = html`<section class="karte vkopf"><div class="vzeile"><span class="links"><b>${k ? `${artName(k)} ${inTagen(k.datum).replace('T.', 'Tagen')}` : `${name} ohne Termin`}</b><small>${k ? `${wochentag(k.datum)} ${kurzesDatum(k.datum)}${k.zeit ? `, ${kurzZeit(k.zeit)}` : ''}` : 'Mit Termin zählt der Countdown und das Dashboard plant mit.'}</small></span>
      <button class="neben gross" data-akt="terminForm">${k ? 'Ändern' : 'Eintragen'}</button></div>
      ${themen.length ? html`<div class="vstand"><span class="balken"><i style="width:${stand}%"></i></span><b class="ziffern">${stand} %</b></div>` : ''}
      ${andere.length ? html`<div class="chips">${andere.slice(0, 3).map(a => html`<button class="chipknopf" data-akt="wechsleArbeit" data-weg="fach=${f.id}&${test ? 'test' : 'arbeit'}=${encodeURIComponent(a.id)}">${artName(a)} ${inTagen(a.datum)}</button>`)}</div>` : ''}</section>`;
  if (themen.length && !test) ladeThemenblatt(f.id);
  const A = !test && !sucht && !wartet ? abweichung(f.id, id, themen) : null, blattName = A && ((A.e.seiten ?? 1) > 1 ? `S. ${A.seiten.join(' und ')}` : `„${A.e.titel || 'Blatt'}“`);
  const abgleich = wartet ? html`<section class="karte abgleich"><b>Deine neue Themenliste ist fertig: ${mehrzahl(wartet.themen.length, 'Thema', 'Themen')}.</b><small>${themen.length ? 'Die alte gilt, bis du die neue sicherst.' : 'Sie gilt, sobald du sie sicherst.'}</small><div class="zweiknoepfe"><button class="knopf zweit" data-akt="entwurfWeg">Verwerfen</button><button class="knopf blau" data-akt="entwurfAuf">Ansehen</button></div></section>` : !themen.length ? '' : sucht ? html`<section class="karte abgleich"><b>Neue Themenliste</b><small>${sucht}</small></section>`
    : A ? html`<section class="karte abgleich"><b>${A.soll ? `Deine Themenliste (${blattName}) hat ${mehrzahl(A.soll, 'Thema', 'Themen')}, hier ${A.soll === A.ist ? 'stehen andere' : A.ist === 1 ? 'steht 1' : `stehen ${A.ist}`}.` : `Deine Themenliste (${blattName}) ist hier noch nicht übernommen.`} Aktualisieren?</b><small>Eine Anfrage. Du siehst die neue Liste zuerst, dein Lernstand bleibt gespeichert.</small><div class="zweiknoepfe"><button class="knopf zweit" data-akt="abgleichNein">So lassen</button><button class="knopf blau" data-akt="themenOrdner">Aktualisieren</button></div></section>` : '';
  const wahl = (akt, icon, titel, unter) => html`<button class="grossknopf tipp ${akt === 'themenOrdner' && sucht ? 'laedt' : ''}" data-akt="${akt}"><span class="fzeichen">${icon}</span><span><b>${titel}</b><small>${unter}</small></span></button>`;
  const ordner = wahl('themenOrdner', ICON.ordner, 'Aus dem Ordner', sucht ? (liest() && /Blätter werden/.test(sucht) && B.map(leseStand).find(s => s.art === 'laeuft' && /Seite/.test(s.text))?.text) || sucht : B.length ? `${mehrzahl(B.length, 'Blatt', 'Blätter')}${letzteArbeit(f.id) ? ' seit der letzten Arbeit' : ''}` : 'Seit der letzten Arbeit ist noch nichts drin'), selbst = wahl('themenSelbst', ICON.mikro, 'Themen selbst nennen', 'Tippen oder sprechen');
  zeige(el, html`<div class="fachseite vorseite" style="--f:${f.farbe}">${seitenkopf(`${name} vorbereiten`, f.name)}${kopf}
    ${abgleich}${!themen.length ? html`<h2 class="ab">Was kommt dran?</h2><div class="grosse zwei">${test ? [selbst, ordner] : [ordner, selbst]}</div>` : html`
      ${ziel ? html`<button class="knopf blau los" data-akt="geh" data-weg="${probenWeg(f.id, ziel.id, id, w.art)}">${ICON.stift}<span class="eine">Probeklausur schreiben</span></button>` : html`<button class="knopf blau los" data-akt="lerne" data-thema="${weiter.titel}" data-modus="${naechster(weiter)}">${ICON.hut}<span class="eine">${SCHRITT[naechster(weiter)]}: ${weiter.titel}</span></button>`}
      ${erklaerKarte(f.id, id, themen)}${frageKarte(f.id)}
      <section class="karte"><div class="kopfzeile"><span class="titel">Themen</span><button class="neben gross" data-akt="themenAendern">Ändern</button></div>
        <div class="zeilen">${themen.map((t, i) => html`${t.bereich && t.bereich !== themen[i - 1]?.bereich ? html`<h3 class="bereich">${t.bereich}</h3>` : ''}<div class="zeile vthema"><button class="ztext" data-akt="themaMenue" data-thema="${t.titel}"><b>${t.titel}</b><span class="balken"><i style="width:${t.stand ?? 0}%"></i></span><small>${t.stand == null ? 'noch nicht angefangen' : `${t.stand} %`}</small></button><button class="knopf zweit" data-akt="lerne" data-thema="${t.titel}" data-modus="${naechster(t)}">${SCHRITT[naechster(t)]}</button>${quellenKnoepfe(f.id, t.quellen, html`data-akt="themaQuelle" data-thema="${t.titel}"`, erklaerungZu(f.id, t) ? html`<button class="quellknopf erkl" data-akt="erklaerungAuf" data-thema="${t.titel}">${ICON.heft}<span class="eine">Erklärung</span></button>` : '')}</div>`)}</div></section>
      ${probenKarte(f.id, id, w.art)}
      ${uebungsKarte(f.id, id)}
      <div class="vknoepfe"><button class="knopf zweit" data-akt="stunde" data-thema="" data-modus="quiz">${ICON.blitz} Alles abfragen</button><button class="knopf zweit" data-akt="lernplanZeigen">${ICON.karten} Lernplan ans Dashboard</button></div>`}
    ${hinweise.length ? html`<section class="karte"><span class="titel">Hinweise zur Arbeit</span><div class="zeilen">${hinweise.slice(0, 4).map(e => html`<button class="zeile" data-akt="geh" data-weg="fach=${f.id}&ordner=${e.id}"><span class="ztext"><b class="eine">${e.titel}</b><small>${kurzesDatum(e.datum)}</small></span>${PFEIL}</button>`)}</div></section>` : ''}
  </div>`);
}

/** Die Übungsrunden zu dieser Arbeit (jede auf ihrem eigenen Whiteboard) */
function uebungsKarte(fach, id) {
  const T = hole(ordnerPfad(fach)).tafeln.filter(t => t.klausur === id && !t.id.startsWith('pk-') && !versteckt('t:' + t.id)).toSorted((a, b) => (b.geaendert ?? '').localeCompare(a.geaendert ?? ''));
  return T.length ? rundenKarte({ name: 'uebungen', fach, titel: 'Übungsrunden', rows: tafelZeilen(fach, T) }) : '';
}

/** Themen speichern: bei einer Klausur stehen die Titel auch im Dashboard. */
function sichere(themen, mehr) {
  const { fach, id, k } = lage(), v = setzeThemen(fach, id, themen, mehr);
  if (k) aendere(SCHULE, 'klausuren', id, { themen: v.themen.map(t => t.titel) });
}
const oeffneListe = (start, mehr = {}) => themenBlatt({ fach: lage().fach, start, sichere: t => sichere(t), ...mehr });
aktionen.themenAendern = () => { const { fach, themen } = lage(), b = themenblattVon(fach); oeffneListe(themen, { blatt: b && themen.some(t => t.quellen || t.umfasst || t.bereich) ? { id: b.e.id, seiten: b.seiten } : null, neuHolen: neueBlaetter(fach).length ? () => aktionen.themenOrdner() : null }); };
aktionen.abgleichNein = () => { const { fach, id, themen } = lage(); setzeThemen(fach, id, themen, merkeBlatt(fach)); };
aktionen.themenSelbst = () => oeffneListe([]);
aktionen.themenOrdner = async () => {
  const { fach, id, test } = lage(), B = neueBlaetter(fach);
  if (!B.length) return meldung('Fotografier zuerst ein paar Blätter in den Ordner.', { text: 'Ordner', tu: () => geh(`fach=${fach}&ordner`) });
  if (!hatSchluessel()) return meldung('Trag zuerst deinen Gemini-Schlüssel ein.', { text: 'Einstellungen', tu: () => aktionen.einstellungen() });
  if (themenStand(fach, id)) return;
  const ort = location.hash;
  try {
    if (!await holeThemen({ fach, id, test }, v => fragThemenblatt(fach, v))) return;
    if (location.hash === ort) aktionen.entwurfAuf(); else meldung('Deine Themenliste ist fertig.', { text: 'Ansehen', tu: () => geh(ort.slice(1)) }, 12000);
  } catch (e) { meldung(e.message, null, 8000); }
};
/** Die fertige, noch nicht gesicherte Liste. Sie bleibt liegen, bis sie gesichert oder verworfen ist. */
aktionen.entwurfAuf = () => {
  const { fach, id, themen: alt } = lage(), r = entwurf(fach, id);
  if (!r) return;
  const offen = offeneBilder(fach), kaputt = neueBlaetter(fach).filter(e => e.lesefehler).length;
  oeffneListe(r.themen, { vielleicht: r.vielleicht, blatt: r.blatt, bisher: ohnePlatz([...alt, ...(vorbereitung(fach, id)?.frueher ?? [])], r.themen), ersetzt: true, sichere: t => { setzeEntwurf(fach, id, null); sichere(t, r.blatt ? merkeBlatt(fach) : {}); },
    hinweis: [alt.length > 0 && `Ersetzt deine alte Liste (${mehrzahl(alt.length, 'Thema', 'Themen')}) erst, wenn du auf „Sichern“ tippst.`, ...r.hinweis, offen && `${mehrzahl(offen, 'Bildseite ist', 'Bildseiten sind')} noch nicht gelesen.`, kaputt && `${mehrzahl(kaputt, 'Blatt ließ', 'Blätter ließen')} sich nicht lesen.`].filter(Boolean) });
};
aktionen.entwurfWeg = () => { const { fach, id } = lage(), r = entwurf(fach, id); setzeEntwurf(fach, id, null); meldung('Neue Liste verworfen', { text: 'Rückgängig', tu: () => setzeEntwurf(fach, id, r) }); };
aktionen.themaQuelle = el => { const t = lage().themen.find(t => t.titel === el.dataset.thema), q = t?.quellen?.[el.dataset.quelle]; if (q) zeigeQuelle(lage().fach, q); };
aktionen.terminForm = () => {
  const { w, k, fach, test } = lage(), f = holeFach(fach), vorher = kennung(w), T = themenMitStand(fach, vorher);
  klausurForm(k ?? { art: test ? 'test' : 'klausur', themen: T.map(t => t.titel) }, f, s => {
    // Was ohne Termin schon geübt war, zieht zur eingetragenen Arbeit um.
    if (!k && T.length) setzeThemen(fach, s.id, T, { themen: T });
    geh(`fach=${fach}&${s.art === 'test' ? 'test' : 'arbeit'}=${encodeURIComponent(s.id)}`, { ersetzen: true });
  });
};
aktionen.wechsleArbeit = el => geh(el.dataset.weg, { ersetzen: true });
const starte = (thema, modus, session = true, { fach, id } = lage()) => { geh(`fach=${fach}&tafel=${neueId()}&k=${encodeURIComponent(id)}&thema=${encodeURIComponent(thema || (modus === 'quiz' ? 'Alles abfragen' : ''))}&modus=${modus}${session ? '&session' : ''}`); };
aktionen.stunde = el => {
  if (!hatSchluessel()) return meldung('Trag zuerst deinen Gemini-Schlüssel ein.', { text: 'Einstellungen', tu: () => aktionen.einstellungen() });
  starte(el.dataset.thema, el.dataset.modus);
};
/** „Erklären“ öffnet zuerst die Erklärung von Claude, wenn es eine gibt. Sonst erklärt der Lehrer live. */
aktionen.lerne = el => {
  const { fach, id, test, themen } = lage(), t = themen.find(t => t.titel === el.dataset.thema);
  if (t && el.dataset.modus === 'erklaeren' && erklaerungZu(fach, t)) return geh(erklaerungsWeg(fach, id, t, test ? 'test' : ''));
  aktionen.stunde(el);
};
aktionen.erklaerungAuf = el => { const { fach, id, test, themen } = lage(), t = themen.find(t => t.titel === el.dataset.thema); if (t) geh(erklaerungsWeg(fach, id, t, test ? 'test' : '')); };
aktionen.erklaerungenHolen = () => { const { fach, id } = lage(); bestelle(fach, id); meldung('Bestellt. Claude schreibt die Erklärungen beim nächsten Lauf.', null, 5000); };
aktionen.erklaerungenDoch = () => { const { fach, id } = lage(), a = bestellung(fach, id); if (a) storniere(a); };
aktionen.themaMenue = el => {
  const r = el.getBoundingClientRect(), t = el.dataset.thema, alt = hole(ordnerPfad(lage().fach)).tafeln.filter(x => x.klausur === lage().id && x.titel === t && !versteckt('t:' + x.id)).sort((a, b) => (b.geaendert ?? '').localeCompare(a.geaendert ?? ''))[0];
  menue(r.left + 24, r.top + 44, t, [
    ...(erklaerungZu(lage().fach, lage().themen.find(x => x.titel === t) ?? t) ? [{ text: 'Erklärung lesen', tu: () => aktionen.erklaerungAuf({ dataset: { thema: t } }) }] : []),
    ...Object.entries({ erklaeren: 'Live erklären lassen', ueben: 'Aufgaben üben', quiz: 'Abfragen lassen' }).map(([m, text]) => ({ text, tu: () => aktionen.stunde({ dataset: { thema: t, modus: m } }) })),
    ...(alt ? [{ text: 'Letztes Whiteboard dazu', tu: () => geh(`fach=${lage().fach}&tafel=${alt.id}`) }] : []),
    ...(lage().themen.find(x => x.titel === t)?.stand != null ? [{ text: 'Stand zurücksetzen', rot: true, tu: () => { const { fach, id } = lage(), zurueck = vergissStand(fach, id, t); if (zurueck) meldung('Stand zurückgesetzt', { text: 'Rückgängig', tu: zurueck }); } }] : []),
  ]);
};
aktionen.lernplanZeigen = () => {
  const { k, fach, test, themen } = lage(), P = lernplan(themen, { test: test || k?.art === 'test', proben: proben(fach).map(p => ({ titel: p.titel, minuten: p.fertig ? zeitFuer(p.fertig, aufgaben(fach, p.id, themen).filter(a => a.gilt)) : 90 })) }), an = new Set(P.keys()), tage = k ? tageBis(k.datum) : null;
  const summe = () => [...an].reduce((n, i) => n + P[i].minuten, 0);
  const text = () => `${mehrzahl(an.size, 'Aufgabe', 'Aufgaben')}, zusammen ${Math.floor(summe() / 60) ? `${Math.floor(summe() / 60)} Std ` : ''}${summe() % 60 ? `${summe() % 60} Min` : ''}`;
  const b = blatt({ titel: 'Lernplan', abbruch: true, rechts: html`<button class="fertigknopf" data-ok>In den Pool</button>`,
    inhalt: html`<p class="hinweis" data-summe>${text()}</p><div class="gruppe">${P.map((a, i) => html`<div class="gzl themazeile"><button class="haken" data-an="${i}" aria-pressed="true" aria-label="Dazu"><span class="kreis">${ICON.haken}</span></button><span class="links">${a.titel}</span><button class="chipknopf ziffern" data-min="${i}">${a.minuten} Min</button></div>`)}</div>
      <p class="hinweis">Das Dashboard verteilt die Aufgaben in deine freie Zeit${tage > 0 ? ` bis zum Termin` : ''}. Tipp dort bei „Schule“ auf „verteilen“.</p>` });
  b.el.addEventListener('click', e => {
    const h = e.target.closest('[data-an]'), m = e.target.closest('[data-min]');
    if (h) { const i = Number(h.dataset.an); if (an.has(i)) an.delete(i); else an.add(i); h.setAttribute('aria-pressed', an.has(i)); }
    if (m) { const a = P[m.dataset.min], S = [10, 15, 20, 30, 45, 60, 90, 120]; a.minuten = S.find(x => x > a.minuten) ?? 10; m.textContent = `${a.minuten} Min`; }
    if (h || m) $('[data-summe]', b.el).textContent = text();
    if (e.target.closest('[data-ok]')) {
      const neu = inDenPool(k?.fach ?? holeFach(fach).name, P.filter((_, i) => an.has(i)), k?.id);
      b.zu();
      meldung(neu.length ? `${mehrzahl(neu.length, 'Aufgabe', 'Aufgaben')} im Lern-Pool` : 'Steht alles schon im Lern-Pool.');
    }
  });
};
