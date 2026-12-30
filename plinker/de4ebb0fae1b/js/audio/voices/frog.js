// Frog croak — sample-backed (assets/samples/frog.mp3). The old gated-sawtooth
// "rrr-ribbit" recipe survives as the fallback when the sample isn't cached.
import { lerp, clamp } from './primitives.js';
import { sampleVoice } from './sampled.js';

function synthCroak(ctx, dest, time, p = {}, vel = 1) {
  const pitch = lerp(0.7, 1.4, clamp(p.pitch ?? 0.5, 0, 1));
  const croaks = 4;
  const base = 120 * pitch;

  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.value = 700 * pitch; lp.Q.value = 5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);

  const pulse = 0.06;
  let t = time;
  for (let i = 0; i < croaks; i++) {
    o.frequency.setValueAtTime(base * (1 + i * 0.05), t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5 * vel, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.02, t + pulse);
    t += pulse + 0.018;
  }
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);

  o.connect(lp).connect(g).connect(dest);
  o.start(time);
  o.stop(t + 0.06);
}

export const frog = sampleVoice({
  name: 'Frog', color: '#4caf50', emoji: '🐸', sample: 'frog',
  fallback: synthCroak,
});
