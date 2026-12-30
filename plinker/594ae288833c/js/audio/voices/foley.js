// Shape individual cuts from Sound without losing controls on existing tracks.
import { getSample, loadSample } from '../samples.js';
import { playTake } from './sampled.js';

const profiles = {
  crow: p => [0.43, p],
  nailgun: p => [0.99, p],
  rain: p => [0.34, p],
  sizzle: p => [0.55, p],
  ratchet: p => [0.52, { pitch: p.pitch * 0.55 + p.speed * 0.45, trim: p.clicks * 0.72 }],
  twig: p => [1.03, p],
  windsign: p => [0.65 + p.gust * 0.25, {
    pitch: 0.53 - p.gust * 0.24, trim: 0.24 + p.rattle * 0.76, tone: 0.44 + p.rattle * 0.55,
  }],
  trough: p => [0.74, { pitch: 0.73 - p.size * 0.48, tone: 0.25 + p.splash * 0.74, trim: 0.14 + p.splash * 0.6 }],
  woodpecker: p => [0.79, { pitch: 0.7 * p.speed + 0.3 * p.pitch, tone: 0.35 + 0.65 * p.pitch, trim: p.count }],
  chop: p => [0.67 + p.force * 0.49, { pitch: 0.65 - p.wood * 0.36, tone: 0.35 + p.force * 0.65 }],
  hammer: p => [0.96, { pitch: 0.6 - p.wood * 0.33, tone: 0.24 + p.hardness * 0.76 }],
  cricket: p => [0.34, { pitch: p.pitch, trim: 1 - p.rate * 0.75 }],
  ballbounce: p => [1.02, p],
  owl: p => [0.4, p],
  frog: p => [0.64, p],
  screendoor: p => [1.01, p],
  glassclink: p => [0.47, { pitch: p.pitch, trim: p.ring }],
  kettle: p => [0.25, { pitch: p.pitch, trim: p.length, tone: 0.29 }],
  faucet: p => [0.76, { pitch: p.pitch, trim: p.decay }],
  cowbell: p => [0.54, { pitch: p.pitch, tone: 0.2 + p.clank * 0.75, trim: p.decay }],
  potlid: p => [0.64, { pitch: p.pitch, tone: 0.34 + p.shimmer * 0.6, trim: p.shimmer }],
};

export function foley(voice, key, count = 1) {
  const takes = Array.from({ length: count }, (_, i) => 'sound/' + key + (i ? i + 1 : ''));
  let audition = 0;
  return {
    ...voice, sample: takes[0], layers: takes.slice(1),
    trigger(ctx, dest, time, knobs = {}, velocity = 1, note, index = audition++) {
      const buf = getSample(takes[index % count]) || getSample(takes[0]);
      if (!buf) {
        loadSample(ctx, takes[0]);
        voice.trigger(ctx, dest, time, knobs, velocity);
        return;
      }
      const p = { ...voice.defaults, ...knobs };
      const [gain, shape] = profiles[key](p);
      playTake(ctx, dest, buf, time, gain * velocity, shape);
      if (p.rebound > 0.05) {
        playTake(ctx, dest, buf, time + 0.13 + p.rebound * 0.14,
          0.5 * velocity * p.rebound, { pitch: p.pitch + 0.04 });
      }
    },
  };
}
