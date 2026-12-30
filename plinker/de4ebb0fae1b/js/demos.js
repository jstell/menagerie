// Loadable demo grooves — one per scene. Each is a compact spec turned into a
// full project by buildDemo(). Pattern chars: 'X' accent, 'x' normal, 'o' soft,
// '.' rest (up to 16 steps; padded with rests).
import { makeTrack } from './core/state.js';
import { SCENES } from './scenes/scenes.js';

function pat(s) {
  const steps = [];
  for (let i = 0; i < 16; i++) {
    const c = s[i] || '.';
    const on = c !== '.' && c !== ' ';
    steps.push({ on, vel: c === 'X' ? 1 : c === 'o' ? 0.6 : 0.85 });
  }
  return steps;
}

function makeTrackFromSpec(ts, pos) {
  const t = makeTrack(ts.voiceKey, pos);
  t.steps = pat(ts.pattern);
  if (ts.label) t.label = ts.label;
  if (ts.knobs) Object.assign(t.knobs, ts.knobs);
  if (ts.gain != null) t.gain = ts.gain;
  if (ts.pan != null) t.pan = ts.pan;
  if (ts.length != null) { t.length = ts.length; t.useOwnLength = true; }
  return t;
}

export function buildDemo(spec) {
  const sceneItems = SCENES[spec.sceneId].items;
  const used = {};
  const tracks = spec.tracks.map((ts) => {
    const matches = sceneItems.filter((it) => it.key === ts.voiceKey);
    const i = used[ts.voiceKey] || 0;
    used[ts.voiceKey] = i + 1;
    const pos = ts.pos || (matches[i]
      ? { x: matches[i].x, y: matches[i].y }
      : { x: 22 + Math.random() * 56, y: 28 + Math.random() * 44 });
    return makeTrackFromSpec(ts, pos);
  });
  return {
    version: 1,
    name: spec.name,
    sceneId: spec.sceneId,
    transport: { bpm: spec.bpm, swing: spec.swing, length: 16, master: 0.85, metronome: false, reverb: spec.reverb },
    tracks,
  };
}

