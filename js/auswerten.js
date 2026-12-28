// Nach der Stunde: kurze Zusammenfassung, Stand pro Thema, nächste Schritte. Klappt es gerade nicht (Limit, offline), wird es nachgeholt.
import { html, $, ICON, klemme } from './hilfe.js';
import { lager, geraet } from './speicher.js';
import { frage, LimitFehler } from './gemini.js';
import { AUSWERTUNG } from './auftrag.js';
import { fach as holeFach } from './faecher.js';
import { klausur, klausurThemen, inDenPool } from './lernen.js';
import { vorbereitung, werteEin } from './vorbereitung.js';
import { merkeStunde, stundeGeloescht } from './verlauf.js';
import { blatt, meldung } from './blatt.js';

const sitzungen = lager('sitzungen');
async function rechne(s) {
  const { ziel } = s, k = klausur(ziel.klausur), v = vorbereitung(ziel.fach, ziel.klausur), themen = v?.themen.map(t => t.titel) ?? klausurThemen(k);
  const a = await frage([`Fach: ${holeFach(ziel.fach).name}\n${themen.length ? `Themen der Arbeit: ${themen.join('; ')}\n` : ''}${ziel.thema ? `Thema der Stunde: ${ziel.thema}\n` : ''}\nGESPRÄCH (automatisch mitgeschrieben, kann Hörfehler enthalten)\n${s.text}`], { art: 'klug', wofuer: 'Stunde auswerten', denken: 'medium', schema: AUSWERTUNG.schema, system: AUSWERTUNG.system });
  return {
    kurz: String(a.kurz ?? ''), themen: (a.themen ?? []).filter(t => t?.titel).slice(0, 6).map(t => ({ titel: String(t.titel), stand: klemme(Math.round(Number(t.stand) || 0), 0, 100) })),
    aufgaben: (a.aufgaben ?? []).filter(t => t?.titel).slice(0, 3).map(t => ({ titel: String(t.titel), minuten: klemme(Number(t.minuten) || 20, 5, 90), thema: t.thema })),
  };
}
/** Auswerten und zeigen. nebenbei = nicht mehr am Whiteboard, dann nur eine Meldung mit „Ansehen“. */
export async function werteAus(satz, { nebenbei = false } = {}) {
  let zu = false, fertig = null;
  const b = nebenbei ? null : blatt({ titel: 'Deine Stunde', abbruch: true, beimZu: () => { zu = true; }, rechts: html`<button class="fertigknopf" data-ok disabled>Übernehmen</button>`, inhalt: () => (fertig ? zeig(fertig, satz.ziel) : html`<div class="rechnet"><i></i><p class="hinweis">Der Lehrer fasst die Stunde zusammen …</p></div>`) });
  const versuche = (satz.versuche ?? 0) + 1;
  await sitzungen.setze(satz.id, { ...satz, versuche, zuletzt: Date.now() }).catch(() => {});     // vorher merken, falls die App dabei zugeht
  try { fertig = await rechne(satz); } catch (e) {
    b?.zu();
    meldung(versuche < 2 ? `${e instanceof LimitFehler ? 'Limit erreicht. ' : ''}Die Auswertung wird später einmal nachgeholt.` : `Auswertung hat nicht geklappt: ${e.message} In den Einstellungen kannst du sie noch einmal starten.`, null, versuche < 2 ? 4200 : 8000);
    return;
  }
  await sitzungen.weg(satz.id).catch(() => {});
  // Fenster vorher zugemacht? Die Auswertung ist trotzdem da und darf nicht verloren gehen.
  if (!b || zu) return meldung('Deine Stunde ist ausgewertet', { text: 'Ansehen', tu: () => oeffne(fertig, satz) }, 12000);
  b.neu();
  binde(b, fertig, satz);
}
function oeffne(a, satz) { binde(blatt({ titel: 'Deine Stunde', abbruch: true, rechts: html`<button class="fertigknopf" data-ok>Übernehmen</button>`, inhalt: zeig(a, satz.ziel) }), a, satz); }
const zeig = (a, ziel) => html`<p class="stundentext">${a.kurz}</p>
  ${a.themen.length ? html`<div class="gruppe">${a.themen.map(t => html`<div class="gzl themastand"><span class="links">${t.titel}<span class="balken"><i style="width:${t.stand}%;background:${t.stand >= 70 ? 'var(--gruen)' : 'var(--blau)'}"></i></span></span><b class="ziffern">${t.stand} %</b></div>`)}</div>` : ''}
  ${a.aufgaben.length ? html`<h3>Kommt in deinen Lern-Pool</h3><div class="gruppe">${a.aufgaben.map((t, i) => html`<button class="gzl" data-aufgabe="${i}" aria-pressed="true"><span class="kreis an">${ICON.haken}</span><span class="links">${t.titel}<small>${t.minuten} Min</small></span></button>`)}</div><p class="hinweis">Das Dashboard verteilt sie in deine freie Zeit.</p>` : ''}
  ${ziel.klausur && klausur(ziel.klausur) && a.themen.length ? html`<p class="hinweis">Der Lernstand der Arbeit wird damit neu berechnet.</p>` : ''}`;
