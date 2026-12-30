// Live transport: look-ahead scheduler driving the real AudioContext, plus
// tap-to-record (with a 1-bar count-in) and an optional metronome.
import {
  secondsPerStep, triggerStep, metronomeClick, stepAt, STEPS_PER_BEAT,
} from '../core/scheduling.js';

const LOOKAHEAD_MS = 25;
const SCHEDULE_AHEAD = 0.1;

export function createTransport(engine, project, hooks = {}) {
  let playing = false;
  let timer = null;
  let tick = 0;            // monotonic step counter
  let nextTime = 0;        // audio time of the next step
  let firstTick = 0;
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
    const countIn = armedRecord && t < firstTick;
    if (!countIn) triggerStep(engine.ctx, project, t, time, (tr) => tr._io.input, (tr, at) => {
      atTime(at, () => hooks.onTrigger?.(tr));
    });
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
        if (armedRecord && !recording && t >= firstTick) {
          recording = true;
          hooks.onRecordStart?.();
        }
        hooks.onStep?.(armedRecord && t < firstTick ? t + project.transport.length : t);
      });

      nextTime += sps();
      tick += 1;
    }
  }

  function start({ record = false, bar = 0 } = {}) {
    if (playing) return;
    playing = true;
    firstTick = bar * project.transport.length;
    tick = record ? firstTick - project.transport.length : firstTick;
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
    const nearest = stepAt(Math.max(firstTick, closest.tick), track, project.transport);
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
