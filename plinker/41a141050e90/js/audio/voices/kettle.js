// Kettle whistle: a high triangle tone with a vibrato and a swelling envelope,
// plus a breathy band of noise riding the same pitch.
import { lerp, clamp, noiseSource } from './primitives.js';

export const kettle = {
  name: 'Kettle',
  color: '#e0e8ef',
  emoji: '🫖',
  defaults: { pitch: 0.5, length: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const pitch = lerp(0.8, 1.3, clamp(p.pitch ?? 0.5, 0, 1));
    const dur = lerp(0.4, 1.0, clamp(p.length ?? 0.5, 0, 1));
    const f = 2000 * pitch;

    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f * 0.98, time);
    o.frequency.linearRampToValueAtTime(f, time + 0.1);

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 6;
    const lg = ctx.createGain();
    lg.gain.value = f * 0.01;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(time); lfo.stop(time + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.4 * vel, time + dur * 0.25);
    g.gain.setValueAtTime(0.4 * vel, time + dur * 0.7);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    o.connect(g).connect(dest);
    o.start(time); o.stop(time + dur + 0.05);

    // breathy steam component
    const n = noiseSource(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = 8;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, time);
    ng.gain.linearRampToValueAtTime(0.06 * vel, time + dur * 0.25);
    ng.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    n.connect(bp).connect(ng).connect(dest);
    n.start(time); n.stop(time + dur + 0.05);
  },
};
