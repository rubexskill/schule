// Blätter in den Ordner bringen: Kamera, Fotos oder Dateien (PDF). Danach liest Gemini sie im Hintergrund.
import { html, neueId, ICON, mehrzahl } from './hilfe.js';
import { speichere, aendere, ordnerPfad } from './speicher.js';
import { meineFaecher, fach as holeFach } from './faecher.js';
import { legeAb } from './dateien.js';
import { verkleinere, pdfAnzahl } from './bilder.js';
import { blatt, meldung } from './blatt.js';
import { tag } from './zeit.js';
import { eintraege } from './lernen.js';
import { liesOffene } from './lesen.js';
import { hatSchluessel } from './gemini.js';
import { neueSeite } from './brett.js';

const MAX = 30e6;
/** Dateiauswahl öffnen. Muss direkt im Antippen passieren, sonst lässt iOS es nicht zu. */
export function waehleDateien({ kamera = false, art = 'image/*,application/pdf', mehrere = true } = {}) {
  return new Promise(ok => {
    const i = Object.assign(document.createElement('input'), { type: 'file', accept: kamera ? 'image/*' : art, multiple: mehrere && !kamera });
    if (kamera) i.setAttribute('capture', 'environment');
    i.style.cssText = 'position:fixed;left:-99px;opacity:0';
    document.body.append(i);
    const fertig = l => { i.remove(); ok(l); };
    i.addEventListener('change', () => fertig([...i.files]));
    i.addEventListener('cancel', () => fertig([]));
    i.click();
  });
}

/** Rohe Dateien fertig machen: Fotos klein rechnen, PDFs lassen. → [{ blob, end, seiten }] */
async function vorbereiten(dateien) {
  const aus = [];
  for (const d of dateien) {
    const pdf = d.type === 'application/pdf' || /\.pdf$/i.test(d.name);
    if (pdf) {
      if (d.size > MAX) throw new Error('Das PDF ist größer als 30 MB. Nimm nur die Seiten, die du brauchst.');
      aus.push({ blob: new Blob([await d.arrayBuffer()], { type: 'application/pdf' }), end: 'pdf', seiten: await pdfAnzahl(d).catch(() => { throw new Error(`„${d.name}“ lässt sich nicht öffnen.`); }), name: d.name.replace(/\.pdf$/i, '') });
    } else if (d.type.startsWith('image/') || /\.(jpe?g|png|heic|webp)$/i.test(d.name)) aus.push({ blob: await verkleinere(d), end: 'jpg', seiten: 1 });
    else throw new Error(`„${d.name}“ geht nicht. Fotos und PDFs klappen. Word-Dateien teilst du am besten als PDF.`);
  }
  return aus;
}

/** Als einen Eintrag im Ordner sichern. */
export async function sichereBlatt(fach, teile, mehr = {}) {
  const id = neueId(), dateien = [];
  for (const [i, t] of teile.entries()) { const p = `schule-daten/${fach}/dateien/${id}-${i + 1}.${t.end}`; await legeAb(p, t.blob); dateien.push(p); }
  const e = speichere(ordnerPfad(fach), 'eintraege', { id, titel: '', art: 'arbeitsblatt', datum: tag(), inhalt: '', themen: [], dateien, ungelesen: true, ...mehr });
  liesOffene();
  return e;
}

