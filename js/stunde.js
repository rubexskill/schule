// Eine Stunde mit dem Lehrer. Zwei Wege mit denselben Werkzeugen:
//   live    Gespräch über die Gemini Live API, der Lehrer hört und sieht laufend mit
//   ersatz  ohne Live: Du sprichst, nach einer kurzen Pause geht Ton + Bild als normale Anfrage raus, die Antwort liest das Gerät vor
import { Leitung } from './live.js';
import { oeffneTon, alsWav } from './ton.js';
import { frage, teil, gesperrtBis, liveModelle, LimitFehler, KiFehler } from './gemini.js';
import { anweisung, werkzeugeLive, werkzeugText, ANTWORT, PRUEFUNG, HANDSCHRIFT, ordnerInhalt } from './auftrag.js';
import { alsBase64, neueId, klemme } from './hilfe.js';
import { geraet, lager } from './speicher.js';
import { ladeKatex, PLATZ } from './schrift.js';
import { Takt } from './takt.js';
import { liveHeute } from './zaehler.js';
import { protokolliere } from './protokoll.js';
import { holeDatei } from './dateien.js';
import { ladeTexte } from './texte.js';
import { alsJpeg, bildVon } from './bilder.js';
import { form, beruehrt } from './strich.js';
import { passt, nurAbstand, engBeieinander } from './zahlen.js';
import { schreibfeld, inhaltsfeld, maleBlick } from './blick.js';
import { quellenName } from './quelle.js';
import { wo } from './lesen.js';

const sitzungen = lager('sitzungen');
/** Wie lange eine Verbindung mit gemini-live-1 hält, bevor sie in einer Pause erneuert wird: Danach kippt laut Google-Forum oft die Stimme. */
const FRISCH_NACH = 4.5 * 60e3, MINDESTENS = 60e3;
const zahlen = l => (Array.isArray(l) ? l.map(Number) : []).filter(Number.isFinite);

export class Stunde {
  /** h: { beiZustand(name), beiLaut(0–1), beiEnde(fehler), melde(text) } */
  constructor({ brett, schrift, ziel, h, quelle, vorab }) {
    Object.assign(this, { brett, schrift, ziel, h, quelle, vorab, id: neueId(), protokoll: [], zustand: '', karte: null, neu: true, zuletzt: 0, geaendert: 0, start: Date.now(), aktiv: Date.now(), letzte: [] });
    /** Welche Striche schon bekannt sind, und die neu geschriebenen der Reihe nach: { seite, id, t } */
    this.gesehen = new Set(brett.seiten.flatMap(s => s.striche.map(x => x.id))); this.geschrieben = []; this.schriftOffen = false; this.schriftAb = 0; this.weit = true; this.weitZuletzt = 0; this.gelesen = new Map(); this.geleseneMale = 0;
    /** Die angeschriebene Aufgabe: { text, loesung }. Die Lösung sieht nur der Lehrer. */
    this.aufgabe = null;
    this.gruendlich = !!geraet.hole('gruendlich');
    this.takter = new Takt(); this.kette = Promise.resolve();
    /** Der laufende Beitrag des Lehrers: Sekunden Ton, geschriebener Text, wann zuletzt Text kam */
    this.rede = null; this.verwirf = false; this.stoerungen = 0; this.versucht = new Set();
  }
  setze(z) { if (this.zustand !== z && !this.vorbei) { this.zustand = z; this.h.beiZustand(z); } }

