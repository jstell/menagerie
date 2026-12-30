// Screen-door slam — sample-backed (assets/samples/screendoor.mp3): spring
// creak, bang, rebound rattle. The synthesized whack+boing recipe remains as
// the fallback when the sample isn't cached.
import { lerp, clamp, noiseSource, ping, pluckResonator } from './primitives.js';
import { sampleVoice } from './sampled.js';

function whack(ctx, dest, time, hard, vel) {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  const f = lerp(90, 150, hard);
  osc.frequency.setValueAtTime(f * 2, time);
  osc.frequency.exponentialRampToValueAtTime(f, time + 0.05);
  const og = ctx.createGain();
  ping(og, time, 0.85 * vel, lerp(0.08, 0.16, hard));
  osc.connect(og).connect(dest);
  osc.start(time);
  osc.stop(time + 0.25);

  const n = noiseSource(ctx);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = lerp(800, 1800, hard);
  const ng = ctx.createGain();
  ping(ng, time, 0.7 * vel, 0.05);
  n.connect(lp).connect(ng).connect(dest);
  n.start(time);
  n.stop(time + 0.1);
}

function synthSlam(ctx, dest, time, p = {}, vel = 1) {
  const hard = 0.6;
  const spring = 0.5;

  whack(ctx, dest, time, hard, vel);
  whack(ctx, dest, time + 0.13, hard, vel * 0.5);

  // spring boing-oing: descending triangle with a vibrato wobble
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  const f0 = lerp(380, 720, spring);
  osc.frequency.setValueAtTime(f0, time);
  osc.frequency.exponentialRampToValueAtTime(f0 * 0.45, time + 0.4);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 18;
  const lg = ctx.createGain();
  lg.gain.value = f0 * 0.06;
  lfo.connect(lg).connect(osc.frequency);
  lfo.start(time);
  lfo.stop(time + 0.5);
  const og = ctx.createGain();
  og.gain.setValueAtTime(0.0001, time);
  og.gain.exponentialRampToValueAtTime(0.16 * vel, time + 0.01);
  og.gain.exponentialRampToValueAtTime(0.0001, time + 0.38);
  osc.connect(og).connect(dest);
  osc.start(time);
  osc.stop(time + 0.55);

  pluckResonator(ctx, dest, time + 0.015, {
    freqs: [1300, 2600], decay: 0.1, peak: 0.12 * vel,
  });
}

export const screendoor = sampleVoice({
  name: 'Screen door', color: '#9b8cff', emoji: '🚪', sample: 'screendoor',
  fallback: synthSlam,
});
