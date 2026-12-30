// Knife chop on a cutting board: a tight blade click into a woody knock —
// a crisp, dry snare substitute for the kitchen.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

export const chop = {
  name: 'Knife chop',
  color: '#e0e6ee',
  emoji: '🔪',
  defaults: { force: 0.6, wood: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const force = clamp(p.force ?? 0.6, 0, 1);
    const wood = clamp(p.wood ?? 0.5, 0, 1);

    // blade click
    const n = noiseSource(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = lerp(2000, 3600, force);
    const g = ctx.createGain();
    ping(g, time, lerp(0.4, 0.85, force) * vel, 0.02);
    n.connect(hp).connect(g).connect(dest);
    n.start(time);
    n.stop(time + 0.04);

    // board knock
    const n2 = noiseSource(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lerp(1400, 700, wood);
    const g2 = ctx.createGain();
    ping(g2, time + 0.002, 0.65 * vel, 0.06);
    n2.connect(lp).connect(g2).connect(dest);
    n2.start(time);
    n2.stop(time + 0.09);

    pluckResonator(ctx, dest, time + 0.003, {
      freqs: [640, 1280].map((f) => f * lerp(1.2, 0.8, wood)),
      q: 9, decay: 0.09, peak: 0.22 * vel,
    });
  },
};
