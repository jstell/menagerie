// Live transport: look-ahead scheduler driving the real AudioContext, plus
// tap-to-record (with a 1-bar count-in) and an optional metronome.
import {
  secondsPerStep, triggerStep, metronomeClick, trackLen, STEPS_PER_BEAT,
} from '../core/scheduling.js';

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD = 0.1;

export function createTransport(engine, project, hooks = {}) {
  let playing = false;
  let timer = null;
  let tick = 0;            // monotonic step counter
  let nextTime = 0;        // audio time of the next step
  let run = 0;            // invalidate queued UI events on stop
  const recent = [];       // actual swung grid times for live quantization
  let armedRecord = false; // record requested
  let recording = false;   // past the count-in, actually capturing

  const sps = () => secondsPerStep(project.transport.bpm);

  function atTime(time, callback) {
    const id = run;
    setTimeout(() => {
      if (run === id) callback();
    }, Math.max(0, (time - engine.ctx.currentTime) * 1000));
  }

  function scheduleTick(t, time) {
    triggerStep(engine.ctx, project, t, time, (tr) => tr._io.input, (tr, at) => {
      atTime(at, () => hooks.onTrigger?.(tr));
    });
    const countIn = armedRecord && t < project.transport.length;
    if ((project.transport.metronome || countIn) && t % STEPS_PER_BEAT === 0) {
      metronomeClick(engine.ctx, engine.master, time, t % project.transport.length === 0);
    }
  }

  function loop() {
    const now = engine.ctx.currentTime;
    // Don't replay an entire backlog after a suspended browser tab.
    if (nextTime < now - 0.25) nextTime = now;
    while (nextTime < now + SCHEDULE_AHEAD) {
      const t = tick;
      scheduleTick(t, nextTime);
      const at = nextTime + (t % 2 ? project.transport.swing * sps() : 0);
      recent.push({ tick: t, at });
      if (recent.length > 5) recent.shift();
      atTime(at, () => {
        if (armedRecord && !recording && t >= project.transport.length) {
          recording = true;
          hooks.onRecordStart?.();
        }
        hooks.onStep?.(t);
      });

      nextTime += sps();
      tick += 1;
    }
  }

  function start({ record = false } = {}) {
    if (playing) return;
    playing = true;
    tick = 0;
    nextTime = engine.ctx.currentTime + 0.06;
    recent.length = 0;
    armedRecord = record;
    recording = false;
    timer = setInterval(loop, LOOKAHEAD_MS);
    hooks.onPlay && hooks.onPlay({ record });
  }

  function stop() {
    if (!playing) return;
    playing = false;
    run++;
    clearInterval(timer);
    timer = null;
    armedRecord = recording = false;
    hooks.onStop && hooks.onStop();
  }

  // Quantize a live tap to the nearest step of the given track.
  function recordTap(track) {
    if (!recording) return false;
    const now = engine.ctx.currentTime;
    const next = { tick, at: nextTime + (tick % 2 ? project.transport.swing * sps() : 0) };
    const closest = recent.reduce((a, b) =>
      Math.abs(a.at - now) <= Math.abs(b.at - now) ? a : b, next);
    const nearest = closest.tick % trackLen(track, project.transport.length);
    track.steps[nearest].on = true;
    track.steps[nearest].vel = 0.9;
    hooks.onCellChange && hooks.onCellChange(track, nearest);
    return true;
  }

  return {
    get playing() { return playing; },
    get recording() { return recording; },
    get armed() { return armedRecord; },
    start,
    stop,
    recordTap,
  };
}
