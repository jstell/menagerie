// Hammer on nail: a bright steel "tink" click over a low handle/wood thump,
// with a tiny nail ring. The kick drum of the workshop kit.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

export const hammer = {
  name: 'Hammer',
  color: '#c9d2da',
  emoji: '🔨',
  defaults: { hardness: 0.6, wood: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const hard = clamp(p.hardness ?? 0.6, 0, 1);
    const wood = clamp(p.wood ?? 0.5, 0, 1);

    // steel-on-steel click
    const n = noiseSource(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = lerp(2400, 5200, hard);
    bp.Q.value = 2.5;
    const g = ctx.createGain();
    ping(g, time, 0.9 * vel, 0.025);
    n.connect(bp).connect(g).connect(dest);
    n.start(time);
    n.stop(time + 0.05);

    // wood/bench thump under it
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(lerp(140, 220, 1 - wood), time);
    o.frequency.exponentialRampToValueAtTime(55, time + 0.07);
    const og = ctx.createGain();
    ping(og, time, lerp(0.25, 0.8, wood) * vel, 0.09);
    o.connect(og).connect(dest);
    o.start(time);
    o.stop(time + 0.12);

    // faint nail ring
    pluckResonator(ctx, dest, time + 0.002, {
      freqs: [3100, 5200], q: 12, decay: lerp(0.05, 0.16, hard), peak: 0.12 * vel,
    });
  },
};
