// Pot lid clank: a bright metallic shimmer from a harmonic stack of resonators
// plus a short onset tick. Kitchen cousin of the BB can, longer and brighter.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

export const potlid = {
  name: 'Pot lid',
  color: '#d98cc0',
  emoji: '🍲',
  defaults: { pitch: 0.5, shimmer: 0.6 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const pitch = lerp(0.8, 1.4, clamp(p.pitch ?? 0.5, 0, 1));
    const shimmer = clamp(p.shimmer ?? 0.6, 0, 1);

    pluckResonator(ctx, dest, time, {
      freqs: [523, 1175, 1760, 2637, 3520].map((f) => f * pitch),
      q: lerp(10, 40, shimmer),
      decay: lerp(0.3, 1.2, shimmer),
      peak: 0.45 * vel,
    });

    const n = noiseSource(ctx);
    const g = ctx.createGain();
    ping(g, time, 0.3 * vel, 0.01);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 3000;
    n.connect(hp).connect(g).connect(dest);
    n.start(time);
    n.stop(time + 0.03);
  },
};
