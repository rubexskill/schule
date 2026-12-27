// Erfundene Daten für Tests und Bilder. Nie echte Schulsachen eintragen: Dieses Repo ist öffentlich.
export const ZEIT = '2027-03-10T15:05:00+01:00';   // Mittwoch
const g = '2027-03-01T08:00:00.000Z';
export const schule = {
  lehrer: {},
  hausaufgaben: [
    { id: 'h-1', fach: 'Mathe', aufgabe: 'Beispielaufgabe 1 bis 3', bis: '2027-03-11', minuten: 20, link: '', erledigt: null, geaendert: g },
    { id: 'h-2', fach: 'Deutsch', aufgabe: 'Beispieltext lesen', bis: '2027-03-15', minuten: 30, link: '', erledigt: null, geaendert: g },
    { id: 'h-3', fach: 'Mathe', aufgabe: 'Beispiel fertig rechnen', bis: '2027-03-16', minuten: 30, link: '', erledigt: null, geaendert: g },
  ],
  klausuren: [
    { id: 'k-1', fach: 'Physik', art: 'klausur', datum: '2027-03-17', zeit: '09:40', themen: ['Beispielthema A', 'Beispielthema B'], material: [], lernstand: 35, lernplan: false, notiz: 'GEHEIM-NOTIZ', geaendert: g },
    { id: 'k-2', fach: 'Englisch Vokabeln', art: 'test', datum: '2027-03-19', zeit: '', themen: [], material: [], lernstand: 0, lernplan: false, notiz: '', geaendert: g },
    { id: 'k-3', fach: 'Info', art: 'klausur', datum: '2027-04-06', zeit: '07:45', themen: [], material: [], lernstand: 10, lernplan: false, notiz: '', geaendert: g },
  ],
};
export const plan = { bloecke: [{ id: 'b-1', datum: '2027-03-10', start: '16:00', ende: '16:45', titel: 'Physik: Beispielthema A', art: 'lernen', klausur: 'k-1', schritte: [], erledigt: null, geaendert: g }] };
export const ordner = {
  letzteArbeit: { datum: '2027-02-10', geaendert: g },
  eintraege: [
    { id: 'e-1', titel: 'Beispielblatt Eins', art: 'arbeitsblatt', datum: '2027-02-20', inhalt: 'Erfundener Inhalt zum Beispielthema A.', themen: ['Beispielthema A'], dateien: [], geaendert: g },
    { id: 'e-2', titel: 'Hefteintrag Zwei', art: 'heft', datum: '2027-03-02', inhalt: 'Erfundener Inhalt zum Beispielthema B.', themen: ['Beispielthema B'], dateien: [], geaendert: g },
    { id: 'e-0', titel: 'Altes Blatt', art: 'arbeitsblatt', datum: '2027-01-12', inhalt: 'ALTER-STOFF', themen: ['Altes Thema'], dateien: [], geaendert: g },
  ],
  tafeln: [], vorbereitungen: [],
};
export const dokumente = () => structuredClone({ 'dashboard-daten/schule.json': schule, 'dashboard-daten/plan.json': plan, 'schule-daten/physik/index.json': ordner });
export const alsDateien = d => Object.fromEntries(Object.entries(d).map(([p, x]) => [p, JSON.stringify(x, null, 2) + '\n']));
