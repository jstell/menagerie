// Paint can shake: the workshop's shaker — two quick gritty "chk" hits with
// the mixing ball's metallic tick and a hint of liquid slosh.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

function chk(ctx, dest, time, amp, slosh) {
  const n = noiseSource(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 4600;
  bp.Q.value = 1.6;
  const g = ctx.createGain();
  ping(g, time, amp, 0.045);
  n.connect(bp).connect(g).connect(dest);
  n.start(time);
  n.stop(time + 0.08);

  // ball tick
  pluckResonator(ctx, dest, time + 0.005, {
    freqs: [2900, 4300], q: 14, decay: 0.05, peak: 0.18 * amp,
  });

  if (slosh > 0.05) {
    const n2 = noiseSource(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(900, time);
    lp.frequency.exponentialRampToValueAtTime(350, time + 0.1);
    const g2 = ctx.createGain();
    ping(g2, time + 0.01, 0.3 * slosh * amp, 0.11);
    n2.connect(lp).connect(g2).connect(dest);
    n2.start(time);
    n2.stop(time + 0.14);
  }
}

export const paintcan = {
  name: 'Paint can',
  color: '#7fc9a9',
  emoji: '🪣',
  defaults: { speed: 0.5, slosh: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const gap = lerp(0.16, 0.07, clamp(p.speed ?? 0.5, 0, 1));
    const slosh = clamp(p.slosh ?? 0.5, 0, 1);
    chk(ctx, dest, time, 0.7 * vel, slosh);          // shake out…
    chk(ctx, dest, time + gap, 0.5 * vel, slosh);    // …and back
  },
};
