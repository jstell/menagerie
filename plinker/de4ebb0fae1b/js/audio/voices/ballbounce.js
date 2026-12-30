// Basketball on a driveway: a round low boom with a rubbery skin slap, and an
// optional dying rebound. Punchy low end for the backyard.
import { lerp, clamp, noiseSource, ping } from './primitives.js';

function bounce(ctx, dest, time, f0, amp) {
  const o = ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(f0, time);
  o.frequency.exponentialRampToValueAtTime(f0 * 0.45, time + 0.11);
  const g = ctx.createGain();
  ping(g, time, amp, 0.16);
  o.connect(g).connect(dest);
  o.start(time);
  o.stop(time + 0.2);

  // rubber slap
  const n = noiseSource(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1100;
  bp.Q.value = 1.2;
  const ng = ctx.createGain();
  ping(ng, time, 0.25 * amp, 0.03);
  n.connect(bp).connect(ng).connect(dest);
  n.start(time);
  n.stop(time + 0.05);
}

export const ballbounce = {
  name: 'Basketball',
  color: '#e08a3c',
  emoji: '🏀',
  defaults: { pitch: 0.5, rebound: 0.3 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const f0 = lerp(180, 95, clamp(p.pitch ?? 0.5, 0, 1));
    const reb = clamp(p.rebound ?? 0.3, 0, 1);
    bounce(ctx, dest, time, f0, 0.9 * vel);
    if (reb > 0.05) bounce(ctx, dest, time + lerp(0.12, 0.24, reb), f0 * 1.06, 0.4 * reb * vel);
  },
};
