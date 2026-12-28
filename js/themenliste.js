// Fenster für die Themenliste: Themen ändern, ergänzen, löschen, daneben das Themenblatt oder die Quelle zum Vergleichen.
import { $, html, ICON } from './hilfe.js';
import { finde, ordnerPfad } from './speicher.js';
import { fach as holeFach } from './faecher.js';
import { GESPROCHEN } from './auftrag.js';
import { frage, hatSchluessel } from './gemini.js';
import { blatt, meldung, formular } from './blatt.js';
import { hoereZu, kannSprache, sprachFehler } from './sprache.js';
import { ansicht, quellenName, seitenZahl } from './quelle.js';
import { setzeThemenblatt, keinThemenblatt } from './themen-ki.js';

const zerlege = t => t.split(/\n|,|;|\bund\b/).map(x => x.trim().replace(/^[-–•*\d.)\s]+/, '').replace(/^(das|die|der|mit)\s+/i, '')).filter(x => x.length > 1).map(x => x[0].toUpperCase() + x.slice(1));
const eintrag = (fach, id) => finde(ordnerPfad(fach), 'eintraege', id);
/** Knöpfe zu den Stellen im Ordner: „Seite 3“ oder „Übungsblatt · Seite 3“ */
export function quellenKnoepfe(fach, quellen, extra = '', vorne = '') {
  const Q = (quellen ?? []).map((q, i) => [q, eintrag(fach, q.id), i]).filter(x => x[1]?.dateien?.length), einer = new Set(Q.map(x => x[1].id)).size === 1;
  return Q.length || vorne ? html`<div class="quellen">${vorne}${Q.map(([q, e, i]) => html`<button class="quellknopf" data-quelle="${i}" ${extra} aria-label="Zeigen: ${quellenName(e, q.seite)}">${ICON.seite}<span class="eine">${(e.seiten ?? 1) > 1 ? `Seite ${q.seite}${einer ? '' : ` · ${e.titel || 'Blatt'}`}` : e.titel || 'Blatt'}</span></button>`)}</div>` : '';
}

/**
 * start: Themen als Titel oder { titel, bereich, umfasst, quellen, id }. blatt: { id, seiten } = Themenblatt daneben.
 * vielleicht: Titel, die nur vorgeschlagen werden. bisher: geübte Themen, die in der neuen Liste fehlen. ersetzt: Die Liste ist neu und noch nicht gesichert.
 * neuHolen(): Knopf „Neu aus dem Ordner“. sichere(themen) bekommt die fertige Liste, leer ist erlaubt, wenn vorher etwas drin war.
 */
