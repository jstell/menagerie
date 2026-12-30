// Ratchet wrench: a rapid run of dry pawl clicks — ticky hi-hat fills.
import { lerp, clamp, noiseSource, ping } from './primitives.js';

function click(ctx, dest, time, freq, amp) {
  const n = noiseSource(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = freq;
  bp.Q.value = 8;
  const g = ctx.createGain();
  ping(g, time, amp, 0.018);
  n.connect(bp).connect(g).connect(dest);
  n.start(time);
  n.stop(time + 0.04);
}

export const ratchet = {
  name: 'Ratchet',
  color: '#9bb4c9',
  emoji: '⚙️',
  defaults: { clicks: 0.5, speed: 0.55, pitch: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const count = Math.round(lerp(3, 12, clamp(p.clicks ?? 0.5, 0, 1)));
    const gap = lerp(0.055, 0.018, clamp(p.speed ?? 0.55, 0, 1));
    const freq = lerp(2600, 5600, clamp(p.pitch ?? 0.5, 0, 1));
    for (let i = 0; i < count; i++) {
      // tiny alternation keeps it mechanical rather than looped
      // pre-filter hot: the high-Q bandpass eats most of the click's energy
      click(ctx, dest, time + i * gap, freq * (i % 2 ? 1.06 : 1), 1.9 * vel * (1 - i * 0.03));
    }
  },
};