export const DEMOS = {
  woods: {
    name: 'Dawn Chorus',
    sceneId: 'woods', bpm: 94, swing: 0.18, reverb: 0.45,
    tracks: [
      { voiceKey: 'woodpecker', pattern: '..x...x...x...x.', knobs: { speed: 0.55, count: 0.5, pitch: 0.5 } },
      { voiceKey: 'owl', pattern: 'X.......x.......', knobs: { pitch: 0.4 }, gain: 0.85 },
      { voiceKey: 'frog', pattern: '....X.......x...', knobs: { pitch: 0.45 } },
      { voiceKey: 'cricket', pattern: '.x.x.x.x.x.x.x.x', knobs: { pitch: 0.55, rate: 0.6 }, gain: 0.5 },
      { voiceKey: 'twig', pattern: '......o.........', gain: 0.8 },
      { voiceKey: 'crow', pattern: '..........X.....', knobs: { pitch: 0.45 }, gain: 0.75 },
      { voiceKey: 'rain', pattern: 'x.......x.......', knobs: { trim: 0.7 }, gain: 0.55 },
      { voiceKey: 'windsign', pattern: 'x...............', knobs: { gust: 0.6, rattle: 0.5 }, gain: 0.6 },
    ],
  },
  farm: {
    name: 'Barn Stomp',
    sceneId: 'farm', bpm: 124, swing: 0.14, reverb: 0.2,
    tracks: [
      { voiceKey: 'cowbell', pattern: 'x..x.x..x..x.x..', knobs: { pitch: 0.5, decay: 0.5 } },
      { voiceKey: 'faucet', pattern: '..x...x...x...x.', gain: 0.75 },
      { voiceKey: 'screendoor', pattern: '....X.......X...', knobs: { trim: 0.8 } },
      { voiceKey: 'rooster', pattern: 'X...............', knobs: { trim: 0.9 }, gain: 0.85 },
      { voiceKey: 'trough', pattern: '......x.......x.', knobs: { size: 0.65, splash: 0.6 }, gain: 0.8 },
      { voiceKey: 'twig', pattern: '.....o.....o...o', gain: 0.8 },
      { voiceKey: 'windsign', pattern: 'x...............', gain: 0.5 },
    ],
  },
  kitchen: {
    name: 'Kitchen Sink',
    sceneId: 'kitchen', bpm: 110, swing: 0.1, reverb: 0.3,
    tracks: [
      { voiceKey: 'faucet', pattern: 'x..x..x..x..x..x' },
      { voiceKey: 'kettle', pattern: 'x...............', knobs: { pitch: 0.5, length: 0.6 }, gain: 0.6 },
      { voiceKey: 'potlid', label: 'Low pot', pattern: '....X.......X...', knobs: { pitch: 0.18, shimmer: 0.6 } },
      { voiceKey: 'potlid', label: 'High pot', pos: { x: 80, y: 38 }, pattern: '..x...x.x.x...x.', knobs: { pitch: 0.88, shimmer: 0.5 }, gain: 0.85 },
      { voiceKey: 'chop', pattern: '....x.......x..x', knobs: { force: 0.7, wood: 0.5 } },
      { voiceKey: 'sizzle', pattern: '........x.......', knobs: { trim: 0.6 }, gain: 0.6 },
      { voiceKey: 'glassclink', pattern: 'x.....x...x.....', knobs: { pitch: 0.6, ring: 0.5 }, gain: 0.7 },
    ],
  },
  backyard: {
    name: 'Backyard BBQ',
    sceneId: 'backyard', bpm: 116, swing: 0.16, reverb: 0.28,
    tracks: [
      { voiceKey: 'bbcan', pattern: 'x..x..x..x..x..x', knobs: { ring: 0.4, metal: 0.6, pitch: 0.5 } },
      { voiceKey: 'cowbell', pattern: '....x.......x...', gain: 0.8 },
      { voiceKey: 'screendoor', pattern: 'X.......X.......', knobs: { trim: 0.8 } },
      { voiceKey: 'frog', pattern: '..x.......x.....', gain: 0.8 },
      { voiceKey: 'cricket', pattern: '.x.x.x.x.x.x.x.x', gain: 0.45 },
      { voiceKey: 'ballbounce', pattern: 'x...x...x...x...', knobs: { pitch: 0.6, rebound: 0.4 }, gain: 0.9 },
      { voiceKey: 'dogbark', pattern: '..............X.', knobs: { pitch: 0.5 }, gain: 0.8 },
      { voiceKey: 'windchime', pattern: 'x.......o.......', knobs: { density: 0.6, bright: 0.6 }, gain: 0.6 },
    ],
  },
  workshop: {
    name: 'Shop Class',
    sceneId: 'workshop', bpm: 112, swing: 0.12, reverb: 0.18,
    tracks: [
      { voiceKey: 'hammer', pattern: 'X...x...X...x...', knobs: { hardness: 0.6, wood: 0.6 } },
      { voiceKey: 'nailgun', pattern: '....x.......x...', knobs: { pitch: 0.5 }, gain: 0.9 },
      { voiceKey: 'ratchet', pattern: '..x...x...x...x.', knobs: { clicks: 0.35, speed: 0.7 }, gain: 0.55 },
      { voiceKey: 'paintcan', pattern: 'x.x.x.x.x.x.x.x.', knobs: { speed: 0.6, slosh: 0.4 }, gain: 0.45 },
      { voiceKey: 'anvil', pattern: '........X.......', knobs: { ring: 0.65 }, gain: 0.75 },
      { voiceKey: 'plankdrop', pattern: '............X...', knobs: { size: 0.7 }, gain: 0.85 },
      { voiceKey: 'wrenchdrop', pattern: '..........o.....', knobs: { bounce: 0.6 }, gain: 0.7 },
      { voiceKey: 'drill', pattern: 'x...............', knobs: { trim: 0.7 }, gain: 0.7 },
      { voiceKey: 'tapemeasure', pattern: '......X.........', knobs: { zip: 0.45, snap: 0.7 }, gain: 0.8 },
      { voiceKey: 'vise', pattern: '..............x.', knobs: { grind: 0.7, length: 0.35 }, gain: 0.6 },
      { voiceKey: 'compressor', pattern: '....x...........', knobs: { trim: 0.5 }, gain: 0.5, length: 8 },
    ],
  },
  space: {
    name: 'Orbit Control',
    sceneId: 'space', bpm: 116, swing: 0.14, reverb: 0.28,
    tracks: [
      { voiceKey: 'impact', pattern: 'X...x...X.x.....' },
      { voiceKey: 'phaser', pattern: '....x.......x..o' },
      { voiceKey: 'jet', pattern: '..o...x...o...x.', knobs: { decay: 0.15 } },
      { voiceKey: 'beacon', pattern: 'x......o.....o..' },
      { voiceKey: 'saucer', pattern: '........x.......', gain: 0.58 },
      { voiceKey: 'robot', pattern: '...x............' },
    ],
  },
};
