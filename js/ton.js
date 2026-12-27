// Mikrofon und Lautsprecher für das Gespräch. Aufgenommenes wird nur weitergereicht, nie gespeichert.
import { protokolliere } from './protokoll.js';
export class TonFehler extends Error {}

const WERK = () => new URL('ton-werk.js', import.meta.url);
/** Bytes aus dem Netz → 16-Bit-Werte. Endet ein Stück mitten in einem Wert, kommt das halbe Byte ins nächste: Sonst wäre ab da alles nur noch Rauschen. */
export function zusammensetzer() {
  let rest = -1;
  return {
    nimm(bytes) {
      let b = bytes;
      if (rest >= 0) { b = new Uint8Array(bytes.length + 1); b[0] = rest; b.set(bytes, 1); rest = -1; }
      const n = b.length >> 1;
      if (b.length % 2) rest = b[b.length - 1];
      const aus = new Int16Array(n), v = new DataView(b.buffer, b.byteOffset, b.byteLength);
      for (let i = 0; i < n; i++) aus[i] = v.getInt16(i * 2, true);
      return aus;
    },
    leer() { rest = -1; },
  };
}

/** Muss direkt im Antippen aufgerufen werden, sonst bleibt der Ton auf iPhone und iPad stumm. */
export async function oeffneTon({ beiTon, beiLaut, beiStimme }) {
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* älteres iOS */ }
  const Ctx = window.AudioContext ?? window.webkitAudioContext, neuCtx = () => new Ctx({ latencyHint: 'interactive' });
  const holeStrom = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  let ctx = neuCtx(), strom, mikro, stimme, stumm = false, spricht = false, zu = false, luecken = 0, baut = null, uhr = 0;
  const wach = ctx.resume();
  if (!navigator.mediaDevices?.getUserMedia) { ctx.close(); throw new TonFehler('Dieser Browser kann das Mikrofon nicht benutzen.'); }
  try { strom = await holeStrom(); } catch (e) {
    ctx.close();
    throw new TonFehler(e.name === 'NotAllowedError' ? 'Das Mikrofon ist gesperrt. Erlaub es in den iPad-Einstellungen unter Apps › Safari › Mikrofon und starte die App neu.' : e.name === 'NotFoundError' ? 'Kein Mikrofon gefunden.' : 'Das Mikrofon lässt sich gerade nicht benutzen. Läuft noch ein Anruf?');
  }
  const satz = zusammensetzer(), setzeSpricht = an => { if (spricht !== an) { spricht = an; beiStimme?.(an); } };
  async function verdrahte() {
    await ctx.audioWorklet.addModule(WERK());
    const quelle = ctx.createMediaStreamSource(strom);
    mikro = new AudioWorkletNode(ctx, 'mikro', { numberOfOutputs: 0 });
    stimme = new AudioWorkletNode(ctx, 'stimme', { numberOfInputs: 0, outputChannelCount: [1] });
    quelle.connect(mikro);
    stimme.connect(ctx.destination);
    mikro.port.onmessage = e => { if (!stumm) beiTon(new Uint8Array(e.data.ton), e.data.laut); };
    stimme.port.onmessage = e => { if ('an' in e.data) setzeSpricht(e.data.an); else if (e.data.luecke) luecken++; else beiLaut?.(e.data.laut); };
    ctx.onstatechange = () => { if (!zu && ctx.state !== 'running') planeNeu(1200); };
  }
  try {
    // Nach dem Erlauben des Mikrofons darf der Ton auch ohne neues Antippen laufen.
    await Promise.race([wach, ctx.resume(), new Promise(ok => setTimeout(ok, 1200))]);
    await verdrahte();
  } catch { strom.getTracks().forEach(t => t.stop()); ctx.close(); throw new TonFehler('Der Ton ließ sich nicht starten. Lade die App neu.'); }

  // Kopfhörer rein oder raus, Anruf, Sperren: iOS ändert dabei Abtastrate oder hält den Ton an. Danach klingt der alte Tonweg verzerrt oder bleibt stumm.
  // Deshalb wird er in diesen Fällen ganz neu aufgebaut, statt ihn nur zu wecken.
  function planeNeu(ms, immer = false) { clearTimeout(uhr); uhr = setTimeout(() => baueNeu(immer), ms); }
  async function baueNeu(immer) {
    if (zu || baut || document.hidden) return;
    const tot = strom.getAudioTracks()[0]?.readyState !== 'live';
    if (!immer && !tot) { await Promise.race([ctx.resume().catch(() => {}), new Promise(ok => setTimeout(ok, 800))]); if (ctx.state === 'running' || zu) return; }
    baut = (async () => {
      const alt = ctx;
      alt.onstatechange = null; mikro.port.onmessage = stimme.port.onmessage = null;
      setzeSpricht(false);
      try {
        if (tot) { strom.getTracks().forEach(t => t.stop()); strom = await holeStrom(); strom.getAudioTracks().forEach(t => { t.enabled = !stumm; }); }
        alt.close().catch(() => {});
        ctx = neuCtx(); ctx.resume().catch(() => {});
        await verdrahte();
        protokolliere('Ton', `Tonweg neu aufgebaut (${tot ? 'Mikrofon war weg' : immer ? 'anderes Gerät' : 'war angehalten'}, ${Math.round(ctx.sampleRate / 100) / 10} kHz)`);
      } catch (e) { protokolliere('Ton', `Tonweg ließ sich nicht neu aufbauen (${e.name})`); }
    })();
    await baut; baut = null;
    if (zu) { ctx.close().catch(() => {}); strom.getTracks().forEach(t => t.stop()); }
  }
  const wecke = () => { if (!document.hidden && !zu && (ctx.state !== 'running' || strom.getAudioTracks()[0]?.readyState !== 'live')) { ctx.resume().catch(() => {}); planeNeu(700); } };
  // Safari meldet „Geräte geändert“ auch, wenn nur das Mikrofon erlaubt wurde. Neu gebaut wird nur bei einer wirklich anderen Liste.
  const liste = async () => (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind.startsWith('audio')).map(d => d.kind + d.deviceId).sort().join();
  let da = await liste();
  const geraete = async () => { const n = await liste(); if (n !== da) { da = n; planeNeu(600, true); } };
  document.addEventListener('visibilitychange', wecke);
  document.addEventListener('pointerdown', wecke);
  navigator.mediaDevices.addEventListener?.('devicechange', geraete);
  return {
    spiele(bytes, rate = 24000) { const w = satz.nimm(bytes); if (w.length) stimme.port.postMessage({ ton: w, rate }, [w.buffer]); },
    /** Der Beitrag ist vollständig angekommen */
    ende() { satz.leer(); stimme.port.postMessage({ ende: true }); },
    still() { satz.leer(); stimme.port.postMessage('still'); },
    get stumm() { return stumm; }, set stumm(an) { stumm = an; strom.getAudioTracks().forEach(t => { t.enabled = !an; }); },
    get spricht() { return spricht; }, get luecken() { return luecken; }, get rate() { return ctx.sampleRate; },
    zu() {
      zu = true; clearTimeout(uhr);
      document.removeEventListener('visibilitychange', wecke); document.removeEventListener('pointerdown', wecke); navigator.mediaDevices.removeEventListener?.('devicechange', geraete);
      ctx.onstatechange = null;
      strom.getTracks().forEach(t => t.stop());
      ctx.close().catch(() => {});
      try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* egal */ }
    },
  };
}
/** Rohe 16-kHz-Aufnahme als WAV-Datei (für die Anfrage ohne Live). */
export function alsWav(teile) {
  const n = teile.reduce((s, t) => s + t.length, 0), k = new DataView(new ArrayBuffer(44)), t = (o, s) => [...s].forEach((z, i) => k.setUint8(o + i, z.charCodeAt(0)));
  t(0, 'RIFF'); k.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); k.setUint32(16, 16, true); k.setUint16(20, 1, true); k.setUint16(22, 1, true);
  k.setUint32(24, 16000, true); k.setUint32(28, 32000, true); k.setUint16(32, 2, true); k.setUint16(34, 16, true); t(36, 'data'); k.setUint32(40, n, true);
  return new Blob([k, ...teile], { type: 'audio/wav' });
}
