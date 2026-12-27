// Eine Stunde mit dem Lehrer. Zwei Wege mit denselben Werkzeugen:
//   live    Gespräch über die Gemini Live API, der Lehrer hört und sieht laufend mit
//   ersatz  ohne Live: Du sprichst, nach einer kurzen Pause geht Ton + Bild als normale Anfrage raus, die Antwort liest das Gerät vor
import { Leitung } from './live.js';
import { oeffneTon, alsWav } from './ton.js';
import { frage, teil, gesperrtBis, LIVE, LimitFehler, KiFehler } from './gemini.js';
import { anweisung, werkzeugeLive, werkzeugText, ANTWORT, PRUEFUNG, HANDSCHRIFT, ordnerInhalt } from './auftrag.js';
import { alsBase64, neueId, klemme } from './hilfe.js';
import { geraet, lager } from './speicher.js';
import { ladeKatex } from './schrift.js';
import { holeDatei } from './dateien.js';
import { ladeTexte } from './texte.js';
import { alsJpeg, bildVon } from './bilder.js';
import { form, beruehrt } from './strich.js';
import { passt, nurAbstand, engBeieinander } from './zahlen.js';
import { schreibfeld, inhaltsfeld, maleBlick } from './blick.js';
import { quellenName } from './quelle.js';
import { wo } from './lesen.js';

const sitzungen = lager('sitzungen');
const zahlen = l => (Array.isArray(l) ? l.map(Number) : []).filter(Number.isFinite);

export class Stunde {
  /** h: { beiZustand(name), beiLaut(0–1), beiEnde(fehler), melde(text) } */
  constructor({ brett, schrift, ziel, h, quelle }) {
    Object.assign(this, { brett, schrift, ziel, h, quelle, id: neueId(), protokoll: [], zustand: '', karte: null, neu: true, zuletzt: 0, geaendert: 0, start: Date.now(), aktiv: Date.now(), letzte: [] });
    /** Welche Striche schon bekannt sind, und die neu geschriebenen der Reihe nach: { seite, id, t } */
    this.gesehen = new Set(brett.seiten.flatMap(s => s.striche.map(x => x.id))); this.geschrieben = []; this.schriftOffen = false; this.schriftAb = 0; this.weit = true; this.weitZuletzt = 0; this.gelesen = new Map(); this.geleseneMale = 0;
    /** Die angeschriebene Aufgabe: { text, loesung }. Die Lösung sieht nur der Lehrer. */
    this.aufgabe = null;
    this.gruendlich = !!geraet.hole('gruendlich');
  }
  setze(z) { if (this.zustand !== z && !this.vorbei) { this.zustand = z; this.h.beiZustand(z); } }

  async beginne() {
    this.setze('verbindet');
    const texte = Promise.race([ladeTexte(this.ziel.fach), new Promise(ok => setTimeout(ok, 5000))]);
    // Die Vorlesestimme muss auf iOS einmal im Antippen geweckt werden.
    try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch { /* gibt es nicht */ }
    ladeKatex().catch(() => {});
    this.ton = await oeffneTon({
      beiTon: (b, laut) => this.hoere(b, laut), beiLaut: l => { if (this.zustand === 'spricht') this.h.beiLaut(Math.min(1, l * 4)); },
      beiStimme: an => { if (an) this.setze('spricht'); else if (this.zustand === 'spricht') this.setze('hoert'); },
    });
    if (this.vorbei) return this.ton.zu();
    this.haltWach();
    this.takt = setInterval(() => this.tick(), 250);
    await texte;             // damit der Lehrer die PDFs aus dem Ordner kennt
    if (this.vorbei) return;
    if (geraet.hole('ohneLive')) return this.ohneLive();
    const bis = gesperrtBis(LIVE[0]);
    if (bis) return this.ohneLive(new LimitFehler(bis).message.replace('Das kostenlose Limit ist für den Moment aufgebraucht.', 'Live-Limit erreicht.'));
    this.mitLive();
  }