export function themenBlatt({ fach, start = [], vielleicht = [], blatt: vorlage = null, hinweis = [], bisher = [], ersetzt = false, neuHolen = null, sichere }) {
  let L = start.map(t => (typeof t === 'string' ? { titel: t } : { ...t })), V = [...vielleicht], R = [...bisher], anders = ersetzt, stopp = null, sortiert = false, A = null;
  const E = vorlage && eintrag(fach, vorlage.id), mitBlatt = !!E?.dateien?.length || L.some(t => t.quellen?.some(q => eintrag(fach, q.id)?.dateien?.length));
  const gruppe = () => {
    const G = [];
    L.forEach((t, i) => { if (!G.length || (t.bereich ?? '') !== G.at(-1).bereich) G.push({ bereich: t.bereich ?? '', T: [] }); G.at(-1).T.push([t, i]); });
    return G.map(g => html`${g.bereich ? html`<h3 class="bereich">${g.bereich}</h3>` : ''}<div class="gruppe">${g.T.map(([t, i]) => html`<div class="gzl themazeile" data-zeile="${i}"><div class="thaupt"><textarea data-i="${i}" rows="1" aria-label="Thema" autocomplete="off" enterkeyhint="done">${t.titel}</textarea>${t.umfasst ? html`<small>${t.umfasst}</small>` : ''}${quellenKnoepfe(fach, t.quellen, html`data-von="${i}"`)}</div><button class="weg" data-weg="${i}" aria-label="Thema löschen">${ICON.zu}</button></div>`)}</div>`);
  };
  const b = blatt({
    titel: 'Themen', art: mitBlatt ? 'vergleich' : '', abbruch: true, geaendert: () => anders, beimZu: () => { stopp?.(); A?.weg(); }, rechts: html`<button class="fertigknopf" data-ok>Sichern</button>`,
    inhalt: html`${mitBlatt ? html`<div class="umschalter sichtwahl" role="tablist"><button data-sicht="liste" aria-pressed="true">Themen</button><button data-sicht="blatt" aria-pressed="false">${E ? 'Themenblatt' : 'Blatt'}</button></div>` : ''}
      <div class="vspalten">${mitBlatt ? html`<div class="vblatt"></div>` : ''}<div class="vliste"></div></div>`,
  });
  const liste = $('.vliste', b.el), spalten = $('.vspalten', b.el);
  function neu() {
    const y = liste.scrollTop;
    liste.innerHTML = String(html`${hinweis.map(h => html`<p class="hinweis">${h}</p>`)}${gruppe()}
      ${V.length ? html`<h3 class="bereich">Vielleicht auch?</h3><div class="themenchips">${V.map((t, i) => html`<button class="chipknopf" data-dazu="${i}">＋ ${t}</button>`)}</div>` : ''}
      ${R.length ? html`<h3 class="bereich">Bisher geübt, nicht in der neuen Liste</h3><p class="hinweis">Der Stand bleibt gespeichert. Tipp ein Thema an, wenn es in der Liste bleiben soll.</p><div class="themenchips">${R.map((t, i) => html`<button class="chipknopf" data-bisher="${i}">＋ ${t.titel} · ${t.stand} %</button>`)}</div>` : ''}
      <div class="anlegen"><input class="eingabe" data-neu placeholder="${L.length ? 'Thema dazu' : 'z. B. Ableitungen, Wendepunkte'}" aria-label="Neues Thema" autocomplete="off" enterkeyhint="done"><button class="knopf zweit kurz" data-mikro aria-label="Sprechen">${ICON.mikro}</button></div>
      <p class="hinweis" data-hoert hidden></p>
      ${start.length && !ersetzt ? html`<div class="zweiknoepfe listenknoepfe">${neuHolen ? html`<button class="knopf zweit" data-neuholen>${ICON.ordner} Neu aus dem Ordner</button>` : ''}${L.length ? html`<button class="knopf zweit rot" data-leeren>Alle löschen</button>` : ''}</div>` : ''}`);
    wachse(); liste.scrollTop = y;
  }
  // Lange Themen brechen um, statt abgeschnitten zu werden.
  const wachse = () => { for (const t of b.el.querySelectorAll('textarea[data-i]')) { t.style.height = '0'; t.style.height = t.scrollHeight + 'px'; } };
  const sicht = s => { spalten.dataset.sicht = s; for (const k of b.el.querySelectorAll('[data-sicht]')) if (k !== spalten) k.setAttribute('aria-pressed', k.dataset.sicht === s); if (s === 'liste') wachse(); };
  neu();
  if (mitBlatt) {
    A = ansicht($('.vblatt', b.el), { extra: E ? html`<button class="chipknopf zurliste" data-vorlage hidden>Themenblatt</button>` : '' });
    const q = E ? { id: E.id, seite: vorlage.seiten[0] } : L.flatMap(t => t.quellen ?? []).find(q => eintrag(fach, q.id)?.dateien?.length);
    A.zeige(eintrag(fach, q.id), q.seite || 1).catch(x => meldung(x.message));
  }
  const nimm = t => { for (const x of t) if (!L.some(y => y.titel.toLowerCase() === x.toLowerCase())) { L.push({ titel: x }); anders = true; } neu(); };
  const ausFeld = () => { const e = $('[data-neu]', b.el), t = zerlege(e.value); e.value = ''; if (t.length) nimm(t); return t.length; };
  // Mit Mikrofon geht die Tastatur nicht von selbst auf, sonst schiebt sie sich beim Sprechen dazwischen
  if (!L.length && !kannSprache()) $('[data-neu]', b.el).focus({ preventScroll: true });
  b.el.addEventListener('input', e => { if (e.target.dataset.i) { L[e.target.dataset.i].titel = e.target.value; anders = true; wachse(); } });
  b.el.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.matches('textarea,input')) return; e.preventDefault(); if (e.target.matches('[data-neu]') && ausFeld()) $('[data-neu]', b.el).focus({ preventScroll: true }); else e.target.blur(); });
  b.el.addEventListener('click', e => {
    const k = s => e.target.closest(s);
    const s = k('button[data-sicht]'), w = k('[data-weg]'), d = k('[data-dazu]'), q = k('[data-quelle]');
    if (s) sicht(s.dataset.sicht);
    if (w) { const i = Number(w.dataset.weg), [t] = L.splice(i, 1); anders = true; neu(); meldung('Thema gelöscht', { text: 'Rückgängig', tu: () => { if (b.el.isConnected) { L.splice(i, 0, t); neu(); } } }); }
    if (d) { const [t] = V.splice(d.dataset.dazu, 1); nimm([t]); }
    if (q && A) { const x = L[q.dataset.von]?.quellen[q.dataset.quelle]; if (x) { sicht('blatt'); const z = $('[data-vorlage]', b.el); if (z) z.hidden = false; A.zeige(eintrag(fach, x.id), x.seite, x.stelle).catch(f => meldung(f.message)); } }
    const r = k('[data-bisher]');
    if (r) { L.push(...R.splice(r.dataset.bisher, 1)); anders = true; neu(); }
    if (k('[data-leeren]')) { const alt = L; L = []; anders = true; neu(); meldung('Alle Themen gelöscht', { text: 'Rückgängig', tu: () => { if (b.el.isConnected) { L = [...alt, ...L]; neu(); } } }); }
    if (k('[data-neuholen]')) fragErsetzen(start.length, () => { b.zu(); neuHolen(); });
    if (k('[data-vorlage]')) { $('[data-vorlage]', b.el).hidden = true; A.zeige(E, vorlage.seiten[0]); }
    if (k('[data-mikro]')) sprich();
    if (k('[data-ok]')) {
      ausFeld();
      const t = L.map(t => ({ ...t, titel: t.titel.trim() })).filter(t => t.titel);
      if (!t.length && !start.length) return meldung('Nenn mindestens ein Thema.');
      sichere(t); b.zu();
    }
  });
  function sprich() {
    if (stopp) return stopp();
    if (sortiert) return;
    if (!kannSprache()) { $('[data-neu]', b.el).focus(); return meldung('Benutz hier das Mikrofon auf der Tastatur.'); }
    if (b.el.contains(document.activeElement)) document.activeElement.blur();        // Tastatur zu, solange gesprochen wird
    const zeig = t => { const h = $('[data-hoert]', b.el); if (h) { h.hidden = !t; h.textContent = t; } };
    $('[data-mikro]', b.el).classList.add('rot');
    zeig('Ich höre … Nenn die Themen, dann tipp noch einmal aufs Mikrofon.');
    stopp = hoereZu({ zwischen: zeig, fertig: async ({ text, fehler, sofort }) => {
      stopp = null;
      if (!b.el.isConnected) return;
      $('[data-mikro]', b.el)?.classList.remove('rot');
      if (!text) { zeig(''); return fehler ? sprachFehler({ fehler, sofort }, sprich, { text: 'Lieber tippen', tu: () => $('[data-neu]', b.el)?.focus() }) : meldung('Nichts verstanden.'); }
      let t = zerlege(text);
      if (hatSchluessel() && navigator.onLine) try { sortiert = true; zeig('Wird sortiert …'); const a = await frage([`Fach: ${holeFach(fach).name}\n„${text}“`], { art: 'viel', wofuer: 'Themen sortieren', schema: GESPROCHEN.schema, system: GESPROCHEN.system }); if (a.themen?.length) t = a.themen.map(String); } catch { /* dann eben selbst zerlegt */ } finally { sortiert = false; }
      if (b.el.isConnected) nimm(t);
    } });
  }
  return b;
}

