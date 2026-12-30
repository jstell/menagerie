// BB gun + tin can: a short lowpassed noise "shot" followed by a metallic
// ring from a stack of high-Q bandpass resonators.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

export const bbcan = {
  name: 'BB can',
  color: '#d98a5b',
  emoji: '🥫',
  defaults: { ring: 0.5, metal: 0.6, pitch: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const ring = lerp(0.15, 0.7, clamp(p.ring ?? 0.5, 0, 1));
    const metal = clamp(p.metal ?? 0.6, 0, 1);
    const pitch = lerp(0.7, 1.4, clamp(p.pitch ?? 0.5, 0, 1));

    // shot
    const src = noiseSource(ctx);
    const g = ctx.createGain();
    ping(g, time, 0.95 * vel, 0.04);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 3200;
    src.connect(lp).connect(g).connect(dest);
    src.start(time);
    src.stop(time + 0.08);

    // metallic ring
    pluckResonator(ctx, dest, time + 0.004, {
      freqs: [380, 940, 1500, 2300].map((f) => f * pitch),
      q: 4 + metal * 22,
      decay: ring,
      peak: 0.5 * vel,
    });
  },
};
