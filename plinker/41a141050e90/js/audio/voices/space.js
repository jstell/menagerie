import { noiseSource, ping } from './primitives.js';

// One-shot science fiction effects. Each partial has an independent pitch
// envelope so short impacts and longer sweeps share the same two controls.
function effect(name, emoji, color, play) {
  return {
    name, emoji, color, defaults: { pitch: 0.5, decay: 0.5 },
    trigger(ctx, dest, time, knobs, velocity = 1) {
      const pitch = 2 ** (knobs.pitch * 2 - 1);
      const stretch = 0.4 + knobs.decay * 1.2;
      function sweep(type, from, to, duration, level, offset = 0) {
        const start = time + offset;
        const end = start + duration * stretch;
        const noise = type === 'noise';
        const source = noise ? noiseSource(ctx) : ctx.createOscillator();
        const tone = noise ? ctx.createBiquadFilter() : source;
        if (noise) {
          tone.type = 'bandpass';
          source.connect(tone);
        } else tone.type = type;
        tone.frequency.setValueAtTime(from * pitch, start);
        tone.frequency.exponentialRampToValueAtTime(to * pitch, start + (end-start)*.42);
        const gain = ctx.createGain();
        ping(gain, start, level * velocity, end-start);
        tone.connect(gain).connect(dest);
        source.start(start);
        source.stop(end + .01);
      }
      play(sweep);
    },
  };
}

export const spaceVoices = {
  impact: effect('Meteor', '☄️', '#ff9960', s => {
    s('sine', 155, 36, .72, .82);
    s('noise', 1800, 88, .4, .45);
  }),
  phaser: effect('Laser', '🔫', '#61efff', s => {
    s('triangle', 1560, 95, .42, .42);
    s('sine', 2200, 150, .33, .12);
  }),
  jet: effect('Thruster', '🚀', '#ff7651', s => {
    s('noise', 3800, 420, .58, .86);
    s('sawtooth', 91, 52, .34, .11);
  }),
  beacon: effect('Satellite', '🛰️', '#ffc453', s => {
    s('sine', 1070, 1040, .38, .23);
    s('sine', 1070, 1040, .45, .11, .12);
  }),
  saucer: effect('UFO', '🛸', '#a981ff', s => {
    s('sine', 245, 792, .76, .32);
    s('sine', 252, 830, .76, .25);
  }),
  robot: effect('Robot', '🤖', '#8cffbc', s => {
    s('square', 450, 433, .1, .13);
    s('square', 762, 780, .09, .11, .065);
    s('triangle', 362, 175, .22, .3, .127);
  }),
};
