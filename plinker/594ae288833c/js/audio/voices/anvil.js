// Anvil clang: heavy inharmonic metal partials with a hard noise strike —
// the big accent hit of the workshop.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

export const anvil = {
  name: 'Anvil',
  color: '#8b97a8',
  emoji: '🛠️',
  defaults: { pitch: 0.5, ring: 0.6, strike: 0.6 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const pitch = lerp(0.75, 1.5, clamp(p.pitch ?? 0.5, 0, 1));
    const ring = lerp(0.25, 1.2, clamp(p.ring ?? 0.6, 0, 1));
    const strike = clamp(p.strike ?? 0.6, 0, 1);

    // strike transient
    const n = noiseSource(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const g = ctx.createGain();
    ping(g, time, lerp(0.3, 0.9, strike) * vel, 0.03);
    n.connect(hp).connect(g).connect(dest);
    n.start(time);
    n.stop(time + 0.06);

    // clang: deliberately inharmonic partial stack
    pluckResonator(ctx, dest, time + 0.002, {
      freqs: [212, 458, 749, 1207, 1980, 3260].map((f) => f * pitch),
      q: 20, decay: ring, peak: 0.55 * vel,
    });
  },
};
