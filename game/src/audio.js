// Synthesized sound only — no files, no network. A small Web Audio engine:
// a sawtooth hum whose pitch follows the player's speed, a noise hiss while
// drifting, short beeps for the start lights and a rising arpeggio at the
// finish. Created lazily on the first user gesture, as browsers require.

export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let skidGain = null;

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    engineOsc = ctx.createOscillator();
    engineOsc.type = 'sawtooth';
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 420;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;
    skidGain = ctx.createGain();
    skidGain.gain.value = 0;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 900;
    noise.connect(skidFilter).connect(skidGain).connect(ctx.destination);
    noise.start();
    return true;
  }

  function beep(freq, dur, type = 'square', vol = 0.12, when = 0) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, ctx.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur);
  }

  return {
    unlock() { ensure(); },
    /** Called every frame with the player's state; cheap when silent. */
    update(speedRatio, drifting, racing) {
      if (!ctx) return;
      const target = racing ? 0.028 + speedRatio * 0.05 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(58 + speedRatio * 165, ctx.currentTime, 0.06);
      skidGain.gain.setTargetAtTime(drifting && racing ? 0.05 : 0, ctx.currentTime, 0.05);
    },
    countBeep(final) { beep(final ? 880 : 440, final ? 0.34 : 0.16); },
    lapJingle() { beep(660, 0.1, 'square', 0.09); beep(990, 0.14, 'square', 0.09, 0.09); },
    finishJingle() {
      beep(523, 0.13, 'square', 0.1);
      beep(659, 0.13, 'square', 0.1, 0.12);
      beep(784, 0.13, 'square', 0.1, 0.24);
      beep(1046, 0.3, 'square', 0.11, 0.36);
    },
  };
}
