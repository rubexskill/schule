// Blätter in den Ordner bringen: Kamera, Fotos oder Dateien (PDF). Danach liest Gemini sie im Hintergrund.
import { html, neueId, ICON, mehrzahl } from './hilfe.js';
import { speichere, aendere, ordnerPfad } from './speicher.js';
import { meineFaecher, fach as holeFach } from './faecher.js';
import { legeAb } from './dateien.js';
import { verkleinere, pdfAnzahl } from './bilder.js';
import { blatt, meldung } from './blatt.js';
import { tag } from './zeit.js';
import { eintraege } from './lernen.js';
import { nachDemHinzufuegen } from './lesen.js';
import { protokolliere } from './protokoll.js';
import { hatSchluessel } from './gemini.js';
import { neueSeite } from './brett.js';

const MAX = 30e6;
let wartet = null;
/** Dateiauswahl öffnen. Muss direkt im Antippen passieren, sonst lässt iOS es nicht zu. */
export function waehleDateien({ kamera = false, art = 'image/*,application/pdf', mehrere = true, ordner = false } = {}) {
  // Meldet ein altes iOS das Abbrechen nicht, bleibt die letzte Auswahl nicht hängen
  wartet?.([]);
  return new Promise(ok => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: kamera ? 'image/*' : art, multiple: mehrere && !kamera });
    if (ordner) i.webkitdirectory = true;
    if (kamera) i.setAttribute('capture', 'environment');
    i.style.cssText = 'position:fixed;left:-99px;opacity:0';
    document.body.append(i);
    const fertig = l => { if (wartet === fertig) wartet = null; i.remove(); ok(l); };
    wartet = fertig;
    i.addEventListener('change', () => fertig([...i.files]));
    i.addEventListener('cancel', () => { fertig([]); if (kamera) ohneFoto(); });
    i.click();
  });
}

/** Ob die Kamera gesperrt war oder nur abgebrochen wurde, verrät iOS nicht. Deshalb nur ein leiser Hinweis mit Ausweg. */
function ohneFoto() {
  meldung('Kein Foto gemacht.', { text: 'Kamera geht nicht?', tu: () => import('./erlaubnis.js').then(m => m.erlaubnisBlatt('Kamera')) }, 5000);
}

/** Ganzer Ordner (iPad ab iOS 18.4) */
export const kannOrdner = 'webkitdirectory' in HTMLInputElement.prototype;

/** Rohe Dateien fertig machen: Fotos klein rechnen, PDFs lassen. Was nicht geht, wird übersprungen und gemeldet, der Rest geht weiter. */
async function vorbereiten(dateien, fortschritt) {
  const teile = [], weg = [];
  for (const [i, d] of dateien.entries()) {
    if (d.name.startsWith('.')) continue;                         // .DS_Store und Ähnliches
    fortschritt?.(i + 1, dateien.length);
    const name = d.name.replace(/\.\w+$/, '');
    try {
      if (d.type === 'application/pdf' || /\.pdf$/i.test(d.name)) {
        if (d.size > MAX) throw new Error('größer als 30 MB');
        if (!d.size) throw new Error('leer');
        teile.push({ blob: d, end: 'pdf', name, groesse: d.size });
      } else if (d.type.startsWith('image/') || /\.(jpe?g|png|heic|webp)$/i.test(d.name)) teile.push({ blob: await verkleinere(d).catch(() => { throw new Error('lässt sich nicht öffnen'); }), end: 'jpg' });
      else throw new Error('kein Foto oder PDF. Word-Dateien teilst du am besten als PDF');
    } catch (x) { weg.push(`„${d.name}“: ${x.message}`); }
  }
  return { teile, weg };
}

async function lege(fach, teile, mehr) {
  const id = neueId(), dateien = [];
  for (const [i, t] of teile.entries()) {
    const p = `schule-daten/${fach}/dateien/${id}-${i + 1}.${t.end}`;
    await legeAb(p, t.end === 'pdf' ? new Blob([await t.blob.arrayBuffer().catch(() => { throw new Error('Die Datei ist nicht mehr da. Wähl sie noch einmal aus.'); })], { type: 'application/pdf' }) : t.blob);
    dateien.push(p);
  }
  return speichere(ordnerPfad(fach), 'eintraege', { id, titel: '', art: 'arbeitsblatt', datum: tag(), inhalt: '', themen: [], dateien, ungelesen: true, ...mehr });
}
/** Als einen Eintrag im Ordner sichern. */
export async function sichereBlatt(fach, teile, mehr = {}) {
  const e = await lege(fach, teile, mehr);
  nachDemHinzufuegen(fach, [e.id]);
  return e;
}
/** Fotos zusammen sind ein Blatt mit mehreren Seiten, jedes PDF ist ein eigener Eintrag. */
async function sichereAlle(fach, teile, mehr) {
  const fotos = teile.filter(t => t.end !== 'pdf'), da = eintraege(fach), ids = [], schon = [], fehler = [];
  const gruppen = [...(fotos.length ? [{ teile: fotos, mehr }] : []), ...teile.filter(t => t.end === 'pdf').map(t => ({ teile: [t], mehr: { ...mehr, titel: t.name.slice(0, 80), groesse: t.groesse } }))];
  for (const [i, g] of gruppen.entries()) {
    if (g.mehr.groesse && da.some(e => e.groesse === g.mehr.groesse && e.dateien?.length)) { schon.push(g); continue; }
    if (gruppen.length > 3) meldung(`Sichere ${i + 1} von ${gruppen.length} …`, null, 60e3);
    try { ids.push((await lege(fach, g.teile, g.mehr)).id); } catch (x) { fehler.push(x); protokolliere('Datei sichern', x.name === 'QuotaExceededError' ? 'Kein Platz mehr im Gerätespeicher' : x.name); if (x.name === 'QuotaExceededError') break; }
  }
  nachDemHinzufuegen(fach, ids);
  return { neu: ids.length, schon: schon.length, fehler };
}

