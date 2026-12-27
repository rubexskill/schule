// Die Fächer: Kürzel (= Ordnername in der Zentrale), Name, Farbe, Zeichen, andere Schreibweisen.
import { zeichen } from './hilfe.js';
import { hole, setze, ANSICHT } from './speicher.js';

export const FAECHER = [
  { id: 'mathe', name: 'Mathe', farbe: '#0A84FF', auch: ['mathematik'], icon: '<path d="M4 7h7M7.500 3.500v7M13.500 7H20M4.500 14.500l5.500 5.500M10 14.500L4.500 20M13.500 15.500H20M13.500 19H20"/>' },
  { id: 'wirtschaft', name: 'Wirtschaft', farbe: '#30D158', auch: ['wi', 'bwl', 'vwl'], icon: '<path d="M4 4v14.500A1.500 1.500 0 0 0 5.500 20H20M8 15l3.500-4.500 3 2.500L19.500 7M15.500 7h4v4"/>' },
  { id: 'englisch', name: 'Englisch', farbe: '#FF453A', auch: ['english', 'en'], icon: '<path d="M20.500 11.500a7.500 7.500 0 0 1-8.500 7.400L6.500 21l.500-3.800A7.500 7.500 0 1 1 20.500 11.500zM9 9.500h6.500M9 13h4"/>' },
  { id: 'info', name: 'Info', farbe: '#5FE3D0', auch: ['informatik', 'inf'], icon: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 4.500l-3 15"/>' },
  { id: 'sport', name: 'Sport', farbe: '#FF9F0A', auch: [], icon: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500c3 5 3 12 0 17M3.700 10.500c5-1.800 11.600-1.800 16.600 0"/>' },
  { id: 'kunst', name: 'Kunst', farbe: '#FF6FA5', auch: ['bk', 'bildende kunst'], icon: '<path d="M12 3.500a8.500 8.500 0 0 0 0 17c1.500 0 2-1 1.600-2.200-.500-1.500.500-2.800 2-2.800h2A3 3 0 0 0 20.500 12.500C20.500 7.500 16.700 3.500 12 3.500z"/><path d="M8 10.200v.1M12 7.500v.1M16 10v.1M8 14.500v.1" stroke-width="2.600"/>' },
  { id: 'gemeinschaftskunde', name: 'Gemeinschaftskunde', kurz: 'Gk', farbe: '#FFD60A', auch: ['gk', 'gemk', 'politik'], icon: '<path d="M3.500 9.500L12 4l8.500 5.500zM5.500 9.500V17M10 9.500V17M14 9.500V17M18.500 9.500V17M3.500 20h17"/>' },
  { id: 'physik', name: 'Physik', farbe: '#7D7AFF', auch: ['ph'], icon: '<ellipse cx="12" cy="12" rx="9" ry="3.600"/><ellipse cx="12" cy="12" rx="9" ry="3.600" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.600" transform="rotate(120 12 12)"/>' },
  { id: 'deutsch', name: 'Deutsch', farbe: '#BF5AF2', auch: ['de'], icon: '<path d="M12 6.500C10 5 7 4.500 3.500 4.700v13.600c3.500-.200 6.500.300 8.500 1.800 2-1.500 5-2 8.500-1.800V4.700C17 4.500 14 5 12 6.500zM12 6.500v13.600"/>' },
  { id: 'geschichte', name: 'Geschichte', farbe: '#D29A63', auch: ['ge'], icon: '<path d="M6.500 3.500h11M6.500 20.500h11M7.500 3.500c0 5 9 6 9 17M16.500 3.500c0 5-9 6-9 17"/>' },
  { id: 'ethik', name: 'Ethik', farbe: '#64D2FF', auch: ['et'], icon: '<path d="M12 4v16M8 20h8M5 7h14M5 7l-2.500 6.500a3 3 0 0 0 5 0zM19 7l-2.500 6.500a3 3 0 0 0 5 0z"/>' },
  { id: 'geografie', name: 'Geografie', farbe: '#A2D45E', auch: ['geo', 'erdkunde', 'geographie'], icon: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.500 2.500 3.500 5.500 3.500 8.500s-1 6-3.500 8.500c-2.500-2.500-3.500-5.500-3.500-8.500s1-6 3.500-8.500z"/>', aus: true },
].map(f => ({ ...f, icon: zeichen(f.icon, 1.9) }));

const NACH_ID = new Map(FAECHER.map(f => [f.id, f]));
export const fach = id => NACH_ID.get(id);
const norm = s => String(s ?? '').toLowerCase().normalize('NFC').replace(/[^a-zäöüß0-9 ]+/g, ' ').trim();

/** „Englisch Vokabeln“ → englisch, „Informatik“ → info, unbekannt → undefined */
export function fachVon(text) {
  const t = norm(text);
  if (!t) return undefined;
  const namen = f => [f.id, norm(f.name), ...f.auch];
  return FAECHER.find(f => namen(f).includes(t))
    ?? FAECHER.find(f => namen(f).some(n => t.split(' ')[0] === n))
    ?? FAECHER.find(f => namen(f).some(n => n.length > 2 && t.startsWith(n)));
}
export const istVokabelTest = k => /vokabel|vocab/i.test(k?.fach ?? '') || (k?.art === 'test' && (k.themen ?? []).some(t => /vokabel|vocab/i.test(String(t?.titel ?? t))));

const versteckt = () => { const l = hole(ANSICHT).ansicht.versteckt; return Array.isArray(l) ? l : FAECHER.filter(f => f.aus).map(f => f.id); };
export const sichtbar = f => !versteckt().includes(f.id);
export const meineFaecher = () => FAECHER.filter(sichtbar);
export const zeigeFach = (id, an) => setze(ANSICHT, 'ansicht', { ...hole(ANSICHT).ansicht, versteckt: an ? versteckt().filter(x => x !== id) : [...new Set([...versteckt(), id])] });