  // ── Live ────────────────────────────────────────────────
  mitLive() {
    this.art = 'live';
    this.leitung = new Leitung({
      schluessel: geraet.hole('gemini'), modell: LIVE[0],
      aufbau: {
        generationConfig: { responseModalities: ['AUDIO'], mediaResolution: 'MEDIA_RESOLUTION_HIGH', speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: geraet.hole('stimme') || 'Kore' } }, languageCode: 'de-DE' }, ...(this.gruendlich && { thinkingConfig: { thinkingLevel: 'MEDIUM' } }) },
        systemInstruction: { parts: [{ text: anweisung(this.ziel) }] }, tools: werkzeugeLive(),
        inputAudioTranscription: {}, outputAudioTranscription: {},
        contextWindowCompression: { triggerTokens: 24000, slidingWindow: { targetTokens: 12000 } },   // sonst wäre nach 2 Minuten Schluss
      },
      h: {
        beiBereit: async (wieder, faden) => {
          this.weit = true;
          this.setze('hoert');
          await this.sendeBild();
          if (!wieder) this.leitung.text('(Die Stunde beginnt jetzt. Begrüß ihn in einem Satz und fang an.)');
          else if (!faden) this.leitung.text(`(Die Verbindung war kurz weg. Mach nahtlos weiter, ohne neue Begrüßung. Bisher:\n${this.verlaufText(2500)})`);
        },
        beiTon: b => { this.aktiv = Date.now(); this.ton.spiele(b); },
        beiText: (wer, t) => this.notiere(wer, t),
        beiUnterbrochen: () => { this.ton.still(); this.setze('hoert'); },
        beiFertig: weiter => { if (!this.ton.spricht) this.setze(weiter ? 'denkt' : 'hoert'); },
        beiWerkzeug: a => this.werkzeug(a),
        beiAbbruch: ids => ids.forEach(id => this.abgebrochen.add(id)),
        beiWeg: () => { this.ton.still(); this.setze('verbindet'); },
        beiEnde: f => this.liveAus(f),
      },
    });
    this.leitung.verbinde();
  }
  abgebrochen = new Set();
  /** Live geht nicht (mehr): bei Limit oder Störung ohne Live weitermachen, statt die Stunde abzubrechen. */
  liveAus(f) {
    if (this.vorbei) return;
    this.leitung = null;
    if (/offline|Schlüssel/.test(f.message)) return this.beende(f);
    this.ohneLive(f instanceof LimitFehler ? `Live-Limit erreicht. ${f.message.split('. ').at(-1)}` : f.message);
  }
  async werkzeug(a) {
    let r;
    try { r = await this.tue(a.name, a.args ?? {}); } catch (e) { r = { fehler: e.message }; }
    if (this.abgebrochen.delete(a.id)) return;
    const wichtig = ['genau_pruefen', 'ordner_lesen', 'lies_handschrift'].includes(a.name) || r.achtung || r.fehler;
    this.leitung?.antworte(a, typeof r === 'string' ? { ergebnis: r } : r, this.gruendlich ? undefined : wichtig ? 'WHEN_IDLE' : 'SILENT');
  }

  // ── Ohne Live ───────────────────────────────────────────
  ohneLive(warum) {
    this.art = 'ersatz';
    this.h.melde(warum ? `${warum} Bis dahin ohne Live: Sprich, und nach einer kurzen Pause antwortet der Lehrer.` : 'Sprich einfach. Nach einer kurzen Pause antwortet der Lehrer.');
    this.puffer = []; this.vor = []; this.boden = .01; this.ruhig = 0; this.redet = 0;
    this.verlauf = [];
    if (this.protokoll.length) this.setze('hoert'); else this.frageErsatz(null, 'Die Stunde beginnt jetzt. Begrüß ihn in einem Satz und fang an.');
  }
  async frageErsatz(wav, text) {
    if (this.vorbei || this.laeuft) return;
    this.setze('denkt');
    this.laeuft = new AbortController();
    try {
      // Erst der Überblick, dann die neueste Schrift in groß. Stellen (box_2d) gelten im letzten Bild.
      const bilder = [await teil(await this.macheBild('ueberblick'))], gross = await this.macheBild('absatz', 1400);
      if (gross) bilder.push(await teil(gross));
      const a = await frage([...(wav ? [await teil(wav)] : []), ...bilder, ...(this.nachtrag ? [this.nachtrag] : []), text ?? `${gross ? 'Die Bilder zeigen' : 'Das Bild zeigt'} das Whiteboard jetzt. Antworte auf das, was er sagt.`], {
        art: 'klug', wofuer: 'Stunde ohne Live', denken: this.gruendlich ? 'medium' : 'low', schema: ANTWORT, verlauf: this.verlauf.slice(-16), signal: this.laeuft.signal,
        system: `${anweisung(this.ziel, { live: false })}\n\nANTWORT\nDu hörst seine Aufnahme und antwortest als JSON. „sprechen“ wird vorgelesen. Unter „tafel“ stehen deine Handgriffe am Whiteboard:\n${werkzeugText()}`,
      });
      if (this.vorbei) return;
      if (a.gehoert) this.notiere('schueler', a.gehoert);
      if (a.sprechen) this.notiere('lehrer', a.sprechen);
      const hand = Array.isArray(a.tafel) ? a.tafel : [];
      this.nachtrag = '';
      this.verlauf.push({ role: 'user', parts: [{ text: a.gehoert || text || '(schaut aufs Whiteboard)' }] }, { role: 'model', parts: [{ text: JSON.stringify({ sprechen: a.sprechen ?? '', tafel: hand.map(x => ({ werkzeug: x.werkzeug, text: x.text ?? x.latex ?? x.titel })) }) }] });
      for (const x of hand) try { const r = await this.tue(x.werkzeug, x); if (r?.achtung) this.nachtrag += `(${r.achtung}) `; } catch (e) { console.warn('Handgriff', x.werkzeug, e.message); this.nachtrag += `(${x.werkzeug} ging nicht: ${e.message}) `; }
      if (a.sprechen) await this.sprich(a.sprechen);
      if (!this.vorbei) this.setze('hoert');
    } catch (e) {
      if (this.vorbei || e.name === 'AbortError') return void (this.vorbei || this.setze('hoert'));
      if (e instanceof LimitFehler) return this.beende(e);
      this.h.melde(e instanceof KiFehler ? e.message : 'Das hat nicht geklappt. Sag es noch einmal.');
      this.setze('hoert');
      if (!(e instanceof KiFehler)) console.error(e);
    } finally { this.laeuft = null; }
  }
  sprich(text) {
    return new Promise(ok => {
      const s = globalThis.speechSynthesis;
      if (!s) return ok();
      this.setze('spricht');
      const engl = (text.match(/\b(the|is|are|you|what|and|of)\b/gi) ?? []).length > (text.match(/\b(der|die|das|ist|du|und|ein|eine)\b/gi) ?? []).length, spr = engl ? 'en' : 'de';
      const stimme = s.getVoices().filter(v => v.lang.startsWith(spr)).sort((a, b) => /premium|enhanced|siri|erweitert/i.test(b.name) - /premium|enhanced|siri|erweitert/i.test(a.name))[0];
      const teile = text.match(/[^.!?]+[.!?]*\s*/g) ?? [text], uhr = setTimeout(ok, 3000 + text.length * 110);
      this.stille = () => { s.cancel(); clearTimeout(uhr); ok(); };
      teile.forEach((t, i) => { const u = new SpeechSynthesisUtterance(t); u.lang = engl ? 'en-GB' : 'de-DE'; if (stimme) u.voice = stimme; u.onboundary = () => this.h.beiLaut(.3 + Math.random() * .5); if (i === teile.length - 1) u.onend = u.onerror = () => { clearTimeout(uhr); ok(); }; s.speak(u); });
    });
  }
  /** Antippen des Kreises: unterbrechen, oder ohne Worte draufschauen lassen. */
  tippe() {
    if (this.zustand === 'spricht') { this.stille?.(); this.ton.still(); this.setze('hoert'); return; }
    if (this.art === 'ersatz' && this.zustand === 'hoert') { if (this.redet) this.abschicken(); else this.frageErsatz(null, 'Er sagt nichts, sondern bittet dich, auf das Whiteboard zu schauen. Prüf, was er geschrieben hat, und hilf ihm weiter.'); }
    else if (this.art === 'live' && this.zustand === 'hoert') this.sendeBild().then(() => this.leitung?.text('(Er bittet dich, jetzt auf das Whiteboard zu schauen.)'));
  }

  // ── Hören ───────────────────────────────────────────────
  hoere(bytes, laut) {
    if (this.zustand !== 'spricht') this.h.beiLaut(Math.min(1, laut * 6));
    if (this.art === 'live') {
      if (laut > .03) { if (Date.now() - (this.sprach ?? 0) > 1500 && this.neu && !this.brett.zeichnet) this.sendeBild(); this.sprach = this.aktiv = Date.now(); }
      this.leitung?.ton(bytes);
      return;
    }
    if (this.art !== 'ersatz' || this.zustand !== 'hoert') return;
    this.boden = laut < this.boden ? laut : Math.min(.05, this.boden * 1.004 + .00001);
    const spricht = laut > Math.max(.014, this.boden * 3.2);
    if (!this.redet) { this.vor.push(bytes); if (this.vor.length > 10) this.vor.shift(); if (!spricht) return; this.puffer = this.vor.splice(0); this.redet = 0; }
    else this.puffer.push(bytes);
    if (spricht) { this.redet++; this.ruhig = 0; this.aktiv = Date.now(); } else this.ruhig++;
    if (this.ruhig > 38 || this.puffer.length > 25 * 75) { if (this.redet > 7) this.abschicken(); else { this.redet = 0; this.ruhig = 0; this.puffer = []; } }   // 1,5 s Pause = fertig
  }
  abschicken() { const w = alsWav(this.puffer); this.puffer = []; this.redet = this.ruhig = 0; this.frageErsatz(w); }

  // ── Sehen ───────────────────────────────────────────────
  merkeAenderung() { this.neu = true; this.geaendert = this.aktiv = Date.now(); }
  /** Andere Seite, anderer Ausschnitt oder der Lehrer hat selbst geschrieben: Dann braucht er wieder den Überblick. */
  merkeAnsicht() { this.neu = this.weit = true; }
  tick() {
    const j = Date.now();
    // Nie, solange der Stift aufliegt: Das Bild kostet kurz Rechenzeit, zwischen zwei Strichen merkt man das nicht.
    if (this.art === 'live' && this.neu && !this.brett.zeichnet && this.zustand !== 'verbindet' && j - this.zuletzt > 1000 && (j - this.geaendert > 700 || j - this.zuletzt > 4000)) this.sendeBild();
    // Stummgeschaltet: ab und zu ein Hauch Stille, sonst legt Google nach zwei Minuten auf.
    if (this.art === 'live' && this.ton?.stumm && j - (this.stillGesendet ?? 0) > 25e3) { this.stillGesendet = j; this.leitung?.ton(new Uint8Array(3200)); }
    if (j - this.aktiv > 12 * 60e3) { this.h.melde('12 Minuten war es still, darum ist die Stunde beendet.'); this.beende(); }
    if (j - (this.gesichert ?? 0) > 10e3 && this.protokoll.length) { this.gesichert = j; this.sichere(); }
  }
  /** Neue Striche mit Uhrzeit merken. schriftOffen = im Live-Gespräch noch nicht groß gezeigt */
  sammleFrisches() {
    const t = Date.now();
    for (const s of this.brett.seiten) for (const x of s.striche) if (!this.gesehen.has(x.id)) { this.gesehen.add(x.id); if (x.w !== 'marker') { this.geschrieben.push({ seite: s.id, id: x.id, t }); this.schriftOffen = true; } }
    if (this.geschrieben.length > 1500) this.geschrieben.splice(0, 500);
  }
  /** Ausschnitt mit der Schrift, die seit `ab` dazukam: { i, feld } oder null, wenn dort nichts (mehr) steht */
  schriftfeld(ab, max) {
    this.sammleFrisches();
    const seite = this.geschrieben.at(-1)?.seite, i = this.brett.seiten.findIndex(s => s.id === seite);
    const feld = i >= 0 && schreibfeld(this.brett.seiten[i].striche, new Set(this.geschrieben.filter(g => g.seite === seite && g.t >= ab).map(g => g.id)), max);
    return feld ? { i, feld } : null;
  }
  /**
   * 'schrift'     das zuletzt Geschriebene in groß, eine bis drei Zeilen (null, wenn es nichts gibt)
   * 'absatz'      alles, was in den letzten Minuten entstanden ist
   * 'inhalt'      alles Geschriebene auf dem Bildschirm, ohne die leeren Ränder
   * 'ueberblick'  der Bildschirm, wie er ist: So sieht der Lehrer auch, wo noch Platz ist
   */
  async macheBild(art = 'ueberblick', kante = art === 'schrift' ? 1024 : art === 'ueberblick' ? 1280 : 1800) {
    let was;
    if (art === 'schrift' || art === 'absatz') {
      const f = art === 'schrift' ? this.schriftfeld(this.schriftAb) : this.schriftfeld(Date.now() - 4 * 60e3, 800);
      if (!f) return null;
      was = { raster: f.feld, seiten: [[f.i, 0]], titel: 'Zuletzt geschrieben', ganze: true };
    } else {
      const a = this.brett.ansicht, oben = a.oben > 100 ? a.oben : 0, [von, bis] = this.brett.sichtbar();        // Liegt oben ein Blatt, sieht man das Whiteboard erst darunter.
      const sicht = [Math.max(0, (a.links - a.x) / a.s), Math.max(0, (oben - a.y) / a.s), Math.min(1000, (a.breite - a.x) / a.s), (a.hoehe - a.y) / a.s], seiten = Array.from({ length: bis - von + 1 }, (_, n) => [von + n, this.brett.topVon(von + n)]);
      was = { raster: (art === 'inhalt' && inhaltsfeld(this.brett, seiten, sicht)) || sicht, seiten, titel: 'Ganzes Whiteboard' };
    }
    const { c, karte } = maleBlick(this.brett, this.schrift, { ...was, kante }), b = await alsJpeg(c, .86);
    c.width = 0;
    this.karte = karte;
    return b;
  }
  /** Ein Bild für das Live-Gespräch. Kommt beides vor, geht erst der Überblick raus und eine Sekunde später die Schrift: Das letzte Bild ist das genaue. */
  async sendeBild() {
    this.sammleFrisches();
    const jetzt = Date.now(), weit = this.weit || !this.schriftOffen || jetzt - this.weitZuletzt > 25e3;
    this.zuletzt = jetzt; this.neu = false;
    let b = weit ? null : await this.macheBild('schrift');
    if (b) { this.schriftOffen = false; this.schriftAb = jetzt; } else { b = await this.macheBild(); this.weit = false; this.weitZuletzt = jetzt; if (!weit) this.schriftOffen = false; }
    if (this.schriftOffen) this.neu = true;
    if (!this.leitung?.bild(alsBase64(new Uint8Array(await b.arrayBuffer())))) this.neu = this.weit = true;
  }
  /** Stelle im Bild (0–1000) → Seite und Einheiten auf dem Whiteboard */
  stelle([t, l, u, r], karte = this.karte) {
    const X = v => karte.w0 + klemme(v, 0, 1000) / 1000 * karte.w, Y = v => karte.h0 + klemme(v, 0, 1000) / 1000 * karte.h;
    const [x0, x1] = [X(l), X(r)].sort((a, b) => a - b), [y0, y1] = [Y(t), Y(u)].sort((a, b) => a - b), m = (y0 + y1) / 2;
    const [i, o] = karte.oben.findLast(([, o]) => m >= o) ?? karte.oben[0];
    return { i, feld: [x0, y0 - o, x1, y1 - o] };
  }

  // ── Werkzeuge ───────────────────────────────────────────
  async tue(name, a) {
    const S = this.schrift, bei = zahlen(a.bei), ort = bei.length === 2 && this.karte ? this.stelle([bei[0], bei[1], bei[0], bei[1]]) : null, wo = ort ? { seite: ort.i, bei: [ort.feld[0], ort.feld[1]] } : {};
    const merke = e => { this.letzte.push(e.id); return 'steht am Whiteboard'; };
    const text = String(a.text ?? '').trim();
    if (!['lies_handschrift', 'ordner_lesen', 'genau_pruefen', 'zeige_quelle', 'quelle_schliessen'].includes(name)) this.merkeAnsicht();
    if (/[$]|\\\w/.test(text) || a.latex) await ladeKatex();
    switch (name) {
      case 'zeige_text': if (!text) throw new Error('Text fehlt'); return merke(S.schreibe({ art: 'text', text, b: 540 }, wo));
      case 'zeige_formel': if (!a.latex) throw new Error('LaTeX fehlt'); return merke(S.schreibe({ art: 'formel', latex: a.latex, ...(text && { text }), b: 760 }, wo));
      case 'zeige_aufgabe':
        if (!text && !a.latex) throw new Error('Text fehlt');
        this.aufgabe = { text: [text, a.latex].filter(Boolean).join(' '), loesung: String(a.loesung ?? '').trim() };
        return merke(S.schreibe({ art: 'aufgabe', farbe: 'aufgabe', text, ...(a.titel && { titel: a.titel }), ...(a.latex && { latex: a.latex }), b: 640 }, wo));
      case 'zeige_graph': return merke(S.schreibe({ art: 'graph', funktionen: a.funktionen ?? [], x_min: a.x_min, x_max: a.x_max, y_min: a.y_min, y_max: a.y_max, punkte: a.punkte ?? [], ...(a.titel && { titel: a.titel }), b: 480 }, wo));
      case 'zeige_skizze': return merke(S.schreibe({ art: 'skizze', elemente: a.elemente ?? [], ...(a.titel && { titel: a.titel }), b: 520 }, wo));
      case 'markiere': {
        const box = zahlen(a.box_2d);
        if (box.length !== 4 || !this.karte) throw new Error('box_2d braucht vier Zahlen: oben, links, unten, rechts');
        const { i, feld } = this.stelle(box);
        return merke(S.markiere(i, feld, { form: a.art === 'richtig' ? 'haken' : a.art === 'hinweis' ? 'unterstrichen' : 'kreis', farbe: a.art === 'fehler' ? 'fehler' : 'erklaerung', text }));
      }
      case 'wische_weg': if (a.was === 'seite') S.leere(this.brett.seiten[this.brett.aktuelleSeite()].id); else S.entferne([this.letzte.pop()]); return 'weggewischt';
      case 'neue_seite': { const i = this.brett.aktuelleSeite(), s = this.brett.seiten[i]; this.brett.neueSeite({ id: neueId(), papier: s.papier, grund: s.grund, striche: [], lehrer: [] }, i + 1); return 'leere Seite ist da'; }
      case 'zeige_quelle': {
        const e = ordnerInhalt(this.ziel.fach, a.blatt)?.e, stelle = String(a.stelle ?? '').trim();
        if (!e?.dateien?.length) throw new Error('Dieses Blatt gibt es im Ordner nicht. Nimm eine Kennung aus dem Ordner, erfinde keine.');
        const r = await this.quelle.zeige(e, Number(a.seite) || 1, stelle);
        this.weit = this.neu = true;
        return { ergebnis: `${quellenName(e, r.seite)} ist offen${r.gefunden ? ', die Stelle ist gelb markiert' : ''}`, ...(r.seite !== (Number(a.seite) || 1) && { achtung: `Die Stelle steht auf Seite ${r.seite}, nicht auf Seite ${a.seite}.` }), ...(stelle && !r.gefunden && { achtung: 'Die Stelle war auf der Seite nicht zu finden und ist nicht markiert. Behaupte nicht, dass sie dort steht. Sag ihm, wo auf der Seite er schauen soll, oder lies mit ordner_lesen nach.' }) };
      }
      case 'quelle_schliessen': this.quelle.zu(); this.weit = this.neu = true; return 'zu';
      case 'lies_handschrift': return this.liesSchrift(!!a.alles);
      case 'genau_pruefen': return this.pruefe(String(a.frage ?? ''));
      case 'ordner_lesen': {
        const o = ordnerInhalt(this.ziel.fach, a.id);
        if (!o) throw new Error('Diese Kennung gibt es im Ordner nicht');
        if (a.bild && o.e.dateien?.[0]) await this.zeigeBlatt(o.e, Number(a.seite) || 1);
        return o.text;
      }
      default: throw new Error('Dieses Werkzeug gibt es nicht');
    }
  }
  async zeigeBlatt(e, seite) {
    const [pfad, nr] = wo(e, seite);
    if (!pfad) return;
    const b = pfad.endsWith('.pdf') ? await alsJpeg(await bildVon(`${pfad}#${nr}`), .8) : await holeDatei(pfad);
    if (this.leitung?.bild(alsBase64(new Uint8Array(await b.arrayBuffer())))) { this.leitung.text(`(Das letzte Bild zeigt „${quellenName(e, seite)}“ aus dem Ordner, nicht das Whiteboard.)`); this.zuletzt = Date.now() + 5000; }
  }
  /** Fragen zu Stellen, die man auch anders lesen könnte */
  zweifel(a) { return (Array.isArray(a.unsicher) ? a.unsicher : []).map(u => String(u?.frage ?? '').trim() || (u?.moeglich?.length > 1 ? `Meinst du ${u.moeglich.slice(0, 2).join(' oder ')}?` : '')).filter(Boolean).slice(0, 3); }
  /** Die Handschrift von einem Lese-Modell Zeichen für Zeichen lesen lassen. Dasselbe wird nie zweimal gelesen, pro Stunde höchstens 40-mal. */
  async liesSchrift(alles) {
    const f = !alles && this.schriftfeld(Date.now() - 4 * 60e3, 800), sicht = this.brett.sichtbar();
    const S = f ? [this.brett.seiten[f.i]] : this.brett.seiten.slice(sicht[0], sicht[1] + 1), k = `${f ? f.feld.map(Math.round) : 'alles'}|${S.map(s => s.striche.map(x => x.id).join()).join('|')}`;
    if (!S.some(s => s.striche.length)) return 'Er hat noch nichts geschrieben.';
    if (!this.gelesen.has(k)) {
      if (this.geleseneMale >= 40) throw new Error('Für diese Stunde ist das genaue Lesen aufgebraucht. Lies im letzten Bild und frag nach, wenn du unsicher bist.');
      this.geleseneMale++;
      const vorher = this.karte, b = await this.macheBild(f ? 'absatz' : 'inhalt', 1600), karte = this.karte, p = await teil(b);
      this.karte = vorher;                  // Der Lehrer selbst sieht dieses Bild nicht, seine Stellen gelten weiter im letzten
      const lauf = frage([{ ...p, mediaResolution: { level: 'MEDIA_RESOLUTION_ULTRA_HIGH' } }, `Lies die Handschrift des Schülers.${this.aufgabe ? ` Er arbeitet an dieser Aufgabe: „${this.aufgabe.text}“` : this.ziel.thema ? ` Thema: ${this.ziel.thema}` : ''}`], { art: 'viel', wofuer: 'Handschrift lesen', schema: HANDSCHRIFT.schema, system: HANDSCHRIFT.system }).then(a => ({ ...a, unsicher: this.echteZweifel(a, karte) }));
      this.gelesen.set(k, lauf);
      lauf.catch(() => this.gelesen.delete(k));
      if (this.gelesen.size > 12) this.gelesen.delete(this.gelesen.keys().next().value);
    }
    let a;
    try { a = await this.gelesen.get(k); }
    catch (e) { throw new Error(`Das genaue Lesen ging nicht (${e.message}) Lies im letzten Bild und frag nach, wenn du unsicher bist.`); }
    const Z = (Array.isArray(a.zeilen) ? a.zeilen : []).map(z => String(z?.text ?? z).trim()).filter(Boolean), F = this.zweifel(a);
    // Mit der Aufgabe im Kopf lesen: Passt die letzte Zeile oder eine ihrer möglichen Lesarten zur Lösung, braucht es keine Rückfrage. Weiter oben kann noch die Antwort von vorhin stehen.
    const L = this.aufgabe?.loesung, letzte = zahlen(a.zeilen?.at?.(-1)?.box_2d), zuletzt = u => { const b = zahlen(u.box_2d), m = (b[0] + b[2]) / 2; return Z.length < 2 || (letzte.length === 4 && b.length === 4 && m >= letzte[0] - 10 && m <= letzte[2] + 10); };
    if (L && (passt(Z.at(-1), L) || a.unsicher.some(u => zuletzt(u) && u.moeglich.some(m => passt(m, L))))) return { da_steht: Z.length ? Z : [L], loesung_deiner_aufgabe: L, anweisung: `Das Ergebnis passt zur Lösung. Stimmt auch der Rechenweg, sag kurz „Richtig, ${L}“, als ganze Zahl oder Term gesprochen. Frag nicht nach, was da steht.` };
    return { da_steht: Z.length ? Z : 'nichts Lesbares', ...(L && { loesung_deiner_aufgabe: L }), ...(a.skizze && { skizze: a.skizze }), ...(F.length ? { unsicher: F, anweisung: `Frag ihn das jetzt, bevor du weitermachst: ${F[0]}` } : { hinweis: 'Keine unsichere Stelle, also nicht nachfragen. Nenn Zahlen als ganze Zahl, nicht Ziffer für Ziffer.' }) };
  }
  /** Zweifel, ob „11“ eine Zahl ist, klärt der Abstand der Striche: Stehen sie eng, ist es eine. */
  echteZweifel(a, karte) {
    return (Array.isArray(a?.unsicher) ? a.unsicher : []).filter(u => u && typeof u === 'object').map(u => ({ ...u, moeglich: (Array.isArray(u.moeglich) ? u.moeglich : []).map(String) })).filter(u => {
      if (!nurAbstand(u.moeglich)) return true;
      const box = zahlen(u.box_2d);
      if (box.length !== 4) return false;
      const { i, feld } = this.stelle(box, karte);
      return !engBeieinander((this.brett.seiten[i]?.striche ?? []).filter(x => x.w !== 'marker').map(x => form(x).rahmen).filter(r => beruehrt([(r[0] + r[2]) / 2, (r[1] + r[3]) / 2, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2], feld)));
    });
  }
  async pruefe(was) {
    const vorher = this.karte, p = await teil(await this.macheBild('inhalt')), karte = this.karte;
    this.karte = vorher;
    const a = await frage([{ ...p, mediaResolution: { level: 'MEDIA_RESOLUTION_ULTRA_HIGH' } }, `${was || 'Prüf, was der Schüler gerechnet oder geschrieben hat.'}${this.aufgabe ? `\nDie Aufgabe: „${this.aufgabe.text}“` : ''}`], { art: 'klug', wofuer: 'Lösung prüfen', denken: 'high', schema: PRUEFUNG.schema, system: PRUEFUNG.system });
    const F = this.zweifel({ unsicher: this.echteZweifel(a, karte) });
    let n = 0;
    for (const f of (a.fehler ?? []).slice(0, 4)) { const box = zahlen(f.box_2d); if (box.length === 4 && !this.vorbei) { const { i, feld } = this.stelle(box, karte); this.letzte.push(this.schrift.markiere(i, feld, { text: String(f.hinweis ?? '') }).id); n++; } }
    if (n) this.merkeAnsicht();
    return { ergebnis: a.ergebnis, stimmt: !!a.stimmt, ...(a.gelesen && { gelesen: a.gelesen }), fehler: (a.fehler ?? []).map(f => f.was), hinweis: n ? 'Die Fehler sind schon rot eingekringelt.' : '', ...(F.length && { unsicher: F, anweisung: `Zuerst nachfragen: ${F[0]}` }) };
  }

  // ── Mitschrift (nur Text, nur bis zur Auswertung) ───────
  notiere(wer, t) {
    const l = this.protokoll.at(-1);
    if (l?.wer === wer) l.text += t; else this.protokoll.push({ wer, text: t.trimStart() });
    if (wer === 'schueler' && this.art === 'live') { clearTimeout(this.denkUhr); this.denkUhr = setTimeout(() => { if (this.zustand === 'hoert' && !this.ton.spricht) { this.setze('denkt'); this.denkUhr = setTimeout(() => { if (this.zustand === 'denkt') this.setze('hoert'); }, 9000); } }, 700); }
  }
  verlaufText(max) { const t = this.protokoll.map(p => `${p.wer === 'lehrer' ? 'Lehrer' : 'Schüler'}: ${p.text.trim()}`).join('\n'); return t.length > max ? '… ' + t.slice(-max) : t; }
  get lohnt() { return this.protokoll.filter(p => p.wer === 'schueler' && p.text.trim().length > 3).length >= 2; }
  satz() { return { id: this.id, ziel: this.ziel, zeit: new Date(this.start).toISOString(), text: this.verlaufText(40000) }; }
  sichere() { if (this.lohnt) sitzungen.setze(this.id, this.satz()).catch(() => {}); }

  async haltWach() { try { this.wach = await navigator.wakeLock?.request('screen'); } catch { /* geht nicht überall */ } }
  stumm(an) { if (!this.ton) return; this.ton.stumm = an; if (an) this.leitung?.pause(); this.h.beiZustand(this.zustand); }
  beende(fehler) {
    if (this.vorbei) return;
    this.vorbei = true;
    clearInterval(this.takt); clearTimeout(this.denkUhr);
    this.laeuft?.abort();
    this.leitung?.schliesse();
    this.stille?.();
    this.ton?.zu();
    this.wach?.release?.().catch(() => {});
    this.sichere();
    this.h.beiEnde(fehler);
  }
}
