// Synthesised WebAudio: a puttering engine whose pitch follows the throttle,
// plus soft chimes for rings and deliveries. Starts on the first user gesture.

export function makeAudio() {
  let ctx = null, engine = null, engineGain = null, muted = false;

  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = "sawtooth";
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass"; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    return true;
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    get muted() { return muted; },
    engine(throttle, flying) {
      if (!ctx || muted) return;
      engine.frequency.setTargetAtTime(52 + throttle * 88, ctx.currentTime, 0.08);
      engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.03 : 0, ctx.currentTime, 0.12);
    },
    chime(kind = "ring") {
      if (!ensure() || muted) return;
      const notes = kind === "win" ? [523, 659, 784, 1046] : kind === "bad" ? [196, 147] : [784, 1175];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.type = "sine"; osc.frequency.value = freq;
        const t = ctx.currentTime + i * 0.09;
        gain.gain.setValueAtTime(0.12, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t); osc.stop(t + 0.5);
      });
    },
  };
}