/** Fenster „Neues Blatt“: Seiten sammeln, Fach und Datum prüfen, sichern. */
export async function hinzufuegen({ fach = '', kamera = false, foto = false } = {}) {
  const erste = await waehleDateien({ kamera: kamera || (foto && matchMedia('(any-pointer:coarse)').matches) });
  if (!erste.length) return;
  let teile = [], laedt = true, fehler = '', rate = '';
  let wahl = fach, datum = tag();
  const adressen = new Map(), adresse = t => { if (!adressen.has(t)) adressen.set(t, URL.createObjectURL(t.blob)); return adressen.get(t); };
  const b = blatt({
    titel: 'Neues Blatt', abbruch: true, geaendert: () => teile.length > 0, beimZu: () => adressen.forEach(a => URL.revokeObjectURL(a)),
    rechts: html`<button class="fertigknopf" data-sichern>Sichern</button>`,
    inhalt: () => html`<div class="seitenwahl">${teile.map((t, i) => html`<div class="sbild">${t.end === 'pdf' ? html`<span class="pdfbild">${ICON.seite}<b>PDF</b><small>${mehrzahl(t.seiten, 'Seite', 'Seiten')}</small></span>` : html`<img src="${adresse(t)}" alt="Seite ${i + 1}">`}<button class="sweg" data-weg="${i}" aria-label="Seite entfernen">${ICON.zu}</button></div>`)}
        ${laedt ? html`<div class="sbild laedt"></div>` : html`<button class="sbild dazu" data-kamera>${ICON.kamera}<small>Noch ein Foto</small></button><button class="sbild dazu" data-datei>${ICON.datei}<small>Aus Dateien</small></button>`}</div>
      ${fehler ? html`<p class="hinweis fehler">${fehler}</p>` : ''}
      <div class="feld"><span>Fach${rate ? html` · ${rate}` : ''}</span><div class="auswahl">${meineFaecher().map(f => html`<button type="button" data-fach="${f.id}" aria-pressed="${wahl === f.id ? 'true' : 'false'}">${f.kurz ?? f.name}</button>`)}</div></div>
      <div class="gruppe"><label class="zfeld quer"><span>Vom</span><input type="date" name="datum" value="${datum}" max="${tag()}"></label></div>
      <p class="hinweis">${hatSchluessel() ? 'Titel, Inhalt und Themen erkennt der Lehrer gleich von selbst.' : 'Ohne Gemini-Schlüssel wird das Blatt gesichert, aber noch nicht gelesen.'}</p>`,
  });
  const nimm = async dateien => {
    if (!dateien.length) return;
    laedt = true; fehler = ''; b.neu();
    try { teile.push(...await vorbereiten(dateien)); } catch (x) { fehler = x.message; }
    laedt = false; b.neu();
  };
  b.el.addEventListener('change', e => { if (e.target.name === 'datum') datum = e.target.value || tag(); });
  b.el.addEventListener('click', async e => {
    const z = s => e.target.closest(s);
    if (z('[data-kamera]')) return nimm(await waehleDateien({ kamera: true }));
    if (z('[data-datei]')) return nimm(await waehleDateien());
    if (z('[data-weg]')) { teile = teile.filter((_, i) => i !== Number(z('[data-weg]').dataset.weg)); return b.neu(); }
    if (z('[data-fach]')) { wahl = z('[data-fach]').dataset.fach; rate = ''; return b.neu(); }
    if (!z('[data-sichern]') || laedt) return;
    if (!teile.length) { fehler = 'Mach erst ein Foto oder wähl eine Datei.'; return b.neu(); }
    if (!wahl) { fehler = 'Tipp noch das Fach an.'; return b.neu(); }
    const l = teile, f = wahl;
    teile = [];
    b.zu();
    await sichereBlatt(f, l, { datum, ...(l.length === 1 && l[0].name && { titel: '' }) });
    meldung(`Im Ordner von ${holeFach(f).name} ✓`);
  });
  await nimm(erste);
}

// ── Auf dem Whiteboard bearbeiten ─────────────────────────
/** Seiten für das Whiteboard aus einem Ordner-Eintrag. */
export async function seitenAus(eintrag, vorlage) {
  const { bildVon } = await import('./bilder.js'), { holeDatei } = await import('./dateien.js'), aus = [];
  for (const p of eintrag.dateien) {
    const n = p.endsWith('.pdf') ? Math.min(20, await pdfAnzahl(await holeDatei(p))) : 1;
    for (let i = 1; i <= n; i++) { const bild = p.endsWith('.pdf') ? `${p}#${i}` : p; if (i < 3) await bildVon(bild); aus.push(neueSeite(vorlage?.papier, 'hell', { bild })); }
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
    try { await rein(await sichereBlatt(T.f.id, await vorbereiten(l))); } catch (x) { meldung(x.message); }
  });
}

