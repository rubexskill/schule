// Taktgeber der Stunde: Wann muss der Lehrer von sich aus etwas tun?
// Die Live API meldet sich nur, wenn jemand spricht oder ein Text kommt. Bilder allein lösen nie eine Antwort aus: Wer still aufs Whiteboard
// schreibt, wartet sonst ewig. Darum schaut die App selbst auf die Uhr und gibt dem Lehrer im richtigen Moment einen Wink („[App] …“).
// Hier steckt nur die Entscheidung, ohne Oberfläche und ohne eigene Uhr, damit sie sich mit nachgestellten Gesprächen testen lässt.

export const ZEITEN = {
  schreibpause: 2500,      // so lange liegt der Stift, bevor gelesen wird
  mittendrin: 9000,        // Pause mitten in der Rechnung, bis ein Anstoß kommt
  ungelesen: 4000,         // Lesen ging nicht: Dann schaut der Lehrer selbst ins Bild
  aufgabe: [25e3, 45e3, 60e3],     // Aufgabe steht da, nichts passiert
  frage: [12e3, 25e3, 45e3],       // Er hat etwas gefragt, keine Antwort
  weiter: [2500, 12e3, 30e3],      // Er hat etwas erklärt und nichts gefragt: einfach weitermachen
  antwort: 7000,           // Auf einen Wink kam nichts: einmal nachhaken
};
const zitat = Z => Z.map(z => `„${z}“`).join(', dann ');

export class Takt {
  constructor(zeiten = ZEITEN) { Object.assign(this, { Z: zeiten, ende: 0, frage: false, schrift: 0, neu: false, lesung: null, liest: false, sprach: 0, winke: 0, wartet: null, aufgabe: null, zuletzt: 0 }); }
  // ── Was passiert ──
  schreibt(j) { this.schrift = j; this.neu = true; this.lesung = null; this.winke = 0; }
  spricht(j) { this.sprach = j; this.winke = 0; }
  /** Neue Aufgabe am Whiteboard: { text, loesung } */
  stellt(aufgabe) { this.aufgabe = aufgabe; }
  lehrerBeginnt() {
    this.wartet = null; this.ende = 0;
    // Hat er nach dem Schreiben selbst etwas gesagt, geht die Antwort schon darauf ein.
    if (this.neu && this.sprach > this.schrift) this.neu = false;
  }
  lehrerFertig(j, text = '') { this.ende = j; this.frage = /\?["“”»)\s]*$/.test(text.trim().slice(-200)); }
  /** Ergebnis vom Lesen: { zeilen, passt, fertig, frage } oder null, wenn es nicht ging */
  gelesen(r) { this.liest = false; if (this.neu) this.lesung = r ?? { fehler: true }; if (r?.passt) this.aufgabe = null; }

  // ── Was zu tun ist ──
  /** j = jetzt. frei = Lehrer still, Stift oben, Verbindung steht. → null, { art: 'lies' } oder { art: 'sag', text } */
  entscheide(j, { frei = true, nurSchrift = false } = {}) {
    if (!frei || j - this.sprach < 1800) return null;
    const Z = this.Z;
    if (this.wartet) {
      if (j - this.wartet.t < Z.antwort) return null;
      if (this.wartet.wieder) { this.wartet = null; this.ende ||= j; return null; }
      this.wartet = { t: j, wieder: true };
      return { art: 'sag', text: '[App] Er wartet auf dich. Reagier jetzt laut auf das, was zuletzt passiert ist, und mach dann weiter.' };
    }
    if (this.neu) {
      const p = j - this.schrift, L = this.lesung;
      if (nurSchrift) return p > 6000 ? this.wink(j, '[App] Er hat etwas geschrieben und den Stift weggelegt. Lies es, gib Rückmeldung und mach gleich weiter.') : null;
      if (this.liest) return null;
      if (!L) { if (p < Z.schreibpause) return null; this.liest = true; return { art: 'lies' }; }
      const Zl = L.zeilen ?? [];
      if (L.fehler || !Zl.length) return p > Z.ungelesen ? this.wink(j, '[App] Er hat etwas geschrieben und den Stift weggelegt. Schau ins letzte Bild vom Whiteboard, gib Rückmeldung dazu und mach gleich weiter.') : null;
      if (L.passt) return this.wink(j, `[App] Er hat geschrieben: ${zitat(Zl)}. Das passt zur Lösung${L.loesung ? ` ${L.loesung}` : ''}. Bestätige es in einem Satz und stell im selben Beitrag die nächste, etwas schwerere Aufgabe.`);
      if (L.fertig) return this.wink(j, `[App] Er hat geschrieben: ${zitat(Zl)}. ${L.frage ? `Unklar ist: ${L.frage} Frag ihn das zuerst.` : this.aufgabe?.loesung ? `Deine Lösung ist ${this.aufgabe.loesung}. Vergleich genau: Ist es nur anders geschrieben, ist es richtig. Sonst sag, was stimmt, und zeig mit markiere auf die Stelle mit dem Fehler.` : 'Sag ihm sofort, was daran stimmt und was nicht.'} Danach geht es gleich weiter.`);
      return p > Z.mittendrin ? this.wink(j, `[App] Er ist mitten in der Aufgabe und macht eine Pause. Bis jetzt steht da: ${zitat(Zl)}. Steckt ein Fehler drin, weis ihn kurz auf die Stelle hin. Sonst gib einen kleinen Anstoß zum nächsten Schritt. Nicht die Lösung verraten.`) : null;
    }
    if (nurSchrift || !this.ende || this.winke >= 3) return null;
    const still = j - Math.max(this.ende, this.schrift, this.sprach, this.zuletzt), art = this.aufgabe ? 'aufgabe' : this.frage ? 'frage' : 'weiter';
    if (still < Z[art][this.winke]) return null;
    const n = this.winke + 1, sek = Math.round(still / 1000);
    if (n === 3) return this.wink(j, '[App] Er reagiert schon länger nicht. Frag ihn in einem kurzen Satz, ob er noch da ist oder eine Pause braucht. Danach wartest du.', n);
    return this.wink(j, {
      aufgabe: n === 1 ? `[App] Seit ${sek} Sekunden passiert nichts, die Aufgabe steht noch da. Hat er sie schon gelöst, stell die nächste. Sonst gib von dir aus einen kleinen Hinweis zum ersten Schritt.` : '[App] Er kommt nicht weiter. Mach den ersten Schritt am Whiteboard vor und lass ihn den nächsten machen.',
      frage: n === 1 ? '[App] Er antwortet nicht auf deine Frage. Gib ihm einen Tipp oder stell sie leichter.' : '[App] Immer noch keine Antwort. Beantworte die Frage selbst in einem Satz, zeig es am Whiteboard und stell ihm eine leichte Aufgabe dazu.',
      weiter: '[App] Er hört zu. Mach von dir aus weiter: der nächste Schritt, ein Beispiel oder eine Aufgabe für ihn.',
    }[art], n);
  }
  wink(j, text, winke = 0) { this.wartet = { t: j }; this.zuletzt = j; this.neu = false; this.lesung = null; this.winke = winke; return { art: 'sag', text }; }
}
