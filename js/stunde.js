// Eine Stunde mit dem Lehrer. Zwei Wege mit denselben Werkzeugen:
//   live    Gespräch über die Gemini Live API, der Lehrer hört und sieht laufend mit
//   ersatz  ohne Live: Du sprichst, nach einer kurzen Pause geht Ton + Bild als normale Anfrage raus, die Antwort liest das Gerät vor
import { Leitung } from './live.js';
import { oeffneTon, alsWav } from './ton.js';
import { frage, teil, gesperrtBis, LIVE, LimitFehler, KiFehler } from './gemini.js';
import { anweisung, werkzeugeLive, werkzeugText, ANTWORT, PRUEFUNG, ordnerInhalt } from './auftrag.js';
import { alsBase64, neueId, klemme } from './hilfe.js';
import { geraet, lager } from './speicher.js';
import { ladeKatex } from './schrift.js';
import { holeDatei } from './dateien.js';
import { ladeTexte } from './texte.js';
import { alsJpeg, bildVon } from './bilder.js';
import { HOEHE } from './strich.js';

const sitzungen = lager('sitzungen');
const zahlen = l => (Array.isArray(l) ? l.map(Number) : []).filter(Number.isFinite);

export class Stunde {
  /** h: { beiZustand(name), beiLaut(0–1), beiEnde(fehler), melde(text) } */
  constructor({ brett, schrift, ziel, h }) {
    Object.assign(this, { brett, schrift, ziel, h, id: neueId(), protokoll: [], zustand: '', karte: null, neu: true, zuletzt: 0, geaendert: 0, start: Date.now(), aktiv: Date.now(), letzte: [] });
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
    const wichtig = ['genau_pruefen', 'ordner_lesen'].includes(a.name) || r.fehler;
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
      const b = await this.macheBild();
      const a = await frage([...(wav ? [await teil(wav)] : []), await teil(b), text ?? 'Das Bild zeigt das Whiteboard jetzt. Antworte auf das, was er sagt.'], {
        art: 'klug', wofuer: 'Stunde ohne Live', denken: this.gruendlich ? 'medium' : 'low', schema: ANTWORT, verlauf: this.verlauf.slice(-16), signal: this.laeuft.signal,
        system: `${anweisung(this.ziel, { live: false })}\n\nANTWORT\nDu hörst seine Aufnahme und antwortest als JSON. „sprechen“ wird vorgelesen. Unter „tafel“ stehen deine Handgriffe am Whiteboard:\n${werkzeugText()}`,
      });
      if (this.vorbei) return;
      if (a.gehoert) this.notiere('schueler', a.gehoert);
      if (a.sprechen) this.notiere('lehrer', a.sprechen);
      const hand = Array.isArray(a.tafel) ? a.tafel : [];
      this.verlauf.push({ role: 'user', parts: [{ text: a.gehoert || text || '(schaut aufs Whiteboard)' }] }, { role: 'model', parts: [{ text: JSON.stringify({ sprechen: a.sprechen ?? '', tafel: hand.map(x => ({ werkzeug: x.werkzeug, text: x.text ?? x.latex ?? x.titel })) }) }] });
      for (const x of hand) try { await this.tue(x.werkzeug, x); } catch (e) { console.warn('Handgriff', x.werkzeug, e.message); }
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
  tick() {
    const j = Date.now();
    // Nie, solange der Stift aufliegt: Das Bild kostet kurz Rechenzeit, zwischen zwei Strichen merkt man das nicht.
    if (this.art === 'live' && this.neu && !this.brett.zeichnet && this.zustand !== 'verbindet' && j - this.zuletzt > 1000 && (j - this.geaendert > 700 || j - this.zuletzt > 4000)) this.sendeBild();
    // Stummgeschaltet: ab und zu ein Hauch Stille, sonst legt Google nach zwei Minuten auf.
    if (this.art === 'live' && this.ton?.stumm && j - (this.stillGesendet ?? 0) > 25e3) { this.stillGesendet = j; this.leitung?.ton(new Uint8Array(3200)); }
    if (j - this.aktiv > 12 * 60e3) { this.h.melde('12 Minuten war es still, darum ist die Stunde beendet.'); this.beende(); }
    if (j - (this.gesichert ?? 0) > 10e3 && this.protokoll.length) { this.gesichert = j; this.sichere(); }
  }
  async macheBild(kante = 1024) {
    const a = this.brett.ansicht, w0 = Math.max(0, (a.links - a.x) / a.s), w1 = Math.min(1000, (a.breite - a.x) / a.s), h0 = Math.max(0, -a.y / a.s), h1 = (a.hoehe - a.y) / a.s, k = kante / Math.max(w1 - w0, h1 - h0);
    const c = Object.assign(document.createElement('canvas'), { width: Math.round((w1 - w0) * k), height: Math.round((h1 - h0) * k) }), g = c.getContext('2d', { alpha: false });
    g.fillStyle = '#2A2A2E'; g.fillRect(0, 0, c.width, c.height);
    const [von, bis] = this.brett.sichtbar(), oben = [];
    for (let i = von; i <= bis; i++) {
      const t = this.brett.topVon(i); oben.push([i, t]);
      g.save(); g.beginPath(); g.rect(0, (t - h0) * k, c.width, HOEHE * k); g.clip();
      this.brett.male(g, i, [w0, h0 - t, w1, h1 - t], k, (cc, s) => this.schrift.maleInBild(cc, s));
      g.restore();
    }
    const b = await alsJpeg(c, .72);
    c.width = 0;
    this.karte = { w0, h0, w: w1 - w0, h: h1 - h0, oben };
    return b;
  }
  async sendeBild() {
    this.neu = false; this.zuletzt = Date.now();
    const b = await this.macheBild();
    if (!this.leitung?.bild(alsBase64(new Uint8Array(await b.arrayBuffer())))) this.neu = true;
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
    this.neu = true;
    if (/[$]|\\\w/.test(text) || a.latex) await ladeKatex();
    switch (name) {
      case 'zeige_text': if (!text) throw new Error('Text fehlt'); return merke(S.schreibe({ art: 'text', text, b: 540 }, wo));
      case 'zeige_formel': if (!a.latex) throw new Error('LaTeX fehlt'); return merke(S.schreibe({ art: 'formel', latex: a.latex, ...(text && { text }), b: 760 }, wo));
      case 'zeige_aufgabe': if (!text && !a.latex) throw new Error('Text fehlt'); return merke(S.schreibe({ art: 'aufgabe', farbe: 'aufgabe', text, ...(a.titel && { titel: a.titel }), ...(a.latex && { latex: a.latex }), b: 640 }, wo));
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
      case 'genau_pruefen': return this.pruefe(String(a.frage ?? ''));
      case 'ordner_lesen': {
        const o = ordnerInhalt(this.ziel.fach, a.id);
        if (!o) throw new Error('Diese Kennung gibt es im Ordner nicht');
        if (a.bild && o.e.dateien?.[0]) await this.zeigeBlatt(o.e.dateien[0]);
        return o.text;
      }
      default: throw new Error('Dieses Werkzeug gibt es nicht');
    }
  }
  async zeigeBlatt(pfad) {
    const b = pfad.endsWith('.pdf') ? await alsJpeg(await bildVon(`${pfad}#1`), .75) : await holeDatei(pfad);
    if (this.leitung?.bild(alsBase64(new Uint8Array(await b.arrayBuffer())))) { this.leitung.text('(Das letzte Bild zeigt das Blatt aus dem Ordner, nicht das Whiteboard.)'); this.zuletzt = Date.now() + 5000; }
  }
  async pruefe(was) {
    const b = await this.macheBild(1600), karte = this.karte;
    const a = await frage([await teil(b), was || 'Prüf, was der Schüler gerechnet oder geschrieben hat.'], { art: 'klug', wofuer: 'Lösung prüfen', denken: 'high', schema: PRUEFUNG.schema, system: PRUEFUNG.system });
    let n = 0;
    for (const f of (a.fehler ?? []).slice(0, 4)) { const box = zahlen(f.box_2d); if (box.length === 4 && !this.vorbei) { const { i, feld } = this.stelle(box, karte); this.letzte.push(this.schrift.markiere(i, feld, { text: String(f.hinweis ?? '') }).id); n++; } }
    return { ergebnis: a.ergebnis, stimmt: !!a.stimmt, fehler: (a.fehler ?? []).map(f => f.was), hinweis: n ? 'Die Fehler sind schon rot eingekringelt.' : '' };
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
