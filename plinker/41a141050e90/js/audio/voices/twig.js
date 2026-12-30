// Twig snap — sample-backed (assets/samples/twig.mp3), a real woody crack.
// The bandpass-noise recipe remains as the fallback when the sample isn't
// cached.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';
import { sampleVoice } from './sampled.js';

function synthSnap(ctx, dest, time, p = {}, vel = 1) {
  const tone = clamp(p.tone ?? 0.5, 0, 1);
  const n = noiseSource(ctx);
  const g = ctx.createGain();
  ping(g, time, 0.95 * vel, 0.03);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = lerp(900, 2200, tone);
  bp.Q.value = 1.2;
  n.connect(bp).connect(g).connect(dest);
  n.start(time);
  n.stop(time + 0.06);

  pluckResonator(ctx, dest, time, {
    freqs: [1500 * lerp(0.8, 1.3, tone), 3000 * lerp(0.8, 1.3, tone)],
    q: 10, decay: 0.05, peak: 0.15 * vel,
  });
}

export const twig = sampleVoice({
  name: 'Twig snap', color: '#b9a06a', emoji: '🌿', sample: 'twig',
  gain: 2.6, // the generated crack is a quiet recording
  fallback: synthSnap,
});
