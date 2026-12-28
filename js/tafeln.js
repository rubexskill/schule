// Ein Whiteboard aus einer Liste umbenennen
import { formular } from './blatt.js';
import { finde, speichere, ordnerPfad } from './speicher.js';

export function umbenennen(fach, id) {
  const t = finde(ordnerPfad(fach), 'tafeln', id);
  if (t) formular({ titel: 'Whiteboard', felder: [{ name: 'titel', text: 'Name' }], werte: t, speichern: w => { if (!w.titel) return 'Gib einen Namen ein.'; speichere(ordnerPfad(fach), 'tafeln', { ...finde(ordnerPfad(fach), 'tafeln', id), titel: w.titel }); } });
}
