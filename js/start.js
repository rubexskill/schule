// Startseite: „Heute dran“ und eine Kachel pro Fach
import { html, zeige, ICON, PFEIL, mehrzahl } from './hilfe.js';
import { hole, PLAN, SCHULE, POOL, ANSICHT, VOKABELN } from './speicher.js';
import { meineFaecher, fachVon, fach, istVokabelTest } from './faecher.js';
import { kommende, offeneAufgaben, lernstand, inTagen, artName, klausur } from './lernen.js';
import { faellige } from './vokabelplan.js';
import { tag, tageBis, frist, langesDatum, kurzZeit } from './zeit.js';
import { aktionen } from './akt.js';
import { blatt } from './blatt.js';
import { schluessel } from './github.js';

export const dateien = p => [SCHULE, PLAN, POOL, ANSICHT, VOKABELN].includes(p);
export const klausurWeg = k => (istVokabelTest(k) ? `fach=${fachVon(k.fach)?.id ?? 'englisch'}&vokabeln` : `fach=${fachVon(k.fach)?.id}&${k.art === 'test' ? 'test' : 'arbeit'}=${encodeURIComponent(k.id)}`);

/** Was heute zählt: Hausaufgaben, geplante Lernblöcke, nahe Arbeiten, Vokabeln. Wichtigstes zuerst. */
export function heuteDran(heute = tag()) {
  const aus = [];
  for (const h of offeneAufgaben(null, heute)) {
    const f = fachVon(h.fach);
    if (!f || h.erledigt) continue;
    const n = h.bis ? tageBis(h.bis, heute) : 9;
    if (n <= 7) aus.push({ rang: n <= 1 ? 0 : 4 + n, fach: f, titel: h.aufgabe || 'Hausaufgabe', unter: `Hausaufgabe · ${frist(h.bis, heute) || 'ohne Frist'}`, eilig: n <= 1, weg: `hausaufgabe=${encodeURIComponent(h.id)}`, icon: ICON.stift });
  }
  const gelernt = new Set();
  for (const b of hole(PLAN).bloecke.filter(b => b.art === 'lernen' && b.datum === heute && !b.erledigt && !b.hausaufgabe).sort((a, b) => String(a.start).localeCompare(String(b.start)))) {
    const k = klausur(b.klausur), f = fachVon(b.fach || k?.fach);
    if (!f) continue;
    if (k) gelernt.add(k.id);
    aus.push({ rang: 1, fach: f, titel: b.titel, unter: `Lernblock · ${kurzZeit(b.start)}`, weg: k ? klausurWeg(k) : `fach=${f.id}`, icon: ICON.hut });
  }
  const voka = faellige().length;
  if (voka) aus.push({ rang: 2, fach: fach('englisch'), titel: mehrzahl(voka, 'Vokabel', 'Vokabeln'), unter: 'Abfrage · dauert ein paar Minuten', weg: 'fach=englisch&vokabeln', icon: ICON.karten });
  for (const k of kommende(null, heute)) {
    const f = fachVon(k.fach), n = tageBis(k.datum, heute);
    if (!f || n > 14 || gelernt.has(k.id)) continue;
    aus.push({ rang: n <= 2 ? .5 : 3 + n, fach: f, titel: `${artName(k)} vorbereiten`, unter: `${k.fach} · ${inTagen(k.datum, heute)} · ${lernstand(k)} %`, eilig: n <= 3, weg: klausurWeg(k), icon: ICON.hut });
  }
  return aus.sort((a, b) => a.rang - b.rang);
}
export const dranZeile = d => html`<button class="dran tipp" data-akt="geh" data-weg="${d.weg}" style="--f:${d.fach.farbe}"><span class="fzeichen">${d.fach.icon}</span><span class="dtext"><b class="eine">${d.titel}</b><small class="eine ${d.eilig ? 'eilig' : ''}">${d.unter}</small></span>${PFEIL}</button>`;

function kachel(f, heute) {
  const k = kommende(f.id, heute)[0], H = offeneAufgaben(f.id, heute).filter(h => !h.erledigt), n = k && tageBis(k.datum, heute), p = k && lernstand(k);
  return html`<button class="fach tipp" data-akt="geh" data-weg="fach=${f.id}" style="--f:${f.farbe}">
    <span class="foben"><span class="fzeichen">${f.icon}</span>${H.length ? html`<span class="auf" aria-label="${mehrzahl(H.length, 'Hausaufgabe', 'Hausaufgaben')}">${ICON.stift}${H.length}</span>` : ''}</span>
    <b class="fname">${f.kurz ? html`<span class="lang">${f.name}</span><span class="kurz">${f.kurz}</span>` : f.name}</b>
    ${k ? html`<span class="farbeit"><span class="chip ${n < 10 ? 'bald' : ''}">${inTagen(k.datum, heute)}</span><span class="eine">${istVokabelTest(k) ? 'Vokabeltest' : artName(k)}</span><em class="ziffern">${p} %</em></span><span class="balken"><i style="width:${p}%"></i></span>`
      : html`<span class="farbeit still eine">${H.length ? H[0].aufgabe || 'Hausaufgabe' : 'Nichts offen'}</span>`}
  </button>`;
}

export function zeichne(el) {
  const heute = tag(), D = heuteDran(heute), F = meineFaecher();
  zeige(el, html`<div class="start">
    <header class="kopf"><div><h1>Schule</h1><p>${langesDatum(new Date())}</p></div><button class="rund gross" data-akt="einstellungen" aria-label="Einstellungen">${ICON.zahnrad}</button></header>
    ${schluessel() ? '' : html`<button class="verbinden tipp" data-akt="einstellungen"><span class="fzeichen" style="--f:var(--blau)">${ICON.blitz}</span><span class="dtext"><b>Einmal einrichten</b><small>Mit der Zentrale verbinden, dann sind deine Arbeiten und Hausaufgaben da.</small></span>${PFEIL}</button>`}
    <section class="karte heute" aria-label="Heute dran"><div class="kopfzeile"><span class="titel">Heute dran</span>${D.length > 3 ? html`<button class="neben gross" data-akt="allesDran">alle ${D.length} ${PFEIL}</button>` : ''}</div>
      ${D.length ? html`<div class="dranliste">${D.slice(0, 3).map(dranZeile)}</div>` : html`<p class="leer"><b>Alles erledigt</b>Such dir ein Fach aus oder fotografier ein Arbeitsblatt.</p>`}</section>
    <section class="faecher" aria-label="Fächer">${F.map(f => kachel(f, heute))}
      <button class="fach neu tipp" data-akt="blattFoto"><span class="foben"><span class="fzeichen">${ICON.kamera}</span></span><b class="fname">Arbeitsblatt</b><span class="farbeit still eine">fotografieren</span></button></section>
  </div>`);
}
aktionen.allesDran = () => {
  const b = blatt({ titel: 'Heute dran', dateien: [SCHULE, PLAN], inhalt: () => html`<div class="dranliste voll">${heuteDran().map(dranZeile)}</div>` });
  b.el.addEventListener('click', e => { if (e.target.closest('.dran')) b.zu(); });
};
aktionen.blattFoto = async () => (await import('./hinzufuegen.js')).hinzufuegen({ foto: true });
