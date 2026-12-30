// Wind-rattled metal sign: a layered gust (sweeping airy bandpass noise + low
// rumble = a draft passing through) with inharmonic metal-sheet clanks rattling
// on top.
import { lerp, clamp, noiseSource, pluckResonator } from './primitives.js';

export const windsign = {
  name: 'Wind sign',
  color: '#6fd3c7',
  emoji: '🪧',
  defaults: { gust: 0.6, rattle: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const gust = clamp(p.gust ?? 0.6, 0, 1);
    const rattle = clamp(p.rattle ?? 0.5, 0, 1);
    const dur = lerp(0.5, 1.3, gust);

    // Airy whoosh: noise through a bandpass that sweeps up then back down,
    // so you hear the gust rise and fall.
    const n = noiseSource(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.8;
    const fLo = lerp(320, 620, gust);
    const fHi = lerp(950, 2200, gust);
    bp.frequency.setValueAtTime(fLo, time);
    bp.frequency.linearRampToValueAtTime(fHi, time + dur * 0.45);
    bp.frequency.linearRampToValueAtTime(fLo, time + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.45 * vel, time + dur * 0.4);
    g.gain.linearRampToValueAtTime(0.0001, time + dur);
    n.connect(bp).connect(g).connect(dest);
    n.start(time);
    n.stop(time + dur + 0.05);

    // Low body rumble underneath.
    const n2 = noiseSource(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = lerp(180, 360, gust);
    const g2 = ctx.createGain();
    g2.gain.setValueAtTime(0.0001, time);
    g2.gain.linearRampToValueAtTime(0.3 * vel, time + dur * 0.5);
    g2.gain.linearRampToValueAtTime(0.0001, time + dur);
    n2.connect(lp).connect(g2).connect(dest);
    n2.start(time);
    n2.stop(time + dur + 0.05);

    // Metal sheet rattle: inharmonic clanks scattered across the gust peak.
    const clanks = Math.round(lerp(2, 7, rattle));
    for (let i = 0; i < clanks; i++) {
      const tt = time + dur * 0.2 + Math.random() * dur * 0.6;
      const base = lerp(700, 1500, Math.random());
      pluckResonator(ctx, dest, tt, {
        freqs: [base, base * 1.63, base * 2.31],
        decay: lerp(0.05, 0.13, rattle),
        peak: 0.12 * vel * (0.6 + Math.random() * 0.4),
      });
    }
  },
};
