// Sample buffer cache for sample-backed voices (assets/samples/*.mp3,
// generated at dev time by tools/generate-samples.sh — runtime never touches
// the network beyond this same-origin fetch). Voices read the cache
// synchronously inside trigger(); preloadSamples() warms it on project load
// and before offline export. A missing/failed file simply stays uncached and
// the voice plays its synth fallback instead.

const cache = new Map();   // name -> AudioBuffer
const pending = new Map(); // name -> Promise<AudioBuffer|null>

export const getSample = (name) => cache.get(name) || null;

export function loadSample(ctx, name) {
  if (cache.has(name)) return Promise.resolve(cache.get(name));
  if (pending.has(name)) return pending.get(name);
  // Resolve against this module, not the page, so any page depth works.
  const p = fetch(new URL(`../../assets/samples/${name}.mp3`, import.meta.url))
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.arrayBuffer(); })
    // decodeAudioData resamples to the decoding context's rate; the buffer is
    // then usable from any context (sources resample again if rates differ).
    .then((ab) => ctx.decodeAudioData(ab))
    .then((buf) => { cache.set(name, buf); return buf; })
    .catch(() => { pending.delete(name); return null; });
  pending.set(name, p);
  return p;
}

export function preloadSamples(ctx, names) {
  return Promise.all([...new Set(names)].filter(Boolean).map((n) => loadSample(ctx, n)));
}

export const voiceSamples = voice => voice?.sample ? [voice.sample, ...(voice.layers || [])] : [];

// Every sample a project's tracks could need.
export const projectSampleNames = (project) =>
  project.tracks.flatMap(t => voiceSamples(t.voice));
