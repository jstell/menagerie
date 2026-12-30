// Woodpecker peck: one "tok" is a short high-Q bandpass noise burst + click.
// A peck fires a small burst of toks. (Slowed from the first POC — pecks were
// too machine-gun fast; gaps are now ~50-120ms and counts lower.)
import { lerp, clamp, noiseSource, ping } from './primitives.js';

function tok(ctx, dest, time, woodFreq, vel) {
  const src = noiseSource(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = woodFreq;
  bp.Q.value = 6;
  const amp = ctx.createGain();
  ping(amp, time, 1.0 * vel, 0.05);
  src.connect(bp).connect(amp).connect(dest);
  src.start(time);
  src.stop(time + 0.09);
}

export const woodpecker = {
  name: 'Woodpecker',
  color: '#ffb454',
  emoji: '🐦',
  defaults: { speed: 0.5, count: 0.4, pitch: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const count = Math.round(lerp(3, 7, clamp(p.count ?? 0.4, 0, 1)));
    const gap = lerp(0.05, 0.12, 1 - clamp(p.speed ?? 0.5, 0, 1));
    const woodFreq = lerp(900, 1800, clamp(p.pitch ?? 0.5, 0, 1));
    for (let i = 0; i < count; i++) {
      // slight decel + pitch wobble makes it feel organic, not looped
      const t = time + i * gap * (1 + i * 0.04);
      tok(ctx, dest, t, woodFreq * (1 + (i % 2) * 0.04), vel * (1 - i * 0.05));
    }
  },
};
