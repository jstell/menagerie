// Audio engine: master bus with a procedural convolution reverb send and a
// limiter so overlapping transients (drips, pecks, cans) don't clip. buildBus
// is shared by the live engine and the offline (export) renderer so they sound
// identical.

// A synthetic impulse response: exponentially-decaying stereo noise. No asset.
function makeImpulse(ctx, seconds = 2.4, decay = 3.2) {
  const rate = ctx.sampleRate;
  const len = Math.max(1, Math.floor(rate * seconds));
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) {
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
  }
  return buf;
}

// withReverb=false skips building the convolver entirely — used by offline
// export when reverb is 0, so a dry bounce pays no convolution cost.
export function buildBus(ctx, reverbAmount = 0, withReverb = true) {
  const master = ctx.createGain();
  master.gain.value = 0.8;

  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;

  // Dry path.
  master.connect(limiter);

  // Wet (reverb) send: master -> convolver -> wet gain -> limiter.
  let setReverb = () => {};
  if (withReverb) {
    const reverb = ctx.createConvolver();
    reverb.buffer = makeImpulse(ctx);
    const wet = ctx.createGain();
    wet.gain.value = reverbAmount * 0.7; // map 0..1 to a sane wet level
    master.connect(reverb).connect(wet).connect(limiter);
    setReverb = (v) => { wet.gain.value = Math.max(0, Math.min(1, v)) * 0.7; };
  }

  limiter.connect(ctx.destination);

  // Denormal guard. IIR filter tails (esp. lowpass) decay into denormal floats;
  // feeding those to the DynamicsCompressor makes its envelope follower ~1000x
  // slower (janky playback, glacial offline export). An inaudible DC offset
  // (-80 dB) keeps the limiter's input in normal float range. One node, global.
  const dc = ctx.createConstantSource();
  dc.offset.value = 1e-4;
  dc.connect(limiter);
  dc.start();

  return { master, limiter, setReverb };
}

export function createEngine() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const ctx = new Ctx();
  const bus = buildBus(ctx);
  return {
    ctx,
    master: bus.master,
    setVolume: (v) => { bus.master.gain.value = v; },
    setReverb: bus.setReverb,
    resume: () => ctx.resume(),
  };
}
