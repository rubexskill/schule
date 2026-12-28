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
addEventListener('aktfehler', e => { unerwartet({ error: e.detail }); meldung(neuDa ? 'Die App ist inzwischen neuer.' : 'Das ging gerade nicht. Versuch es noch einmal.', neuDa ? { text: 'Neu laden', tu: () => location.reload() } : null, 5000); });
let geht = null, jetzt = null, seite = null, nr = 0, neuDa = false;
const el = $('#seite'), app = $('#app');
const zeichne = () => { try { seite?.zeichne?.(el, jetzt); } catch (e) { console.error('Seite', jetzt, e); unerwartet(e); } };

async function wechsle() {
  const w = liesWeg(), n = ++nr, vorher = jetzt;
  if (w.umleiten) return geh(w.umleiten, { ersetzen: true });
  let modul = SEITEN[w.seite];
  try { modul ??= SEITEN[w.seite] = await SPAETER[w.seite](); }
  catch (e) { console.error(e); return neuDa ? location.reload() : meldung('Dieser Teil ließ sich nicht laden. Bist du offline?', { text: 'Nochmal', tu: wechsle }); }
  if (n !== nr) return;
  // Schnell hin und her getippt: Erst wenn das Whiteboard ganz zu ist, kommt die nächste Seite, und nur die zuletzt gewählte
  if (seite?.weg && seite !== modul) { const s = seite; seite = null; geht = Promise.resolve(s.weg()).catch(e => console.warn(e)); }
  await geht;
  if (n !== nr) return;
  // Seit dem Start kam eine neue Version: beim Seitenwechsel neu laden, statt alte und neue Teile zu mischen
  if (neuDa && vorher && !istOffen() && !geraet.hole('arbeit')) return location.reload();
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

try { await lade(); } catch (e) {
  unerwartet({ error: e });
  zeige(el, html`<div class="leer startfehler"><b>Der Speicher auf diesem Gerät antwortet nicht.</b><p>Deine Daten sind noch da. Lade die App neu. Hilft das nicht, schließ sie ganz und öffne sie wieder.</p><button class="knopf blau">Neu laden</button></div>`);
  $('.startfehler button').onclick = () => location.reload();
  throw e;
}
let gewarnt = 0;
addEventListener('speicherfehler', e => {
  if (Date.now() - gewarnt < 60e3) return;
  gewarnt = Date.now();
  meldung(e.detail?.name === 'QuotaExceededError' ? 'Der Speicher auf dem Gerät ist voll. Neues wird gerade nicht gesichert.' : 'Das ließ sich nicht im Gerät sichern. Schließ die App und öffne sie neu.', null, 9000);
});
const abstuerze = abgebrochen();
if (abstuerze.some(([k]) => k.startsWith('lesen:'))) (await import('./lesen.js')).nachAbsturz(abstuerze);
if (abstuerze.length || geraet.hole('auftraege')) setTimeout(() => import('./weiter.js').then(m => m.weiter(abstuerze)).catch(e => console.warn(e)), 700);
zeichneFuss();
addEventListener('runden', () => zeichne());
beiAenderung(pfad => {
  if (jetzt?.fehlt && !liesWeg().fehlt) return void wechsle();      // Link vom Dashboard, Daten kamen erst jetzt an
  if (seite?.dateien?.(pfad, jetzt)) zeichne();
});
await wechsle();
starteSync().then(() => import('./lesen.js')).then(m => m.liesOffene().then(() => m.suchAlleProben())).catch(() => {});
// Schon da, bevor man tippt: Kamera und Dateiauswahl gehen auf iOS nur direkt im Antippen auf
setTimeout(() => { import('./hinzufuegen.js').catch(() => {}); import('./aufnahme.js').catch(() => {}); }, 2500);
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
    neu = neuDa = true;
    if (istOffen() || jetzt?.seite !== 'start') meldung('Neue Version da', { text: 'Neu laden', tu: () => location.reload() }, 12000);
    else location.reload();
  });
}
