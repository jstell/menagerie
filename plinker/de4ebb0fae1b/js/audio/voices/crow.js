// Crow caw — sample-backed (assets/samples/crow.mp3). The raspy-sawtooth
// contour remains as the fallback when the sample isn't cached.
import { lerp, clamp, noiseSource } from './primitives.js';
import { sampleVoice } from './sampled.js';

function synthCaw(ctx, dest, time, p = {}, vel = 1) {
  const base = lerp(300, 520, clamp(p.pitch ?? 0.5, 0, 1));
  const rasp = 0.6;
  const dur = 0.22;

  const o = ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(base * 1.15, time);
  o.frequency.exponentialRampToValueAtTime(base * 0.8, time + dur);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = base * 2.6; // nasal formant
  bp.Q.value = lerp(1.5, 4, rasp);

  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(0.5 * vel, time + 0.03);
  g.gain.setValueAtTime(0.5 * vel, time + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  o.connect(bp).connect(g).connect(dest);
  o.start(time);
  o.stop(time + dur + 0.02);

  const n = noiseSource(ctx);
  const nbp = ctx.createBiquadFilter();
  nbp.type = 'bandpass';
  nbp.frequency.value = base * 3.2;
  nbp.Q.value = 1;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.0001, time);
  ng.gain.exponentialRampToValueAtTime(0.14 * rasp * vel, time + 0.03);
  ng.gain.exponentialRampToValueAtTime(0.0001, time + dur);
  n.connect(nbp).connect(ng).connect(dest);
  n.start(time);
  n.stop(time + dur + 0.02);
}

export const crow = sampleVoice({
  name: 'Crow', color: '#454e5e', emoji: '🐦‍⬛', sample: 'crow', gain: 0.56, offset: 0.079,
  fallback: synthCaw,
});
