// Glass clink: a short, bright, inharmonic ring (crystal) plus a tiny onset
// tick.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

export const glassclink = {
  name: 'Glass clink',
  color: '#a9d8ef',
  emoji: '🥂',
  defaults: { pitch: 0.5, ring: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const pitch = lerp(0.8, 1.5, clamp(p.pitch ?? 0.5, 0, 1));
    pluckResonator(ctx, dest, time, {
      freqs: [1860, 3700, 5400].map((f) => f * pitch),
      decay: lerp(0.15, 0.5, clamp(p.ring ?? 0.5, 0, 1)),
      peak: 0.4 * vel,
    });

    const n = noiseSource(ctx);
    const g = ctx.createGain();
    ping(g, time, 0.2 * vel, 0.008);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 4000;
    n.connect(hp).connect(g).connect(dest);
    n.start(time); n.stop(time + 0.02);
  },
};
