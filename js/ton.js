// Mikrofon und Lautsprecher für das Gespräch. Aufgenommenes wird nur weitergereicht, nie gespeichert.
export class TonFehler extends Error {}

/** Muss direkt im Antippen aufgerufen werden, sonst bleibt der Ton auf iPhone und iPad stumm. */
export async function oeffneTon({ beiTon, beiLaut, beiStimme }) {
  try { if (navigator.audioSession) navigator.audioSession.type = 'play-and-record'; } catch { /* älteres iOS */ }
  const ctx = new (window.AudioContext ?? window.webkitAudioContext)({ latencyHint: 'interactive' });
  const wach = ctx.resume();
  if (!navigator.mediaDevices?.getUserMedia) { ctx.close(); throw new TonFehler('Dieser Browser kann das Mikrofon nicht benutzen.'); }
  let strom;
  try {
    strom = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  } catch (e) {
    ctx.close();
    throw new TonFehler(e.name === 'NotAllowedError' ? 'Das Mikrofon ist gesperrt. Erlaub es in den iPad-Einstellungen unter Apps › Safari › Mikrofon und starte die App neu.' : e.name === 'NotFoundError' ? 'Kein Mikrofon gefunden.' : 'Das Mikrofon lässt sich gerade nicht benutzen. Läuft noch ein Anruf?');
  }
  try {
    // Nach dem Erlauben des Mikrofons darf der Ton auch ohne neues Antippen laufen.
    await Promise.race([wach, ctx.resume(), new Promise(ok => setTimeout(ok, 1200))]);
    await ctx.audioWorklet.addModule(new URL('ton-werk.js', import.meta.url));
  } catch { strom.getTracks().forEach(t => t.stop()); ctx.close(); throw new TonFehler('Der Ton ließ sich nicht starten. Lade die App neu.'); }
  const quelle = ctx.createMediaStreamSource(strom), mikro = new AudioWorkletNode(ctx, 'mikro', { numberOfOutputs: 0 }), stimme = new AudioWorkletNode(ctx, 'stimme', { numberOfInputs: 0, outputChannelCount: [1] });
  quelle.connect(mikro);
  stimme.connect(ctx.destination);
  let stumm = false, spricht = false;
  mikro.port.onmessage = e => { if (!stumm) beiTon(new Uint8Array(e.data.ton), e.data.laut); };
  stimme.port.onmessage = e => { if ('an' in e.data) { spricht = e.data.an; beiStimme?.(spricht); } else beiLaut?.(e.data.laut); };
  // Nach einem Anruf oder Sperren hält iOS den Ton an.
  const wecke = () => { if (!document.hidden && ctx.state !== 'running' && ctx.state !== 'closed') ctx.resume().catch(() => {}); };
  document.addEventListener('visibilitychange', wecke);
  document.addEventListener('pointerdown', wecke);
  return {
    spiele(bytes) { stimme.port.postMessage(new Int16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength >> 1).slice()); },
    still() { stimme.port.postMessage('still'); },
    get stumm() { return stumm; }, set stumm(an) { stumm = an; strom.getAudioTracks().forEach(t => { t.enabled = !an; }); },
    get spricht() { return spricht; },
    zu() {
      document.removeEventListener('visibilitychange', wecke); document.removeEventListener('pointerdown', wecke);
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