/** Fenster „Neues Blatt“: Seiten sammeln, Fach und Datum prüfen, sichern. */
export async function hinzufuegen({ fach = '', kamera = false, foto = false, ordner = false } = {}) {
  const erste = await waehleDateien({ kamera: kamera || (foto && matchMedia('(any-pointer:coarse)').matches), ordner });
  if (!erste.length) return;
  let teile = [], laedt = '', weg = [], fehler = '';
  let wahl = fach, datum = tag();
  const adressen = new Map(), adresse = t => { if (!adressen.has(t)) adressen.set(t, URL.createObjectURL(t.blob)); return adressen.get(t); };
  const mb = n => `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace('.', ',')} MB`;
  const b = blatt({
    titel: ordner || erste.length > 1 ? 'Neue Blätter' : 'Neues Blatt', abbruch: true, geaendert: () => teile.length > 0, beimZu: () => adressen.forEach(a => URL.revokeObjectURL(a)),
    rechts: html`<button class="fertigknopf" data-sichern>Sichern</button>`,
    inhalt: () => { const pdfs = teile.filter(t => t.end === 'pdf').length, fotos = teile.length - pdfs; return html`<div class="seitenwahl">${teile.map((t, i) => html`<div class="sbild">${t.end === 'pdf' ? html`<span class="pdfbild">${ICON.seite}<b>${t.name}</b><small>PDF · ${mb(t.groesse)}</small></span>` : html`<img src="${adresse(t)}" alt="Seite ${i + 1}">`}<button class="sweg" data-weg="${i}" aria-label="Seite entfernen">${ICON.zu}</button></div>`)}
        ${laedt ? html`<div class="sbild laedt"><small>${laedt}</small></div>` : html`<button class="sbild dazu" data-kamera>${ICON.kamera}<small>Noch ein Foto</small></button><button class="sbild dazu" data-datei>${ICON.datei}<small>Aus Dateien</small></button>${kannOrdner ? html`<button class="sbild dazu" data-ordner>${ICON.ordner}<small>Ganzer Ordner</small></button>` : ''}`}</div>
      ${fehler ? html`<p class="hinweis fehler">${fehler}</p>` : ''}
      ${weg.length ? html`<p class="hinweis fehler">Übersprungen: ${weg.slice(0, 5).join(', ')}${weg.length > 5 ? ` und ${weg.length - 5} weitere` : ''}.</p>` : ''}
      <div class="feld"><span>Fach</span><div class="auswahl">${meineFaecher().map(f => html`<button type="button" data-fach="${f.id}" aria-pressed="${wahl === f.id ? 'true' : 'false'}">${f.kurz ?? f.name}</button>`)}</div></div>
      <div class="gruppe"><label class="zfeld quer"><span>Vom</span><input type="date" name="datum" value="${datum}" max="${tag()}"></label></div>
      <p class="hinweis">${[pdfs > 1 && `${pdfs} PDFs, jedes wird ein eigenes Blatt.`, fotos > 1 && 'Die Fotos werden zusammen ein Blatt.', pdfs && 'Text aus PDFs liest dein Gerät selbst, ohne Gemini.', fotos && (hatSchluessel() ? 'Fotos liest Gemini mit einer Anfrage.' : 'Ohne Gemini-Schlüssel werden Fotos gesichert, aber noch nicht gelesen.')].filter(Boolean).join(' ')}</p>`; },
  });
  const nimm = async dateien => {
    if (!dateien.length) return;
    laedt = ' '; fehler = ''; b.neu();
    try {
      const x = await vorbereiten(dateien, (i, n) => { if (n > 3) { laedt = `${i} von ${n}`; b.neu(); } });
      teile.push(...x.teile); weg = x.weg;
    } catch (x) { fehler = x.message; }
    laedt = ''; b.neu();
  };
  b.el.addEventListener('change', e => { if (e.target.name === 'datum') datum = e.target.value || tag(); });
  b.el.addEventListener('click', async e => {
    const z = s => e.target.closest(s);
    if (z('[data-kamera]')) return nimm(await waehleDateien({ kamera: true }));
    if (z('[data-datei]')) return nimm(await waehleDateien());
    if (z('[data-ordner]')) return nimm(await waehleDateien({ ordner: true }));
    if (z('[data-weg]')) { teile = teile.filter((_, i) => i !== Number(z('[data-weg]').dataset.weg)); return b.neu(); }
    if (z('[data-fach]')) { wahl = z('[data-fach]').dataset.fach; return b.neu(); }
    if (!z('[data-sichern]') || laedt) return;
    if (!teile.length) { fehler = 'Mach erst ein Foto oder wähl eine Datei.'; return b.neu(); }
    if (!wahl) { fehler = 'Tipp noch das Fach an.'; return b.neu(); }
    const l = teile, f = wahl;
    teile = [];
    b.zu();
    const x = await sichereAlle(f, l, { datum });
    if (x.fehler.length) return meldung(x.fehler[0].name === 'QuotaExceededError' ? 'Auf dem Gerät ist kein Platz mehr.' : `${mehrzahl(x.fehler.length, 'Datei ließ', 'Dateien ließen')} sich nicht sichern. ${x.neu} sind drin.`, null, 7000);
    meldung([x.neu && `${x.neu > 1 ? `${x.neu} Blätter` : ''} im Ordner von ${holeFach(f).name} ✓`.trim().replace(/^i/, x.neu > 1 ? 'i' : 'I'), x.schon && `${x.schon} ${x.schon > 1 ? 'waren' : 'war'} schon da`].filter(Boolean).join(' · '), null, 4000);
  });
  await nimm(erste);
}

