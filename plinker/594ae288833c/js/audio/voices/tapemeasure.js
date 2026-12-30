// Tape measure snap-back: a rising "zzzip" as the blade retracts, ending in a
// hard case-slap with a springy metallic wobble.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

export const tapemeasure = {
  name: 'Tape measure',
  color: '#f4d27a',
  emoji: '📏',
  defaults: { zip: 0.5, snap: 0.6 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const zipLen = lerp(0.08, 0.28, clamp(p.zip ?? 0.5, 0, 1));
    const snap = clamp(p.snap ?? 0.6, 0, 1);

    // retract zip: bandpass noise sweeping up
    const n = noiseSource(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3;
    bp.frequency.setValueAtTime(900, time);
    bp.frequency.exponentialRampToValueAtTime(3800, time + zipLen);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.35 * vel, time + 0.02);
    g.gain.setValueAtTime(0.35 * vel, time + zipLen - 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, time + zipLen + 0.01);
    n.connect(bp).connect(g).connect(dest);
    n.start(time);
    n.stop(time + zipLen + 0.03);

    // case slap
    const end = time + zipLen;
    const n2 = noiseSource(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 3000;
    const g2 = ctx.createGain();
    ping(g2, end, lerp(0.4, 0.95, snap) * vel, 0.035);
    n2.connect(lp).connect(g2).connect(dest);
    n2.start(end);
    n2.stop(end + 0.06);

    // springy blade wobble after the slap
    pluckResonator(ctx, dest, end + 0.004, {
      freqs: [1180, 1235, 2410], q: 18, decay: lerp(0.08, 0.22, snap), peak: 0.2 * vel,
    });
  },
};
