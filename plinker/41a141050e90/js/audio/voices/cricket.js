// Cricket chirp: a high triangle tone rapidly tremolo-gated into a few short
// "zips", repeated a few times per chirp.
import { lerp, clamp } from './primitives.js';

export const cricket = {
  name: 'Cricket',
  color: '#8ad26a',
  emoji: '🦗',
  defaults: { pitch: 0.5, rate: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const pitch = clamp(p.pitch ?? 0.5, 0, 1);
    const rate = clamp(p.rate ?? 0.5, 0, 1);
    const base = lerp(3600, 5200, pitch);
    const chirps = 3;
    const gap = lerp(0.16, 0.08, rate);

    for (let c = 0; c < chirps; c++) {
      const t0 = time + c * gap;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = base;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      // fast on/off tremolo = the buzzy chirp texture
      for (let k = 0; k < 4; k++) {
        const tk = t0 + k * 0.012;
        g.gain.exponentialRampToValueAtTime(0.4 * vel, tk + 0.004);
        g.gain.exponentialRampToValueAtTime(0.02, tk + 0.011);
      }
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
      osc.connect(g).connect(dest);
      osc.start(t0);
      osc.stop(t0 + 0.08);
    }
  },
};
