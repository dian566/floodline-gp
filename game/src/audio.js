// Sound, synthesised with WebAudio and nothing else: an engine whose pitch follows
// the player's speed, a splash when a car hits the flood, a beep for each countdown
// light and a short fanfare at the finish. No audio files, no network, and silent
// until the player first interacts (browsers insist on that).
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let master = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineGain);
      engineGain.connect(master);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function unlock() {
    if (ensure() && ctx.state === 'suspended') ctx.resume();
  }

  /** Called every frame with the player's speed: the engine note follows it. */
  function engine(speed, boosting) {
    if (!ctx || !engineOsc) return;
    const target = 52 + Math.abs(speed) * 0.42 + (boosting ? 40 : 0);
    engineOsc.frequency.setTargetAtTime(target, ctx.currentTime, 0.08);
    engineGain.gain.setTargetAtTime(Math.abs(speed) > 12 ? 0.05 : 0, ctx.currentTime, 0.1);
  }

  function beep(freq, seconds, when = 0) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.22, ctx.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + seconds + 0.02);
  }

  function splash() {
    if (!ensure()) return;
    const length = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = 0.5;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start();
  }

  function fanfare() {
    beep(523, 0.16, 0);
    beep(659, 0.16, 0.16);
    beep(784, 0.32, 0.32);
  }

  return { unlock, engine, beep, splash, fanfare };
}
