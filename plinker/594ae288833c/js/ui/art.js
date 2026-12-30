import { TONES } from '../audio/voices/tones.js';
// Resolve relative to the module so the versioned Menagerie build and local
// server share the same asset paths. Keys come from the voice/scene registry.
export const instrumentURL = key => new URL(`../../assets/instruments/${key}.webp`, import.meta.url);
export const sceneURL = id => new URL(`../../assets/scenes/${id}.webp`, import.meta.url);

export function instrument(key) {
  if (TONES[key]) return '<span class="musical" aria-hidden="true">♫</span>';
  return `<img src="${instrumentURL(key)}" alt="" draggable="false">`;
}

const motions = {
  swing: ['windsign', 'cowbell', 'windchime', 'screendoor', 'beacon', 'saucer'],
  strike: ['hammer', 'chop', 'woodpecker', 'ratchet', 'saw', 'wrenchdrop'],
  hop: ['frog', 'cricket', 'ballbounce', 'jet', 'dogbark', 'rooster'],
  shake: ['twig', 'drill', 'sander', 'paintcan', 'nailgun', 'trough', 'compressor'],
};
export const motion = key => Object.keys(motions).find(m => motions[m].includes(key)) || 'lift';
