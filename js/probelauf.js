// Probeklausur am Whiteboard: Aufgaben anschreiben, Zeit messen, abgeben. Die Zeit läuft nur, während die App zu sehen ist, und übersteht einen Neustart.
import { html, zeige, ICON, neueId } from './hilfe.js';
import { geraet } from './speicher.js';
import { versuch, setzeVersuch } from './proben.js';
import { maleRein } from './blick.js';
import { form, vereint, BREITE, HOEHE } from './strich.js';
import { bildVon, alsJpeg } from './bilder.js';
import { ladeKatex } from './satz.js';
import { blatt, menue } from './blatt.js';
import { geh } from './weg.js';

/** Zu lange Aufgaben an Leerzeilen teilen, nie mitten in einer Tabelle oder einem Programm */
export function bloecke(text) {
  const B = [];
  let offen = false;
  for (const z of String(text).split('\n')) { if (/^\s*```/.test(z)) offen = !offen; if (!z.trim() && !offen) { if (B.at(-1) !== '') B.push(''); } else if (!B.length || B.at(-1) === '') { if (B.at(-1) === '') B.pop(); B.push(z); } else B[B.length - 1] += '\n' + z; }
  return B.filter(Boolean);
}
/** Jede Aufgabe beginnt auf einer eigenen Seite. Bleibt darunter wenig Platz, kommt eine leere Seite dazu. */
function schreibeAn(T, v) {
  const { brett, schrift } = T, { papier, grund } = brett.seiten[0], leer = nr => ({ id: neueId(), papier, grund, striche: [], lehrer: [], aufgabe: nr });
  v.aufgaben.forEach((a, n) => {
    if (n) brett.neueSeite(leer(a.nr), brett.seiten.length, false); else brett.aendere(brett.seiten[0].id, { aufgabe: a.nr }, false);
    const titel = `Aufgabe ${a.nr}${a.titel ? ` · ${a.titel}` : ''}${a.punkte ? ` · ${String(a.punkte).replace('.', ',')} P` : ''}`;
    let rest = bloecke(a.frage), erst = true;
    while (rest.length) {
      let k = rest.length;
      while (k > 1 && schrift.hoehe({ art: 'aufgabe', titel, text: rest.slice(0, k).join('\n\n') }) > HOEHE - 90) k--;
      if (!erst) brett.neueSeite(leer(a.nr), brett.seiten.length, false);
      schrift.schreibe({ art: 'aufgabe', titel: erst ? titel : `${titel} (weiter)`, text: rest.slice(0, k).join('\n\n'), fertig: true }, { seite: brett.seiten.length - 1, hin: false });
      rest = rest.slice(k); erst = false;
    }
    if (schrift.unten(brett.seiten.at(-1)) > HOEHE * .52) brett.neueSeite(leer(a.nr), brett.seiten.length, false);
  });
  brett.zuSeite(0);
}
/** Seiten → Aufgabe: Eine Seite ohne Vermerk (selbst angelegt) gehört zur Aufgabe davor. */
export function seitenJe(seiten) {
  const M = new Map();
  let nr = null;
  for (const s of seiten.toSorted((a, b) => (a.nr ?? 0) - (b.nr ?? 0))) { nr = s.aufgabe ?? nr; if (nr != null) M.set(nr, [...(M.get(nr) ?? []), s]); }
  return M;
}
const beschrieben = s => s.striche?.some(x => x.w !== 'marker') || !!s.bild;
/** Bilder seiner Antworten für die Korrektur, nur beschriebene Seiten, ohne leere Ränder. → Map(nr → [Blob]) */
export async function bilderFuer(v, seiten) {
  const M = seitenJe(seiten), aus = new Map();
  for (const a of v.aufgaben) for (const s of (M.get(a.nr) ?? []).filter(beschrieben).slice(0, 4)) {
    let r = null;
    for (const x of s.striche) r = vereint(r, form(x).rahmen);
    const bild = s.bild && await bildVon(s.bild).catch(() => null), f = bild ? [0, 0, BREITE, HOEHE] : [Math.max(0, r[0] - 30), Math.max(0, r[1] - 30), Math.min(BREITE, r[2] + 30), Math.min(HOEHE, r[3] + 30)];
    const k = Math.min(1.5, 1700 / Math.max(f[2] - f[0], f[3] - f[1])), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = Math.ceil((f[2] - f[0]) * k); c.height = Math.ceil((f[3] - f[1]) * k);
    x.setTransform(k, 0, 0, k, -f[0] * k, -f[1] * k);
    maleRein(x, s, f, k, { bilder: new Map(bild ? [[s.bild, bild]] : []) });
    aus.set(a.nr, [...(aus.get(a.nr) ?? []), await alsJpeg(c, .86)]); c.width = 0;
  }
  return aus;
}

const zeiten = () => geraet.hole('probezeit', {}) ?? {};
const uhrzeit = s => { const m = Math.floor(Math.abs(s) / 60), k = String(Math.floor(Math.abs(s) % 60)).padStart(2, '0'); return `${s < 0 ? '+' : ''}${m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : m}:${k}`; };
/** Leiste unten rechts statt des Lehrer-Knopfs. → { zu() } oder null, wenn dieser Versuch schon abgegeben ist */
export function richteProbeEin(T, el, leiste) {
  const fach = T.f.id, id = T.w.versuch, v = versuch(fach, id);
  if (v?.stand !== 'laeuft') return null;
  let gebraucht = Math.max(v.gebraucht ?? 0, zeiten()[id] ?? 0), pause = false, letzte = Date.now(), gezeigt = '';
  const merkeZeit = weit => { geraet.setze('probezeit', { ...zeiten(), [id]: Math.round(gebraucht) }); if (weit && Math.abs((versuch(fach, id)?.gebraucht ?? 0) - gebraucht) > 20) setzeVersuch(fach, id, { gebraucht: Math.round(gebraucht) }); };
  const seiteDran = () => { const M = [...seitenJe(T.brett.seiten)], s = T.brett.seiten[T.brett.aktuelleSeite()]; return Math.max(0, M.findIndex(([, S]) => S.includes(s))); };
  function zeichne() {
    const rest = v.minuten * 60 - gebraucht;
    zeige(leiste, html`<div class="schwebt stunde pleiste ${rest < 300 ? 'knapp' : ''}" role="group" aria-label="Probeklausur"><button class="wz puhr ${pause ? 'steht' : ''}" data-p="pause" aria-label="${pause ? 'Weiter' : 'Pause'}">${pause ? ICON.play ?? '' : ''}<b class="ziffern">${uhrzeit(rest)}</b></button><span class="trenner"></span><button class="wz text" data-p="liste" aria-label="Zu einer Aufgabe springen">${seiteDran() + 1} / ${v.aufgaben.length}</button><button class="wz text pab" data-p="ab">Abgeben</button></div>${pause ? html`<div class="ppause"><b>Pause</b><span>Die Zeit steht.</span><button class="knopf blau" data-p="pause">Weiterschreiben</button></div>` : ''}`);
  }
  const tick = () => {
    const j = Date.now(), d = (j - letzte) / 1000;
    letzte = j;
    if (pause || document.hidden) return;
    gebraucht += Math.min(d, 3);                 // Nach dem Aufwachen zählt die Zeit im Hintergrund nicht mit
    const z = uhrzeit(v.minuten * 60 - gebraucht) + seiteDran();
    if (z !== gezeigt) { gezeigt = z; zeichne(); }
    if (Math.round(gebraucht) % 10 === 0) merkeZeit(false);
  };
  const uhr = setInterval(tick, 500), sicht = () => { letzte = Date.now(); if (document.hidden) merkeZeit(true); };
  document.addEventListener('visibilitychange', sicht);
  function abgeben() {
    const M = seitenJe(T.brett.seiten), voll = v.aufgaben.filter(a => (M.get(a.nr) ?? []).some(beschrieben)).length;
    const b = blatt({ titel: 'Abgeben?', abbruch: true, rechts: '', inhalt: html`<p class="hinweis">${voll === v.aufgaben.length ? 'Zu jeder Aufgabe steht etwas da.' : `Zu ${voll} von ${v.aufgaben.length} Aufgaben steht etwas da.`} Danach korrigiert Gemini alles mit einer Anfrage und erklärt dir jede Aufgabe.</p><div class="zweiknoepfe"><button class="knopf zweit" data-weiter>Weiterschreiben</button><button class="knopf blau" data-ab>Abgeben</button></div>` });
    b.el.addEventListener('click', async e => {
      if (e.target.closest('[data-weiter]')) b.zu();
      if (!e.target.closest('[data-ab]')) return;
      b.zu();
      clearInterval(uhr);
      T.sichere();
      setzeVersuch(fach, id, { stand: 'abgegeben', gebraucht: Math.round(gebraucht), abgegeben: new Date().toISOString() });
      const Z = zeiten(); delete Z[id]; geraet.setze('probezeit', Object.keys(Z).length ? Z : null);
      const { probenWeg, laufKorrektur } = await import('./probe.js'), { hatSchluessel } = await import('./gemini.js');
      geh(probenWeg(fach, v.klausur, v.vorbereitung, '', id), { ersetzen: true });
      if (hatSchluessel() && navigator.onLine) laufKorrektur(fach, id);
    });
  }
  const klick = e => {
    const k = e.target.closest('[data-p]')?.dataset.p;
    if (k === 'pause') { pause = !pause; letzte = Date.now(); merkeZeit(true); el.classList.toggle('pausiert', pause); zeichne(); }
    if (k === 'ab') abgeben();
    if (k === 'liste') {
      const r = e.target.closest('[data-p]').getBoundingClientRect(), M = seitenJe(T.brett.seiten);
      menue(r.left - 120, r.top - 60, 'Aufgaben', v.aufgaben.map(a => ({ text: `${a.nr}${/\d$/.test(a.nr) ? '.' : ''} ${a.titel || 'Aufgabe'}`, tu: () => { const s = M.get(a.nr)?.[0]; if (s) T.brett.zuSeite(T.brett.seiten.indexOf(s)); } })));
    }
  };
  leiste.addEventListener('click', klick);
  const leer = T.brett.seiten.length === 1 && !T.brett.seiten[0].lehrer?.length && !T.brett.seiten[0].striche.length;
  const los = async () => { await Promise.race([ladeKatex().catch(() => {}), new Promise(ok => setTimeout(ok, 2500))]); await document.fonts.ready; if (T.brett?.seiten.length === 1 && !T.brett.seiten[0].lehrer?.length) schreibeAn(T, v); letzte = Date.now(); zeichne(); };
  if (leer) los(); else zeichne();
  return { zu() { clearInterval(uhr); document.removeEventListener('visibilitychange', sicht); leiste.removeEventListener('click', klick); el.classList.remove('pausiert'); if (versuch(fach, id)?.stand === 'laeuft') merkeZeit(true); } };
}
