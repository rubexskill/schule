// Fach-Seite: vier große Knöpfe, daneben nächste Arbeit, Hausaufgaben und letzte Whiteboards
import { html, zeige, ICON, PFEIL, mehrzahl, vibriere } from './hilfe.js';
import { hole, SCHULE, PLAN, POOL, VOKABELN, ordnerPfad } from './speicher.js';
import { fach as holeFach, istVokabelTest } from './faecher.js';
import { kommende, offeneAufgaben, lernstand, inTagen, artName, hakeAb, eintraege, letzteArbeit, klausurThemen, klausur, wochentag, rueckeVor } from './lernen.js';
import { faellige, alle } from './vokabelplan.js';
import { tag, tageBis, frist, kurzesDatum, kurzZeit, wannWar } from './zeit.js';
import { aktionen, gehalten } from './akt.js';
import { menue } from './blatt.js';
import { aufgabeForm, klausurForm, holeAufgabe } from './formulare.js';
import { geh } from './weg.js';
import { neueId } from './hilfe.js';

export const betritt = w => rueckeVor(w.fach);
export const dateien = (p, w) => [SCHULE, PLAN, POOL, VOKABELN, ordnerPfad(w.fach)].includes(p);

const gross = (weg, icon, titel, unter, akt = 'geh') => html`<button class="grossknopf tipp" data-akt="${akt}" data-weg="${weg}"><span class="fzeichen">${icon}</span><span><b>${titel}</b><small>${unter}</small></span></button>`;
export const seitenkopf = (titel, unter, rechts = '') => html`<header class="kopf fachkopf"><button class="rund gross" data-akt="zurueck" aria-label="Zurück">${ICON.links}</button><div><h1 class="eine">${titel}</h1>${unter ? html`<p class="eine">${unter}</p>` : ''}</div>${rechts}</header>`;

