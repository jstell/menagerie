// Shared synthesis helpers used by voices.

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

// Mulberry32 seeded RNG — lets humanize/exports be reproducible.
export function makeRng(seed = 1) {
  let s = seed >>> 0;
  return function () {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A cached buffer of white noise we can spawn cheap sources from.
let _noise = null;
export function noiseSource(ctx) {
  if (!_noise || _noise.sampleRate !== ctx.sampleRate) {
    const len = ctx.sampleRate * 1.0;
    _noise = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = _noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = _noise;
  src.loop = true;
  return src;
}

// Fast amplitude "ping" envelope: near-instant attack, exponential decay.
export function ping(gainNode, time, peak, decay) {
  const g = gainNode.gain;
  g.cancelScheduledValues(time);
  g.setValueAtTime(0.0001, time);
  g.exponentialRampToValueAtTime(Math.max(0.0002, peak), time + 0.002);
  g.exponentialRampToValueAtTime(0.0001, time + decay);
}

// Metallic ring via ADDITIVE decaying sine partials. We deliberately avoid
// noise-excited high-Q bandpass resonators: their feedback rings into denormal
// floats, which makes both live playback and offline export pathologically slow
// on many CPUs. Summed decaying sines are bounded, cheap, and give a cleaner,
// more controllable bell/metal timbre. `q` (unused) is kept for call-site compat.
export function pluckResonator(ctx, dest, time, { freqs, decay, peak }) {
  freqs.forEach((f, i) => {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = f;
    const g = ctx.createGain();
    const d = Math.max(0.03, decay * (1 - i * 0.12)); // upper partials fade first
    const pk = Math.max(0.0003, peak * (1 - i * 0.16));
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(pk, time + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, time + d);
    osc.connect(g).connect(dest);
    osc.start(time);
    osc.stop(time + d + 0.02);
  });
}
