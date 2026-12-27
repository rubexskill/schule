// Läuft im Ton-Thread (AudioWorklet): Mikrofon → 16 kHz, Lehrerstimme 24 kHz → Lautsprecher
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
      this.ort -= f;
      const v = Math.max(-1, Math.min(1, this.summe / this.zahl));
      this.summe = 0; this.zahl = 0;
      this.laut += v * v;
      this.teil[this.n++] = v < 0 ? v * 32768 : v * 32767;
      if (this.n === 640) { this.port.postMessage({ ton: this.teil.buffer, laut: Math.sqrt(this.laut / 640) }, [this.teil.buffer]); this.teil = new Int16Array(640); this.n = 0; this.laut = 0; }
    }
    return true;
  }
}
class Stimme extends AudioWorkletProcessor {
  constructor() {
    super();
    this.liste = []; this.ort = 0; this.spielt = false; this.warte = 0; this.takt = 0; this.laut = 0; this.vor = 0;
    this.port.onmessage = e => { if (e.data === 'still') { this.liste = []; this.ort = 0; this.vor = 0; } else this.liste.push(e.data); };
  }
  process(_, aus) {
    const a = aus[0][0], f = 24000 / sampleRate;
    // Vor dem ersten Wort kurz sammeln (80 ms), damit es bei ruckelndem Netz nicht stottert
    if (!this.spielt && this.liste.length) { const da = this.liste.reduce((n, l) => n + l.length, 0); if (da >= 1920 || ++this.warte > 40) { this.spielt = true; this.warte = 0; this.port.postMessage({ an: true }); } }
    for (let i = 0; i < a.length; i++) {
      let v = 0;
      if (this.spielt && this.liste.length) {
        const l = this.liste[0], j = Math.floor(this.ort), n = j + 1 < l.length ? l[j + 1] : this.liste[1]?.[0] ?? 0, t = this.ort - j;
        v = (l[j] * (1 - t) + n * t) / 32768;
        this.ort += f;
        while (this.liste.length && this.ort >= this.liste[0].length) { this.ort -= this.liste[0].length; this.liste.shift(); }
      } else v = this.vor * .9;         // weich ausklingen statt knacken
      this.vor = v; a[i] = v; this.laut += v * v;
    }
    if (this.spielt && !this.liste.length) { if (++this.warte > 60) { this.spielt = false; this.warte = 0; this.ort = 0; this.port.postMessage({ an: false }); } } else if (this.spielt) this.warte = 0;
    if (++this.takt >= 16) { this.port.postMessage({ laut: Math.sqrt(this.laut / (16 * a.length)) }); this.takt = 0; this.laut = 0; }
    return true;
  }
}
registerProcessor('mikro', Mikro);
registerProcessor('stimme', Stimme);
