// Project + track model, and (de)serialization for save/load. Runtime-only
// fields (resolved voice, audio nodes) are prefixed and never serialized.
import { VOICES } from '../audio/voices/registry.js';
import { SCENES } from '../scenes/scenes.js';

let idCounter = 1;

export function makeTrack(voiceKey, pos = {}) {
  const v = VOICES[voiceKey];
  return {
    id: 't' + (idCounter++),
    voiceKey,
    label: v.name,
    color: v.color,
    emoji: v.emoji,
    x: pos.x ?? 50,
    y: pos.y ?? 50,
    steps: Array.from({ length: 16 }, () => ({ on: false, vel: 0.9 })),
    length: 16,
    useOwnLength: false,
    knobs: { ...v.defaults },
    gain: 0.9,
    pan: 0,
    mute: false,
    solo: false,
    voice: v,    // runtime
    _io: null,   // runtime audio nodes
  };
}

export function projectFromScene(sceneId) {
  const sc = SCENES[sceneId];
  return {
    version: 1,
    name: sc.name + ' Groove',
    transport: { bpm: 110, swing: 0, length: 16, master: 0.8, metronome: false, reverb: 0 },
    sceneId,
    tracks: sc.items.map((it) => makeTrack(it.key, { x: it.x, y: it.y })),
  };
}

export function serialize(project) {
  return {
    version: 1,
    name: project.name,
    transport: { ...project.transport },
    sceneId: project.sceneId,
    tracks: project.tracks.map((t) => ({
      voiceKey: t.voiceKey,
      label: t.label,
      x: t.x, y: t.y,
      steps: t.steps.map((s) => ({ on: !!s.on, vel: s.vel ?? 0.9 })),
      length: t.length,
      useOwnLength: t.useOwnLength,
      knobs: { ...t.knobs },
      gain: t.gain, pan: t.pan, mute: t.mute, solo: t.solo,
    })),
  };
}

function bounded(value, fallback, min = 0, max = 1) {
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

export function deserialize(data) {
  if (!Array.isArray(data?.tracks)) throw new Error('Missing project tracks');
  const tr = data.transport || {};
  const project = {
    version: 1,
    name: typeof data.name === 'string' ? data.name : 'Untitled',
    transport: {
      bpm: bounded(tr.bpm, 110, 40, 240),
      swing: bounded(tr.swing, 0, 0, 0.6),
      length: Math.round(bounded(tr.length, 16, 1, 16)),
      master: bounded(tr.master, 0.8),
      metronome: !!tr.metronome,
      reverb: bounded(tr.reverb, 0),
    },
    sceneId: Object.hasOwn(SCENES, data.sceneId) ? data.sceneId : 'woods',
    tracks: [],
  };
  for (const td of data.tracks) {
    if (!Object.hasOwn(VOICES, td.voiceKey)) continue;
    const t = makeTrack(td.voiceKey, {
      x: bounded(td.x, 50, 0, 100), y: bounded(td.y, 50, 0, 100),
    });
    if (typeof td.label === 'string' && td.label) t.label = td.label;
    t.steps.forEach((cell, i) => {
      const step = td.steps?.[i];
      cell.on = !!step?.on;
      cell.vel = bounded(step?.vel, 0.9);
    });
    t.length = Math.round(bounded(td.length, 16, 1, 16));
    t.useOwnLength = !!td.useOwnLength;
    for (const key of Object.keys(t.knobs)) {
      t.knobs[key] = bounded(td.knobs?.[key], t.knobs[key]);
    }
    t.gain = bounded(td.gain, 0.9);
    t.pan = bounded(td.pan, 0, -1, 1);
    t.mute = !!td.mute;
    t.solo = !!td.solo;
    project.tracks.push(t);
  }
  return project;
}
