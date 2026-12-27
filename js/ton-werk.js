// Läuft im Ton-Thread (AudioWorklet): Mikrofon → 16 kHz, Lehrerstimme (meist 24 kHz) → Lautsprecher
class Mikro extends AudioWorkletProcessor {
  constructor() { super(); this.teil = new Int16Array(640); this.n = 0; this.ort = 0; this.summe = 0; this.zahl = 0; this.laut = 0; }
  process(ein) {
    const k = ein[0]?.[0];
    if (!k) return true;
    const f = sampleRate / 16000;
    for (let i = 0; i < k.length; i++) {
      // Mitteln über die zusammengefassten Werte verhindert Zischen durch zu hohe Töne
      this.summe += k[i]; this.zahl++; this.ort++;
      if (this.ort < f) continue;
      const v = Math.max(-1, Math.min(1, this.summe / this.zahl));
      this.summe = 0; this.zahl = 0;
      // Mit Bluetooth liefert iOS manchmal nur 8 kHz: Dann steht derselbe Wert für zwei
      while (this.ort >= f) {
        this.ort -= f;
        this.laut += v * v;
        this.teil[this.n++] = v < 0 ? v * 32768 : v * 32767;
        if (this.n === 640) { this.port.postMessage({ ton: this.teil.buffer, laut: Math.sqrt(this.laut / 640) }, [this.teil.buffer]); this.teil = new Int16Array(640); this.n = 0; this.laut = 0; }
      }
    }
    return true;
  }
}

const START = .12, HOECHSTENS = .7;       // Sekunden, die vor dem ersten Wort gesammelt werden, und wie viel es bei schlechtem Netz höchstens werden
/**
 * Spielt die Stimme ohne Lücken und ohne Knacken. Nachrichten:
 *   { ton: Int16Array, rate }  das nächste Stück
 *   { ende: true }             der Beitrag ist vollständig: Rest gleich abspielen, auf nichts mehr warten
 *   'still'                    sofort aufhören
 * Kommt der Ton nicht schnell genug, wird einmal ausgeblendet und neu gesammelt, statt jedes Stückchen einzeln abzuspielen (das klang zerhackt).
 */
class Stimme extends AudioWorkletProcessor {
  constructor() {
    super();
    this.liste = []; this.da = 0; this.ort = 0; this.rate = 24000;
    this.lage = 'leer';                   // leer → sammelt → spielt
    this.ziel = START; this.seit = 0; this.ende = true; this.an = false;
    this.bruch = 1; this.w = [0, 0, 0, 0]; this.pegel = 0; this.takt = 0; this.laut = 0;
    this.port.onmessage = e => {
      const m = e.data;
      if (m === 'still') { this.liste = []; this.da = this.ort = 0; this.ende = true; if (this.lage === 'sammelt') this.lage = 'leer'; }
      else if (m.ende) this.ende = true;
      else if (m.ton?.length) { if (this.ende && this.lage === 'leer') this.ziel = Math.max(START, this.ziel * .8); this.ende = false; this.rate = m.rate || 24000; this.liste.push(m.ton); this.da += m.ton.length; }
    };
  }
  hole() {
    if (!this.da) return null;
    const l = this.liste[0], v = l[this.ort++] / 32768;
    this.da--;
    if (this.ort >= l.length) { this.liste.shift(); this.ort = 0; }
    return v;
  }
  process(_, aus) {
    const a = aus[0][0], f = this.rate / sampleRate, block = a.length / sampleRate, w = this.w;
    this.seit += block;
    if (this.lage === 'leer' && this.da) { this.lage = 'sammelt'; this.seit = 0; }
    if (this.lage === 'sammelt' && this.da && (this.ende || this.da >= this.ziel * this.rate || this.seit > this.ziel * 2.5)) {
      this.lage = 'spielt';
      if (!this.an) { this.an = true; this.port.postMessage({ an: true }); }
    }
    const spielt = this.lage === 'spielt', sanft = 1 / (.006 * sampleRate);      // 6 ms ein- und ausblenden
    let leer = false;
    for (let i = 0; i < a.length; i++) {
      if (spielt && !leer) {
        this.bruch += f;
        while (this.bruch >= 1) { const n = this.hole(); if (n === null) { leer = true; this.bruch = 1; break; } this.bruch -= 1; w[0] = w[1]; w[1] = w[2]; w[2] = w[3]; w[3] = n; }
      }
      // Kurve durch vier Werte (Hermite): klingt sauberer als gerade Linien dazwischen
      const t = this.bruch >= 1 ? 1 : this.bruch, [p, q, r, s] = w, c1 = (r - p) / 2, c2 = p - 2.5 * q + 2 * r - .5 * s, c3 = (s - p) / 2 + 1.5 * (q - r);
      this.pegel = spielt && !leer ? Math.min(1, this.pegel + sanft) : Math.max(0, this.pegel - sanft);
      const v = (((c3 * t + c2) * t + c1) * t + q) * this.pegel;
      a[i] = v > 1 ? 1 : v < -1 ? -1 : v;
      this.laut += v * v;
    }
    if (leer) {
      this.lage = 'leer'; this.seit = 0;
      if (!this.ende) { this.ziel = Math.min(HOECHSTENS, this.ziel * 1.7); this.port.postMessage({ luecke: true }); }
    }
    // Erst „fertig“ melden, wenn wirklich nichts mehr kommt
    if (this.an && this.lage === 'leer' && !this.da && this.seit > (this.ende ? .12 : 1.5)) { this.an = false; w.fill(0); this.port.postMessage({ an: false }); }
    if (++this.takt >= 16) { if (this.an) this.port.postMessage({ laut: Math.sqrt(this.laut / (16 * a.length)) }); this.takt = 0; this.laut = 0; }
    return true;
  }
}
registerProcessor('mikro', Mikro);
registerProcessor('stimme', Stimme);