  async beginne() {
    this.setze('verbindet');
    // Steht die Frage nach dem Mikrofon noch da? Dann sagt die Leiste das, statt ewig „Verbindet“ zu zeigen.
    const frage = setTimeout(() => { if (!this.ton) this.setze('erlaubnis'); }, 1200);
    const texte = Promise.race([ladeTexte(this.ziel.fach), new Promise(ok => setTimeout(ok, 5000))]);
    // Die Vorlesestimme muss auf iOS einmal im Antippen geweckt werden.
    try { speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch { /* gibt es nicht */ }
    ladeKatex().catch(() => {});
    try { this.ton = await oeffneTon({
      ...(this.vorab && { vorab: this.vorab }), beiMikroWeg: (e, getippt) => { if (!this.vorbei) this.h.beiMikroWeg?.(e, getippt); },
      beiTon: (b, laut) => this.hoere(b, laut), beiLaut: l => { if (this.zustand === 'spricht') this.h.beiLaut(Math.min(1, l * 4)); },
      beiStimme: an => { if (an) this.setze('spricht'); else { if (this.zustand === 'spricht') this.setze('hoert'); if (this.takter.ende) this.takter.ende = Date.now(); this.redeEnde(); } },
    }); } finally { clearTimeout(frage); }
    if (this.vorbei) return this.ton.zu();
    this.setze('verbindet');
    this.haltWach();
    this.takt = setInterval(() => this.tick(), 250);
    await texte;             // damit der Lehrer die PDFs aus dem Ordner kennt
    if (this.vorbei) return;
    if (geraet.hole('ohneLive')) return this.ohneLive();
    const modell = this.naechstesModell();
    if (!modell) return this.ohneLive(new LimitFehler(Math.min(...liveModelle().map(gesperrtBis))).message.replace('Das kostenlose Limit ist für den Moment aufgebraucht.', 'Live-Limit erreicht.'));
    this.mitLive(modell);
  }
  naechstesModell() { return liveModelle().find(m => !gesperrtBis(m) && !this.versucht.has(m)); }

  // ── Live ────────────────────────────────────────────────
  mitLive(modell) {
    this.art = 'live';
    this.versucht.add(modell);
    const neu = /^gemini-live-/.test(modell);        // Nur diese Reihe kennt die Denkstufen
    this.leitung = new Leitung({
      schluessel: geraet.hole('gemini'), modell,
      aufbau: {
        generationConfig: { responseModalities: ['AUDIO'], mediaResolution: 'MEDIA_RESOLUTION_HIGH', speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: geraet.hole('stimme') || 'Kore' } }, languageCode: 'de-DE' }, ...(this.gruendlich && neu && { thinkingConfig: { thinkingLevel: 'MEDIUM' } }) },
        systemInstruction: { parts: [{ text: anweisung(this.ziel) }] }, tools: werkzeugeLive(),
        inputAudioTranscription: {}, outputAudioTranscription: {},
        // Weniger empfindlich, sonst unterbrechen ihn der Stift auf dem Glas oder ein Räuspern
        realtimeInputConfig: { automaticActivityDetection: { startOfSpeechSensitivity: 'START_SENSITIVITY_LOW', prefixPaddingMs: 200, silenceDurationMs: 800 } },
        contextWindowCompression: { triggerTokens: 24000, slidingWindow: { targetTokens: 12000 } },   // sonst wäre nach 2 Minuten Schluss
      },
      h: {
        beiBereit: async (wieder, faden) => {
          this.weit = true;
          this.setze('hoert');
          await this.sendeBild();
          const bisher = () => `Bisher:\n${this.verlaufText(2500)}${this.takter.aufgabe ? `\nOffene Aufgabe am Whiteboard: ${this.takter.aufgabe.text}${this.takter.aufgabe.loesung ? ` (Lösung: ${this.takter.aufgabe.loesung})` : ''}` : ''}`, nochmal = this.nochmal;
          this.nochmal = '';
          if (!wieder && !this.protokoll.length) this.sag('[App] Die Stunde beginnt jetzt. Begrüß ihn in einem kurzen Satz und fang sofort an.');
          else if (nochmal) this.sag(`[App] Dein letzter Beitrag kam nicht richtig an. Sag ihn noch einmal kurz und mach dann weiter, ohne Begrüßung und ohne es zu erwähnen. ${bisher()}`);
          else if (wieder && faden) return;
          else if (this.leise) this.leitung.kontext(`[App] Die Verbindung wurde erneuert. Er arbeitet gerade, sag nichts, bis er dich braucht. ${bisher()}`);
          else this.sag(`[App] Die Verbindung war kurz weg. Mach nahtlos weiter, ohne neue Begrüßung. ${bisher()}`);
          this.leise = false;
        },
        beiTon: (b, rate) => this.nimmTon(b, rate),
        beiText: (wer, t) => { if (wer === 'lehrer') { if (this.verwirf) return; if (this.rede) { this.rede.zeichen += t.length; this.rede.text = Date.now(); } this.hatText = true; } this.notiere(wer, t); },
        beiUnterbrochen: () => { this.verwirf = false; this.ton.still(); this.setze('hoert'); this.redeEnde(true); },
        beiFertig: weiter => { this.verwirf = false; this.ton.ende(); if (this.rede) this.rede.komplett = true; if (!this.ton.spricht) { this.setze(weiter ? 'denkt' : 'hoert'); this.redeEnde(); } },
        beiWerkzeug: a => this.werkzeug(a),
        beiAbbruch: ids => ids.forEach(id => this.abgebrochen.add(id)),
        beiWeg: () => { this.verwirf = false; this.ton.ende(); this.rede = null; this.setze('verbindet'); },
        beiEnde: f => this.liveAus(f),
      },
    });
    this.leitung.verbinde();
  }
  /** Ein Stück Stimme vom Lehrer */
  nimmTon(b, rate) {
    if (this.verwirf) return;
    this.aktiv = Date.now();
    if (!this.rede) { this.rede = { sek: 0, zeichen: 0, text: Date.now(), seit: Date.now() }; this.takter.lehrerBeginnt(); clearTimeout(this.denkUhr); }
    const R = this.rede;
    R.sek += b.length / 2 / rate;
    // Bekannter Fehler bei Google: Mitten im Satz kommen nur noch Geräusche, die Mitschrift bricht ab. Gesprochen werden mindestens 9 Zeichen pro Sekunde.
    if (this.hatText && R.sek > R.zeichen / 9 + 6 && Date.now() - R.text > 2500) return this.stimmeKaputt();
    this.ton.spiele(b, rate);
  }
  stimmeKaputt() {
    const min = ((Date.now() - (this.leitung?.seit ?? Date.now())) / 60e3).toFixed(1).replace('.', ',');
    protokolliere('Stimme', `${this.leitung?.modell}: Google schickte Geräusche statt Sprache, nach ${min} Min. Verbindung erneuert`);
    this.ton.still(); this.rede = null;
    this.nochmal = 'ja';
    // Beim zweiten Mal lieber das andere Modell, sonst nur eine frische Verbindung
    const anders = ++this.stoerungen % 2 === 0 && /^gemini-live-/.test(this.leitung.modell) && this.naechstesModell();
    if (this.stoerungen > 5) return void (this.leitung.schliesse(), this.liveAus(new KiFehler('Die Stimme von Google ist gerade gestört.')));
    if (anders) { this.leitung.schliesse(); this.mitLive(anders); } else this.leitung.frisch();
  }
  /** Beitrag zu Ende gesprochen (nicht nur fertig übertragen) */
  redeEnde(abgebrochen) {
    const R = this.rede;
    if (!R || !(R.komplett || abgebrochen) || this.ton?.spricht && !abgebrochen) return;
    this.rede = null;
    const l = this.protokoll.at(-1);
    this.takter.lehrerFertig(Date.now(), l?.wer === 'lehrer' ? l.text : '');
  }
  /** Wink an den Lehrer: Darauf antwortet er laut. */
  sag(text) {
    if (this.leitung?.text(text)) { if (this.zustand === 'hoert') this.setze('denkt'); clearTimeout(this.denkUhr); this.denkUhr = setTimeout(() => { if (this.zustand === 'denkt') this.setze('hoert'); }, 9000); return true; }
    return false;
  }
  abgebrochen = new Set();
  /** Live geht nicht (mehr): bei Limit oder Störung ohne Live weitermachen, statt die Stunde abzubrechen. */
  liveAus(f) {
    if (this.vorbei) return;
    this.leitung = null;
    if (/offline|Schlüssel/.test(f.message)) return this.beende(f);
    // Limit voll oder Modell nimmt den Aufbau nicht an: Das andere Modell hat sein eigenes Limit.
    const anders = (f instanceof LimitFehler || f.aufbau) && this.naechstesModell();
    if (anders) return this.mitLive(anders);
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
    if (this.protokoll.length) this.setze('hoert'); else this.frageErsatz(null, '[App] Die Stunde beginnt jetzt. Begrüß ihn in einem kurzen Satz und fang sofort an.');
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
        system: `${anweisung(this.ziel, { live: false })}\n\nANTWORT\nDu hörst seine Aufnahme und antwortest als JSON. Hier gibt es keine Nachfrage zwischendurch: Beende jeden Beitrag mit einer Aufgabe am Whiteboard oder einer Frage zum Stoff. „sprechen“ wird vorgelesen. Unter „tafel“ stehen deine Handgriffe am Whiteboard:\n${werkzeugText()}`,
      });
      if (this.vorbei) return;
      if (a.gehoert) this.notiere('schueler', a.gehoert);
      if (a.sprechen) this.notiere('lehrer', a.sprechen);
      const hand = Array.isArray(a.tafel) ? a.tafel : [];
      this.nachtrag = ''; this.takter.lehrerBeginnt();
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
    // Der Rest seines Satzes ist oft schon unterwegs: Alles bis zum Ende dieses Beitrags wird weggeworfen, sonst redet er mitten im Satz weiter.
    if (this.zustand === 'spricht') { this.stille?.(); this.ton.still(); if (this.rede && !this.rede.komplett) this.verwirf = true; this.setze('hoert'); this.redeEnde(true); return; }
    if (this.art === 'ersatz' && this.zustand === 'hoert') { if (this.redet) this.abschicken(); else this.frageErsatz(null, '[App] Er bittet dich, auf das Whiteboard zu schauen. Prüf, was er geschrieben hat, hilf ihm weiter und führ die Stunde fort.'); }
    else if (this.art === 'live' && this.zustand === 'hoert') this.sendeBild().then(() => this.sag('[App] Er bittet dich, jetzt auf das Whiteboard zu schauen. Prüf, was er geschrieben hat, und hilf ihm weiter.'));
  }

  // ── Hören ───────────────────────────────────────────────
  hoere(bytes, laut) {
    if (this.zustand !== 'spricht') this.h.beiLaut(Math.min(1, laut * 6));
    if (this.art === 'live') {
      if (this.ton.spricht && !this.dazwischen(bytes, laut)) return;
      this.lautSeit = laut > .03 ? (this.lautSeit ?? 0) + 1 : 0;
      if (this.lautSeit >= 4) this.takter.spricht(Date.now());       // ein Klopfen mit dem Stift ist noch kein Wort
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
  /**
   * Während der Lehrer spricht: Kommt Rubens Stimme dazwischen, geht sie raus (dann hört der Lehrer auf). Reste der eigenen Stimme aus dem
   * Lautsprecher und Klopfen vom Stift werden zu Stille, sonst unterbricht der Lehrer sich selbst mitten im Satz. → true = so senden
   */
  dazwischen(bytes, laut) {
    const j = Date.now(), grenze = Math.max(.025, (this.echo ??= .006) * 3.5), V = this.vorTon ??= [];
    if (laut > grenze) this.drueber = (this.drueber ?? 0) + 1; else { this.drueber = Math.max(0, (this.drueber ?? 0) - 1); this.echo = this.echo * .97 + laut * .03; }
    if (j < (this.offenBis ?? 0)) { if (laut > grenze) this.offenBis = j + 1000; return true; }
    V.push(bytes); if (V.length > 7) V.shift();
    if (this.drueber >= 5) { this.offenBis = j + 1000; for (const b of V.splice(0, V.length - 1)) this.leitung?.ton(b); V.length = 0; return true; }      // 0,2 s Sprache am Stück
    this.leitung?.ton(new Uint8Array(bytes.length));
    return false;
  }
  abschicken() { const w = alsWav(this.puffer); this.puffer = []; this.redet = this.ruhig = 0; this.frageErsatz(w); }

  // ── Sehen ───────────────────────────────────────────────
  merkeAenderung() { this.neu = this.schriftPruefen = true; this.geaendert = this.aktiv = Date.now(); }
  /** Andere Seite, anderer Ausschnitt oder der Lehrer hat selbst geschrieben: Dann braucht er wieder den Überblick. */
  merkeAnsicht() { this.neu = this.weit = true; }
  tick() {
    const j = Date.now();
    // Nie, solange der Stift aufliegt: Das Bild kostet kurz Rechenzeit, zwischen zwei Strichen merkt man das nicht.
    if (this.art === 'live' && this.neu && !this.brett.zeichnet && this.zustand !== 'verbindet' && j - this.zuletzt > 1000 && (j - this.geaendert > 700 || j - this.zuletzt > 4000)) this.sendeBild();
    // Stummgeschaltet: ab und zu ein Hauch Stille, sonst legt Google nach zwei Minuten auf.
    if (this.art === 'live' && this.ton?.stumm && j - (this.stillGesendet ?? 0) > 25e3) { this.stillGesendet = j; this.leitung?.ton(new Uint8Array(3200)); }
    this.fuehre(j);
    if (j - this.aktiv > 12 * 60e3) { this.h.melde('12 Minuten war es still, darum ist die Stunde beendet.'); this.beende(); }
    if (j - (this.gesichert ?? 0) > 10e3 && this.protokoll.length) { this.gesichert = j; this.sichere(); }
  }
  /** Der Lehrer führt: Hier entscheidet sich viermal pro Sekunde, ob er einen Wink braucht (js/takt.js). */
  fuehre(j) {
    const T = this.takter, stift = this.brett.zeichnet;
    if (!this.art) return;
    if (this.schriftPruefen && !stift) { this.schriftPruefen = false; this.sammleFrisches(); }
    const n = this.geschrieben.at(-1)?.id;
    if (n && n !== this.letzterStrich) { this.letzterStrich = n; T.schreibt(j); } else if (stift && T.neu) T.schrift = j;
    const still = this.zustand === 'hoert' && !this.ton?.spricht && !this.rede && !stift && !document.hidden;
    if (this.art === 'live') {
      const L = this.leitung, ruhig = still && !T.wartet && !T.liest && j - T.sprach > 2500;
      L?.pruefeWechsel(ruhig);
      if (L?.offen && ruhig && /^gemini-live-/.test(L.modell) && j - L.seit > FRISCH_NACH && liveHeute().rest > 3) { this.leise = true; return L.frisch(); }
    }
    const w = T.entscheide(j, { frei: still && !this.laeuft && (this.art === 'ersatz' || !!this.leitung?.offen), nurSchrift: this.art === 'ersatz' });
    if (!w) return;
    if (w.art === 'lies') return void this.leseSchrift(false).then(r => { T.gelesen(r); if (r?.zeilen?.length && r.zeilen.join() !== this.notiert) { this.notiert = r.zeilen.join(); this.notiere('schueler', `[schreibt] ${r.zeilen.join(' / ').slice(0, 400)}`, true); } }, () => T.gelesen(null));
    if (this.art === 'ersatz') this.frageErsatz(null, w.text);
    else (this.neu ? this.sendeBild() : Promise.resolve()).then(() => this.sag(w.text));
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

  /** Angeschrieben wird erst, wenn der Stift kurz ruht: Sonst säße die Lehrerschrift dort, wo Ruben gerade weiterschreibt. Der Reihe nach, damit nichts durcheinanderkommt. */
  anschreiben(e) {
    const lauf = this.kette.then(async () => {
      for (const ende = Date.now() + 6000; Date.now() < ende && (this.brett.zeichnet || Date.now() - (this.geschrieben.at(-1)?.t ?? 0) < 700);) await new Promise(ok => setTimeout(ok, 120));
      if (this.vorbei) throw new Error('Die Stunde ist vorbei.');
      this.sammleFrisches();
      const l = this.geschrieben.at(-1);
      if (l && l.t > (this.angeschrieben ?? 0)) this.schrift.weiterAuf(l.seite);
      const n = typeof e === 'function' ? e() : this.schrift.schreibe(e);
      this.angeschrieben = Date.now();
      this.letzte.push(n.id);
      this.merkeAnsicht();
      return 'steht am Whiteboard';
    });
    this.kette = lauf.catch(() => {});
    return lauf;
  }

  // ── Werkzeuge ───────────────────────────────────────────
  async tue(name, a) {
    const S = this.schrift, text = String(a.text ?? '').trim(), titel = String(a.titel ?? '').trim(), mitTitel = titel && { titel };
    if (['wische_weg', 'neue_seite'].includes(name)) this.merkeAnsicht();
    if (/^zeige_/.test(name)) await ladeKatex().catch(() => {});
    switch (name) {
      case 'zeige_text': if (!text) throw new Error('Text fehlt'); return this.anschreiben({ art: 'text', text, ...mitTitel, ...(['merke', 'beispiel', 'tipp', 'fehler'].includes(a.kasten) && { kasten: a.kasten }) });
      case 'zeige_formel': if (!a.latex) throw new Error('LaTeX fehlt'); return this.anschreiben({ art: 'formel', latex: a.latex, ...(text && { text }) });
      case 'zeige_tabelle': if (!a.zeilen?.length && !a.kopf?.length) throw new Error('Zeilen fehlen'); return this.anschreiben({ art: 'tabelle', kopf: (a.kopf ?? []).map(String), zeilen: (a.zeilen ?? []).slice(0, 30).map(z => [].concat(z).map(String)), ...mitTitel });
      case 'zeige_code': if (!String(a.code ?? '').trim()) throw new Error('Code fehlt'); return this.anschreiben({ art: 'code', code: String(a.code).slice(0, 4000), sprache: a.sprache ?? '', ...mitTitel });
      case 'zeige_aufgabe': {
        if (!text && !a.latex) throw new Error('Text fehlt');
        this.aufgabe = { text: [text, a.latex].filter(Boolean).join(' '), loesung: String(a.loesung ?? '').trim() };
        this.takter.stellt(this.aufgabe);
        this.nrAufgabe = (this.nrAufgabe ?? 0) + 1;
        return this.anschreiben({ art: 'aufgabe', text, titel: titel || `Aufgabe ${this.nrAufgabe}`, ...(a.latex && { latex: a.latex }), platz: PLATZ[a.platz] ?? PLATZ.mittel });
      }
      case 'zeige_graph': return this.anschreiben({ art: 'graph', funktionen: a.funktionen ?? [], x_min: a.x_min, x_max: a.x_max, y_min: a.y_min, y_max: a.y_max, punkte: a.punkte ?? [], ...mitTitel });
      case 'zeige_skizze': return this.anschreiben({ art: 'skizze', elemente: a.elemente ?? [], ...mitTitel });
      case 'markiere': {
        const box = zahlen(a.box_2d);
        if (box.length !== 4 || !this.karte) throw new Error('box_2d braucht vier Zahlen: oben, links, unten, rechts');
        const { i, feld } = this.stelle(box), id = this.brett.seiten[i].id;
        return this.anschreiben(() => S.markiere(Math.max(0, this.brett.seiten.findIndex(s => s.id === id)), feld, { form: a.art === 'richtig' ? 'haken' : a.art === 'hinweis' ? 'unterstrichen' : 'kreis', farbe: a.art === 'fehler' ? 'fehler' : 'erklaerung', text }));
      }
      case 'wische_weg': await this.kette; if (a.was === 'seite') S.leere(this.brett.seiten[this.brett.aktuelleSeite()].id); else S.entferne([this.letzte.pop()]); return 'weggewischt';
      case 'neue_seite': {
        await this.kette;
        const i = this.brett.aktuelleSeite(), s = this.brett.seiten[i];
        const n = !s.striche.length && !s.lehrer?.length && !s.bild ? s : this.brett.neueSeite({ id: neueId(), papier: s.papier, grund: s.grund, striche: [], lehrer: [] }, i + 1);
        S.weiterAuf(n.id); this.angeschrieben = Date.now();
        return 'leere Seite ist da';
      }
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
    if (this.leitung?.bild(alsBase64(new Uint8Array(await b.arrayBuffer())))) { this.leitung.kontext(`[App] Das letzte Bild zeigt „${quellenName(e, seite)}“ aus dem Ordner, nicht das Whiteboard.`); this.zuletzt = Date.now() + 5000; }
  }
  /** Fragen zu Stellen, die man auch anders lesen könnte */
  zweifel(a) { return (Array.isArray(a.unsicher) ? a.unsicher : []).map(u => String(u?.frage ?? '').trim() || (u?.moeglich?.length > 1 ? `Meinst du ${u.moeglich.slice(0, 2).join(' oder ')}?` : '')).filter(Boolean).slice(0, 3); }
  /** Die Handschrift von einem Lese-Modell Zeichen für Zeichen lesen lassen. Dasselbe wird nie zweimal gelesen, pro Stunde höchstens 40-mal. */
  async leseSchrift(alles) {
    const f = !alles && this.schriftfeld(Date.now() - 4 * 60e3, 800), sicht = this.brett.sichtbar();
    const S = f ? [this.brett.seiten[f.i]] : this.brett.seiten.slice(sicht[0], sicht[1] + 1), k = `${f ? f.feld.map(Math.round) : 'alles'}|${S.map(s => s.striche.map(x => x.id).join()).join('|')}`;
    if (!S.some(s => s.striche.length)) return null;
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
    const richtig = !!L && (passt(Z.at(-1), L) || a.unsicher.some(u => zuletzt(u) && u.moeglich.some(m => passt(m, L))));
    return { zeilen: Z.length ? Z : richtig ? [L] : [], fragen: richtig ? [] : F, frage: richtig ? '' : F[0] ?? '', passt: richtig, loesung: L ?? '', fertig: a.fertig !== false, skizze: a.skizze ?? '' };
  }
  /** Dasselbe als Werkzeug für den Lehrer */
  async liesSchrift(alles) {
    const r = await this.leseSchrift(alles);
    if (!r) return 'Er hat noch nichts geschrieben.';
    if (r.passt) return { da_steht: r.zeilen, loesung_deiner_aufgabe: r.loesung, anweisung: `Das Ergebnis passt zur Lösung. Stimmt auch der Rechenweg, sag kurz „Richtig, ${r.loesung}“, als ganze Zahl oder Term gesprochen. Frag nicht nach, was da steht. Dann geht es gleich weiter.` };
    return { da_steht: r.zeilen.length ? r.zeilen : 'nichts Lesbares', ...(r.loesung && { loesung_deiner_aufgabe: r.loesung }), ...(r.skizze && { skizze: r.skizze }), ...(r.fragen.length ? { unsicher: r.fragen, anweisung: `Frag ihn das jetzt, bevor du weitermachst: ${r.fragen[0]}` } : { hinweis: 'Keine unsichere Stelle, also nicht nachfragen. Nenn Zahlen als ganze Zahl, nicht Ziffer für Ziffer.' }) };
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
  notiere(wer, t, ganz) {
    const l = this.protokoll.at(-1);
    if (l?.wer === wer) l.text += (ganz ? '\n' : '') + t; else this.protokoll.push({ wer, text: t.trimStart() });
    if (wer === 'schueler' && this.art === 'live' && !ganz) { clearTimeout(this.denkUhr); this.denkUhr = setTimeout(() => { if (this.zustand === 'hoert' && !this.ton.spricht) { this.setze('denkt'); this.denkUhr = setTimeout(() => { if (this.zustand === 'denkt') this.setze('hoert'); }, 9000); } }, 700); }
  }
  verlaufText(max) { const t = this.protokoll.map(p => `${p.wer === 'lehrer' ? 'Lehrer' : 'Schüler'}: ${p.text.trim()}`).join('\n'); return t.length > max ? '… ' + t.slice(-max) : t; }
  /** Gleich wieder abgebrochen: Dann wird nichts gespeichert. */
  get kurz() { return (this.dauer ?? Date.now() - this.start) < MINDESTENS; }
  get lohnt() { return !this.kurz && this.protokoll.filter(p => p.wer === 'schueler' && p.text.trim().length > 3).length >= 2; }
  satz() { return { id: this.id, ziel: this.ziel, zeit: new Date(this.start).toISOString(), dauer: Math.round((this.dauer ?? Date.now() - this.start) / 1000), text: this.verlaufText(40000) }; }
  sichere() { if (this.lohnt) sitzungen.setze(this.id, this.satz()).catch(() => {}); }

  async haltWach() { try { this.wach = await navigator.wakeLock?.request('screen'); } catch { /* geht nicht überall */ } }
  stumm(an) { if (!this.ton) return; this.ton.stumm = an; if (an) this.leitung?.pause(); this.h.beiZustand(this.zustand); }
  beende(fehler) {
    if (this.vorbei) return;
    this.vorbei = true;
    this.dauer = Date.now() - this.start;
    clearInterval(this.takt); clearTimeout(this.denkUhr);
    this.laeuft?.abort();
    this.leitung?.schliesse();
    this.stille?.();
    this.ton?.zu();
    this.schrift.erledigt();
    this.wach?.release?.().catch(() => {});
    this.sichere();
    this.h.beiEnde(fehler);
  }
}
