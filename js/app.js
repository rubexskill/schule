// Start: Daten laden, Wege (Adresse hinter #), Seiten zeichnen, Abgleich, Service Worker
import './hoehe.js';
import './rand.js';
import { $, zeige, html } from './hilfe.js';
import { lade, beiAenderung, geraet } from './speicher.js';
import { starteSync, beiZustand, zustand } from './sync.js';
import { tag, uhr, wannWar } from './zeit.js';
import { istOffen, meldung } from './blatt.js';
import { liesWeg, geh, zurueck } from './weg.js';
import { aktionen } from './akt.js';
import { VERSION } from './version.js';
import { abgebrochen, unerwartet } from './protokoll.js';
import './einstellungen.js';
import * as start from './start.js';
import * as fach from './fach.js';

const SEITEN = { start, fach };
/** Größere Teile erst laden, wenn man sie braucht. */
const SPAETER = {
  ordner: () => import('./ordner.js'),
  vorbereiten: () => import('./vorbereiten.js'),
  vokabeln: () => import('./vokabeln.js'),
  tafel: () => import('./tafel.js'),
  erklaeren: () => import('./erklaeren.js'),
  probe: () => import('./probe.js'),
};

addEventListener('error', e => { if (e.error) unerwartet(e); });
addEventListener('unhandledrejection', unerwartet);
let jetzt = null, seite = null, nr = 0;
const el = $('#seite'), app = $('#app');
const zeichne = () => { try { seite?.zeichne?.(el, jetzt); } catch (e) { console.error('Seite', jetzt, e); unerwartet(e); } };

async function wechsle() {
  const w = liesWeg(), n = ++nr, vorher = jetzt;
  if (w.umleiten) return geh(w.umleiten, { ersetzen: true });
  let modul = SEITEN[w.seite];
  try { modul ??= SEITEN[w.seite] = await SPAETER[w.seite](); }
  catch (e) { console.error(e); return meldung('Dieser Teil ließ sich nicht laden. Bist du offline?'); }
  if (n !== nr) return;
  if (seite?.weg && seite !== modul) await seite.weg();
  jetzt = w; seite = modul;
  document.documentElement.dataset.seite = w.seite;
  if (w.seite === 'tafel') return modul.oeffne(w, vorher);
  modul.betritt?.(w);
  zeige(el, '');
  zeichne();
  app.scrollTop = 0;
  if (vorher) el.animate?.([{ opacity: 0, transform: `translate3d(${(w.tiefe ?? 0) >= (vorher.tiefe ?? 0) ? 18 : -18}px,0,0)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.32,.72,0,1)' });
}
addEventListener('hashchange', wechsle);
app.addEventListener('scroll', () => app.classList.toggle('gerollt', app.scrollTop > 4), { passive: true });

function zeichneFuss() {
  const z = zustand.zeit && new Date(zustand.zeit), wann = z ? (wannWar(z) === 'heute' ? uhr(z) : wannWar(z)) : '';
  const [k, t] = { aus: ['', 'Nur auf diesem Gerät'], laeuft: ['laeuft', 'Gleicht ab …'], gut: ['gut', `Abgeglichen ${wann}`], offline: ['', wann ? `Offline · Stand ${wann}` : 'Offline'], fehler: ['fehler', zustand.text] }[zustand.art];
  zeige($('#fuss'), html`<button data-akt="einstellungen"><i class="${k}"></i><span>${t}</span><span>· Einstellungen · Version ${VERSION}</span></button>`);
}
beiZustand(zeichneFuss);
aktionen.zurueck = zurueck;
aktionen.geh = e => geh(e.dataset.weg);

await lade();
const abstuerze = abgebrochen();
if (abstuerze.some(([k]) => k.startsWith('lesen:'))) (await import('./lesen.js')).nachAbsturz(abstuerze);
if (abstuerze.length || geraet.hole('auftraege')) setTimeout(() => import('./weiter.js').then(m => m.weiter(abstuerze)).catch(e => console.warn(e)), 700);
zeichneFuss();
beiAenderung(pfad => {
  if (jetzt?.fehlt && !liesWeg().fehlt) return void wechsle();      // Link vom Dashboard, Daten kamen erst jetzt an
  if (seite?.dateien?.(pfad, jetzt)) zeichne();
});
await wechsle();
starteSync().then(() => import('./lesen.js')).then(m => m.liesOffene().then(() => m.suchAlleProben())).catch(() => {});
setTimeout(() => import('./auswerten.js').then(m => m.holeNach()).catch(() => {}), 6000);
navigator.storage?.persist?.().catch(() => {});

let heute = tag();
setInterval(() => { if (!document.hidden && tag() !== heute) { heute = tag(); zeichne(); } }, 30e3);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { heute = tag(); zeichne(); zeichneFuss(); } });

// Neue Versionen kommen sofort an: im Hintergrund laden, dann neu starten, sobald nichts offen ist.
if ('serviceWorker' in navigator) {
  let hatte = !!navigator.serviceWorker.controller, neu = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => {
    const pruefe = () => r?.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) pruefe(); });
    setInterval(pruefe, 30 * 60e3);
  }).catch(e => console.warn('Service Worker', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hatte) { hatte = true; return; }   // allererste Installation
    if (neu) return;
    neu = true;
    if (istOffen() || jetzt?.seite !== 'start') meldung('Neue Version da', { text: 'Neu laden', tu: () => location.reload() }, 12000);
    else location.reload();
  });
}
