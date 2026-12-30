// Water trough slosh: a deep plunk (big sibling of the faucet drip) followed
// by a lowpassed swash of water settling.
import { lerp, clamp, noiseSource, ping } from './primitives.js';

export const trough = {
  name: 'Trough slosh',
  color: '#5aa9d6',
  emoji: '💧',
  defaults: { size: 0.6, splash: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const size = clamp(p.size ?? 0.6, 0, 1);
    const splash = clamp(p.splash ?? 0.5, 0, 1);

    // plunk: big upward pitch scoop
    const o = ctx.createOscillator();
    o.type = 'sine';
    const f0 = lerp(220, 110, size);
    o.frequency.setValueAtTime(f0, time);
    o.frequency.exponentialRampToValueAtTime(f0 * 2.4, time + 0.09);
    const g = ctx.createGain();
    ping(g, time, 0.8 * vel, 0.16);
    o.connect(g).connect(dest);
    o.start(time);
    o.stop(time + 0.2);

    // swash: wobbling lowpass noise tail
    if (splash > 0.05) {
      const n = noiseSource(ctx);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1600, time);
      lp.frequency.exponentialRampToValueAtTime(900, time + 0.12);
      lp.frequency.exponentialRampToValueAtTime(1300, time + 0.22);
      lp.frequency.exponentialRampToValueAtTime(400, time + 0.4);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, time + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.3 * splash * vel, time + 0.08);
      ng.gain.exponentialRampToValueAtTime(0.0001, time + lerp(0.25, 0.5, size));
      n.connect(lp).connect(ng).connect(dest);
      n.start(time);
      n.stop(time + 0.55);
    }
  },
};
