// Wind chimes: a few soft bell tones drawn from a pentatonic scale, struck at
// slightly random times with long shimmering decays.
import { lerp, clamp } from './primitives.js';

const SCALE = [523.25, 587.33, 659.25, 783.99, 880]; // C D E G A

export const windchime = {
  name: 'Wind chime',
  color: '#bfe0ef',
  emoji: '🎐',
  defaults: { density: 0.5, bright: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const bright = clamp(p.bright ?? 0.5, 0, 1);
    const count = Math.round(lerp(2, 4, clamp(p.density ?? 0.5, 0, 1)));
    const oct = lerp(1, 2, bright);

    for (let i = 0; i < count; i++) {
      const f = SCALE[(Math.random() * SCALE.length) | 0] * oct;
      const tt = time + Math.random() * 0.12;

      const o = ctx.createOscillator();
      o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, tt);
      g.gain.exponentialRampToValueAtTime(0.25 * vel, tt + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, tt + lerp(0.6, 1.4, bright));
      o.connect(g).connect(dest);
      o.start(tt); o.stop(tt + 1.5);

      // faint inharmonic shimmer partial
      const o2 = ctx.createOscillator();
      o2.type = 'sine'; o2.frequency.value = f * 2.76;
      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.0001, tt);
      g2.gain.exponentialRampToValueAtTime(0.06 * vel, tt + 0.008);
      g2.gain.exponentialRampToValueAtTime(0.0001, tt + 0.4);
      o2.connect(g2).connect(dest);
      o2.start(tt); o2.stop(tt + 0.5);
    }
  },
};
