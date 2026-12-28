// Mikrofon und Lautsprecher für das Gespräch. Aufgenommenes wird nur weitergereicht, nie gespeichert.
import { protokolliere } from './protokoll.js';
import { bitteUm, TonFehler } from './erlaubnis.js';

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

const AUFNAHME = { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
const neuCtx = () => new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' });
/**
 * Mikrofon fragen und Ton wecken. Muss ohne await davor direkt im Antippen laufen: Sonst bleibt der Ton auf iPhone und iPad stumm,
 * und nach einem „Nicht erlauben“ fragt iOS nie wieder. Das Ergebnis geht an oeffneTon, ungebraucht an verwirfTon.
 */
export function bereiteTon() {
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* älteres iOS */ }
  const ctx = neuCtx(), wach = ctx.resume().catch(() => {}), strom = bitteUm(AUFNAHME);
  strom.catch(() => {});
  return { ctx, wach, strom };
}
const ruhe = () => { try { if (navigator.audioSession) navigator.audioSession.type = 'auto'; } catch { /* egal */ } };
export function verwirfTon(v) { v?.strom.then(s => s.getTracks().forEach(t => t.stop()), () => {}); v?.ctx.close().catch(() => {}); ruhe(); }
const hoechstens = (p, ms) => Promise.race([p, new Promise((_, nein) => setTimeout(() => nein(new Error('Zeitlimit')), ms))]);

/** vorab: aus bereiteTon(). beiMikroWeg(): Das Mikrofon ist mitten in der Stunde weg und kommt nicht von selbst wieder. */
export async function oeffneTon({ beiTon, beiLaut, beiStimme, beiMikroWeg, vorab = bereiteTon() }) {
  let { ctx } = vorab, strom, mikro, stimme, stumm = false, spricht = false, zu = false, luecken = 0, baut = null, uhr = 0, verloren = false;
  const { wach } = vorab, holeStrom = () => bitteUm(AUFNAHME);
  try { strom = await vorab.strom; } catch (e) { ctx.close().catch(() => {}); ruhe(); throw e; }
  const satz = zusammensetzer(), setzeSpricht = an => { if (spricht !== an) { spricht = an; beiStimme?.(an); } };
  async function verdrahte() {
    await hoechstens(ctx.audioWorklet.addModule(WERK()), 8000);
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
  } catch { strom.getTracks().forEach(t => t.stop()); ctx.close().catch(() => {}); ruhe(); throw new TonFehler('Der Ton ließ sich nicht starten. Schließ die App ganz und öffne sie neu.'); }

  // Kopfhörer rein oder raus, Anruf, Sperren: iOS ändert dabei Abtastrate oder hält den Ton an. Danach klingt der alte Tonweg verzerrt oder bleibt stumm.
  // Deshalb wird er in diesen Fällen ganz neu aufgebaut, statt ihn nur zu wecken.
  function planeNeu(ms, immer = false) { clearTimeout(uhr); uhr = setTimeout(() => baueNeu(immer), ms); }
  async function baueNeu(immer, neuerStrom) {
    if (zu || baut || document.hidden) return void neuerStrom?.then(s => s.getTracks().forEach(t => t.stop()), () => {});
    const tot = !!neuerStrom || strom.getAudioTracks()[0]?.readyState !== 'live';
    if (tot && verloren && !neuerStrom) return;       // schon gefragt und abgelehnt: nicht bei jedem Stiftstrich wieder fragen
    if (!immer && !tot) { await Promise.race([ctx.resume().catch(() => {}), new Promise(ok => setTimeout(ok, 800))]); if (ctx.state === 'running' || zu) return; }
    baut = (async () => {
      try {
        // Erst das Mikrofon, dann abbauen: Wird es nicht erlaubt, spricht der Lehrer wenigstens weiter
        if (tot) { const s = await (neuerStrom ?? holeStrom()); strom.getTracks().forEach(t => t.stop()); strom = s; verloren = false; strom.getAudioTracks().forEach(t => { t.enabled = !stumm; }); }
        const alt = ctx;
        alt.onstatechange = null; mikro.port.onmessage = stimme.port.onmessage = null;
        setzeSpricht(false);
        alt.close().catch(() => {});
        ctx = neuCtx(); ctx.resume().catch(() => {});
        await verdrahte();
        protokolliere('Ton', `Tonweg neu aufgebaut (${tot ? 'Mikrofon war weg' : immer ? 'anderes Gerät' : 'war angehalten'}, ${Math.round(ctx.sampleRate / 100) / 10} kHz)`);
      } catch (e) { protokolliere('Ton', `Tonweg ließ sich nicht neu aufbauen (${e.art ?? e.name})`); if (!zu && tot) { verloren = true; beiMikroWeg?.(e, !!neuerStrom); } }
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
    /** Mikrofon noch einmal erlauben lassen, direkt im Antippen */
    fragNeu() { baueNeu(true, bitteUm(AUFNAHME)); },
    zu() {
      zu = true; clearTimeout(uhr);
      document.removeEventListener('visibilitychange', wecke); document.removeEventListener('pointerdown', wecke); navigator.mediaDevices.removeEventListener?.('devicechange', geraete);
      ctx.onstatechange = null;
      strom.getTracks().forEach(t => t.stop());
      ctx.close().catch(() => {});
      ruhe();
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