function binde(b, a, satz) {
  const { ziel } = satz, stunde = { id: satz.id, tafel: ziel.tafel, ...(ziel.versuch && { versuch: ziel.versuch }), zeit: satz.zeit, dauer: satz.dauer, thema: ziel.thema, modus: ziel.modus };
  const an = new Set(a.aufgaben.keys()), ok = $('[data-ok]', b.el);
  ok.disabled = false;
  b.el.addEventListener('click', e => {
    const z = e.target.closest('[data-aufgabe]');
    if (z) { const i = Number(z.dataset.aufgabe), neu = !an.has(i); if (neu) an.add(i); else an.delete(i); z.setAttribute('aria-pressed', neu); $('.kreis', z).classList.toggle('an', neu); }
    if (!e.target.closest('[data-ok]')) return;
    b.zu();
    if (stundeGeloescht(ziel.fach, stunde)) return meldung('Diese Stunde hast du gelöscht.');
    const k = klausur(ziel.klausur), stand = a.themen.length ? werteEin(ziel.fach, ziel.klausur, a.themen, stunde) : null;
    const neu = inDenPool(k?.fach ?? holeFach(ziel.fach).name, a.aufgaben.filter((_, i) => an.has(i)), k?.id);
    merkeStunde(ziel.fach, { ...stunde, ...(neu.length && { pool: neu.map(x => x.id) }) });
    meldung([stand && `Lernstand ${stand[1]} %`, neu.length && `${neu.length} ${neu.length === 1 ? 'Aufgabe' : 'Aufgaben'} im Lern-Pool`].filter(Boolean).join(' · ') || 'Gesichert ✓');
  });
}
/** Stunden, die noch nicht ausgewertet sind */
export async function offeneStunden() {
  const aus = [];
  for (const id of await sitzungen.namen().catch(() => [])) {
    const s = await sitzungen.hole(id);
    if (!s?.text || Date.now() - Date.parse(s.zeit) > 14 * 864e5) await sitzungen.weg(id); else aus.push(s);
  }
  return aus;
}
/** Nach Limit, Absturz oder offline: genau einmal von selbst nachholen, frühestens nach 10 Minuten. Danach nur noch auf Knopfdruck (Einstellungen). */
export async function holeNach({ jetzt = false } = {}) {
  if (!geraet.hole('gemini') || !navigator.onLine) return;
  const s = (await offeneStunden()).find(s => jetzt || (s.versuche ?? 0) < 2 && Date.now() - (s.zuletzt ?? 0) > 10 * 60e3);
  if (s) return werteAus(s, { nebenbei: !jetzt });
}