/** Seite selbst angeben. → Promise<Seiten als Liste oder null> */
export function fragSeite(fach, e) {
  return new Promise(ok => {
    let aus = null;
    const max = seitenZahl(e) || 1, f = formular({
      titel: 'Themenblatt', text: 'Merken', werte: { seite: (e.themenSeiten ?? e.themenVerdacht ?? []).join(', ') },
      oben: html`<p class="hinweis">Auf welcher Seite von „${e.titel || 'diesem Blatt'}“ stehen die Themen? Es ${max === 1 ? 'hat eine Seite' : `sind ${max} Seiten`}. Leer lassen, wenn es kein Themenblatt gibt.</p>`,
      felder: [{ name: 'seite', text: 'Seite', zahl: true, platz: 'z. B. 3 oder 3, 4' }],
      speichern: w => {
        const S = w.seite.split(/[^\d]+/).filter(Boolean).map(Number);
        if (S.some(n => n < 1 || n > max)) return max === 1 ? 'Dieses Blatt hat nur eine Seite.' : `Gib Seiten zwischen 1 und ${max} an.`;
        setzeThemenblatt(fach, e.id, S.slice(0, 4)); aus = S;
      },
    });
    const w = new MutationObserver(() => { if (!f.el.isConnected) { w.disconnect(); ok(aus); } });
    w.observe(document.body, { childList: true });
  });
}
/** „Ist das eure Themenliste?“ mit der Seite im Bild. → Promise<'ja' | 'nein' | null>, null = ohne Antwort zugemacht */
export function fragThemenblatt(fach, { e, seiten }) {
  return new Promise(ok => {
    let aus = null, A = null;
    const b = blatt({
      titel: 'Ist das eure Themenliste?', art: 'breit quellblatt', beimZu: () => { A?.weg(); ok(aus); },
      inhalt: html`<p class="hinweis">Gefunden in „${e.titel || 'Blatt'}“${(e.seiten ?? 1) > 1 ? `, Seite ${seiten.join(' und ')}` : ''}. Wenn ja, übernimmt die App diese Themen Wort für Wort, und deine anderen Blätter werden nur zugeordnet.</p>
        <div class="zweiknoepfe"><button class="knopf zweit" data-nein>Nein</button><button class="knopf blau" data-ja>Ja, das ist sie</button></div><div class="qbox"></div>${(e.seiten ?? 1) > 1 ? html`<button class="knopf zweit" data-andere>Sie steht auf einer anderen Seite</button>` : ''}`,
    });
    A = ansicht($('.qbox', b.el), { titel: false });
    A.zeige(e, seiten[0]).catch(x => meldung(x.message));
    b.el.addEventListener('click', async ev => {
      if (ev.target.closest('[data-ja]')) { setzeThemenblatt(fach, e.id, seiten); aus = 'ja'; b.zu(); }
      if (ev.target.closest('[data-nein]')) { keinThemenblatt(fach, e.id, seiten); aus = 'nein'; b.zu(); }
      if (ev.target.closest('[data-andere]')) { const S = await fragSeite(fach, e); if (S?.length) { aus = 'ja'; b.zu(); } }
    });
  });
}
/** „Alte Liste ersetzen?“ Danach wird die neue Liste erst gezeigt, ersetzt wird beim Sichern. */
export function fragErsetzen(zahl, ja) {
  const b = blatt({ titel: 'Alte Liste ersetzen?', abbruch: true, rechts: '',
    inhalt: html`<p class="hinweis">Die App stellt die Themen neu aus deinem Ordner zusammen, mit einer Anfrage. Du siehst die neue Liste zuerst, und deine ${zahl === 1 ? 'alte Liste' : `${zahl} alten Themen`} werden erst beim Sichern ersetzt. Dein Lernstand bleibt gespeichert.</p><button class="knopf blau" data-ersetzen>Neu aus dem Ordner</button>` });
  b.el.addEventListener('click', e => { if (e.target.closest('[data-ersetzen]')) { b.zu(); ja(); } });
}