export function zeichne(el, w) {
  const f = holeFach(w.fach), heute = tag(), K = kommende(f.id, heute), H = offeneAufgaben(f.id, heute), offen = H.filter(h => !h.erledigt).length;
  const klausuren = K.filter(k => k.art !== 'test'), tests = K.filter(k => k.art === 'test' && !istVokabelTest(k)), k = klausuren[0], t = tests[0];
  const E = eintraege(f.id), neu = eintraege(f.id, { seit: letzteArbeit(f.id) }).length;
  const T = hole(ordnerPfad(f.id)).tafeln.toSorted((a, b) => (b.geaendert ?? '').localeCompare(a.geaendert ?? ''));
  const unter = k => `${inTagen(k.datum, heute)} · ${wochentag(k.datum)} ${kurzesDatum(k.datum)}`;
  zeige(el, html`<div class="fachseite" style="--f:${f.farbe}">${seitenkopf(f.name)}
    <div class="fachraster"><section class="grosse">
      ${gross(`fach=${f.id}`, ICON.stift, 'Hausaufgaben', offen ? `${offen} offen · auf dem Whiteboard lösen` : 'Whiteboard öffnen', 'hausaufgaben')}
      ${gross(`fach=${f.id}&arbeit=${encodeURIComponent(k?.id ?? '')}`, ICON.hut, 'Arbeit vorbereiten', k ? unter(k) : 'Aus dem Ordner oder eigene Themen')}
      ${gross(`fach=${f.id}&test=${encodeURIComponent(t?.id ?? '')}`, ICON.blitz, 'Test vorbereiten', t ? unter(t) : 'Kurz und gezielt')}
      ${gross(`fach=${f.id}&ordner`, ICON.ordner, 'Ordner', E.length ? `${mehrzahl(E.length, 'Blatt', 'Blätter')}${letzteArbeit(f.id) ? ` · ${neu} neu seit der letzten Arbeit` : ''}` : 'Blätter fotografieren und sammeln')}
      ${f.id === 'englisch' ? gross('fach=englisch&vokabeln', ICON.karten, 'Vokabeltrainer', faellige().length ? `${faellige().length} heute dran` : alle().length ? 'Für heute fertig' : 'Liste abfotografieren') : ''}
    </section>
    <aside class="fachseitig">
      <section class="karte"><div class="kopfzeile"><span class="titel">Arbeiten und Tests</span><button class="neben gross" data-akt="klausurNeu" data-fach="${f.id}">Eintragen</button></div>
        ${K.length ? html`<div class="zeilen">${K.map(k => html`<button class="zeile" data-akt="klausurAuf" data-halten="klausur" data-id="${k.id}"><span class="chip ${tageBis(k.datum, heute) < 10 ? 'bald' : ''}">${inTagen(k.datum, heute)}</span><span class="ztext"><b class="eine">${istVokabelTest(k) ? 'Vokabeltest' : artName(k)}</b><small class="eine">${kurzesDatum(k.datum)}${k.zeit ? `, ${kurzZeit(k.zeit)}` : ''} · ${klausurThemen(k).length ? mehrzahl(klausurThemen(k).length, 'Thema', 'Themen') : 'Themen fehlen noch'}</small></span><em class="ziffern">${lernstand(k)} %</em></button>`)}</div>` : html`<p class="leer"><b>Nichts geplant</b>Trag eine Arbeit ein, dann zählt der Countdown.</p>`}</section>
      <section class="karte"><div class="kopfzeile"><span class="titel">Hausaufgaben</span><button class="neben gross" data-akt="aufgabeNeu" data-fach="${f.id}">Eintragen</button></div>
        ${H.length ? html`<div class="zeilen">${H.map(h => html`<div class="zeile ${h.erledigt ? 'fertig' : ''}" data-halten="aufgabe" data-id="${h.id}"><button class="haken" data-akt="hake" data-id="${h.id}" aria-pressed="${h.erledigt ? 'true' : 'false'}" aria-label="Abhaken"><span class="kreis">${ICON.haken}</span></button><button class="ztext" data-akt="geh" data-weg="hausaufgabe=${encodeURIComponent(h.id)}"><b class="eine">${h.aufgabe || 'Hausaufgabe'}</b><small class="${!h.erledigt && h.bis < heute ? 'eilig' : ''}">${frist(h.bis, heute) || 'ohne Frist'}</small></button>${PFEIL}</div>`)}</div>` : html`<p class="leer"><b>Nichts auf</b>Trag ein, was auf ist. Antippen öffnet dann das Whiteboard dazu.</p>`}</section>
      <section class="karte"><div class="kopfzeile"><span class="titel">Whiteboards</span><button class="neben gross" data-akt="tafelNeu" data-fach="${f.id}">Neu</button></div>
        ${T.length ? html`<div class="zeilen">${T.slice(0, 6).map(t => html`<button class="zeile" data-akt="geh" data-weg="fach=${f.id}&tafel=${t.id}" data-halten="tafel" data-fach="${f.id}" data-id="${t.id}"><span class="ztext"><b class="eine">${t.titel || 'Whiteboard'}</b><small>${wannWar(t.geaendert)}${t.anzahl > 1 ? ` · ${t.anzahl} Seiten` : ''}</small></span>${PFEIL}</button>`)}</div>` : html`<p class="leer"><b>Noch leer</b>Deine Seiten bleiben hier gespeichert.</p>`}</section>
    </aside></div></div>`);
}

const neueTafel = fach => geh(`fach=${fach}&tafel=${neueId()}`);
aktionen.tafelNeu = el => neueTafel(el.dataset.fach);
aktionen.hausaufgaben = el => {
  const id = new URLSearchParams(el.dataset.weg).get('fach'), l = offeneAufgaben(id).filter(h => !h.erledigt);
  if (!l.length) return neueTafel(id);
  if (l.length === 1) return geh(`hausaufgabe=${encodeURIComponent(l[0].id)}`);
  const r = el.getBoundingClientRect();
  menue(r.left + 20, r.top + 70, 'Welche Hausaufgabe?', [...l.map(h => ({ text: h.aufgabe || 'Hausaufgabe', tu: () => geh(`hausaufgabe=${encodeURIComponent(h.id)}`) })), { text: 'Leeres Whiteboard', tu: () => neueTafel(id) }]);
};
aktionen.hake = el => { vibriere(10); hakeAb(el.dataset.id); };
aktionen.aufgabeNeu = el => aufgabeForm({}, holeFach(el.dataset.fach));
aktionen.klausurNeu = el => klausurForm({}, holeFach(el.dataset.fach));
aktionen.klausurAuf = el => geh(`klausur=${encodeURIComponent(el.dataset.id)}`);
gehalten.klausur = el => klausurForm(klausur(el.dataset.id));
gehalten.aufgabe = el => aufgabeForm(holeAufgabe(el.dataset.id), holeFach(new URLSearchParams(location.hash.slice(1)).get('fach')));
gehalten.tafel = async (el, x, y) => (await import('./tafeln.js')).tafelMenue(el.dataset.fach, el.dataset.id, x, y);
