// Pair recorded transients with the original voice controls. Old projects and
// the synth fallback use the same settings as the sample-based performance.
import { getSample, loadSample } from '../samples.js';
import { playTake } from './sampled.js';
import { lerp } from './primitives.js';

export function foley(voice, sample, perform, layers = []) {
  return {
    ...voice, sample, layers,
    trigger(ctx, dest, time, knobs = {}, velocity = 1) {
      const buf = getSample(sample);
      if (!buf) {
        loadSample(ctx, sample);
        voice.trigger(ctx, dest, time, knobs, velocity);
        return;
      }
      function strike(level, shape, offset = 0, span = Infinity, delay = 0, name = sample) {
        const take = getSample(name);
        if (take) playTake(ctx, dest, take, time + delay, level * velocity, shape, offset, span);
      }
      perform(strike, { ...voice.defaults, ...knobs });
    },
  };
}

export const techniques = {
  twig(hit, { pitch, tone, trim }) {
    hit(0.76, { pitch, tone, trim }, 0.456);
    hit(0.84, { pitch: pitch - 0.26, tone, trim }, 0.339, 0.2, 0.012, 'branch');
  },
  windsign(hit, { gust, rattle }) {
    // A tug on the chain, a short hinge creak and a softer return swing.
    hit(1.2 + rattle, { pitch: 0.25, tone: 0.45 + rattle * 0.52 }, 0.198, 0.48);
    hit(0.04 + gust * 0.095, { pitch: 0.04 + gust * 0.17, tone: 0.23, trim: gust }, 0.02, 0.72, 0.04, 'hinge');
    hit(0.29 + gust * 0.45, { pitch: 0.26, tone: 0.44 }, 0.08, 0.35, 0.14, 'windsign');
    if (rattle > 0.1) hit(1.12 * rattle, { pitch: 0.37 }, 0.3, 0.22, 0.23 + gust * 0.22);
  },
  trough(hit, { size, splash }) {
    hit(0.71, { pitch: 0.63 - size * 0.52, tone: 0.19 + splash * 0.74 }, 0.025, 0.76);
    // Just the droplets, after the initial heavy plunk in this take.
    if (splash) hit(splash * 0.82, { pitch: 0.48, tone: 0.66 }, 0.18, 0.68, 0.19, 'trough');
  },
  peck(hit, { pitch, speed, count }) {
    const taps = 1 + Math.round(count * 6);
    let delay = 0;
    for (let i = 0; i < taps; i++) {
      hit(1.09 - i * 0.095, { pitch: pitch + 0.026 * (i % 2) }, 0.037, 0.094, delay);
      delay += lerp(0.12, 0.041, speed) * (1 + i * 0.035);
    }
  },
  chop(hit, { force, wood }) {
    hit(0.47 + force * 0.5, { pitch: 0.68 - wood * 0.42, tone: 0.25 + force * 0.75 }, 0.014);
  },
  hammer(hit, { hardness, wood }) {
    hit(0.61, { pitch: 0.63 - wood * 0.4, tone: 0.14 + hardness * 0.84 }, 0.006);
  },
  chimes(hit, { density, bright }) {
    hit(0.53, { pitch: 0.28 + bright * 0.36, tone: 0.24 + bright * 0.76 }, 0.176, 0.75);
    if (density > 0.15) hit(0.28 * density, { pitch: 0.32 }, 0.46, 0.39, 0.29);
  },
  cricket(hit, { pitch, rate }) {
    hit(0.25, { pitch, tone: 0.63 }, 0.127, lerp(0.42, 0.095, rate));
  },
  bounce(hit, { pitch, rebound }) {
    hit(1.75, { pitch });
    if (rebound > 0.05) hit(rebound, { pitch: pitch + 0.04 }, 0, 0.18, lerp(0.12, 0.24, rebound));
  },
};
