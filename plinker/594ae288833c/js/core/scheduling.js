// Timing + trigger logic shared by the live transport and the offline renderer.
import { buildBus } from '../audio/engine.js';
import { preloadSamples, projectSampleNames } from '../audio/samples.js';

export const STEPS_PER_BEAT = 4; // 16th-note grid

export const secondsPerStep = (bpm) => 60 / bpm / STEPS_PER_BEAT;

// Solo wins over mute: if anything is soloed, only soloed tracks play.
export function activeTracks(tracks) {
  const soloed = tracks.filter((t) => t.solo);
  const pool = soloed.length ? soloed : tracks;
  return pool.filter((t) => !t.mute);
}

export const trackLen = (t, globalLen) => (t.useOwnLength ? t.length : globalLen);

// A short track keeps its phase across bar boundaries. Each bar can have
// different notes, while the underlying pulse continues uninterrupted.
export function barAt(tick, transport) {
  return Math.floor(tick / transport.length) % (transport.bars || 1);
}
export function stepAt(tick, track, transport) {
  return 16 * barAt(tick, transport) + tick % trackLen(track, transport.length);
}

// A track's output: gain -> (pan) -> master. Returned setters let the UI live-update.
export function buildTrackOut(ctx, t, master) {
  const g = ctx.createGain();
  g.gain.value = t.gain ?? 0.9;
  let pan = null;
  if (ctx.createStereoPanner) {
    pan = ctx.createStereoPanner();
    pan.pan.value = t.pan ?? 0;
    g.connect(pan).connect(master);
  } else {
    g.connect(master);
  }
  return {
    input: g,
    setGain: (v) => { g.gain.value = v; },
    setPan: (v) => { if (pan) pan.pan.value = v; },
  };
}

// Fire every active track that has a hit on this global tick.
export function triggerStep(ctx, project, tick, time, destFor, onHit) {
  const sps = secondsPerStep(project.transport.bpm);
  const swing = project.transport.swing || 0;
  for (const t of activeTracks(project.tracks)) {
    const cell = t.steps[stepAt(tick, t, project.transport)];
    if (cell && cell.on) {
      const at = time + (tick % 2 ? swing * sps : 0);
      // Count preceding hits, not rests, so even a straight quarter-note
      // rhythm alternates takes identically during playback and export.
      let take = 0;
      if (t.voice.layers?.length) {
        const index = stepAt(tick, t, project.transport);
        for (let i = 0; i < index; i++) if (t.steps[i].on) take++;
        take += Math.floor(tick / (project.transport.length * (project.transport.bars || 1)));
      }
      t.voice.trigger(ctx, destFor(t), at, t.knobs, cell.vel ?? 0.9, cell.note, take);
      if (onHit) onHit(t, at);
    }
  }
}

// Short metronome blip (accented on the downbeat).
export function metronomeClick(ctx, dest, time, accent) {
  const o = ctx.createOscillator();
  o.frequency.value = accent ? 1600 : 1000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, time);
  g.gain.exponentialRampToValueAtTime(accent ? 0.35 : 0.2, time + 0.002);
  g.gain.exponentialRampToValueAtTime(0.0001, time + 0.04);
  o.connect(g).connect(dest);
  o.start(time);
  o.stop(time + 0.05);
}

// Offline bounce: replay the schedule into an OfflineAudioContext and return
// the rendered AudioBuffer. Runs faster than real time.
export async function renderProject(project, { loops = 2, tail = 1.5 } = {}) {
  const sr = 44100;
  const sps = secondsPerStep(project.transport.bpm);
  const totalSteps = project.transport.length * (project.transport.bars || 1) * loops;
  const duration = totalSteps * sps + tail;
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * sr), sr);
  // Sample-backed voices read the cache synchronously; make sure it's warm
  // before scheduling, or they'd render their synth fallbacks instead.
  await preloadSamples(ctx, projectSampleNames(project));
  const rev = project.transport.reverb || 0;
  const { master } = buildBus(ctx, rev, rev > 0);

  master.gain.value = project.transport.master;
  const outs = new Map();
  for (const t of project.tracks) outs.set(t, buildTrackOut(ctx, t, master).input);

  for (let tick = 0; tick < totalSteps; tick++) {
    triggerStep(ctx, project, tick, tick * sps, (tr) => outs.get(tr));
  }
  return ctx.startRendering();
}
