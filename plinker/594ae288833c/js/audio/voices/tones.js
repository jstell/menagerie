// Tuned accompaniment for the demos. Each partial has its own weight,
// damping and small pitch drift, so the attack is brighter than the tail.
function tone(name, root, partials, attack, sustain, level) {
  return {
    name, root, melodic: true, emoji: '♫', color: '#b39aff',
    defaults: { brightness: 0.5, sustain: 0.5 },
    trigger(ctx, dest, time, knobs, velocity = 1, note = root) {
      const hz = 440 * 2 ** ((note - 69) / 12);
      const length = sustain * (0.4 + knobs.sustain * 1.2);
      partials.forEach(([ratio, weight, damping], i) => {
        if (hz * ratio > ctx.sampleRate * 0.46) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const peak = velocity * weight * level * (i ? 0.25 + knobs.brightness * 1.5 : 1);
        const end = time + attack + length * damping;
        osc.frequency.value = hz * ratio;
        osc.detune.setValueAtTime(attack < 0.02 ? 15 : -5, time);
        osc.detune.linearRampToValueAtTime(attack < 0.02 ? 0.1 : -0.1, time + 0.05);
        gain.gain.setValueAtTime(0, time);
        gain.gain.linearRampToValueAtTime(peak, time + attack);
        gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * 0.18), time + attack + length * damping * 0.39);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        osc.connect(gain).connect(dest);
        osc.start(time);
        osc.stop(end + 0.01);
      });
    },
  };
}

export const TONES = {
  bass: tone('Upright', 38, [[1,1,1],[2,.54,.67],[3.006,.26,.4],[4.02,.13,.21],[8.1,.12,.044]], .006, 1.25, .42),
  rosewood: tone('Rosewood', 62, [[1,1,1],[2,.12,.34],[4.015,.38,.28],[9.17,.18,.105],[13.8,.06,.05]], .003, 1.12, .335),
  keys: tone('Felt keys', 60, [[1,1,1],[1.003,.42,.85],[2.001,.33,.67],[3.005,.16,.38],[4.01,.1,.21],[7.05,.09,.07]], .008, 2.25, .235),
  tines: tone('Tines', 69, [[1,1,1],[2.003,.25,.44],[2.996,.11,.35],[5.96,.26,.18],[9.51,.13,.089]], .003, 1.85, .27),
  haze: tone('Halo', 57, [[1,1,1],[.996,.43,.9],[1.502,.32,.81],[2.003,.28,.74],[3.008,.1,.58]], .125, 3.2, .185),
};
