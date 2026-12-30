// Faucet drip: a sine whose pitch sweeps sharply UP through a bandpass (the
// resonant cavity "ploink"), fast decay, plus a tiny onset noise tick.
import { lerp, clamp, noiseSource, ping } from './primitives.js';

export const faucet = {
  name: 'Faucet drip',
  color: '#4cc4ff',
  emoji: '🚰',
  defaults: { pitch: 0.5, decay: 0.5 },

  trigger(ctx, dest, time, p = {}, vel = 1) {
    const pitch = clamp(p.pitch ?? 0.5, 0, 1);
    const decay = lerp(0.06, 0.22, clamp(p.decay ?? 0.5, 0, 1));
    const f0 = lerp(420, 900, pitch);
    const f1 = f0 * 2.4;

    // Rising-pitch sine "ploink" — the classic water-drop cavity resonance.
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f0, time);
    osc.frequency.exponentialRampToValueAtTime(f1, time + decay * 0.8);

    const amp = ctx.createGain();
    ping(amp, time, 0.9 * vel, decay);

    osc.connect(amp).connect(dest);
    osc.start(time);
    osc.stop(time + decay + 0.05);

    const tick = noiseSource(ctx);
    const tg = ctx.createGain();
    ping(tg, time, 0.18 * vel, 0.012);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass'; hp.frequency.value = 2500;
    tick.connect(hp).connect(tg).connect(dest);
    tick.start(time);
    tick.stop(time + 0.03);
  },
};
