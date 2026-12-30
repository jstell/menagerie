// Squeaky vise: a dry rusty creak — a sawtooth whose pitch judders as the
// handle turns, through a nasal bandpass. One trigger = one creak-turn.
import { lerp, clamp } from './primitives.js';

export const vise = {
  name: 'Squeaky vise',
  color: '#c98a8a',
  emoji: '🗜️',
  defaults: { pitch: 0.5, grind: 0.6, length: 0.4 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const base = lerp(380, 980, clamp(p.pitch ?? 0.5, 0, 1));
    const grind = clamp(p.grind ?? 0.6, 0, 1);
    const dur = lerp(0.12, 0.4, clamp(p.length ?? 0.4, 0, 1));

    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    // stick-slip judder: pitch staircases up across the turn
    const steps = Math.round(lerp(3, 8, grind));
    for (let i = 0; i <= steps; i++) {
      const t = time + (dur * i) / steps;
      o.frequency.setValueAtTime(base * (1 + 0.12 * Math.sin(i * 2.1) + i * 0.02), t);
    }

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = base * 2.2;
    bp.Q.value = lerp(2, 7, grind);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.85 * vel, time + 0.02);
    // amplitude flutter sells the friction
    for (let i = 1; i <= steps; i++) {
      const t = time + (dur * i) / steps;
      g.gain.exponentialRampToValueAtTime(0.85 * vel * (i % 2 ? 0.55 : 1), t);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + 0.03);

    o.connect(bp).connect(g).connect(dest);
    o.start(time);
    o.stop(time + dur + 0.05);
  },
};
