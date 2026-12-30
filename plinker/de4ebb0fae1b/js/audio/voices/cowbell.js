// Cowbell: the 808 core — two detuned square oscillators through a bandpass
// with a fast two-stage decay — plus what the 808 leaves out: a stick-strike
// noise transient and a pair of faster-dying upper partials that give the
// "clank" its metal. `clank` scales both.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';

export const cowbell = {
  name: 'Cowbell',
  color: '#c79a3a',
  emoji: '🔔',
  defaults: { pitch: 0.5, decay: 0.5, clank: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const pitch = lerp(0.8, 1.3, clamp(p.pitch ?? 0.5, 0, 1));
    const decay = lerp(0.12, 0.45, clamp(p.decay ?? 0.5, 0, 1));
    const clank = clamp(p.clank ?? 0.5, 0, 1);
    const f1 = 560 * pitch;
    const f2 = 845 * pitch;

    // body: the classic detuned-squares clonk
    const o1 = ctx.createOscillator(); o1.type = 'square'; o1.frequency.value = f1;
    const o2 = ctx.createOscillator(); o2.type = 'square'; o2.frequency.value = f2;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = (f1 + f2) / 2; bp.Q.value = 1.4;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.exponentialRampToValueAtTime(0.5 * vel, time + 0.003);
    g.gain.exponentialRampToValueAtTime(0.12 * vel, time + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, time + decay);

    o1.connect(bp); o2.connect(bp); bp.connect(g).connect(dest);
    o1.start(time); o2.start(time);
    o1.stop(time + decay + 0.05); o2.stop(time + decay + 0.05);

    // stick strike: a hard little noise tick right at the front
    const n = noiseSource(ctx);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2400;
    const ng = ctx.createGain();
    ping(ng, time, lerp(0.1, 0.5, clank) * vel, 0.015);
    n.connect(hp).connect(ng).connect(dest);
    n.start(time);
    n.stop(time + 0.04);

    // upper clank partials: inharmonic, gone in a tenth of the body decay
    pluckResonator(ctx, dest, time + 0.001, {
      freqs: [f1 * 2.42, f1 * 3.17],
      q: 8, decay: Math.max(0.04, decay * 0.25), peak: lerp(0.06, 0.22, clank) * vel,
    });
  },
};
