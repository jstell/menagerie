// Wood plank dropped flat: a broad woody slap with low board resonance and
// one small rebound. The low tom of the workshop.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

function slap(ctx, dest, time, size, amp) {
  const n = noiseSource(ctx);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = lerp(2400, 1100, size);
  const g = ctx.createGain();
  ping(g, time, amp, 0.05);
  n.connect(lp).connect(g).connect(dest);
  n.start(time);
  n.stop(time + 0.09);

  pluckResonator(ctx, dest, time, {
    freqs: [95, 190, 285].map((f) => f * lerp(1.5, 0.8, size)),
    q: 8, decay: lerp(0.12, 0.3, size), peak: 0.45 * amp,
  });
}

export const plankdrop = {
  name: 'Plank drop',
  color: '#b98a4f',
  emoji: '🪵',
  defaults: { size: 0.6, bounce: 0.4 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const size = clamp(p.size ?? 0.6, 0, 1);
    const bounce = clamp(p.bounce ?? 0.4, 0, 1);
    slap(ctx, dest, time, size, 0.9 * vel);
    if (bounce > 0.05) slap(ctx, dest, time + lerp(0.07, 0.13, size), size, 0.35 * bounce * vel);
  },
};
