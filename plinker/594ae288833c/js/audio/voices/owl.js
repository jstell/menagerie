// Owl hoot — sample-backed (assets/samples/owl.mp3), a real soft hoo-hoo.
// The lowpassed-sine recipe remains as the fallback when the sample isn't
// cached.
import { lerp, clamp } from './primitives.js';
import { sampleVoice } from './sampled.js';

function synthHoot(ctx, dest, time, p = {}, vel = 1) {
  const pitch = lerp(0.8, 1.25, clamp(p.pitch ?? 0.5, 0, 1));

  const hoot = (t0, amp) => {
    const f = 380 * pitch;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(f * 0.9, t0);
    o.frequency.linearRampToValueAtTime(f, t0 + 0.08);
    o.frequency.linearRampToValueAtTime(f * 0.92, t0 + 0.22);

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 14;
    const lg = ctx.createGain();
    lg.gain.value = f * 0.02;
    lfo.connect(lg).connect(o.frequency);
    lfo.start(t0); lfo.stop(t0 + 0.3);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900 * pitch;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(amp * vel, t0 + 0.04);
    g.gain.setValueAtTime(amp * vel, t0 + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.3);
    o.connect(lp).connect(g).connect(dest);
    o.start(t0); o.stop(t0 + 0.35);
  };

  hoot(time, 0.4);
  hoot(time + 0.34, 0.34);
}

export const owl = sampleVoice({
  name: 'Owl', color: '#b89a6a', emoji: '🦉', sample: 'owl', gain: 0.27,
  fallback: synthHoot,
});