// ── Auf dem Whiteboard bearbeiten ─────────────────────────
/** Seiten für das Whiteboard aus einem Ordner-Eintrag. */
export async function seitenAus(eintrag, vorlage) {
  const { bildVon } = await import('./bilder.js'), aus = [];
  for (const p of eintrag.dateien) {
    const n = p.endsWith('.pdf') ? Math.min(80, await pdfAnzahl(p)) : 1;
    for (let i = 1; i <= n; i++) { const bild = p.endsWith('.pdf') ? `${p}#${i}` : p; if (i < 2) await bildVon(bild); aus.push(neueSeite(vorlage?.papier, 'hell', { bild })); }
  }
  return aus;
}
export const merkeBenutzt = (fach, id) => aendere(ordnerPfad(fach), 'eintraege', id, { aufTafel: true });

/** Aus dem Whiteboard heraus: Foto, PDF oder Blatt aus dem Ordner als neue Seiten. */
export function alsSeiten(T) {
  const E = eintraege(T.f.id).filter(e => e.dateien?.length);
  const b = blatt({
    titel: 'Als Seite einfügen',
    inhalt: html`<div class="knoepfe"><button class="knopf blau" data-k>${ICON.kamera} Foto</button><button class="knopf zweit" data-d>${ICON.datei} Datei</button></div>
      ${E.length ? html`<h3>Aus dem Ordner</h3><div class="gruppe">${E.slice(0, 40).map(e => html`<button class="gzl" data-e="${e.id}"><span class="links">${e.titel || 'Blatt'}<small>${e.datum}</small></span></button>`)}</div>` : ''}`,
  });
  const rein = async e => {
    try {
      const s = await seitenAus(e, T.brett.seiten.at(-1));
      const leer = T.brett.seiten.length === 1 && !T.brett.seiten[0].striche.length && !T.brett.seiten[0].kopf && !T.brett.seiten[0].bild && !T.brett.seiten[0].lehrer?.length && T.brett.seiten[0].id;
      const i = leer ? 1 : T.brett.aktuelleSeite() + 1;
      s.forEach((x, n) => T.brett.neueSeite(x, i + n, n === 0));
      if (leer) T.brett.entferneSeite(leer);
      merkeBenutzt(T.f.id, e.id);
      meldung(s.length > 1 ? `${s.length} Seiten eingefügt` : 'Eingefügt ✓');
    } catch (x) { meldung(x.message); }
  };
  b.el.addEventListener('click', async e => {
    const z = s => e.target.closest(s);
    const da = z('[data-e]');
    if (da) { b.zu(); return rein(E.find(x => x.id === da.dataset.e)); }
    if (!z('[data-k]') && !z('[data-d]')) return;
    const l = await waehleDateien({ kamera: !!z('[data-k]') });
    if (!l.length) return;
    b.zu();
    meldung('Wird eingefügt …', null, 60e3);
    try {
      const { teile, weg } = await vorbereiten(l);
      if (!teile.length) return meldung(weg[0] ?? 'Nichts ausgewählt.', null, 6000);
      await rein(await sichereBlatt(T.f.id, teile, teile.length === 1 && teile[0].name ? { titel: teile[0].name.slice(0, 80), groesse: teile[0].groesse } : {}));
    } catch (x) { meldung(x.message); }
  });
}

