// Menü zu einem Whiteboard in der Liste: umbenennen, löschen
import { menue, formular, meldung } from './blatt.js';
import { finde, speichere, entferne, oeffne, setzeTafel, ordnerPfad, tafelPfad } from './speicher.js';
import { holeTafel } from './sync.js';

export function tafelMenue(fach, id, x, y) {
  const t = finde(ordnerPfad(fach), 'tafeln', id);
  if (!t) return;
  menue(x, y, t.titel || 'Whiteboard', [
    { text: 'Umbenennen', tu: () => formular({ titel: 'Whiteboard', felder: [{ name: 'titel', text: 'Name' }], werte: t, speichern: w => { if (!w.titel) return 'Gib einen Namen ein.'; speichere(ordnerPfad(fach), 'tafeln', { ...finde(ordnerPfad(fach), 'tafeln', id), titel: w.titel }); } }) },
    { text: 'Löschen', rot: true, tu: async () => {
      const pfad = tafelPfad(fach, id);
      entferne(ordnerPfad(fach), 'tafeln', id);
      let doch = false;
      meldung('Whiteboard gelöscht', { text: 'Rückgängig', tu: () => { doch = true; wieder(); } });
      // Unter neuer Kennung zurück, die alte bleibt als gelöscht vermerkt.
      const wieder = async () => { const n = `${id}-r${Date.now().toString(36)}`; await oeffne(pfad); await oeffne(tafelPfad(fach, n)); setzeTafel(tafelPfad(fach, n), (await holeTafel(pfad)).seiten); speichere(ordnerPfad(fach), 'tafeln', { ...t, id: n }); };
      setTimeout(async () => { if (doch) return; const d = await holeTafel(pfad); if (d.seiten.length) setzeTafel(pfad, [], d.seiten.map(s => s.id)); }, 6500);
    } },
  ]);
}
