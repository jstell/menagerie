// Wrench dropped on concrete: a bright clank that re-strikes as the wrench
// bounces and settles, with a scuff of noise on the first hit.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

export const wrenchdrop = {
  name: 'Wrench drop',
  color: '#d4b25e',
  emoji: '🔧',
  defaults: { pitch: 0.5, bounce: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const pitch = lerp(0.8, 1.5, clamp(p.pitch ?? 0.5, 0, 1));
    const bounces = Math.round(lerp(1, 4, clamp(p.bounce ?? 0.5, 0, 1)));

    // concrete scuff on impact
    const n = noiseSource(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    const g = ctx.createGain();
    ping(g, time, 0.5 * vel, 0.04);
    n.connect(lp).connect(g).connect(dest);
    n.start(time);
    n.stop(time + 0.07);

    // clank + shrinking rebounds
    let t = time;
    let gap = 0.11;
    for (let i = 0; i <= bounces; i++) {
      pluckResonator(ctx, dest, t, {
        freqs: [520, 1340, 2140, 3400].map((f) => f * pitch * (1 + i * 0.03)),
        q: 16, decay: 0.16 * (1 - i * 0.15), peak: 0.5 * vel * Math.pow(0.55, i),
      });
      t += gap;
      gap *= 0.62; // bounces come faster as it settles
    }
  },
};
