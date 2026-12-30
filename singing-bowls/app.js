"use strict";
/* Singing Bowls — live modal synthesis + canvas visuals. No libraries. */

/* ============================================================= *
 *  MATERIAL & SCALE DATA
 *  Partials are inharmonic (bell-like flexural modes). Each is
 *  {r: freq ratio to fundamental, g: relative gain, d: decay seconds}.
 *  Higher modes are quieter and decay faster. `beat` is the relative
 *  frequency split between each mode's two voices (the shimmer).
 * ============================================================= */
const MATERIALS = {
  metal: {
    label: "Himalayan metal",
    partials: [
      { r: 1.00, g: 1.00, d: 22 },
      { r: 2.71, g: 0.55, d: 13 },
      { r: 5.18, g: 0.30, d: 7.5 },
      { r: 8.69, g: 0.17, d: 4.5 },
      { r: 13.0, g: 0.09, d: 2.8 },
      { r: 18.2, g: 0.045, d: 1.8 },
    ],
    beat: 0.004,        // ~2 Hz shimmer on the fundamental
    noise: 0.16,        // stick-slip texture amount
    noiseLP: 2400,      // friction noise colour
    tilt: 7000,         // body low-pass
    rubAttack: 1.1,     // seconds to swell in fully
    body: {
      base: "#caa05a", deep: "#3a2a14", rim: "#ffe7a8",
      spec: "#fff6df", inner: "#241a0e", translucent: 0,
    },
  },
  crystal: {
    label: "Crystal / quartz",
    partials: [
      { r: 1.00, g: 1.00, d: 40 },
      { r: 2.76, g: 0.22, d: 16 },
      { r: 5.40, g: 0.07, d: 7 },
    ],
    beat: 0.0016,
    noise: 0.05,
    noiseLP: 3600,
    tilt: 9000,
    rubAttack: 1.7,
    body: {
      base: "#d7c6f2", deep: "#5a4a86", rim: "#ffffff",
      spec: "#ffffff", inner: "#b6a6e0", translucent: 0.55,
    },
  },
  glass: {
    label: "Glass",
    partials: [
      { r: 1.00, g: 1.00, d: 11 },
      { r: 2.71, g: 0.42, d: 6 },
      { r: 5.12, g: 0.18, d: 3 },
      { r: 8.40, g: 0.07, d: 1.6 },
    ],
    beat: 0.006,        // faster shimmer
    noise: 0.08,
    noiseLP: 4200,
    tilt: 11000,
    rubAttack: 0.8,
    body: {
      base: "#a7e4ef", deep: "#1d4a57", rim: "#ffffff",
      spec: "#ffffff", inner: "#7fc6d6", translucent: 0.62,
    },
  },
  ceramic: {
    label: "Ceramic",
    partials: [
      { r: 1.00, g: 1.00, d: 5.5 },
      { r: 2.42, g: 0.50, d: 3 },
      { r: 4.12, g: 0.28, d: 1.8 },
      { r: 6.55, g: 0.14, d: 1.0 },
      { r: 9.10, g: 0.06, d: 0.6 },
    ],
    beat: 0.003,
    noise: 0.20,
    noiseLP: 1800,
    tilt: 4200,
    rubAttack: 0.6,
    body: {
      base: "#dcae8a", deep: "#4a2f1e", rim: "#ffe9d4",
      spec: "#fff2e3", inner: "#7a513a", translucent: 0,
    },
  },
};

// Seven bowls, C major diatonic, C4..B4. Lowest = biggest = leftmost.
const SCALE = [
  { name: "C", freq: 261.63 },
  { name: "D", freq: 293.66 },
  { name: "E", freq: 329.63 },
  { name: "F", freq: 349.23 },
  { name: "G", freq: 392.00 },
  { name: "A", freq: 440.00 },
  { name: "B", freq: 493.88 },
];

const motionMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
const motionKey = "singing-bowls.motion";
let motionChoice = new URLSearchParams(location.search).get("motion");
if (!["on", "off"].includes(motionChoice)) {
  motionChoice = null;
  try { motionChoice = localStorage.getItem(motionKey); } catch { /* private browsing */ }
}
let reduceMotion = motionChoice ? motionChoice === "off" : motionMedia.matches;

/* ============================================================= *
 *  AUDIO ENGINE
 * ============================================================= */
let audio = null;

// Side taps leave the mix unchanged. Track weather rumble separately from
// the brighter leaves, water and radio sounds, after the ambience switch.
class SceneMeter {
  constructor(ctx) {
    this.node = ctx.createAnalyser();
    this.node.fftSize = 2048;
    this.node.smoothingTimeConstant = 0.64;
    this.bins = new Float32Array(this.node.frequencyBinCount);
    this.split = Math.ceil(165 * this.node.fftSize / ctx.sampleRate);
  }

  read() {
    this.node.getFloatFrequencyData(this.bins);
    let low = 0, high = 0;
    for (let i=1; i<this.bins.length; i++) {
      const power = 10 ** (this.bins[i] / 10);
      if (i < this.split) low += power;
      else high += power;
    }
    this.low = Math.sqrt(low);
    this.high = Math.sqrt(high);
  }
}

const atmosphere = { wind:0, bass:0, flash:0, drum:0, age:20, x:0.85, y:0.75 };
function measureEnvironment(now) {
  if (!audio) return atmosphere;
  const { weather, percussion } = audio;
  weather.read();
  percussion.read();
  atmosphere.wind = Math.min(1, weather.high*83 + weather.low*18);
  atmosphere.bass = Math.min(1, weather.low*48);
  atmosphere.drum = Math.min(1, (percussion.low+percussion.high)*5);
  atmosphere.age = Wood.hitAt ? Math.min(20, Math.max(0, now-Wood.hitAt)/1000) : 20;
  atmosphere.x = (Wood.hitX ?? Wood.x)/W;
  atmosphere.y = (Wood.key === "aurora" ? Wood.topY+Wood.s : Wood.y-Wood.s*0.5)/H;
  const since = (audio.ctx.currentTime - Ambience.current?.lightning)*1000;
  atmosphere.flash = since >= 0 ? Math.exp(-since/520) : 0;
  return atmosphere;
}

class AudioEngine {
  constructor() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    this.ctx = new Ctx();

    // master chain: [voices] -> dry + reverb -> compressor -> volume -> out
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.8;

    this.comp = this.ctx.createDynamicsCompressor();
    this.comp.threshold.value = -10;
    this.comp.knee.value = 28;
    this.comp.ratio.value = 3.5;
    this.comp.attack.value = 0.006;
    this.comp.release.value = 0.25;

    this.dry = this.ctx.createGain();
    this.dry.gain.value = 0.82;
    this.wet = this.ctx.createGain();
    this.wet.gain.value = 0.34;

    this.reverb = this.ctx.createConvolver();
    this.reverb.buffer = this._makeImpulse(3.6, 2.6);

    this.dry.connect(this.comp);
    this.reverb.connect(this.wet);
    this.wet.connect(this.comp);
    this.comp.connect(this.master);
    this.master.connect(this.ctx.destination);

    // ambience bed bypasses the compressor so bowl strikes never pump it
    this.amb = this.ctx.createGain();
    this.amb.gain.value = 1;
    this.amb.connect(this.master);
    this.weather = new SceneMeter(this.ctx);
    this.percussion = new SceneMeter(this.ctx);
    this.amb.connect(this.weather.node);

    // shared white-noise buffer for stick-slip friction
    this.noiseBuffer = this._makeNoise(2.0);
  }

  // swap the acoustic space (impulse + wet level) to match the scene
  setSpace(spec) {
    this.reverb.buffer = this._makeImpulse(spec.sec, spec.dec);
    this.wet.gain.setTargetAtTime(spec.wet, this.ctx.currentTime, 0.8);
  }

  busConnect(node) {
    node.connect(this.dry);
    node.connect(this.reverb);
  }

  _makeNoise(seconds) {
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _makeImpulse(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        // soft, smooth tail with a touch of early diffusion
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay);
      }
    }
    return buf;
  }
}

/* One playable bowl: a bank of detuned oscillator pairs + friction noise. */
class BowlVoice {
  constructor(engine, materialKey, freq, pan) {
    this.engine = engine;
    this.ctx = engine.ctx;
    this.freq = freq;
    this.level = 0;        // visual loudness estimate (0..1+)
    this._rubTarget = 0;   // current rub intensity
    // Keep the attack and resonance together as the material or pitch changes.
    this.position = this.ctx.createStereoPanner();
    this.position.pan.value = pan;
    this.meter = this.ctx.createAnalyser();
    this.meter.fftSize = 1024;
    this.samples = new Float32Array(this.meter.fftSize);
    this.position.connect(this.meter);
    this.engine.busConnect(this.position);
    this.build(materialKey);
  }

  build(materialKey, freq) {
    if (freq) this.freq = freq;
    if (this.out) this.dispose();
    const ctx = this.ctx;
    const m = MATERIALS[materialKey];
    this.mat = m;

    this.out = ctx.createGain();
    this.out.gain.value = 0.85;

    this.tone = ctx.createBiquadFilter();
    this.tone.type = "lowpass";
    this.tone.frequency.value = m.tilt;
    this.tone.Q.value = 0.3;
    this.tone.connect(this.out);
    this.out.connect(this.position);

    // modal partials, each split into two detuned voices for beating
    this.partials = m.partials.map((p, i) => {
      const env = ctx.createGain();
      env.gain.value = 0;
      env.connect(this.tone);

      const f = this.freq * p.r;
      const split = f * m.beat * (1 + i * 0.15); // higher modes beat a bit wider
      const oscs = [];
      for (let k = 0; k < 2; k++) {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = f + (k === 0 ? -split / 2 : split / 2);
        // Unequal excitation keeps the fundamental audible at the beat trough.
        // Preserve the pair's peak gain while letting upper modes shimmer more.
        const balance = ctx.createGain();
        const bias = i === 0 ? 0.38 : 0.16;
        balance.gain.value = k === 0 ? 1 + bias : 1 - bias;
        o.connect(balance);
        balance.connect(env);
        o.start();
        oscs.push(o);
      }
      return { env, oscs, def: p };
    });

    // stick-slip friction layer (only audible while rubbing)
    this.noise = ctx.createBufferSource();
    this.noise.buffer = this.engine.noiseBuffer;
    this.noise.loop = true;
    this.noiseFilt = ctx.createBiquadFilter();
    this.noiseFilt.type = "bandpass";
    this.noiseFilt.frequency.value = m.noiseLP;
    this.noiseFilt.Q.value = 0.7;
    this.noiseGain = ctx.createGain();
    this.noiseGain.gain.value = 0;
    this.noise.connect(this.noiseFilt);
    this.noiseFilt.connect(this.noiseGain);
    this.noiseGain.connect(this.tone);
    this.noise.start();
  }

  dispose() {
    try {
      this.partials.forEach((p) => p.oscs.forEach((o) => { o.stop(); o.disconnect(); }));
      this.noise.stop(); this.noise.disconnect();
      this.noiseFilt.disconnect(); this.noiseGain.disconnect();
      this.tone.disconnect(); this.out.disconnect();
    } catch (e) { /* already gone */ }
  }

  // sustained rubbing — drive fundamental + low partials, swell with intensity
  rub(intensity) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this._rubTarget = intensity;
    const m = this.mat;
    const atk = m.rubAttack;

    this.partials.forEach((p, i) => {
      // rubbing locks onto the lowest mode; upper modes barely sound
      const weight = i === 0 ? 1 : i === 1 ? 0.34 : i === 2 ? 0.10 : 0.03;
      const target = intensity * p.def.g * weight * 0.5;
      p.env.gain.setTargetAtTime(target, t, atk * 0.4);
    });

    const nz = intensity * m.noise * 0.5;
    this.noiseGain.gain.setTargetAtTime(nz, t, 0.08);
    // sweep the friction colour up a touch as you push harder
    this.noiseFilt.frequency.setTargetAtTime(m.noiseLP * (0.7 + intensity * 0.8), t, 0.1);
  }

  // released the rim — let it ring out naturally
  endRub() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this._rubTarget = 0;
    this.partials.forEach((p, i) => {
      const d = p.def.d;
      // sustained energy keeps ringing; release roughly on the modal decay
      p.env.gain.setTargetAtTime(0, t, Math.max(0.6, d * 0.22));
    });
    this.noiseGain.gain.setTargetAtTime(0, t, 0.18);
  }

  // is there audible energy left in the modal bank?
  isRinging() {
    return this.partials.some((p) => p.env.gain.value > 0.003);
  }

  // a hand rests on the rim — the shimmer dies at the touch, the low
  // hum softens away over a beat, like a real palm settling on metal
  damp() {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this._rubTarget = 0;
    this.partials.forEach((p, i) => {
      const g = p.env.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.setTargetAtTime(0, t, Math.max(0.05, 0.18 / (i + 1)));
    });
    this.noiseGain.gain.cancelScheduledValues(t);
    this.noiseGain.gain.setValueAtTime(this.noiseGain.gain.value, t);
    this.noiseGain.gain.setTargetAtTime(0, t, 0.03);

    // contact thud: flesh on metal, scaled by how loud the bowl was
    const loud = Math.min(1, this.level);
    if (loud > 0.05) {
      const tick = ctx.createBufferSource();
      tick.buffer = this.engine.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 240;
      bp.Q.value = 0.6;
      const tg = ctx.createGain();
      tg.gain.value = 0;
      tick.connect(bp); bp.connect(tg); tg.connect(this.position);
      tg.gain.setValueAtTime(0.07 * loud, t);
      tg.gain.exponentialRampToValueAtTime(0.0006, t + 0.09);
      tick.start(t);
      tick.stop(t + 0.15);
      tick.onended = () => { tick.disconnect(); bp.disconnect(); tg.disconnect(); };
    }

    // the glow eases down with the hum rather than snapping off
    this.level = Math.min(this.level, 0.4);
  }

  // a strike — excite every mode at once, sharp attack then modal decay
  strike(level, bright) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    this.partials.forEach((p, i) => {
      const def = p.def;
      // bright (flick) tilts energy toward upper partials and shortens decay
      const tilt = bright ? Math.pow(i + 1, 0.5) : 1;
      const peak = level * def.g * tilt * (bright ? 0.55 : 0.7);
      const dec = def.d * (bright ? 0.45 : 1);
      const g = p.env.gain;
      g.cancelScheduledValues(t);
      g.setValueAtTime(Math.max(0.0001, g.value), t);
      g.linearRampToValueAtTime(peak, t + (bright ? 0.002 : 0.004));
      g.setTargetAtTime(0, t + 0.01, dec * 0.32);
    });

    // contact transient: a short filtered-noise tick
    const tick = ctx.createBufferSource();
    tick.buffer = this.engine.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = bright ? 5200 : 2600;
    bp.Q.value = 0.8;
    const tg = ctx.createGain();
    tg.gain.value = 0;
    tick.connect(bp); bp.connect(tg); tg.connect(this.position);
    const tl = level * (bright ? 0.18 : 0.12);
    tg.gain.setValueAtTime(tl, t);
    tg.gain.exponentialRampToValueAtTime(0.0006, t + (bright ? 0.06 : 0.11));
    tick.start(t);
    tick.stop(t + 0.2);
    tick.onended = () => { tick.disconnect(); bp.disconnect(); tg.disconnect(); };

    this.level = Math.min(1.4, this.level + level * (bright ? 0.8 : 1.0));
  }
}

/* ============================================================= *
 *  SCENE SOUNDSCAPES
 *  Each scene gets a synthesized ambient bed and its own acoustic
 *  space. Beds cross-fade on scene change; a topbar toggle mutes.
 * ============================================================= */
const SCENE_AUDIO = {
  storm:  { verb: { sec: 3.8, dec: 2.5, wet: 0.28 } },
  river:  { verb: { sec: 2.6, dec: 2.8, wet: 0.22 } },
  dusk:   { verb: { sec: 3.2, dec: 2.6, wet: 0.30 } },  // intimate evening air
  aurora: { verb: { sec: 4.6, dec: 2.4, wet: 0.36 } },  // open sky
  ocean:  { verb: { sec: 5.5, dec: 2.2, wet: 0.40 } },  // deep water
  cosmos: { verb: { sec: 7.5, dec: 2.0, wet: 0.46 } },  // vast hall
};

const Ambience = {
  buffers: new Map(),
  enabled: true,
  level: 0.5,          // bed gain inside the ambience bus
  current: null,       // {gain, nodes[], timers[]}

  setScene(key) {
    if (!audio) return;
    this._fadeOut(this.current);
    this.current = this._build(key);
  },

  toggle() {
    this.enabled = !this.enabled;
    const button = document.getElementById("amb-btn");
    button.classList.toggle("off", !this.enabled);
    button.setAttribute("aria-pressed", this.enabled);
    button.querySelector("span").textContent = this.enabled ? "Ambience on" : "Ambience off";
    if (audio) {
      const gain = audio.amb.gain;
      const now = audio.ctx.currentTime;
      const start = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(start, now);
      gain.linearRampToValueAtTime(this.enabled ? 1 : 0, now + 0.55);
    }
  },

  _fadeOut(layer) {
    if (!layer) return;
    const t = audio.ctx.currentTime;
    layer.gain.gain.setTargetAtTime(0, t, 0.7);
    layer.timers.forEach(clearTimeout);
    setTimeout(() => {
      layer.nodes.forEach((n) => { try { n.stop?.(); n.disconnect(); } catch (e) {} });
      try { layer.gain.disconnect(); } catch (e) {}
    }, 2600);
  },

  _clip(key) {
    if (!this.buffers.has(key)) {
      const bytes = Uint8Array.from(atob(AMBIENCE_CLIPS[key]), ch => ch.charCodeAt(0));
      this.buffers.set(key, audio.ctx.decodeAudioData(bytes.buffer).catch(err => {
        this.buffers.delete(key);
        throw err;
      }));
    }
    return this.buffers.get(key);
  },

  _build(key) {
    const ctx = audio.ctx;
    const layer = { gain: ctx.createGain(), nodes: [], timers: [] };
    layer.gain.gain.value = 0;
    layer.gain.connect(audio.amb);
    layer.gain.gain.setTargetAtTime(this.level, ctx.currentTime, key === "storm" ? 0.65 : 1.4);

    const N = layer.nodes;
    const noiseSrc = () => {
      const n = ctx.createBufferSource();
      n.buffer = audio.noiseBuffer; n.loop = true; n.start();
      N.push(n);
      return n;
    };
    const lfo = (freq, depth, param) => {
      const o = ctx.createOscillator();
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = depth;
      o.connect(g); g.connect(param); o.start();
      N.push(o, g);
    };

    if (key === "storm" || key === "river") {
      // Decode once on demand. Ignore late resolutions from a previous scene.
      this._clip(key).then(buffer => {
        if (layer !== this.current) return;
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(layer.gain);
        source.start();
        N.push(source);
      }).catch(err => console.error("Could not decode ambience", key, err));
    }

    if (key === "storm") {
      this._clip("thunder").then(buffer => {
        if (layer !== this.current) return;
        const strike = () => {
          if (layer !== this.current) return;
          const roll = ctx.createBufferSource();
          roll.buffer = buffer;
          roll.playbackRate.value = 0.91 + Math.random()*0.14;
          roll.connect(layer.gain);
          // Use one clock so a suspended context delays both light and sound.
          layer.lightning = ctx.currentTime;
          roll.start(layer.lightning + 0.32);
          roll.onended = () => roll.disconnect();
          layer.timers[0] = setTimeout(strike, 13000 + Math.random()*9500);
        };
        layer.timers[0] = setTimeout(strike, 3200);
      }).catch(err => console.error("Could not decode thunder", err));
    }

    if (key === "dusk") {
      // warm low wind, slowly breathing
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 240; lp.Q.value = 0.4;
      const g = ctx.createGain(); g.gain.value = 0.14;
      noiseSrc().connect(lp); lp.connect(g); g.connect(layer.gain);
      lfo(0.06, 0.07, g.gain);
      lfo(0.045, 90, lp.frequency);
      N.push(lp, g);

      // two crickets with independent random chirp schedules
      for (let v = 0; v < 2; v++) {
        const osc = ctx.createOscillator();
        osc.frequency.value = 4100 + Math.random() * 600;
        const trem = ctx.createOscillator();
        trem.frequency.value = 26 + Math.random() * 14;
        // tremolo must be its own multiplicative stage: summing it into the
        // envelope param leaves the voice sounding between chirps (a param's
        // inputs add to its scheduled value, so gain never reaches 0)
        const tremStage = ctx.createGain(); tremStage.gain.value = 0.5;
        const tremG = ctx.createGain(); tremG.gain.value = 0.5;
        trem.connect(tremG); tremG.connect(tremStage.gain); // 0..1 flutter
        const am = ctx.createGain(); am.gain.value = 0;      // chirp envelope
        const out = ctx.createGain(); out.gain.value = 0.016;
        osc.connect(am); am.connect(tremStage); tremStage.connect(out); out.connect(layer.gain);
        osc.start(); trem.start();
        N.push(osc, trem, tremG, tremStage, am, out);
        const chirp = () => {
          const t = ctx.currentTime, dur = 0.35 + Math.random() * 0.6;
          am.gain.cancelScheduledValues(t);
          am.gain.setValueAtTime(0, t);
          am.gain.linearRampToValueAtTime(1, t + 0.05);
          am.gain.setValueAtTime(1, t + dur - 0.08);
          am.gain.linearRampToValueAtTime(0, t + dur);
          layer.timers.push(setTimeout(chirp, 900 + Math.random() * 3200));
        };
        layer.timers.push(setTimeout(chirp, 400 + Math.random() * 2000));
      }
    }

    if (key === "aurora") {
      // airy high shimmer
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass"; hp.frequency.value = 5200;
      const hg = ctx.createGain(); hg.gain.value = 0.012;
      noiseSrc().connect(hp); hp.connect(hg); hg.connect(layer.gain);
      lfo(0.05, 0.007, hg.gain);
      N.push(hp, hg);

      // slow breathing pad on high fifths (C–G–D), each with its own cycle
      [1046.5, 1568, 2349.3].forEach((f, i) => {
        const o = ctx.createOscillator();
        o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.002);
        const g = ctx.createGain(); g.gain.value = 0.008;
        o.connect(g); g.connect(layer.gain); o.start();
        lfo(0.05 + i * 0.023, 0.007, g.gain);
        N.push(o, g);
      });

      // occasional wind gusts
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 600; bp.Q.value = 0.5;
      const wg = ctx.createGain(); wg.gain.value = 0.02;
      noiseSrc().connect(bp); bp.connect(wg); wg.connect(layer.gain);
      lfo(0.03, 0.018, wg.gain);
      lfo(0.021, 260, bp.frequency);
      N.push(bp, wg);
    }

    if (key === "ocean") {
      // two overlapping wave layers: gain and cutoff ride slow LFOs
      [{ lf: 0.085, base: 420 }, { lf: 0.062, base: 300 }].forEach(({ lf, base }) => {
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass"; lp.frequency.value = base; lp.Q.value = 0.6;
        const g = ctx.createGain(); g.gain.value = 0.10;
        noiseSrc().connect(lp); lp.connect(g); g.connect(layer.gain);
        lfo(lf, 0.09, g.gain);
        lfo(lf, base * 0.8, lp.frequency);
        N.push(lp, g);
      });
      // sub rumble
      const sub = ctx.createOscillator();
      sub.type = "sine"; sub.frequency.value = 48;
      const sg = ctx.createGain(); sg.gain.value = 0.03;
      sub.connect(sg); sg.connect(layer.gain); sub.start();
      lfo(0.07, 0.02, sg.gain);
      N.push(sub, sg);
    }

    if (key === "cosmos") {
      // Slow radio-like glissandi moving across the stereo field.
      const carrier = ctx.createOscillator();
      carrier.frequency.value = 320;
      const signal = ctx.createGain();
      signal.gain.value = 0.005;
      const pan = ctx.createStereoPanner();
      carrier.connect(signal); signal.connect(pan); pan.connect(layer.gain);
      lfo(0.037, 123, carrier.frequency);
      lfo(0.087, 0.005, signal.gain);
      lfo(0.054, 0.85, pan.pan);
      carrier.start();
      N.push(carrier, signal, pan);
      // deep detuned drone with a whisper of a fifth
      [[55, 0.045], [55.28, 0.045], [82.41, 0.015]].forEach(([f, amp]) => {
        const o = ctx.createOscillator();
        o.frequency.value = f;
        const g = ctx.createGain(); g.gain.value = amp;
        o.connect(g); g.connect(layer.gain); o.start();
        N.push(o, g);
      });
      // very slow spectral sweep across soft noise
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass"; bp.frequency.value = 500; bp.Q.value = 1.2;
      const ng = ctx.createGain(); ng.gain.value = 0.014;
      noiseSrc().connect(bp); bp.connect(ng); ng.connect(layer.gain);
      lfo(0.013, 380, bp.frequency);
      lfo(0.019, 0.008, ng.gain);
      N.push(bp, ng);
    }

    return layer;
  },
};

/* ============================================================= *
 *  WOODEN COMPANIONS
 *  One woody-toned instrument per scene, drawn at the lower right.
 *  Wood = a few strongly-damped inharmonic partials + a knock of
 *  filtered noise; `soft` rounds the attack for mellow instruments.
 * ============================================================= */
const WOOD_SPECS = {
  mokugyo: { f: 384, drop: 0.05, amp: 1.7, parts: [
    { r: 1, g: 0.9, d: 0.20 }, { r: 1.83, g: 0.5, d: 0.11 }, { r: 2.66, g: 0.28, d: 0.07 }],
    nz: { f: 1250, q: 1.4, g: 0.5, d: 0.035 } },
  log: { f: 88, drop: 0.045, amp: 1.8, parts: [
    { r: 1, g: 1, d: 1.2 }, { r: 1.62, g: 0.4, d: 0.55 }, { r: 2.43, g: 0.2, d: 0.28 }],
    nz: { f: 320, q: 1, g: 0.5, d: 0.06 } },
};
const chimeSpec = (f) => ({ f, drop: 0.01, parts: [
  { r: 1, g: 0.7, d: 0.5 }, { r: 2.87, g: 0.22, d: 0.16 }],
  nz: { f: f * 2.2, q: 2, g: 0.22, d: 0.02 } });
const tongueSpec = (f) => ({ f, soft: true, drop: 0.015, amp: 1.6, parts: [
  { r: 1, g: 0.9, d: 1.0 }, { r: 2.92, g: 0.18, d: 0.3 }, { r: 4.3, g: 0.06, d: 0.14 }],
  nz: { f: 520, q: 1, g: 0.16, d: 0.045 } });

const CHIME_FREQS = [523.25, 587.33, 659.25, 783.99, 880];
const TONGUE_FREQS = [146.83, 196, 220];

const Wood = {
  key: "dusk",
  x: 0, y: 0, s: 80,     // anchor (center x, floor y) and scale
  anim: 0,               // hit flash 0..1
  tubes: Array.from({ length: 5 }, () => ({ swing: 0, vel: 0 })),
  flash: [0, 0, 0, 0, 0],      // per-tongue flash for the tongue drum

  setScene(key) { this.key = key; this.anim = 0; this.hitAt = 0; this.flash.fill(0); this.layout(); },

  layout() {
    this.s = Math.max(52, Math.min(Math.min(W, H) * 0.11, 96));
    if (H < 530) this.s = Math.min(this.s, H * 0.085);
    this.x = W - Math.min(W * 0.06, 70) - this.s * 1.15;
    this.y = H - this.s * 0.55 - 16;
    this.topY = (W < 650 && H > 420 ? 98 : 60) + this.s * 0.2;   // chimes hang from the sky, clear of the bowls
  },

  hitTest(x, y) {
    const s = this.s;
    if (this.key === "aurora") {
      return Math.abs(x - this.x) < s * 0.95 && y > this.topY - s * 0.2 && y < this.topY + s * 2.2;
    }
    return Math.abs(x - this.x) < s * 1.15 && y > this.y - s * 1.4 && y < this.y + s * 0.55;
  },

  zone(px) {
    const n = { aurora: 5, river: 5, ocean: 3, cosmos: 2 }[this.key];
    if (!n) return 0;
    if (this.key === "aurora") return this._tubeAt(px);
    if (this.key === "ocean") return this._tongueAt(px);
    return Math.max(0, Math.min(n-1, Math.floor(((px-this.x)/this.s+1)*n/2)));
  },

  play(px, level = 0.9) {
    dismissHint();
    this.hitX = Math.max(this.x-this.s, Math.min(this.x+this.s, px));
    const zone = this.zone(px);
    if (this.key === "river") {
      const f = CHIME_FREQS[zone] / 2;
      this._hit({ f, drop: 0.009, parts: [
        { r: 1, g: 1, d: 1.15 }, { r: 4, g: 0.3, d: 0.23 }, { r: 9.8, g: 0.08, d: 0.08 }],
        nz: { f: 1700, q: 1, g: 0.24, d: 0.024 } }, level);
      this.flash[zone] = 1;
    } else if (this.key === "storm") {
      const edge = Math.min(1, Math.abs(px-this.x)/this.s);
      this._hit({ f: 104 + 52*edge, drop: 0.16, parts: [
        { r: 1, g: 1-0.5*edge, d: 1.5 }, { r: 1.59, g: 0.26+0.38*edge, d: 0.48 },
        { r: 2.14, g: 0.16, d: 0.25 }], nz: { f: 620+1600*edge, q: 1, g: 0.23+0.25*edge, d: 0.09 } }, level);
    } else if (this.key === "dusk") {
      this._hit(WOOD_SPECS.mokugyo, level);
      this.anim = 1;
    } else if (this.key === "aurora") {
      this.strumAt(px, level);
    } else if (this.key === "ocean") {
      const i = this._tongueAt(px);
      this._hit(tongueSpec(TONGUE_FREQS[i]), level);
      this.flash[i] = 1;
    } else {
      this._hit({ ...WOOD_SPECS.log, f: zone ? 132 : 88 }, level);
      this.anim = 1;
    }
  },

  // Strike the tube nearest the contact point.
  strumAt(px, level = 0.8) {
    const i = this._tubeAt(px);
    this._hit(chimeSpec(CHIME_FREQS[i]), level);
    this.tubes[i].vel += 0.045 + level * 0.03;
    this.anim = Math.max(this.anim, 0.7);
    return i;
  },

  _tubeAt(px) {
    const rel = (px - this.x) / (this.s * 0.32) + 2;
    return Math.max(0, Math.min(4, Math.round(rel)));
  },

  _tongueAt(px) {
    const rel = (px - this.x) / (this.s * 0.43) + 1;
    return Math.max(0, Math.min(2, Math.round(rel)));
  },

  // gentle scene-appropriate punctuation for auto-play
  autoHit() {
    if (!audio) return;
    const lvl = 0.35 + Math.random() * 0.3;
    if (this.key === "dusk") {
      this.play(this.x, lvl);
      if (Math.random() < 0.5) setTimeout(() => { if (this.key === "dusk") this.play(this.x, lvl * 0.8); }, 170);
    } else if (this.key === "aurora") {
      let n = 2 + Math.floor(Math.random() * 3), t = 0;
      for (let k = 0; k < n; k++) {
        t += 90 + Math.random() * 170;
        setTimeout(() => { if (this.key === "aurora") this.play(this.x + (Math.random() - 0.5) * this.s * 1.6, lvl); }, t);
      }
    } else if (this.key === "ocean") {
      this.play(this.x + (Math.floor(Math.random() * 3) - 1) * this.s * 0.62, lvl);
    } else {
      this.play(this.x + (Math.random()-0.5)*this.s*1.7, lvl + 0.1);
    }
  },

  _hit(spec, level) {
    if (!audio) return;
    impact(this.hitX ?? this.x, this.key === "aurora" ? this.topY + this.s : this.y - this.s * 0.5,
      level, "#ffcb80");
    this.hitAt = performance.now();
    const ctx = audio.ctx, t = ctx.currentTime;
    const out = ctx.createGain();
    out.gain.value = spec.amp || 1;
    audio.busConnect(out);
    out.connect(audio.percussion.node);
    let maxD = spec.nz.d;
    spec.parts.forEach((p) => {
      maxD = Math.max(maxD, p.d);
      const o = ctx.createOscillator();
      const f = spec.f * p.r;
      o.frequency.setValueAtTime(f * (1 + (spec.drop || 0)), t);
      o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * p.g * 0.5, t + (spec.soft ? 0.012 : 0.003));
      g.gain.exponentialRampToValueAtTime(0.0004, t + Math.max(0.05, p.d));
      o.connect(g); g.connect(out);
      o.start(t); o.stop(t + p.d + 0.1);
      o.onended = () => { o.disconnect(); g.disconnect(); };
    });
    const n = ctx.createBufferSource();
    n.buffer = audio.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass"; bp.frequency.value = spec.nz.f; bp.Q.value = spec.nz.q;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(level * spec.nz.g, t);
    ng.gain.exponentialRampToValueAtTime(0.0004, t + spec.nz.d);
    n.connect(bp); bp.connect(ng); ng.connect(out);
    n.start(t); n.stop(t + spec.nz.d + 0.05);
    n.onended = () => { n.disconnect(); bp.disconnect(); ng.disconnect(); };
    setTimeout(() => { try { out.disconnect(); } catch (e) {} }, (maxD + 0.4) * 1000);
  },

  draw(time) {
    this.anim *= 0.93;
    const { x, y, s } = this;
    ctx2d.save();
    if (!reduceMotion && this.key !== "aurora" && this.key !== "river" && this.hitAt) {
      const elapsed = Math.max(0, time - this.hitAt);
      const bounce = Math.sin(elapsed * 0.048) * Math.exp(-elapsed / 105);
      ctx2d.translate(x, y);
      ctx2d.rotate(bounce * 0.026);
      ctx2d.translate(0,-Math.abs(bounce)*s*0.045);
      ctx2d.translate(-x, -y);
    }
    if (drumCuts[this.key] && drumSheet.naturalWidth) drawCarvedDrum(this.key,x,y,s,time);
    else if (this.key === "dusk") this._drawMokugyo(x, y, s);
    else if (this.key === "aurora") this._drawChimes(x, y, s, time);
    else if (this.key === "ocean") this._drawTongueDrum(x, y, s);
    else if (this.key === "river") this._drawBars(x, y, s);
    else if (this.key === "storm") this._drawFrame(x, y, s);
    else this._drawLogDrum(x, y, s);
    if (this.hitAt && !reduceMotion) {
      const u = Math.max(0, time-this.hitAt)/820;
      if (u<1) {
        const cy = this.key === "aurora" ? this.topY+s : y-s*0.5;
        ctx2d.beginPath();
        ctx2d.ellipse(this.hitX, cy, s*u, s*u*0.53, 0, 0, 2*Math.PI);
        ctx2d.strokeStyle = hexA("#ffdb8a", 1-u);
        ctx2d.lineWidth = 2;
        ctx2d.stroke();
      }
    }
    ctx2d.restore();
  },

  _glow(alpha) {
    if (alpha < 0.02) return;
    ctx2d.shadowColor = `rgba(255,215,150,${alpha})`;
    ctx2d.shadowBlur = 26 * alpha + 8;
  },

  _drawMokugyo(x, y, s) {
    const squash = 1 + this.anim * 0.05;
    // cushion
    let g = ctx2d.createRadialGradient(x, y, 2, x, y, s * 0.85);
    g.addColorStop(0, "#8a6a30"); g.addColorStop(1, "#4a3416");
    ctx2d.fillStyle = g;
    ctx2d.beginPath();
    ctx2d.ellipse(x, y + s * 0.06, s * 0.8, s * 0.24, 0, 0, Math.PI * 2);
    ctx2d.fill();
    // lacquered fish body
    const by = y - s * 0.42;
    this._glow(this.anim);
    g = ctx2d.createRadialGradient(x - s * 0.2, by - s * 0.25, 2, x, by, s * 0.75);
    g.addColorStop(0, "#d96a4a"); g.addColorStop(0.45, "#b03a28"); g.addColorStop(1, "#651c12");
    ctx2d.fillStyle = g;
    ctx2d.beginPath();
    ctx2d.ellipse(x, by, s * 0.62 / squash, s * 0.5 * squash, 0, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.shadowBlur = 0;
    woodGrain(ctx2d, x-s*0.65, by-s*0.52, s*1.3, s*1.04, 44);
    // Lacquer catches a small reflection above the carved opening.
    const varnish = ctx2d.createRadialGradient(x-s*0.23, by-s*0.23, 0, x-s*0.23, by-s*0.23, s*0.21);
    varnish.addColorStop(0,"#ffd8abbb");
    varnish.addColorStop(1,"#ffb17400");
    ctx2d.fillStyle = varnish;
    ctx2d.fillRect(x-s*0.45, by-s*0.45, s*0.45, s*0.45);
    // mouth slit
    ctx2d.strokeStyle = "rgba(30,8,4,0.85)";
    ctx2d.lineWidth = Math.max(2, s * 0.05);
    ctx2d.lineCap = "round";
    ctx2d.beginPath();
    ctx2d.arc(x, by - s * 0.12, s * 0.48, Math.PI * 0.25, Math.PI * 0.75);
    ctx2d.stroke();
    // scale carving swirl
    ctx2d.strokeStyle = "rgba(255,200,170,0.22)";
    ctx2d.lineWidth = 1.4;
    ctx2d.beginPath();
    ctx2d.arc(x + s * 0.18, by - s * 0.1, s * 0.16, 0, Math.PI * 1.5);
    ctx2d.stroke();
    this._label(x, y + s * 0.42, "mokugyo");
  },

  _drawChimes(x, y, s, time) {
    const topY = this.topY;
    // hanging bar
    const bg = ctx2d.createLinearGradient(x - s, topY, x + s, topY);
    bg.addColorStop(0, "#6b4a2a"); bg.addColorStop(0.5, "#a97c48"); bg.addColorStop(1, "#5e4023");
    ctx2d.fillStyle = bg;
    ctx2d.beginPath();
    ctx2d.roundRect(x - s * 0.85, topY - s * 0.07, s * 1.7, s * 0.14, s * 0.07);
    ctx2d.fill();
    woodGrain(ctx2d,x-s*0.85,topY-s*0.07,s*1.7,s*0.14,10);
    for (const offset of [-0.72,0.64])
      binding(ctx2d,x+offset*s,topY-s*0.07,s*0.08,s*0.14);
    // tubes
    for (let i = 0; i < 5; i++) {
      const tu = this.tubes[i];
      // idle sway + hit swing, softly damped
      tu.vel += -tu.swing * 0.02 + Math.sin(time * 0.0006 + i * 1.7) * 0.00012;
      tu.swing += tu.vel;
      tu.vel *= 0.975;
      const px = x + (i - 2) * s * 0.32;
      const len = s * (1.75 - i * 0.16);
      ctx2d.save();
      ctx2d.translate(px, topY + s * 0.07);
      ctx2d.rotate(tu.swing);
      // string
      ctx2d.strokeStyle = "rgba(220,210,190,0.5)";
      ctx2d.lineWidth = 1;
      ctx2d.beginPath(); ctx2d.moveTo(0, 0); ctx2d.lineTo(0, s * 0.16); ctx2d.stroke();
      // bamboo tube
      this._glow(Math.min(0.8, Math.abs(tu.vel) * 22));
      const tg = ctx2d.createLinearGradient(-s * 0.07, 0, s * 0.07, 0);
      ["#4e2b13","#a36a21","#ffe0a1","#cc943b","#98501e","#552711","#bd8444"]
        .forEach((color,j)=>tg.addColorStop(j/6,color));
      ctx2d.fillStyle = tg;
      ctx2d.beginPath();
      ctx2d.roundRect(-s * 0.065, s * 0.16, s * 0.13, len, s * 0.06);
      ctx2d.fill();
      ctx2d.shadowBlur = 0;
      ctx2d.fillStyle = "#33200c";
      ctx2d.beginPath();
      ctx2d.ellipse(0, s*0.16+len-1, s*0.052, s*0.027, 0, 0, 2*Math.PI);
      ctx2d.fill();
      binding(ctx2d, -s*0.067, s*0.23, s*0.134, s*0.09);
      binding(ctx2d, -s*0.067, s*0.16+len-s*0.14, s*0.134, s*0.075);
      for(let j=0;j<8;j++) {
        ctx2d.fillStyle=j%2 ? "#522a1544" : "#fff3ab33";
        ctx2d.fillRect((j-4)*s*0.014,s*0.32,0.54,len*(0.52+0.25*Math.sin(22*j)));
      }
      // node ring
      ctx2d.strokeStyle = "rgba(70,55,20,0.5)";
      ctx2d.lineWidth = 1.2;
      ctx2d.beginPath();
      ctx2d.moveTo(-s * 0.065, s * 0.16 + len * 0.55);
      ctx2d.lineTo(s * 0.065, s * 0.16 + len * 0.55);
      ctx2d.stroke();
      ctx2d.restore();
    }
    this._label(x, topY + s * 2.35, "bamboo chimes");
  },

  _drawTongueDrum(x, y, s) {
    const topY = y - s * 0.62;
    this._glow(this.anim * 0.6);
    // side wall
    const wg = ctx2d.createLinearGradient(x, topY, x, y + s * 0.1);
    wg.addColorStop(0, "#7d6a54"); wg.addColorStop(1, "#453627");
    ctx2d.fillStyle = wg;
    ctx2d.beginPath();
    ctx2d.moveTo(x - s * 0.98, topY);
    ctx2d.lineTo(x - s * 0.98, y - s * 0.1);
    ctx2d.ellipse(x, y - s * 0.1, s * 0.98, s * 0.3, 0, Math.PI, 0, true);
    ctx2d.lineTo(x + s * 0.98, topY);
    ctx2d.closePath();
    ctx2d.fill();
    ctx2d.shadowBlur = 0;
    woodGrain(ctx2d, x-s, topY, 2*s, s*0.85, 26);
    // top face
    const tg = ctx2d.createRadialGradient(x - s * 0.3, topY - s * 0.12, 2, x, topY, s * 1.1);
    tg.addColorStop(0, "#a08a6c"); tg.addColorStop(1, "#6b5842");
    ctx2d.fillStyle = tg;
    ctx2d.beginPath();
    ctx2d.ellipse(x, topY, s * 0.98, s * 0.33, 0, 0, Math.PI * 2);
    ctx2d.fill();
    woodGrain(ctx2d, x-s, topY-s*0.33, s*2, s*0.66, 30);
    // wood grain
    ctx2d.strokeStyle = "rgba(60,45,30,0.25)";
    ctx2d.lineWidth = 1;
    for (let k = 0; k < 3; k++) {
      ctx2d.beginPath();
      ctx2d.ellipse(x, topY, s * (0.3 + k * 0.22), s * (0.1 + k * 0.075), 0, 0, Math.PI * 2);
      ctx2d.stroke();
    }
    // three tongue slots, flashing when struck
    for (let i = 0; i < 3; i++) {
      this.flash[i] *= 0.92;
      const tx = x + (i - 1) * s * 0.62;
      ctx2d.strokeStyle = `rgba(25,16,8,0.9)`;
      ctx2d.lineWidth = Math.max(2, s * 0.04);
      ctx2d.lineCap = "round";
      ctx2d.beginPath();
      ctx2d.moveTo(tx - s * 0.13, topY - s * 0.12);
      ctx2d.quadraticCurveTo(tx, topY + s * 0.16, tx + s * 0.13, topY - s * 0.12);
      ctx2d.stroke();
      if (this.flash[i] > 0.03) {
        ctx2d.strokeStyle = `rgba(255,220,170,${this.flash[i] * 0.8})`;
        ctx2d.lineWidth = 1.5;
        ctx2d.stroke();
      }
    }
    this._label(x, y + s * 0.42, "tongue drum");
  },

  _drawFrame(x, y, s) {
    const c = ctx2d;
    c.save();
    c.translate(x, y - 0.51*s);
    c.scale(s, s);
    const skin = c.createRadialGradient(-0.3,-0.2,0,0,0,0.92);
    skin.addColorStop(0,"#ffdfae");
    skin.addColorStop(0.65,"#c1804a");
    skin.addColorStop(1,"#54241d");
    for (const side of [0.22,0]) {
      c.beginPath();
      c.ellipse(0,side,0.92,0.56,0,0,Math.PI*2);
      c.fillStyle = side ? "#57251b" : skin;
      c.fill();
      c.strokeStyle = "#f6bd6c";
      c.lineWidth = 0.032;
      c.stroke();
    }
    c.strokeStyle = "#f6d190";
    c.lineWidth = 0.021;
    for (let i=0; i<18; i++) {
      const a = i*Math.PI/18;
      c.beginPath();
      c.moveTo(0.92*Math.cos(a),0.56*Math.sin(a));
      c.lineTo(0.92*Math.cos(a+0.087),0.22+0.56*Math.sin(a+0.087));
      c.lineTo(0.92*Math.cos(a+0.175),0.56*Math.sin(a+0.175));
      c.stroke();
    }
    c.scale(1,0.61);
    for (let i=0; i<20; i++) {
      c.rotate(Math.PI/10);
      c.beginPath();
      c.ellipse(0,0.54,0.067,0.21,0,0,Math.PI*2);
      c.strokeStyle = "#6e321b9c";
      c.lineWidth = 0.012;
      c.stroke();
    }
    c.beginPath();
    c.arc(0,0,0.24,0,Math.PI*2);
    c.fillStyle = "#55261b";
    c.fill();
    c.restore();
    this._label(x,y+s*0.42,"frame drum");
  },

  _drawBars(x, y, s) {
    const c = ctx2d;
    c.save();
    c.shadowColor="#060414db";
    c.shadowBlur=s*0.12;
    c.shadowOffsetY=s*0.09;
    for (const offset of [-0.8,-0.22]) {
      c.fillStyle="#431909";
      c.beginPath();
      c.roundRect(x-s*1.04,y+s*offset,2.08*s,0.19*s,s*0.04);
      c.fill();
      for(const side of [-1,1])
        binding(c,x+side*s-s*0.05,y+s*offset,0.10*s,0.19*s);
    }
    c.restore();
    for (let i=0; i<5; i++) {
      const px = x + (i-2)*s*0.4;
      const h = s*(1.16-i*0.11);
      const top = y-s*0.5-h/2 + this.flash[i]*s*0.055;
      this.flash[i] *= 0.87;
      c.save();
      c.fillStyle="#3b170e";
      c.beginPath();
      c.roundRect(px-s*0.18,top+0.09*s,s*0.36,h,0.05*s);
      c.fill();
      this._glow(this.flash[i]);
      const g = c.createLinearGradient(px-s*0.18,0,px+s*0.18,0);
      ["#5c2416","#f4b468","#c47139","#8f472b","#431e15"].forEach((color,j)=>g.addColorStop(j/4,color));
      c.fillStyle = g;
      c.beginPath();
      c.roundRect(px-s*0.18,top,s*0.36,h,0.05*s);
      c.fill();
      c.shadowBlur = 0;
      woodGrain(c,px-s*0.18,top,s*0.36,h,34);
      c.strokeStyle="#ffd4819c";
      c.lineWidth=0.8;
      c.beginPath();
      c.roundRect(px-s*0.164,top+0.02*s,s*0.328,h-0.04*s,0.045*s);
      c.stroke();
      for (const end of [0.17,0.83]) {
        c.fillStyle="#48281b";
        c.beginPath();
        c.arc(px,top+h*end,s*0.042,0,Math.PI*2);
        c.fill();
        c.fillStyle="#f6bc69";
        c.beginPath();
        c.arc(px-s*0.008,top+h*end-s*0.009,s*0.023,0,Math.PI*2);
        c.fill();
      }
      c.restore();
    }
    this._label(x,y+s*0.42,"marimba");
  },

  _drawLogDrum(x, y, s) {
    const cy = y - s * 0.42;
    this._glow(this.anim);
    // log body
    const lg = ctx2d.createLinearGradient(x, cy - s * 0.3, x, cy + s * 0.3);
    lg.addColorStop(0, "#763817");
    lg.addColorStop(0.16, "#f6b774");
    lg.addColorStop(0.42, "#a15529");
    lg.addColorStop(0.84, "#411b12");
    lg.addColorStop(1, "#80502d");
    ctx2d.fillStyle = lg;
    ctx2d.beginPath();
    ctx2d.roundRect(x - s * 1.05, cy - s * 0.3, s * 2.1, s * 0.6, s * 0.3);
    ctx2d.fill();
    ctx2d.shadowBlur = 0;
    ctx2d.save();
    ctx2d.clip();
    woodGrain(ctx2d, x-s*1.05, cy-s*0.3, s*2.1, s*0.6, 32);
    for (const pos of [-0.82, 0.61])
      binding(ctx2d, x+s*pos, cy-s*0.3, s*0.12, s*0.6);
    ctx2d.restore();
    // end grain rings
    const ex = x + s * 0.88;
    const eg = ctx2d.createRadialGradient(ex, cy, 1, ex, cy, s * 0.3);
    eg.addColorStop(0, "#c9a072"); eg.addColorStop(1, "#8a6640");
    ctx2d.fillStyle = eg;
    ctx2d.beginPath();
    ctx2d.ellipse(ex, cy, s * 0.17, s * 0.29, 0, 0, Math.PI * 2);
    ctx2d.fill();
    ctx2d.strokeStyle = "rgba(90,60,30,0.6)";
    ctx2d.lineWidth = 1;
    for (let k = 1; k <= 6; k++) {
      ctx2d.beginPath();
      ctx2d.ellipse(ex, cy, s * 0.023 * k, s * 0.042 * k, 0, 0, Math.PI * 2);
      ctx2d.stroke();
    }
    // slit with end holes
    ctx2d.strokeStyle = "rgba(15,9,4,0.95)";
    ctx2d.lineWidth = Math.max(2.5, s * 0.05);
    ctx2d.lineCap = "round";
    ctx2d.beginPath();
    ctx2d.moveTo(x - s * 0.6, cy - s * 0.14);
    ctx2d.lineTo(x + s * 0.5, cy - s * 0.14);
    ctx2d.stroke();
    ctx2d.fillStyle = "rgba(15,9,4,0.95)";
    for (const hx of [x - s * 0.6, x + s * 0.5]) {
      ctx2d.beginPath();
      ctx2d.arc(hx, cy - s * 0.14, s * 0.055, 0, Math.PI * 2);
      ctx2d.fill();
    }
    // feet
    ctx2d.fillStyle = "#241708";
    ctx2d.beginPath();
    ctx2d.ellipse(x - s * 0.6, y - s * 0.06, s * 0.16, s * 0.07, 0, 0, Math.PI * 2);
    ctx2d.ellipse(x + s * 0.6, y - s * 0.06, s * 0.16, s * 0.07, 0, 0, Math.PI * 2);
    ctx2d.fill();
    this._label(x, y + s * 0.42, "log drum");
  },

  _label(x, y, text) {
    ctx2d.globalAlpha = 0.66;
    ctx2d.fillStyle = "#e8ddc8";
    ctx2d.font = `500 ${Math.max(10, this.s * 0.14)}px -apple-system, system-ui, sans-serif`;
    ctx2d.textAlign = "center";
    ctx2d.fillText(text, x, y);
    ctx2d.globalAlpha = 1;
  },
};

/* ============================================================= *
 *  VISUAL MODEL
 * ============================================================= */
const canvas = document.getElementById("stage");
const ctx2d = canvas.getContext("2d");
let W = 0, H = 0, DPR = 1;

let currentMaterial = "metal";
let octave = 0;       // semitone-octave offset applied to the whole set
const OCT_MIN = -3, OCT_MAX = 1;
const bowls = [];     // {note, baseFreq, freq, voice, cx, cy, rx, ry, depth, level, phase, particles[], trail[]}
const ripples = [];   // expanding "visible sound" rings on the floor

function exciteVisual(b, amt) {
  b.level = Math.min(1.3, b.level + amt);
  impact(b.cx, b.cy, amt * 1.25, MATERIALS[currentMaterial].body.rim);
}

function spawnRipple(b, strength = 1) {
  if (reduceMotion) return;
  const body = MATERIALS[currentMaterial].body;
  ripples.push({
    x: b.cx, y: b.cy,
    r: b.rx * 1.05, ratio: b.ry / b.rx,
    max: b.rx * (2.4 + strength * 1.4),
    speed: (0.9 + strength * 0.9) * (b.rx / 90),
    color: body.rim,
  });
  if (ripples.length > 48) ripples.shift();
}

function drawRipples() {
  if (!ripples.length) return;
  ctx2d.save();
  ctx2d.globalCompositeOperation = "lighter";
  for (let i = ripples.length - 1; i >= 0; i--) {
    const rp = ripples[i];
    rp.r += rp.speed;
    const life = 1 - (rp.r - rp.max * 0.38) / (rp.max * 0.62);
    if (rp.r >= rp.max) { ripples.splice(i, 1); continue; }
    const a = Math.max(0, Math.min(0.4, life * 0.4));
    ctx2d.beginPath();
    ctx2d.ellipse(rp.x, rp.y, rp.r, rp.r * rp.ratio, 0, 0, Math.PI * 2);
    ctx2d.strokeStyle = hexA(rp.color, a);
    ctx2d.lineWidth = 1.6;
    ctx2d.stroke();
  }
  ctx2d.restore();
}

/* ============================================================= *
 *  AUTO-PLAY — a generative performer for meditation mode
 * ============================================================= */
const AutoPlay = {
  on: false,
  nextT: 0,
  swells: [],   // active rub swells {bowl, t0, rise, hold, fall, peak}
  strokes: [],  // in-flight strike animations: mallet swings in, taps, withdraws
  // favor the C-pentatonic degrees (C D E G A); F and B stay rare
  weights: [1, 0.9, 0.9, 0.25, 1, 0.9, 0.18],
  lastIdx: -1,

  toggle() {
    this.on = !this.on;
    document.getElementById("auto-btn")?.classList.toggle("active", this.on);
    if (this.on) {
      dismissHint();
      this.firstEvent = true;   // open with a rub so the mode announces itself
      this.nextT = performance.now() + 500;
    } else {
      this.swells.forEach((s) => s.bowl.voice?.endRub());
      this.swells.length = 0;
      this.strokes.length = 0;
    }
  },

  // the player damped this bowl -- the ghost mallet backs off it
  dampBowl(b) {
    for (let i = this.swells.length - 1; i >= 0; i--)
      if (this.swells[i].bowl === b) this.swells.splice(i, 1);
    for (let i = this.strokes.length - 1; i >= 0; i--)
      if (this.strokes[i].bowl === b && !this.strokes[i].fired) this.strokes.splice(i, 1);
  },

  tick(now) {
    if (this.on && audio && now >= this.nextT) {
      this._event(now);
      if (now >= this.nextT) this.nextT = now + 3500 + Math.random() * 5500;
    }
    this._runSwells(now);
    this._runStrokes(now);
  },

  _pick() {
    let idx = 0;
    for (let guard = 0; guard < 8; guard++) {
      idx = Math.min(bowls.length - 1,
        Math.floor(Math.pow(Math.random(), 1.35) * bowls.length)); // lean low/large
      if (idx !== this.lastIdx && Math.random() < this.weights[idx]) break;
    }
    this.lastIdx = idx;
    return bowls[idx];
  },

  _event(now) {
    const roll = this.firstEvent ? 0.3 : Math.random();
    this.firstEvent = false;
    if (roll < 0.12) { Wood.autoHit(); return; }
    const b = this._pick();
    if (!b || !b.voice) return;
    if (roll < 0.62) {
      // rub around the rim -- the traditional singing technique, and the
      // most common event; usually a faint tap "warms up" the bowl first,
      // but sometimes the rub just breathes in from silence
      if (Math.random() < 0.6) {
        b.voice.strike(0.08 + Math.random() * 0.14, false);
        exciteVisual(b, 0.15);
      }
      this.swells.push({
        bowl: b, t0: now,
        rise: 3200 + Math.random() * 1800,
        hold: 2000 + Math.random() * 2500,
        fall: 2600,
        peak: 0.5 + Math.random() * 0.35,
        ang: Math.random() * Math.PI * 2,
        lastT: now,
      });
      this.nextT = now + 6500 + Math.random() * 6000; // give the swell room to breathe
    } else {
      const side = Math.random() < 0.5 ? -1 : 1;
      const th = side > 0 ? 0.45 : Math.PI - 0.45; // contact point on the rim
      const tx = b.cx + Math.cos(th) * b.rx;
      const ty = b.cy + Math.sin(th) * b.ry;
      this.strokes.push({
        bowl: b, t0: now, dur: 950, hit: 0.42, fired: false,
        lvl: 0.35 + Math.random() * 0.35,
        bright: Math.random() < 0.1,
        tx, ty, sx: tx + side * 70, sy: ty - 90,
      });
    }
  },

  _runSwells(now) {
    for (let i = this.swells.length - 1; i >= 0; i--) {
      const s = this.swells[i];
      const t = now - s.t0;
      // only retire a swell once its whole envelope has played out --
      // checking inten <= 0 here killed newborn swells on their first frame
      if (t >= s.rise + s.hold + s.fall || !s.bowl.voice) {
        s.bowl.voice?.endRub();
        this.swells.splice(i, 1);
        continue;
      }
      let inten;
      if (t < s.rise) {
        const u = t / s.rise;
        inten = u * u * (3 - 2 * u);   // eased rise: barely-there at first
      } else if (t < s.rise + s.hold) inten = 1;
      else inten = 1 - (t - s.rise - s.hold) / s.fall;
      s.bowl.voice.rub(inten * s.peak * 0.9);
      if (Math.random() < 0.02 * inten) spawnRipple(s.bowl, inten * 0.7);

      // ghost mallet circles the rim, speeding up as the swell builds
      const dt = Math.min(50, now - s.lastT) / 1000;
      s.lastT = now;
      s.ang += (0.9 + inten * 2.6) * dt;
      const b = s.bowl;
      const x = b.cx + Math.cos(s.ang) * b.rx;
      const y = b.cy + Math.sin(s.ang) * b.ry;
      b.trail.push({ x, y, life: 1 });
      if (b.trail.length > 26) b.trail.shift();
      ctx2d.save();
      ctx2d.globalAlpha = 0.4 + 0.45 * inten;
      drawMallet(x, y, true);
      ctx2d.restore();
    }
  },

  _runStrokes(now) {
    for (let i = this.strokes.length - 1; i >= 0; i--) {
      const k = this.strokes[i];
      const t = (now - k.t0) / k.dur;
      if (t >= 1 || !k.bowl.voice) { this.strokes.splice(i, 1); continue; }
      if (!k.fired && t >= k.hit) {
        k.fired = true;
        k.bowl.voice.strike(k.lvl, k.bright);
        exciteVisual(k.bowl, k.lvl * 0.8);
        spawnRipple(k.bowl, k.lvl);
      }
      let f, alpha;   // f: 0 at rest point, 1 at rim contact
      if (t < k.hit) {
        const u = t / k.hit;
        f = u * u * (3 - 2 * u);
        alpha = Math.min(1, (now - k.t0) / 160);   // fade in on approach
      } else {
        const u = (t - k.hit) / (1 - k.hit);
        f = 1 - u * u * (3 - 2 * u);
        alpha = 1 - Math.max(0, (u - 0.55) / 0.45); // fade out on retreat
      }
      ctx2d.save();
      ctx2d.globalAlpha = alpha * 0.9;
      drawMallet(k.sx + (k.tx - k.sx) * f, k.sy + (k.ty - k.sy) * f,
                 k.fired && t < k.hit + 0.12);
      ctx2d.restore();
    }
  },
};

function layout() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.floor(W * DPR);
  canvas.height = Math.floor(H * DPR);
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";
  ctx2d.setTransform(DPR, 0, 0, DPR, 0, 0);
  sparks.length = ripples.length = 0;
  Scenes.landscape = null;
  positionBowls();
  Wood.layout();
}

function positionBowls() {
  if (!bowls.length) return;
  const n = bowls.length;
  const stacked = W < 650 && H > W;
  const margin = Math.min(W * 0.04, 60);
  const usable = W - margin * 2;
  const slot = usable / (stacked ? 4 : n);

  // radius scales inversely with pitch (bigger bowl = lower note)
  const baseR = Math.min(slot * 0.49, H * (stacked ? 0.076 : 0.13), 150);

  const cy = H * (stacked ? 0.475 : 0.59);
  const arc = Math.min(H * (H < 530 ? 0.018 : 0.05), 46); // gentle downward arc toward the ends

  bowls.forEach((b, i) => {
    const t = i / (n - 1);
    const sizeScale = 1 - 0.3 * t;
    b.rx = baseR * sizeScale;
    const [, , width, height, lip, rim] = bowlCuts[currentMaterial];
    b.ry = b.rx * 2 * rim/width;
    b.depth = b.rx * 2 * (height-lip)/width;
    b.cx = margin + slot * (stacked && i >= 4 ? i - 3 : i + 0.5);
    const a = (t - 0.5) * 2;     // -1..1
    b.cy = cy - b.depth * 0.5 + (stacked ? (i >= 4 ? H * 0.17 : 0) : a * a * arc);
  });
}

function buildBowls() {
  bowls.length = 0;
  const mult = Math.pow(2, octave);
  SCALE.forEach((s, i) => {
    const freq = s.freq * mult;
    const pan = (2 * i / (SCALE.length - 1) - 1) * 0.48;
    bowls.push({
      note: s.name, baseFreq: s.freq, freq, pan, voice: null,
      cx: 0, cy: 0, rx: 0, ry: 0, depth: 0,
      level: 0, phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      particles: [], trail: [],
    });
  });
  positionBowls();
}

function setMaterial(key) {
  currentMaterial = key;
  positionBowls();
  document.querySelectorAll(".swatch").forEach((s) =>
    s.classList.toggle("active", s.dataset.material === key));
  if (audio) bowls.forEach((b) => b.voice.build(key));
}

function setOctave(delta) {
  const next = Math.max(OCT_MIN, Math.min(OCT_MAX, octave + delta));
  if (next === octave) return;
  octave = next;
  const mult = Math.pow(2, octave);
  bowls.forEach((b) => {
    b.freq = b.baseFreq * mult;
    if (audio) b.voice.build(currentMaterial, b.freq);
  });
  updateOctaveUI();
}

function updateOctaveUI() {
  document.getElementById("oct-readout").textContent = "C" + (4 + octave);
  document.getElementById("oct-down").disabled = octave <= OCT_MIN;
  document.getElementById("oct-up").disabled = octave >= OCT_MAX;
}

/* ---------- drawing ---------- */
function lerp(a, b, t) { return a + (b - a) * t; }

// Shade a turned vessel once per material. The projected cross-section
// narrows towards the foot, bending reflected lights around the surface.
function shadeVessel(key) {
  const surface = document.createElement("canvas");
  const size = 640;
  surface.width = size;
  surface.height = size * 0.6;
  const c = surface.getContext("2d");
  const pixels = c.createImageData(size, surface.height);
  const metal = key === "metal", glass = key === "glass", crystal = key === "crystal";
  const palette = {
    metal: [[42,20,13], [201,130,52], [255,243,191]],
    glass: [[7,38,64], [67,186,209], [227,255,255]],
    crystal: [[49,29,92], [168,133,223], [255,249,255]],
    ceramic: [[66,29,23], [196,113,73], [255,232,201]],
  }[key];
  const band = (x, center, width) => Math.exp(-(((x - center) / width) ** 2));
  for (let row = 0; row < surface.height; row++) {
    const y = row / surface.height;
    const radius = Math.sqrt(Math.max(0.001, 1 - y ** 2.4));
    for (let col = 0; col < size; col++) {
      const x = (col * 2 / size - 1) / radius;
      const u = Math.asin(Math.max(-1, Math.min(1, x)));
      const v = y - 0.28 * Math.cos(u);
      const grain = Math.sin(u * 129.4 + Math.cos(v * 320)) * Math.sin(v * 297 + u * 142);
      const dents = Math.sin(43*u + 2*Math.sin(51*v)) * Math.cos(58*v + Math.sin(u*36));
      let normal = u + 0.24 * y;
      if (metal) normal += 0.026 * dents + 0.013 * grain;
      if (crystal) normal = Math.round(normal * 9) / 9 + 0.07 * Math.sin(v * 5);
      const light = band(normal,-0.51,0.34) + 0.73 * band(normal,0.88,0.22);
      const spec = band(normal,-0.55,0.088) + 0.7 * band(normal,1,0.06);
      const edge = band(Math.abs(x),1,0.055);
      let value = 0.21 + 0.82 * light + spec * 0.64 + 0.65 * edge
        + 0.53 * band(v,0.075,0.11) - 0.38 * band(v,0.62,0.12);
      if (metal) value += 0.07 * dents + 0.045 * grain + 0.025 * Math.cos(v * 580);
      if (key === "ceramic") value = 0.47 + 0.85 * light + spec * 0.25 - 0.48*y + grain * 0.11;
      if (glass) value += 0.63 * band(v,0.54,0.06);
      const index = (row * size + col) * 4;
      const p = value > 1 ? 1 : 0;
      for (let k = 0; k < 3; k++)
        pixels.data[index + k] = lerp(palette[p][k], palette[p+1][k], value - p);
      pixels.data[index+3] = glass ? 75 + value * 96 : crystal ? 207 : 255;
    }
  }
  c.putImageData(pixels,0,0);
  return surface;
}

const vesselSurfaces = new Map();
function drawVessel(c, cx, cy, rx, depth, body, time, level) {
  if (!vesselSurfaces.has(currentMaterial))
    vesselSurfaces.set(currentMaterial, shadeVessel(currentMaterial));
  c.drawImage(vesselSurfaces.get(currentMaterial), cx-rx, cy, rx*2, depth);
  c.save();
  c.translate(cx, cy);
  c.scale(rx, depth);
  // Fine chased petal engraving, foreshortened at the sides.
  if (currentMaterial === "metal" || currentMaterial === "ceramic") {
    for (let j = -7; j <= 7; j++) {
      const angle = j * 0.19;
      c.save();
      c.translate(0.914 * Math.sin(angle), 0.335 + 0.233 * Math.cos(angle));
      c.transform(Math.cos(angle), -0.26 * Math.sin(angle), -0.28 * Math.sin(angle), 1, 0, 0);
      c.beginPath();
      c.moveTo(0,-0.105);
      c.bezierCurveTo(0.018,-0.04,0.112,0.015,0,0.094);
      c.bezierCurveTo(-0.112,0.015,-0.018,-0.04,0,-0.105);
      c.moveTo(0,-0.034);
      c.lineTo(0,0.094);
      c.strokeStyle = "#441d0ba8";
      c.lineWidth = 0.017;
      c.stroke();
      c.strokeStyle = "#fff1adbc";
      c.lineWidth = 0.008;
      c.stroke();
      c.restore();
    }
  }
  const shine = (reduceMotion ? 0 : Math.sin(time * 0.00082 + cx * 0.004)) * 0.78;
  const reflection = c.createLinearGradient(shine-0.19,0,shine+0.19,0.08);
  reflection.addColorStop(0, "#ffffff00");
  reflection.addColorStop(0.5, hexA(body.spec, 0.13 + level * 0.34));
  reflection.addColorStop(1, "#ffffff00");
  c.fillStyle = reflection;
  c.fillRect(-1, 0, 2, 1);
  c.restore();
}

// Source rectangles include transparent padding. Measured lip position keeps
// the played ellipse aligned with each material, including the thick glass rim.
function instrumentSheet(file) {
  const image = new Image();
  image.src = "scenery/" + file + ".webp";
  return image;
}
const bowlSheet = instrumentSheet("bowls");
const drumSheet = instrumentSheet("percussion");
const bowlCuts = {
  metal:   [1, 88, 622, 454, 66, 56],
  crystal: [629, 89, 624, 457, 69, 59],
  glass:   [0, 710, 626, 461, 80, 63],
  ceramic: [629, 710, 624, 461, 74, 60],
};
const drumCuts = {
  dusk:   [42, 21, 580, 615, 1.40, "mokugyo"],
  storm:  [635, 101, 610, 490, 1.86, "frame drum"],
  ocean:  [18, 690, 588, 525, 1.68, "tongue drum"],
  cosmos: [610, 754, 642, 391, 2.1, "log drum"],
};

function drawCarvedDrum(key, x, y, s, time) {
  const [sx,sy,sw,sh,scale,label] = drumCuts[key];
  const w = scale*s, h = w*sh/sw;
  const left = x-w/2, top = y+s*0.14-h;
  const c = ctx2d;
  c.save();
  c.shadowColor = "#03000cda";
  c.shadowBlur = s*0.15;
  c.shadowOffsetY = s*0.09;
  c.drawImage(drumSheet,sx,sy,sw,sh,left,top,w,h);
  c.restore();
  const age = time-Wood.hitAt;
  if (Wood.hitAt && age >= 0 && age < 950) {
    // Light the struck tongue or side of the slit, not the entire instrument.
    const dx = Math.max(-w*0.35,Math.min(w*0.35,Wood.hitX-x));
    const px = x+dx, py = top+h*(key==="ocean" ? 0.31 : 0.44);
    const radius = s*0.53;
    const bloom = c.createRadialGradient(px,py,0,px,py,radius);
    bloom.addColorStop(0,hexA("#ffe1a0",0.74*Math.exp(-age/220)));
    bloom.addColorStop(1,"#f9904000");
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = bloom;
    c.fillRect(px-radius,py-radius,radius*2,radius*2);
    c.restore();
  }
  Wood._label(x,y+s*0.42,label);
}

// Cache the downsampled cutouts and a dark, fading reflection for the water.
// The instrument surface is static. Specular highlights follow scene light
// and the vibration meter, independently of the illustrated metalwork.
const bowlArt = new Map();
function drawBowlArt(b, time, body) {
  const [sx,sy,sw,sh,lip] = bowlCuts[currentMaterial];
  const w = b.rx*2, h = w*sh/sw;
  const left = b.cx-b.rx, top = b.cy-w*lip/sw;
  const size = Math.ceil(w*DPR);
  let art = bowlArt.get(b);
  if (!art || art.size!==size || art.material!==currentMaterial) {
    const face = document.createElement("canvas");
    face.width = size;
    face.height = Math.ceil(h*DPR);
    const g = face.getContext("2d");
    g.imageSmoothingQuality = "high";
    g.drawImage(bowlSheet,sx,sy,sw,sh,0,0,size,face.height);
    const mirror = document.createElement("canvas");
    mirror.width = size;
    mirror.height = face.height;
    const m = mirror.getContext("2d");
    m.translate(0,mirror.height);
    m.scale(1,-1);
    m.drawImage(face,0,0);
    m.globalCompositeOperation = "destination-in";
    const fade = m.createLinearGradient(0,mirror.height,0,0);
    fade.addColorStop(0,"#fff");
    fade.addColorStop(0.87,"#fff0");
    m.fillStyle = fade;
    m.fillRect(0,0,size,mirror.height);
    art = {face,mirror,size,material:currentMaterial};
    bowlArt.set(b,art);
  }
  const c = ctx2d;
  const phase = reduceMotion ? 0 : time*0.0013+b.cx/W;
  const bottom = top+h;
  if (Scenes.current!=="ocean" && Scenes.current!=="cosmos") {
    c.save();
    c.globalAlpha = 0.29 + b.level*0.18;
    for (let i=0;i<14;i++) {
      const shift = Math.sin(phase*2+i*2.72)*w*0.019;
      c.drawImage(art.mirror,0,i*art.mirror.height/14,size,art.mirror.height/14,
        left+shift,bottom-2+i*h*0.034,w,h*0.034);
    }
    c.restore();
  }
  c.save();
  c.shadowColor = "#080010e6";
  c.shadowBlur = b.rx*0.16;
  c.shadowOffsetY = b.rx*0.07;
  if (currentMaterial==="glass") c.globalAlpha=0.84;
  c.drawImage(art.face,left,top,w,h);
  c.restore();

  const lightX = b.cx+b.rx*0.76*Math.sin(phase*0.53);
  const lightY = b.cy+b.ry*1.25;
  const shine = c.createRadialGradient(lightX,lightY,0,lightX,lightY,b.rx*0.55);
  shine.addColorStop(0,hexA(body.spec,0.22+b.level*0.38));
  shine.addColorStop(1,hexA(body.spec,0));
  c.save();
  c.globalCompositeOperation="lighter";
  c.fillStyle=shine;
  c.fillRect(left,top,w,h);
  c.restore();
}

function drawBowl(b, time) {
  const mat = MATERIALS[currentMaterial];
  const body = mat.body;
  const { cx, cy, depth } = b;
  const lvl = b.level;
  // elliptical vibration: rim breathes wider ⇄ flatter while ringing
  const vib = (lvl > 0.015 && !reduceMotion)
    ? 1 + Math.sin(time * 0.024 + b.phase * 7) * 0.007 * Math.min(1, lvl)
    : 1;
  const rx = b.rx * vib, ry = b.ry * (2 - vib);

  if (lvl > 0.01) {
    const r = rx * 2;
    const halo = ctx2d.createRadialGradient(cx, cy, 0, cx, cy, r);
    halo.addColorStop(0, hexA(body.rim, lvl * 0.56));
    halo.addColorStop(1, hexA(body.rim, 0));
    ctx2d.fillStyle = halo;
    ctx2d.fillRect(cx - r, cy - r, 2*r, 2*r);
  }

  // A pool of reflected light below the foot broadens as the bowl sings.
  ctx2d.save();
  ctx2d.translate(cx, cy + depth);
  ctx2d.scale(rx, ry);
  const pool = ctx2d.createRadialGradient(0, 0, 0, 0, 0, 1.5);
  pool.addColorStop(0, "#070411");
  pool.addColorStop(0.47, hexA(body.base, 0.14 + lvl * 0.36));
  pool.addColorStop(1, hexA(body.base, 0));
  ctx2d.fillStyle = pool;
  ctx2d.fillRect(-1.5, -1.5, 3, 3);
  ctx2d.restore();

  const illustrated = bowlSheet.naturalWidth > 0;
  if (illustrated) {
    drawBowlArt(b,time,body);
    ctx2d.save();
    ctx2d.beginPath();
    ctx2d.ellipse(cx,cy,rx*0.95,ry,0,0,Math.PI*2);
  } else {
    // ---- bowl body (a rounded vessel below the rim) ----
    ctx2d.save();
    ctx2d.beginPath();
    ctx2d.moveTo(cx - rx, cy);
    // outer walls curving to a rounded base
    ctx2d.bezierCurveTo(cx - rx, cy + depth * 0.7, cx - rx * 0.55, cy + depth, cx, cy + depth);
    ctx2d.bezierCurveTo(cx + rx * 0.55, cy + depth, cx + rx, cy + depth * 0.7, cx + rx, cy);
    // front rim curve back to start
    ctx2d.ellipse(cx, cy, rx, ry, 0, 0, Math.PI, true);
    ctx2d.closePath();

    ctx2d.clip();
    drawVessel(ctx2d, cx, cy, rx, depth, body, time, lvl);

    // engraved bands ringing the body
    ctx2d.globalAlpha = body.translucent ? 0.2 : 0.62;
    for (const q of currentMaterial === "metal" ? [0.17, 0.22, 0.49, 0.54] : [0.3, 0.55]) {
      const w = rx * (1 - 0.5 * Math.pow(q, 2.2));
      ctx2d.beginPath();
      ctx2d.ellipse(cx, cy + depth * q, w, ry * 0.8, 0, Math.PI * 0.08, Math.PI * 0.92);
      ctx2d.strokeStyle = shade(body.deep, 0.55);
      ctx2d.lineWidth = 1.3;
      ctx2d.stroke();
      ctx2d.beginPath();
      ctx2d.ellipse(cx, cy + depth * q + 1.6, w, ry * 0.8, 0, Math.PI * 0.12, Math.PI * 0.88);
      ctx2d.strokeStyle = hexA(body.rim, 0.35);
      ctx2d.lineWidth = 0.8;
      ctx2d.stroke();
    }

    ctx2d.restore();

    // ---- inner opening (top ellipse) ----
    ctx2d.save();
    ctx2d.beginPath();
    ctx2d.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx2d.save();
    ctx2d.translate(cx, cy);
    ctx2d.scale(rx, ry);
    const inner = ctx2d.createRadialGradient(0.1, 0.55, 0, 0, 0, 1.05);
    inner.addColorStop(0, body.base);
    inner.addColorStop(0.38, shade(body.base, 0.6));
    inner.addColorStop(0.82, body.inner);
    inner.addColorStop(1, shade(body.base, 0.85));
    ctx2d.fillStyle = inner;
    ctx2d.fill();
    ctx2d.restore();

  }

  // ---- standing-wave ripples inside (audio reactive) ----
  ctx2d.clip();
  if (lvl > 0.002 && !reduceMotion) {
    b.rot += 0.004 + lvl * 0.02;
    const rings = 5;
    const beatPhase = time * 0.0016 * (1 + mat.beat * 60);
    for (let i = rings; i >= 1; i--) {
      const baseScale = i / rings;
      const wob = Math.sin(beatPhase + i * 0.9) * 0.06 * lvl;
      const a2 = 2 + Math.floor(lvl * 2);          // nodal-diameter mode shape
      const grow = (Math.sin(time * 0.002 + i) * 0.5 + 0.5) * 0.04 * lvl;
      ctx2d.beginPath();
      for (let s = 0; s <= 40; s++) {
        const ang = (s / 40) * Math.PI * 2;
        const modeR = 1 + Math.cos(a2 * (ang + b.rot)) * (0.05 + wob);
        const er = (baseScale + grow) * modeR;
        const px = cx + Math.cos(ang) * rx * er;
        const py = cy + Math.sin(ang) * ry * er;
        if (s === 0) ctx2d.moveTo(px, py); else ctx2d.lineTo(px, py);
      }
      ctx2d.closePath();
      const alpha = Math.min(0.5, lvl * 0.6) * (1 - baseScale * 0.5);
      ctx2d.strokeStyle = hexA(body.rim, alpha);
      ctx2d.lineWidth = 1.1;
      ctx2d.stroke();
    }
    // bright pool reflection at center
    const glow = ctx2d.createRadialGradient(cx, cy, 0, cx, cy, rx * 0.7);
    glow.addColorStop(0, hexA(body.spec, Math.min(0.4, lvl * 0.5)));
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx2d.fillStyle = glow;
    ctx2d.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  }
  ctx2d.restore();

  // ---- rim (glows with level) ----
  ctx2d.save();
  ctx2d.beginPath();
  ctx2d.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx2d.lineWidth = Math.max(1.5, rx * 0.04);
  if (illustrated) ctx2d.globalAlpha = Math.min(1,0.26+lvl);
  const lip = ctx2d.createLinearGradient(cx-rx,cy,cx+rx,cy);
  [body.base,body.spec,body.base,body.deep,body.spec,body.base,body.rim].forEach(
    (color,i) => lip.addColorStop(i/6,color));
  ctx2d.strokeStyle = lip;
  ctx2d.shadowColor = hexA(body.rim, 0.9);
  ctx2d.shadowBlur = 6 + lvl * 40;
  ctx2d.stroke();
  // crisp inner edge
  ctx2d.shadowBlur = 0;
  ctx2d.lineWidth = 1;
  ctx2d.strokeStyle = hexA(body.spec, 0.5 + lvl * 0.4);
  ctx2d.stroke();
  ctx2d.restore();

  // ---- note label ----
  ctx2d.save();
  ctx2d.globalAlpha = Math.min(1, 0.8 + lvl);
  ctx2d.shadowColor = "#000";
  ctx2d.shadowBlur = 5;
  ctx2d.fillStyle = hexA(body.rim, 0.9);
  ctx2d.font = `600 ${Math.max(13, Math.min(17, rx * 0.2))}px -apple-system, system-ui, sans-serif`;
  ctx2d.textAlign = "center";
  const labelY = cy + depth + Math.max(20, ry * 1.5);
  ctx2d.lineWidth = 3;
  ctx2d.strokeStyle = "#0a071b99";
  ctx2d.strokeText(b.note,cx,labelY);
  ctx2d.fillText(b.note,cx,labelY);
  ctx2d.restore();

  drawParticles(b, body);
  drawTrail(b, body);
}

function drawParticles(b, body) {
  const mat = MATERIALS[currentMaterial];
  // spawn while singing
  if (b.level > 0.12 && !reduceMotion && Math.random() < b.level * 0.6) {
    const ang = Math.random() * Math.PI * 2;
    b.particles.push({
      x: b.cx + Math.cos(ang) * b.rx * 0.9,
      y: b.cy + Math.sin(ang) * b.ry * 0.9,
      vx: (Math.random() - 0.5) * 0.4,
      vy: -0.4 - Math.random() * 0.9 - b.level,
      life: 1, r: 1 + Math.random() * 2,
    });
  }
  for (let i = b.particles.length - 1; i >= 0; i--) {
    const p = b.particles[i];
    p.x += p.vx; p.y += p.vy; p.vy += 0.004; p.life -= 0.012;
    if (p.life <= 0) { b.particles.splice(i, 1); continue; }
    ctx2d.beginPath();
    ctx2d.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx2d.fillStyle = hexA(body.spec, p.life * 0.6);
    ctx2d.shadowColor = hexA(body.rim, p.life * 0.8);
    ctx2d.shadowBlur = 8;
    ctx2d.fill();
  }
  ctx2d.shadowBlur = 0;
}

function drawTrail(b, body) {
  if (!b.trail.length) return;
  for (let i = b.trail.length - 1; i >= 0; i--) {
    const t = b.trail[i];
    t.life -= 0.04;
    if (t.life <= 0) { b.trail.splice(i, 1); continue; }
  }
  ctx2d.save();
  for (let i = 1; i < b.trail.length; i++) {
    const a = b.trail[i - 1], c = b.trail[i];
    ctx2d.beginPath();
    ctx2d.moveTo(a.x, a.y);
    ctx2d.lineTo(c.x, c.y);
    ctx2d.strokeStyle = hexA(body.spec, c.life * 0.5);
    ctx2d.lineWidth = 2.5 * c.life;
    ctx2d.lineCap = "round";
    ctx2d.shadowColor = hexA(body.rim, c.life);
    ctx2d.shadowBlur = 10;
    ctx2d.stroke();
  }
  ctx2d.restore();
  ctx2d.shadowBlur = 0;
}

/* ---------- colour helpers ---------- */
function parseHex(h) {
  h = h.replace("#", "");
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function shade(hex, f) {
  const [r, g, b] = parseHex(hex);
  const c = (v) => Math.max(0, Math.min(255, Math.round(v * f)));
  return `rgb(${c(r)},${c(g)},${c(b)})`;
}
function hexA(hex, a) {
  const [r, g, b] = parseHex(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/* ---------- background scenes ---------- */
// Perspective stream shared by the riverbanks and their moving highlights.
function riverX(d) {
  return W * (0.5 + 0.14 * Math.sin(d * 7 - 0.5) * Math.sin(Math.PI*d));
}

function riverWidth(d) {
  return W * (0.045 + 0.48 * d);
}

function forestValley(c, storm, random, wash, glow) {
  const horizon = H * 0.335;
  const unit = Math.min(W,H);
  wash(0, H, storm
    ? [[0,"#090e20"],[0.22,"#555687"],[0.36,"#9ea2c0"],[1,"#071328"]]
    : [[0,"#132c3a"],[0.19,"#689c92"],[0.34,"#ffdf9e"],[1,"#163a39"]]);
  if (storm) {
    for (let i=0; i<480; i++) {
      const x = random()*W, y = random()*horizon*0.84;
      glow(x, y, unit*(0.04+random()*0.18), i%4 ? "#10132738" : "#b1a8ff25");
    }
  } else {
    glow(W*0.46, horizon*0.7, unit*0.34, "#ffe7aeee");
  }
  const slopes = storm ? ["#484e70","#2c3754","#19283e","#091425"] :
    ["#659083","#396962","#19494a","#0d292e"];
  for (let j=0; j<4; j++) {
    c.fillStyle = slopes[j];
    for (let x=0;x<W;x+=2) {
      const u=x/W, edge=Math.abs(2*u-1);
      const y=horizon*(0.77 + 0.105*j - (0.22+0.35*random()*0.035)*edge
        - 0.085*Math.sin(14*u+j*2) - 0.066*Math.cos(21*u-j));
      c.fillRect(x,y,2.1,horizon*1.5-y);
      if (random()<0.35) continue;
      const h = unit*(0.008 + random()*0.029)*(1+j*edge);
      for (let k=0;k<6;k++) {
        const w=h*(0.028+k*0.022);
        c.beginPath();
        c.moveTo(x,y-h+h*k*0.13);
        c.lineTo(x-w,y-h*0.59+h*k*0.13);
        c.lineTo(x+w,y-h*0.59+h*k*0.13);
        c.fill();
      }
    }
  }
  if (storm) {
    const shore = Math.ceil(horizon*1.15);
    for (let y=0;y<shore-2;y+=2) {
      const shift = (random()-0.5)*(5+y*0.14);
      c.drawImage(c.canvas,0,(shore-y-2)*DPR,canvas.width,2*DPR,shift-22,shore+y,W+44,2);
    }
    wash(shore,H,[[0,"#515a802d"],[0.38,"#202946bb"],[0.58,"#0e1833"],[1,"#070d1e"]]);
    wash(shore-22,shore+20,[[0,"#afb8db00"],[0.5,"#afb8db42"],[1,"#afb8db00"]]);
    for (let i=0;i<1800;i++) {
      const x=random()*W, d=random();
      c.fillStyle = Math.abs(x/W-0.5)<0.11 ? "#cad1ff21" : "#848cbb18";
      c.fillRect(x,H*(0.386+0.62*d),random()*unit*0.06,0.35+random());
    }
    return;
  }
  // Mossy banks and successive overlapping stones.
  wash(horizon,H,[[0,"#325945"],[0.38,"#0e302b"],[1,"#031219"]]);
  c.save();
  c.beginPath();
  for (const side of [-1,1]) {
    for (let i=0;i<=300;i++) {
      const d = (side===1 ? 300-i : i)/300;
      c.lineTo(riverX(d)+side*riverWidth(d),horizon+d*(H-horizon));
    }
  }
  c.clip();
  wash(horizon,H,[[0,"#f5d397"],[0.13,"#72bbaa"],[0.42,"#236d70"],[0.8,"#103845"],[1,"#071420"]]);
  c.restore();
  for (let i=0; i<1050; i++) {
    const d = i/1050, side = i%2 ? 1 : -1;
    const x = riverX(d)+side*(riverWidth(d)+W*(random()*0.4-0.034));
    const y = horizon+d*(H-horizon);
    const size = unit*(0.005+0.08*d)*(0.18+random());
    const stone = c.createLinearGradient(x,y-size*0.5,x,y+size*0.36);
    stone.addColorStop(0,random()<0.55?"#8eaa65":"#839382");
    stone.addColorStop(0.32,"#335547");
    stone.addColorStop(1,"#071c24");
    c.fillStyle = stone;
    c.beginPath();
    c.ellipse(x,y,size,size*(0.24+random()*0.33),random()*0.5-0.25,0,2*Math.PI);
    c.fill();
  }
  // Backlit canopy framing the river.
  for (let i=0;i<66;i++) {
    const x=(i%2 ? W : 0) + (i%2 ? -1 : 1)*random()*W*0.32;
    const h=H*(0.35+random()*0.15);
    c.fillStyle = i<50 ? "#10363487" : "#0d2628eb";
    const w=unit*(0.003+random()*0.024);
    c.beginPath();
    c.moveTo(x-w,h); c.lineTo(x-0.02*W,0);
    c.lineTo(x+w-0.02*W,0); c.lineTo(x+w,h);
    c.fill();
    for (let k=0;k<20;k++) {
      const rootX=x+(random()-0.5)*w*4;
      const rootY=h-random()*w*0.8;
      c.fillStyle=k%3 ? "#10332d" : "#30563b";
      c.beginPath();
      c.ellipse(rootX,rootY,0.5*w,0.19*w,random()-0.5,0,Math.PI*2);
      c.fill();
    }
    for (let j=0;j<80;j++) {
      c.fillStyle=["#092626","#0e3933","#225342","#548054","#b7ae59"][Math.floor(random()**2*5)];
      c.beginPath();
      c.ellipse(x+(random()-0.5)*unit*0.28, H*(random()*0.19),unit*0.023,unit*0.011,random()*2,0,Math.PI*2);
      c.fill();
    }
  }
  glow(W*0.45,horizon*0.68,unit*0.23,"#ffe5a996");
  wash(H*0.4,H,[[0,"#03132000"],[1,"#031020bd"]]);
}

function drawRiver(t, energy) {
  const c=ctx2d;
  c.save();
  c.globalCompositeOperation="lighter";
  for (let i=0;i<6;i++) {
    const x=W*(0.46+0.056*Math.sin(i*3.5+t*0.00017));
    const g=c.createLinearGradient(0,0,0,H*0.64);
    g.addColorStop(0,"#ffe59100");
    g.addColorStop(0.42,hexA("#ffe591",0.054+energy*0.085));
    g.addColorStop(1,"#ffe59100");
    c.fillStyle=g;
    c.beginPath();
    c.moveTo(x,0); c.lineTo(x-W*0.28,H*0.68); c.lineTo(x-W*0.18,H*0.68);
    c.fill();
  }
  for (let i=0;i<520;i++) {
    const phase=i*17.54;
    const d=((i/520+t*(0.000085+0.000024*Math.sin(phase)))%1)**1.7;
    const x=riverX(d)+riverWidth(d)*0.93*Math.sin(phase+0.07*Math.sin(t*0.002+i));
    const y=H*(0.335+0.665*d);
    c.fillStyle=hexA("#a5fff1",(0.18+energy*0.26)*(1-d)*(0.6+0.4*Math.cos(phase+t*0.005)));
    c.fillRect(x,y,2+d*W*0.024,0.7+2*d);
  }
  c.restore();
}

function drawStorm(t, energy) {
  const c=ctx2d;
  const age=(audio?.ctx.currentTime - Ambience.current?.lightning)*1000;
  const light = !reduceMotion && age>=0 ? Math.exp(-age/690) : 0;
  c.save();
  c.globalCompositeOperation="lighter";
  const clouds=c.createRadialGradient(W*0.55,H*0.18,0,W*0.55,H*0.18,W*0.6);
  clouds.addColorStop(0,hexA("#bfbfff",0.65*light+energy*0.27));
  clouds.addColorStop(1,"#9999ee00");
  c.fillStyle=clouds;
  c.fillRect(0,0,W,H);
  for (let j=0;j<3;j++) {
    c.beginPath();
    for (let i=0;i<170;i++) {
      const seed=i*71.72+j*11;
      const y=((seed+t*(0.00068+0.00035*j))%1.15-0.1)*H;
      const x=((seed*0.482+1-y/H*0.104)%1)*W;
      c.moveTo(x,y); c.lineTo(x-2-j,y+9+j*6);
    }
    c.strokeStyle=hexA("#a7c9ff",0.075+j*0.042+energy*0.08);
    c.lineWidth=0.6+j*0.32;
    c.stroke();
  }
  for(let i=0;i<100;i++) {
    const life=(i*0.727+t*0.0013)%1;
    const r=life*(7+energy*13);
    c.strokeStyle=hexA("#98baff",(1-life)*0.37);
    c.beginPath();
    c.ellipse((i*0.6745%1)*W,(0.39+0.61*(i*0.4329%1))*H,r,r*0.23,0,0,Math.PI*2);
    c.stroke();
  }
  c.restore();
}

// Cache the detailed, still parts of each scene. A repeatable seed keeps
// the same landscape when a player switches away and back.
function buildLandscape(theme) {
  const layer = document.createElement("canvas");
  layer.width = canvas.width;
  layer.height = canvas.height;
  const c = layer.getContext("2d");
  c.scale(DPR, DPR);
  let seed = 897;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const unit = Math.min(W, H);
  const dusk = theme === "dusk";
  const horizon = H * (W < 650 && H > W ? 0.39 : 0.445);
  const mx = W / 2, my = horizon * 0.65;
  function wash(y, end, stops) {
    const g = c.createLinearGradient(0, y, 0, end);
    for (const [p, color] of stops) g.addColorStop(p, color);
    c.fillStyle = g;
    c.fillRect(0, y, W, end - y);
  }
  function glow(x, y, r, color) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    c.fillStyle = g;
    c.fillRect(x-r, y-r, r*2, r*2);
  }
  if (theme === "river" || theme === "storm") {
    forestValley(c, theme === "storm", random, wash, glow);
    return layer;
  }
  if (theme === "ocean") {
    wash(0, H, [[0,"#166281"],[0.38,"#07314c"],[1,"#020815"]]);
    glow(mx, -H * 0.15, H * 0.65, "#64fffbaa");
    for (let i = 0; i < 1800; i++) {
      const d = random() ** 3;
      c.fillStyle = "rgba(158,250,255," + random() * (1-d) * 0.21 + ")";
      c.fillRect(random()*W, d*H*0.21, random()*unit*0.065, 0.5 + random());
    }
    return layer;
  }
  if (theme === "cosmos") {
    wash(0,H,[[0,"#09091d"],[1,"#03030c"]]);
    for (let i=0; i<360; i++) {
      const t=random();
      glow(t*W, H*(0.6-0.49*t+random()*0.25), unit*random()*0.22,
        random()<0.6 ? "#9950e410" : "#367fbe12");
    }
    for (let i=0;i<2100;i++) {
      const u=random();
      const v=0.69-u*0.49+(random()+random()-1)*0.23;
      c.fillStyle=hexA("#e6deff",random()*0.65);
      c.fillRect(u*W,v*H,0.4+random(),0.9);
    }
    const r = unit * 0.105;
    glow(mx,my,r*2,"#c798ff88");
    c.translate(mx,my);
    c.rotate(-0.25);
    function rings(start) {
      for (let i=0; i<90; i++) {
        const a = r*(1.37+i*0.014);
        if (i>54 && i<61) continue;
        c.beginPath();
        c.ellipse(0,0,a,a*0.18,0,start,start+Math.PI);
        c.strokeStyle = "rgba(231,204,255,"+random()*0.46+")";
        c.stroke();
      }
    }
    rings(Math.PI);
    const planet = c.createRadialGradient(r*0.25,r*0.35,0,r*0.25,r*0.35,r*1.44);
    ["#0e0b23","#18112e","#342454","#916baa","#ffdbcf"].forEach((color,i)=>planet.addColorStop(i/4,color));
    c.fillStyle=planet;
    c.beginPath();
    c.arc(0,0,r,0,2*Math.PI);
    c.fill();
    c.save();
    c.clip();
    for (let i=0;i<110;i++) {
      const y = (i/55-1)*r;
      c.beginPath();
      c.moveTo(-r,y);
      c.quadraticCurveTo(0,y+0.21*r,r,y);
      c.lineWidth = random()*r*0.04;
      c.strokeStyle = i%3 ? "#e8c4ff12" : "#0e0c2850";
      c.stroke();
    }
    c.restore();
    rings(0);
    return layer;
  }

  wash(0,horizon,dusk
    ? [[0,"#0c0b23"],[0.38,"#302858"],[0.69,"#905883"],[0.9,"#fa997f"],[1,"#ffcf98"]]
    : [[0,"#040d26"],[0.62,"#103755"],[1,"#54c6bd"]]);
  if (dusk) {
    const r = unit*0.057;
    glow(mx,my,r*5,"#ffb681a8");
    glow(mx,my,r*1.7,"#ffdaa9aa");
    c.beginPath();
    c.arc(mx,my,r,0,Math.PI*2);
    c.fillStyle="#fff1ce";
    c.fill();
    for (let i=0; i<160; i++) {
      c.fillStyle="#ffe6b921";
      c.fillRect(random()*W, horizon*(0.66+random()*0.29), random()*W*0.12,random()*1.6);
    }
  }
  for (let i=0; i<W*0.23; i++) {
    const x=random()*W, y=random()*horizon*0.74;
    if (Math.hypot(x-mx,y-my)<unit*0.07) continue;
    c.fillStyle="rgba(255,248,237,"+random()*0.85+")";
    c.fillRect(x,y,1.3,1.3);
    if (i%12===0) glow(x,y,5,"#ffe5c777");
  }
  const ridges = dusk ? ["#86516b","#55375b","#302449","#171632"] :
    ["#346177","#21405a","#112c41","#09162c"];
  ridges.forEach((color,i)=>{
    const trees = new Path2D();
    c.fillStyle=color;
    c.beginPath();
    c.moveTo(0,horizon);
    for (let x=0; x<=W+2; x+=2) {
      const t=x/W, edge=Math.abs(2*t-1);
      let height=0.14-i*0.065+edge*0.38;
      for (let k=1;k<=64;k*=2)
        height+=Math.sin(t*19*k+i*13+k)*0.08/k;
      const y=horizon*(1-height);
      c.lineTo(x,y);
      if (i===3 && edge>0.55) {
        const h=unit*edge**4*(0.015+random()*0.1);
        for(let j=0;j<5;j++){
          trees.moveTo(x,y-h+j*h*0.14);
          trees.lineTo(x-h*(j+1)*0.033,y-h*0.58+j*h*0.16);
          trees.lineTo(x+h*(j+1)*0.033,y-h*0.58+j*h*0.16);
          trees.closePath();
        }

      }
    }
    c.lineTo(W,horizon);
    c.lineTo(0,horizon);
    c.fill(trees);
    c.fill();
  });
  // Break the mirrored skyline into narrow, offset strips of water.
  c.fillStyle = ridges[3];
  c.fillRect(0, horizon, W, H - horizon);
  for(let y=0;y<horizon;y+=2){
    const shift=(random()-0.5)*(4+y*0.16);
    c.drawImage(layer,0,(horizon-y-2)*DPR,layer.width,2*DPR,
      shift-32,horizon+y,W+64,2);
  }
  wash(horizon,H,[[0,dusk?"#22193947":"#0e1c3044"],[0.3,"#100e26de"],[0.8,"#08091aff"],[1,"#060715"]]);
  for(let i=0;i<2000;i++){
    const t=random()**2;
    const x=random()*W;
    const shine=Math.abs(x-mx)<unit*(0.025+random()*0.14);
    c.globalAlpha=random()*(1-t)*(shine?0.53:0.12);
    c.fillStyle=dusk?"#ffd5aa":"#8effed";
    c.fillRect(x,horizon+t*(H-horizon),random()*unit*0.05,random()*1.5);
  }
  return layer;
}

// Scale environmental drift only. Strikes and releases follow the audio clock.
const sceneRate = { river: 0.56, aurora: 0.38 };
const Scenes = {
  current: "dusk",
  landscape: null,
  stars: [],
  blobs: [],

  set(theme) {
    sparks.length = 0;
    this.current = theme;
    this.landscape = null;
    document.querySelectorAll(".scene").forEach((s) =>
      {
        s.classList.toggle("active", s.dataset.scene === theme);
        s.setAttribute("aria-pressed", s.dataset.scene === theme);
      });
    this.build();
    if (audio) audio.setSpace(SCENE_AUDIO[theme].verb);
    Ambience.setScene(theme);
    Wood.setScene(theme);
  },

  build() {
    if (this.current === "cosmos") {
      this.stars = [];
      const n = reduceMotion ? 90 : 170;
      for (let i = 0; i < n; i++) {
        this.stars.push({
          x: Math.random(), y: Math.random() * 0.92,
          r: Math.random() * 1.5 + 0.3,
          tw: Math.random() * Math.PI * 2,
          sp: 0.4 + Math.random() * 1.1,
          hue: Math.random() < 0.3 ? 220 : 280,
        });
      }
      this.shoot = null;
    }
    if (this.current === "aurora") {
      this.curtains = [];
      const hues = [150, 170, 285];
      for (let i = 0; i < hues.length; i++) {
        this.curtains.push({
          hue: hues[i],
          ph: Math.random() * Math.PI * 2,
          sp: 0.5 + Math.random() * 0.7,
          base: 0.31 - i * 0.045,
        });
      }
      this.stars = [];
      for (let i = 0; i < (reduceMotion ? 30 : 60); i++) {
        this.stars.push({
          x: Math.random(), y: Math.random() * 0.5,
          r: Math.random() * 1.1 + 0.3,
          tw: Math.random() * Math.PI * 2,
          sp: 0.4 + Math.random(), hue: 200,
        });
      }
    }
    if (this.current === "dusk") {
      this.flies = [];
      const n = reduceMotion ? 0 : 14;
      for (let i = 0; i < n; i++) {
        this.flies.push({
          x: Math.random(), y: 0.45 + Math.random() * 0.45,
          ph: Math.random() * Math.PI * 2,
          sp: 0.4 + Math.random() * 0.8,
          r: 1.1 + Math.random() * 1.3,
        });
      }
    }
    if (this.current === "ocean") {
      this.bubbles = [];
      const n = reduceMotion ? 0 : 18;
      for (let i = 0; i < n; i++) {
        this.bubbles.push({
          x: Math.random(),
          ph: Math.random(),
          sp: 0.5 + Math.random() * 0.9,
          r: 1.5 + Math.random() * 3.5,
        });
      }
    }
  },

  render(time, energy) {
    const t = reduceMotion ? 0 : time * (sceneRate[this.current] ?? 1);
    const accelerated = typeof Scenery !== "undefined" &&
      Scenery.draw(this.current, time, W, H, bowls, measureEnvironment(time), reduceMotion);
    if (accelerated !== this.accelerated) {
      this.accelerated = accelerated;
      updateMotionButton();
    }
    if (accelerated) {
      ctx2d.clearRect(0,0,W,H);
      if (this.current === "dusk") Scenery.lanterns(ctx2d,t,W,H,bowls,atmosphere,reduceMotion);
      if (this.current === "ocean") drawShoal(t, energy);
      return;
    }
    this.landscape ??= buildLandscape(this.current);
    ctx2d.drawImage(this.landscape, 0, 0, W, H);
    if (!reduceMotion && (this.current === "dusk" || this.current === "aurora")) drawLake(t, energy);
    if (this.current === "ocean") drawShoal(t, energy);
    if (this.current === "cosmos") drawOrbit(t, energy);
    switch (this.current) {
      case "river": drawRiver(t, energy); break;
      case "storm": drawStorm(t, energy); break;
      case "aurora": this._aurora(t, energy); break;
      case "ocean":  this._ocean(t); break;
      case "cosmos": this._cosmos(t); break;
      default:       this._dusk(t, energy); break;
    }
  },

  _stars(time) {
    for (const s of this.stars) {
      if (this.current === "cosmos") {
        const my = H * (W < 650 && H > W ? 0.39 : 0.445) * 0.65;
        if (Math.hypot((s.x - 0.5) * W, s.y * H - my) < Math.min(W, H) * 0.105) continue;
      }
      const a = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(time * 0.001 * s.sp + s.tw));
      ctx2d.beginPath();
      ctx2d.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
      ctx2d.fillStyle = `hsla(${s.hue}, 60%, 88%, ${a})`;
      ctx2d.fill();
    }
  },

  _dusk(time, energy) {
    const c = ctx2d;
    const unit = Math.min(W,H);
    const my = H * (W < 650 && H > W ? 0.39 : 0.445) * 0.65;
    if (energy > 0.02 && !reduceMotion) {
      c.save();
      c.translate(W/2, my);
      c.globalCompositeOperation = "lighter";
      // A corona with seven overlapping lobes, one per note.
      for (let j=0; j<9; j++) {
        c.beginPath();
        for (let i=0; i<=180; i++) {
          const a = i * Math.PI / 90;
          const wave = Math.sin(a*7 + time*0.0013 + j*0.27);
          const r = unit * (0.059 + energy * (0.018 + 0.014*wave + 0.003*j));
          c.lineTo(r*Math.cos(a), r*Math.sin(a));
        }
        c.strokeStyle = hexA("#ffe3ac", 0.22*energy);
        c.stroke();
      }
      c.restore();
    }
    // A loose V of birds gliding over the distant ridge.
    const lead = ((time * 0.000034 + 0.45) % 1.45) - 0.1;
    c.save();
    c.strokeStyle = "#1d102acc";
    c.lineWidth = 1.4;
    c.lineCap = "round";
    for (let i=0; i<7; i++) {
      const x = lead*W - (i+Math.sin(i*2))*unit*0.036;
      const y = my + unit*(0.028*Math.sin(time*0.0007) + (i%2 ? 1 : -1)*i*0.012);
      const span = unit*(0.008 + 0.003*Math.cos(i));
      const wing = span*(0.26 + 0.53*Math.sin(time*0.004 + i*1.72));
      c.beginPath();
      c.moveTo(x-span,y-wing);
      c.quadraticCurveTo(x-span*0.5,y-wing-1,x,y);
      c.quadraticCurveTo(x+span*0.5,y-wing-1,x+span,y-wing);
      c.stroke();
    }
    c.restore();
    ctx2d.save();
    ctx2d.globalCompositeOperation = "lighter";
    // low drifting mist
    for (let i = 0; i < 3; i++) {
      const mx = ((i * 0.45 + time * 0.000008 * (i + 1)) % 1.4 - 0.2) * W;
      const my = H * (0.78 + i * 0.07);
      const g = ctx2d.createRadialGradient(mx, my, 4, mx, my, W * 0.35);
      g.addColorStop(0, "hsla(258, 35%, 62%, 0.045)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx2d.fillStyle = g;
      ctx2d.beginPath();
      ctx2d.ellipse(mx, my, W * 0.35, H * 0.09, 0, 0, Math.PI * 2);
      ctx2d.fill();
    }
    // fireflies: wandering pulses of warm light
    for (const f of this.flies || []) {
      const fx = f.x * W + Math.sin(time * 0.0002 * f.sp + f.ph) * 46;
      const fy = f.y * H + Math.cos(time * 0.00013 * f.sp + f.ph * 1.3) * 30;
      const pulse = Math.max(0, Math.sin(time * 0.0016 * f.sp + f.ph));
      const a = 0.1 + Math.pow(pulse, 3) * 0.75;
      const g = ctx2d.createRadialGradient(fx, fy, 0, fx, fy, f.r * 6);
      g.addColorStop(0, `hsla(68, 95%, 70%, ${a})`);
      g.addColorStop(0.35, `hsla(68, 90%, 62%, ${a * 0.32})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx2d.fillStyle = g;
      ctx2d.beginPath();
      ctx2d.arc(fx, fy, f.r * 6, 0, Math.PI * 2);
      ctx2d.fill();
    }
    ctx2d.restore();
  },

  _aurora(time, energy) {
    ctx2d.save();
    ctx2d.globalCompositeOperation = "lighter";
    this._stars(time);
    // Paint narrow rays with a shared gradient, shifted to follow each fold.
    for (const c of this.curtains) {
      const t = time * 0.00013 * c.sp + c.ph;
      const height = H * 0.25;
      const ray = ctx2d.createLinearGradient(0, -height, 0, 0);
      ray.addColorStop(0, `hsla(${c.hue},90%,60%,0)`);
      ray.addColorStop(0.83, `hsla(${c.hue},90%,60%,0.42)`);
      ray.addColorStop(1, `hsla(${c.hue},90%,60%,0)`);
      ctx2d.fillStyle = ray;
      const step = Math.max(2, Math.ceil(W / 600));
      for (let x = 0; x < W; x += step) {
        const u = x / W * 9;
        const fold = Math.sin(u + t) + 0.34 * Math.sin(u * 2.8 - t);
        const y = H * (c.base + (0.052 + 0.024*energy) * fold);
        ctx2d.globalAlpha = (0.55 + 0.32 * Math.cos(u * 2 - t) + 0.12 * Math.sin(x * 2 + t));
        ctx2d.translate(x, y);
        ctx2d.fillRect(0, -height, step, height);
        ctx2d.translate(-x, -y);
      }
    }
    ctx2d.restore();
  },

  _ocean(time) {
    ctx2d.save();
    ctx2d.globalCompositeOperation = "lighter";
    // light shafts slanting down from the surface
    for (let i = 0; i < 3; i++) {
      const sx = W * (0.18 + i * 0.3) + Math.sin(time * 0.00006 + i * 2.1) * W * 0.04;
      const sway = 0.5 + 0.5 * Math.sin(time * 0.00009 + i * 1.4);
      const wTop = W * 0.05, tilt = W * 0.08, hh = H * 0.75;
      const g = ctx2d.createLinearGradient(0, 0, 0, hh);
      g.addColorStop(0, `hsla(190, 65%, 72%, ${0.05 + sway * 0.04})`);
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx2d.fillStyle = g;
      ctx2d.beginPath();
      ctx2d.moveTo(sx, 0);
      ctx2d.lineTo(sx + wTop, 0);
      ctx2d.lineTo(sx + tilt + wTop * 2.4, hh);
      ctx2d.lineTo(sx + tilt - wTop * 1.4, hh);
      ctx2d.closePath();
      ctx2d.fill();
    }
    // slow caustic light bands drifting through the deep
    for (let i = 0; i < 4; i++) {
      const y = H * (0.2 + i * 0.2);
      const phase = time * 0.00012 * (1 + i * 0.2) + i;
      ctx2d.beginPath();
      for (let x = 0; x <= W + 24; x += 24) {
        const yy = y + Math.sin(x * 0.006 + phase) * 26 + Math.sin(x * 0.013 + phase * 1.7) * 12;
        if (x === 0) ctx2d.moveTo(x, yy); else ctx2d.lineTo(x, yy);
      }
      ctx2d.strokeStyle = `hsla(190, 70%, 70%, ${0.05 - i * 0.008})`;
      ctx2d.lineWidth = 22;
      ctx2d.stroke();
    }
    // rising bubbles
    for (const b of this.bubbles || []) {
      const cyc = (time * 0.00003 * b.sp + b.ph) % 1.1;
      const by = H * (1.05 - cyc);
      const bx = b.x * W + Math.sin(time * 0.001 * b.sp + b.ph * 9) * 8;
      const a = Math.min(0.22, cyc * 0.5);
      ctx2d.beginPath();
      ctx2d.arc(bx, by, b.r, 0, Math.PI * 2);
      ctx2d.strokeStyle = `hsla(190, 70%, 85%, ${a})`;
      ctx2d.lineWidth = 1;
      ctx2d.stroke();
      ctx2d.beginPath();
      ctx2d.arc(bx - b.r * 0.3, by - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
      ctx2d.fillStyle = `hsla(190, 80%, 92%, ${a * 0.8})`;
      ctx2d.fill();
    }
    ctx2d.restore();
  },

  _cosmos(time) {
    ctx2d.save();
    ctx2d.globalCompositeOperation = "lighter";
    // twin nebulae
    const neb = ctx2d.createRadialGradient(W * 0.66, H * 0.3, 0, W * 0.66, H * 0.3, Math.max(W, H) * 0.5);
    neb.addColorStop(0, "hsla(275, 70%, 55%, 0.10)");
    neb.addColorStop(1, "rgba(0,0,0,0)");
    ctx2d.fillStyle = neb;
    ctx2d.fillRect(0, 0, W, H);
    const neb2 = ctx2d.createRadialGradient(W * 0.26, H * 0.62, 0, W * 0.26, H * 0.62, Math.max(W, H) * 0.4);
    neb2.addColorStop(0, "hsla(198, 65%, 50%, 0.06)");
    neb2.addColorStop(1, "rgba(0,0,0,0)");
    ctx2d.fillStyle = neb2;
    ctx2d.fillRect(0, 0, W, H);
    this._stars(time);
    // the occasional shooting star
    if (!reduceMotion) {
      if (!this.shoot && Math.random() < 0.0015) {
        this.shoot = {
          x: Math.random() * W * 0.7, y: Math.random() * H * 0.3,
          vx: 4 + Math.random() * 4, vy: 1.2 + Math.random() * 2, life: 1,
        };
      }
      const sh = this.shoot;
      if (sh) {
        sh.x += sh.vx; sh.y += sh.vy; sh.life -= 0.016;
        if (sh.life <= 0 || sh.x > W + 80) this.shoot = null;
        else {
          const tail = 16 * sh.life;
          const g = ctx2d.createLinearGradient(sh.x, sh.y, sh.x - sh.vx * tail, sh.y - sh.vy * tail);
          g.addColorStop(0, `rgba(255,255,255,${0.85 * sh.life})`);
          g.addColorStop(1, "rgba(255,255,255,0)");
          ctx2d.strokeStyle = g;
          ctx2d.lineWidth = 1.6;
          ctx2d.beginPath();
          ctx2d.moveTo(sh.x, sh.y);
          ctx2d.lineTo(sh.x - sh.vx * tail, sh.y - sh.vy * tail);
          ctx2d.stroke();
        }
      }
    }
    ctx2d.restore();
  },
};

// Animate the reflected sky in horizontal slices, preserving the shoreline.
function drawLake(time, energy) {
  const c = ctx2d, horizon = H * (W < 650 && H > W ? 0.39 : 0.445);
  const t = time * 0.001;
  const bottom = Math.min(H, horizon * 2);
  const strip = Math.max(2, Math.round(H / 190));
  for (let y = Math.floor(horizon); y < bottom; y += strip) {
    const d = (y - horizon) / horizon;
    const wave = Math.sin(y * 0.29 + t * 2.5) + Math.sin(y * 0.083 - t * 1.7);
    const dx = wave * (1 + 6 * d + 5 * energy);
    c.drawImage(Scenes.landscape, 0, y * DPR, canvas.width, strip * DPR,
      dx - 14, y, W + 28, strip);
  }
  c.save();
  c.globalCompositeOperation = "lighter";
  c.fillStyle = Scenes.current === "dusk" ? "#ffda9e" : "#71fce6";
  for (let i = 1; i < 96; i++) {
    const d = i / 96;
    const phase = i * 57.32 + t * (1.7 + d);
    const x = W * 0.5 + Math.sin(i * 3.86) * W * (0.04 + d * 0.15) + 8 * Math.cos(phase);
    c.globalAlpha = (0.36 + 0.48 * energy) * (1-d) * Math.max(0, Math.sin(phase));
    c.fillRect(x, horizon + d * d * horizon, 5 + 17 * d, 1.4);
  }
  c.restore();
}

function drawShoal(time, energy) {
  const c = ctx2d, unit = Math.min(W, H), t = time * 0.001;
  // Fine strands of kelp bend with the current.
  for (let i=0;i<46;i++) {
    const side=i%2 ? 1 : -1;
    const x=W*(side===1 ? 0.96 : 0.04) + Math.sin(26*i)*unit*0.14;
    const h=H*(0.11+0.18*(1+Math.sin(i*12.95)));
    const sway=unit*(0.028+0.024*energy)*Math.sin(t*0.85+i);
    c.fillStyle=i%3 ? "#06282fc7" : "#031724db";
    c.beginPath();
    c.moveTo(x,H);
    c.bezierCurveTo(x+sway,H-0.4*h,x-sway,H-0.68*h,x+sway,H-h);
    c.bezierCurveTo(x-sway+10,H-0.64*h,x+sway+10,H-0.4*h,x,H);
    c.fill();
  }
  // Several depth planes with different speeds keep the schools separated.
  for (let i=0; i<31; i++) {
    const near = i>=22;
    const phase = i*2.39996;
    const group = near ? i-22 : i;
    const direction = near ? -1 : 1;
    const speed = near ? 0.058 : 0.036;
    const travel = (0.22 + group*(near ? 0.091 : 0.041) + t*speed +
      0.018*Math.sin(phase+t*0.77)) % 1.32 - 0.16;
    const x = near ? 1-travel : travel;
    const arc = travel*6.2+t*0.41+phase*0.06;
    const y = (near ? 0.345 : 0.215)+0.039*Math.sin(arc)
      +(0.039+energy*0.054)*Math.cos(phase+t*0.4);
    const size = unit*(near ? 0.034 : 0.013)*(1+0.24*Math.sin(phase));
    c.save();
    c.translate(x*W,y*H);
    c.scale(direction*size,size);
    c.rotate(0.23*Math.cos(arc));
    c.globalAlpha=near ? 0.90 : 0.52;
    drawReefFish(c, i%3, t*6.1+phase, near);
    c.restore();
  }
}

function drawReefFish(c, variety, phase, near) {
  const beat = Math.sin(phase);
  const tip = -1.42+0.2*beat*beat;
  const tail = 0.13*beat;
  const colors = [
    ["#092350","#2688c4","#a4f5ff","#ffc636"],
    ["#932614","#ff8729","#ffde8a","#f46113"],
    ["#092948","#409c9a","#d5fffa","#1a536b"],
  ][variety];
  const fin=c.createLinearGradient(tip,0,-0.67,0);
  fin.addColorStop(0,colors[3]+"91");
  fin.addColorStop(0.6,colors[3]);
  fin.addColorStop(1,colors[0]);
  c.fillStyle = fin;
  c.beginPath();
  c.moveTo(-0.59,0);
  c.quadraticCurveTo(-1,-0.13,tip,tail-0.45);
  c.quadraticCurveTo(tip+0.28,tail,tip,tail+0.45);
  c.quadraticCurveTo(-1,0.13,-0.59,0);
  c.fill();
  if (near) {
    c.save();
    c.clip();
    c.lineWidth=0.024;
    c.strokeStyle="#fffed56e";
    for(let ray=-4;ray<=4;ray++){
      c.beginPath();
      c.moveTo(-0.7,tail*0.2);
      c.lineTo(tip,tail+ray*0.108);
      c.stroke();
    }
    c.restore();
  }
  // Dorsal and anal fins follow the spine.
  c.fillStyle=colors[0];
  for (const side of [-1,1]) {
    c.beginPath();
    c.moveTo(0.39,0.32*side);
    c.quadraticCurveTo(-0.04,0.57*side,-0.69,side*(0.48+0.04*beat));
    c.lineTo(-0.49,0.14*side);
    c.fill();
  }
  const light=c.createLinearGradient(0,-0.44,0,0.44);
  light.addColorStop(0,colors[2]);
  light.addColorStop(0.17,colors[0]);
  light.addColorStop(0.61,colors[1]);
  light.addColorStop(1,colors[2]);
  c.beginPath();
  c.moveTo(0.97,0.045);
  c.bezierCurveTo(0.62,-0.58,-0.04,-0.6,-0.86,-0.09+tail*0.25);
  c.lineTo(-0.86,0.09+tail*0.25);
  c.bezierCurveTo(-0.19,0.31,0.45,0.7,0.97,0.045);
  c.fillStyle=light;
  c.fill();
  if (!near) return;
  c.save();
  c.clip();
  for (const x of [-0.51,0,0.47]) {
    c.beginPath();
    c.moveTo(x,-0.56);
    c.quadraticCurveTo(x-0.28,0,x+0.05,0.45);
    c.strokeStyle=variety===1?"#fff2dd":"#00113aab";
    c.lineWidth=variety===1?0.14:0.09;
    c.stroke();
  }
  // A traveling glint across the scale rows as the body turns.
  const sparkle=0.4*Math.cos(phase*0.5);
  for(let j=-3;j<=3;j++){
    for(let i=-5;i<=3;i++){
      const x=i*0.117+(j%2)*0.055, y=j*0.085;
      c.fillStyle=hexA("#dbffff",0.07+0.27*Math.exp(-12*(x-sparkle)**2));
      c.fillRect(x,y,0.071,0.023);
    }
  }
  c.beginPath();
  c.moveTo(0.48,-0.28);
  c.quadraticCurveTo(0.24,0.05,0.5,0.28);
  c.strokeStyle="#071e34a1";
  c.lineWidth=0.035;
  c.stroke();
  c.restore();
  // Paired fin fans and a silver ring around the pupil.
  c.fillStyle=colors[3];
  c.beginPath();
  c.moveTo(0.27,0.04);
  c.quadraticCurveTo(-0.12,-0.03,-0.32,0.24+0.12*beat);
  c.quadraticCurveTo(0.1,0.32,0.27,0.04);
  c.fill();
  for (const [r,tint] of [[0.078,"#fff9ce"],[0.054,"#021125"]]) {
    c.fillStyle=tint;
    c.beginPath();
    c.arc(0.63,-0.083,r,0,Math.PI*2);
    c.fill();
  }
}

function drawOrbit(time, energy) {
  const c = ctx2d, r = Math.min(W,H) * 0.105;
  c.save();
  c.translate(W / 2, H * (W < 650 && H > W ? 0.39 : 0.445) * 0.65);
  c.rotate(-0.25);
  c.globalCompositeOperation = "lighter";
  for (let i = 0; i < 140; i++) {
    const radius = 1.4 + (i % 13) / 10;
    const a = time * 0.0009 / radius ** 1.5 + i * 17.35;
    const x = r * radius * Math.cos(a), y = r * radius * 0.18 * Math.sin(a);
    if (y < 0 && Math.hypot(x,y) < r) continue;
    c.globalAlpha = (0.45 + energy * 0.5) * (0.6 + 0.4 * Math.sin(i + time * 0.003));
    c.fillStyle = "#ffe0ff";
    c.beginPath();
    c.arc(x, y, i % 19 ? 1.1 : 3.2, 0, 2 * Math.PI);
    c.fill();
  }
  c.restore();
}

// The analyser is a side branch on each instrument. Ambience and other
// bowls cannot light this one up. Smooth the RMS, keeping the slow beats.
let lastFrame = 0;
function updateResonance(time) {
  const dt = Math.min(100, time - lastFrame);
  lastFrame = time;
  let energy = 0;
  for (const b of bowls) {
    const v = b.voice;
    if (!v) continue;
    v.meter.getFloatTimeDomainData(v.samples);
    let power = 0;
    for (let i = 0; i < v.samples.length; i++) power += v.samples[i] ** 2;
    const rms = Math.sqrt(power / v.samples.length);
    const target = Math.min(1.1, 1.65 * rms ** 0.75);
    b.level = lerp(target, b.level, Math.exp(-dt / (target > b.level ? 50 : 220)));
    if (b.level < 0.003) b.level = 0;
    v.level = b.level;
    energy += b.level ** 2;
    if (v._rubTarget > 0.08 && time > (b.nextRing || 0)) {
      spawnRipple(b, b.level);
      b.nextRing = time + 1000 - v._rubTarget * 600;
    }
  }
  const hit = Wood.hitAt ? Math.exp(-Math.max(0, time-Wood.hitAt)/630) : 0;
  return Math.min(1, Math.sqrt(energy) + hit);
}

// Braided light traces rise from the rim. Each pitch has its own winding
// rate, so a chord produces several independent moving columns.
function drawResonance(b, time) {
  if (reduceMotion || b.level < 0.04) return;
  const c = ctx2d, L = Math.min(1, b.level);
  const h = Math.min(b.cy * 0.78, b.rx * 4.5) * (0.42 + L * 0.58);
  const tint = MATERIALS[currentMaterial].body.rim;
  c.save();
  c.translate(b.cx, b.cy);
  c.globalCompositeOperation = "lighter";
  const light = c.createLinearGradient(0, 0, 0, -h);
  light.addColorStop(0, hexA(tint, 0.9));
  light.addColorStop(0.42, hexA(tint, 0.56));
  light.addColorStop(1, hexA(tint, 0));
  c.strokeStyle = light;
  const phase = time * 0.0018 + b.phase;
  for (let k = 0; k < 3; k++) {
    for (let j = 0; j < 7; j++) {
      c.beginPath();
      for (let i = 0; i <= 64; i++) {
        const t = i / 64;
        const angle = phase + k * Math.PI * 2 / 3 + t * (5 + b.baseFreq / 80) + j * 0.068;
        const width = 0.82 - 0.58 * Math.sin(Math.PI * t) + 0.14 * Math.sin(phase + 11*t);
        const x = b.rx * (width * Math.cos(angle) + 0.4 * t * Math.sin(phase - t * 6));
        c.lineTo(x, -t * h + b.ry * Math.sin(angle) * (1-t));
      }
      c.globalAlpha = L * (j === 3 ? 0.64 : 0.19);
      c.lineWidth = j === 3 ? 1.6 : 0.9;
      c.stroke();
      if (j === 3) {
        c.globalAlpha = L * 0.08;
        c.lineWidth = 10;
        c.stroke();
      }
    }
  }
  c.restore();
}

// Short ballistic sparks for contact, separate from the sustained tone.
const sparks = [];
function impact(x, y, strength, tint) {
  if (reduceMotion) return;
  for (let i = 0; i < 26 * strength; i++) {
    const angle = Math.random() * Math.PI;
    const speed = (60 + Math.random() * 170) * strength;
    sparks.push({x, y, tint, start: performance.now(), vx: speed * Math.cos(angle),
      vy: -speed * Math.sin(angle), life: 0.42 + Math.random() * 0.6});
  }
  if (sparks.length > 160) sparks.splice(0, sparks.length - 160);
}

function drawSparks(time) {
  const c = ctx2d;
  c.save();
  c.globalCompositeOperation = "lighter";
  c.lineCap = "round";
  for (let i = sparks.length - 1; i >= 0; i--) {
    const p = sparks[i], t = Math.max(0, (time - p.start) / 1000);
    if (t > p.life) { sparks.splice(i, 1); continue; }
    const x = p.x + t * p.vx, y = p.y + t * p.vy + 135 * t * t;
    c.strokeStyle = p.tint;
    c.globalAlpha = 1 - t / p.life;
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - p.vx * 0.034, y - (p.vy + 270 * t) * 0.034);
    c.stroke();
  }
  c.restore();
}

function paintBackground(time, energy) {
  Scenes.render(time, energy);

  // faint drifting aura that brightens with total playing activity
  let total = 0;
  bowls.forEach((b) => (total += b.level));
  if (total > 0.05) {
    ctx2d.save();
    ctx2d.globalCompositeOperation = "lighter";
    const aura = ctx2d.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.5);
    const mat = MATERIALS[currentMaterial];
    aura.addColorStop(0, hexA(mat.body.rim, Math.min(0.08, total * 0.02)));
    aura.addColorStop(1, "rgba(0,0,0,0)");
    ctx2d.fillStyle = aura;
    ctx2d.fillRect(0, 0, W, H);
    ctx2d.restore();
  }
}

/* ============================================================= *
 *  RENDER LOOP
 * ============================================================= */
function frame(time) {
  const energy = updateResonance(time);
  paintBackground(time, energy);
  drawRipples();
  bowls.forEach((b) => drawResonance(b, time));
  bowls.forEach((b) => drawBowl(b, time));
  Wood.draw(time);
  drawSparks(time);

  AutoPlay.tick(time);
  updatePointers(time);

  // mallet follows every cursor / active touch point
  cursors.forEach((c) => {
    const age = c.lifted == null ? Infinity : time - c.lifted;
    const rebound = !reduceMotion && age >= 0 && age < 310 ? Math.sin(age / 310 * Math.PI) : 0;
    if (c.x != null) drawMallet(c.x, c.y, !!c.down, rebound);
  });

  requestAnimationFrame(frame);
}

/* ============================================================= *
 *  INTERACTION
 * ============================================================= */
const pointers = new Map();
const cursors = new Map();   // pointerId -> {x,y,down,type}: where to draw a mallet
const RUB_MIN = 2.2;     // rad/s before it starts singing
const RUB_MAX = 13;      // rad/s for full intensity

function bowlAt(x, y) {
  let best = null, bestD = Infinity;
  for (const b of bowls) {
    // generous hit region: the opening ellipse + the body below
    const dx = (x - b.cx) / (b.rx * 1.15);
    const dyTop = (y - b.cy) / Math.max(b.ry * 1.4, b.rx * 0.46);
    const inOpening = dx * dx + dyTop * dyTop <= 1;
    const inBody = x > b.cx - b.rx * 1.1 && x < b.cx + b.rx * 1.1 &&
                   y > b.cy - b.ry && y < b.cy + b.depth + b.ry;
    if (inOpening || inBody) {
      const d = Math.hypot(x - b.cx, y - b.cy);
      if (d < bestD) { bestD = d; best = b; }
    }
  }
  return best;
}

// Undo perspective so a steady trip around the ellipse has steady speed.
function rimAngle(b, x, y) {
  return Math.atan2((y - b.cy) / b.ry, (x - b.cx) / b.rx);
}

function onDown(e) {
  if (!audio) return;
  const x = e.clientX, y = e.clientY;
  if (Wood.hitTest(x, y)) {
    Wood.play(x);
    pointers.set(e.pointerId, {
      wood: true,
      lastZone: Wood.zone(x),
    });
    canvas.setPointerCapture?.(e.pointerId);
    return;
  }
  const b = bowlAt(x, y);
  if (!b) return;
  dismissHint();
  pointers.set(e.pointerId, {
    bowl: b, startX: x, startY: y, startT: performance.now(),
    lastAngle: rimAngle(b, x, y),
    lastX: x, lastY: y, lastMoveT: performance.now(),
    speed: 0, path: 0, hasRubbed: false,
    wasRinging: b.voice?.isRinging() ?? false, damped: false,
  });
  canvas.setPointerCapture?.(e.pointerId);
}

function onMove(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  if (p.wood) {
    if (Wood.hitTest(e.clientX, e.clientY)) {
      const zone = Wood.zone(e.clientX);
      if (zone !== p.lastZone) { Wood.play(e.clientX, 0.6); p.lastZone = zone; }
    }
    return;
  }
  const x = e.clientX, y = e.clientY;
  const now = performance.now();
  const b = p.bowl;

  const dist = Math.hypot(x - p.lastX, y - p.lastY);
  p.path += dist;

  const ang = rimAngle(b, x, y);
  let dA = ang - p.lastAngle;
  while (dA > Math.PI) dA -= Math.PI * 2;
  while (dA < -Math.PI) dA += Math.PI * 2;
  const dt = Math.max(1, now - p.lastMoveT) / 1000;
  const angSpeed = Math.abs(dA) / dt;       // rad/s
  p.speed = lerp(p.speed, angSpeed, 1 - Math.exp(-dt / 0.075));

  p.lastAngle = ang; p.lastX = x; p.lastY = y; p.lastMoveT = now;

  // engage singing once you're genuinely circling (not a quick flick)
  if (now - p.startT > 140 && p.speed > RUB_MIN && !p.rubbing) {
    p.hasRubbed = true;
    p.rubbing = true;
  }

  if (p.rubbing) {
    const inten = Math.max(0, Math.min(1, (p.speed - RUB_MIN) / (RUB_MAX - RUB_MIN)));
    b.voice.rub(0.25 + inten * 0.75);
    // mallet trail along the rim
    b.trail.push({ x, y, life: 1 });
    if (b.trail.length > 26) b.trail.shift();
  }
}

const DAMP_HOLD_MS = 350;   // hold this long on a ringing bowl to damp it

function updatePointers(time) {
  const now = performance.now();
  pointers.forEach((p) => {
    // a still hand resting on a ringing bowl chokes the sound
    if (!p.wood && !p.hasRubbed && !p.damped && p.wasRinging &&
        p.path < 12 && now - p.startT > DAMP_HOLD_MS) {
      p.damped = true;
      p.bowl.voice?.damp();
      p.bowl.level = Math.min(p.bowl.level, 0.4);
      AutoPlay.dampBowl(p.bowl);
    }
    // Release once, just like lifting the mallet. A new circle can re-engage.
    if (p.rubbing && now - p.lastMoveT > 110) {
      p.rubbing = false;
      p.speed = 0;
      p.bowl.voice.endRub();
    }
  });
}

// Keep the silhouette as a clip while laying down bent growth lines.
function woodGrain(c, x, y, w, h, rows) {
  c.save();
  c.clip();
  c.translate(x,y);
  c.scale(w,h);
  c.globalAlpha *= 0.48;
  for (let i = 0; i < rows; i++) {
    const offset = (i + 0.35*Math.sin(31*i)) / rows;
    const bend = 0.025 * Math.sin(i * 0.54);
    c.beginPath();
    c.moveTo(0, offset);
    c.bezierCurveTo(0.37, offset+0.08+bend, 0.64, offset-0.09-bend, 1, offset);
    c.strokeStyle = i % 3 ? "#21080155" : "#ffdd9670";
    c.lineWidth = 0.4 / rows;
    c.stroke();
  }
  c.restore();
}

function binding(c, x, y, w, h) {
  const gold = c.createLinearGradient(x, y, x, y+h);
  ["#522409","#fff1b0","#b47431","#5c310e","#efb364"].forEach((color,i) =>
    gold.addColorStop(i/4, color));
  c.fillStyle = gold;
  c.fillRect(x,y,w,h);
  c.fillStyle = "#291209aa";
  c.fillRect(x+w*0.22,y,w*0.1,h);
  c.fillRect(x+w*0.68,y,w*0.1,h);
}

function drawMallet(x, y, pressed, rebound = 0) {
  const c = ctx2d;
  const scale = Math.min(1.18, Math.max(0.72, W / 1030));
  c.save();
  c.translate(x,y - rebound * 12);
  c.rotate(-0.68 + (pressed ? 0.19 : 0) - rebound * 0.28);
  c.scale(scale,scale);
  c.shadowColor = "#05020abb";
  c.shadowBlur = 8;
  c.shadowOffsetY = pressed ? 2 : 7;
  const shaft = c.createLinearGradient(0,-6,0,6);
  ["#4d1e0c","#edb475","#98431e","#3a170e","#9b592d"].forEach((color,i) =>
    shaft.addColorStop(i/4,color));
  c.fillStyle = shaft;
  c.beginPath();
  c.roundRect(0,-6,103,12,6);
  c.fill();
  c.shadowBlur = c.shadowOffsetY = 0;
  woodGrain(c,0,-6,103,12,10);
  binding(c,16,-6.5,9,13);
  binding(c,88,-6.5,7,13);
  // Cord grip follows the curved handle.
  for (let i=0; i<14; i++) {
    c.beginPath();
    c.moveTo(55+i*2,-6);
    c.quadraticCurveTo(57+i*2,0,59+i*2,6);
    c.strokeStyle = i%2 ? "#452124" : "#27141c";
    c.lineWidth = 2.6;
    c.stroke();
    c.strokeStyle = "#d79b6e88";
    c.lineWidth = 0.7;
    c.stroke();
  }
  if (pressed) {
    c.shadowColor = MATERIALS[currentMaterial].body.rim;
    c.shadowBlur = 22;
  }
  const g = c.createRadialGradient(-4,-8,0,0,0,17);
  g.addColorStop(0,"#fff1dc");
  g.addColorStop(0.48,"#d4ad86");
  g.addColorStop(0.9,"#664334");
  g.addColorStop(1,"#351a18");
  c.fillStyle = g;
  c.beginPath();
  c.roundRect(-14,-16,30,32,11);
  c.fill();
  c.shadowBlur = 0;
  c.clip();
  for (let i=-16; i<16; i+=2) {
    c.beginPath();
    c.moveTo(i,-16);
    c.quadraticCurveTo(i-5,0,i+3,16);
    c.strokeStyle = "#5c2b2044";
    c.lineWidth = 0.8;
    c.stroke();
  }
  c.restore();
}

function onUp(e) {
  const p = pointers.get(e.pointerId);
  if (!p) return;
  pointers.delete(e.pointerId);
  if (p.wood) return;
  const b = p.bowl;
  const dur = performance.now() - p.startT;

  if (p.rubbing) b.voice.endRub();
  if (p.hasRubbed || p.damped || e.type === "pointercancel") return;
  if (p.path < 12 && dur < 400) {
    // quick click -> strike
    b.voice.strike(0.9, false);
    exciteVisual(b, 0.75);
    spawnRipple(b, 0.9);
  } else if (p.path < 160 && dur < 260) {
    // fast swipe across the rim -> bright flick
    b.voice.strike(0.85, true);
    exciteVisual(b, 0.55);
    spawnRipple(b, 0.7);
  } else {
    // a slow drag that never built into a rub -> soft strike
    b.voice.strike(0.6, false);
    exciteVisual(b, 0.45);
    spawnRipple(b, 0.5);
  }
}

canvas.addEventListener("pointerdown", onDown);
canvas.addEventListener("pointermove", onMove);
canvas.addEventListener("pointerup", onUp);
canvas.addEventListener("pointercancel", onUp);
// long-press (and right-click) must not pop the browser menu mid-gesture --
// holding a bowl is how you damp it
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// track every pointer (even hovering, no button) so the mallet follows it
function setCursor(e, down) {
  let c = cursors.get(e.pointerId);
  if (!c) { c = { type: e.pointerType }; cursors.set(e.pointerId, c); }
  c.x = e.clientX; c.y = e.clientY; c.type = e.pointerType;
  if (down !== undefined) { c.down = down; c.lifted = null; }
}
canvas.addEventListener("pointermove", (e) => setCursor(e));
canvas.addEventListener("pointerdown", (e) => setCursor(e, true));
canvas.addEventListener("pointerup", (e) => {
  const c = cursors.get(e.pointerId);
  if (!c) return;
  c.down = false;
  c.lifted = performance.now();
  if (e.pointerType !== "mouse") cursors.delete(e.pointerId); // touch lifts away
});
canvas.addEventListener("pointercancel", (e) => cursors.delete(e.pointerId));
canvas.addEventListener("pointerleave", (e) => cursors.delete(e.pointerId));

// losing focus can swallow pointerup/pointercancel, leaving orphaned mallets
// and stuck rubs -- sweep everything when the page goes to the background
function resetPointerState() {
  pointers.forEach((p) => {
    if (p.rubbing) p.bowl.voice.endRub();
  });
  pointers.clear();
  cursors.clear();
}
window.addEventListener("blur", resetPointerState);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetPointerState();
});

/* ============================================================= *
 *  UI WIRING + BOOT
 * ============================================================= */
function dismissHint() {
  const h = document.getElementById("hint");
  if (h) h.classList.add("gone");
}

document.getElementById("materials").addEventListener("click", (e) => {
  const btn = e.target.closest(".swatch");
  if (btn) setMaterial(btn.dataset.material);
});

document.getElementById("volume").addEventListener("input", (e) => {
  if (audio) audio.master.gain.value = parseFloat(e.target.value);
});

document.getElementById("oct-down").addEventListener("click", () => setOctave(-1));
document.getElementById("oct-up").addEventListener("click", () => setOctave(1));

const motionButton = document.getElementById("motion-btn");
function updateMotionButton() {
  motionButton.classList.toggle("off", reduceMotion);
  motionButton.setAttribute("aria-pressed", String(!reduceMotion));
  motionButton.querySelector("span").textContent = reduceMotion ? "Motion off" : "Motion on";
  const renderer = Scenes.accelerated ? "WebGL 2" : "Canvas 2D";
  const source = motionChoice ? "Custom setting" : "Following device preference";
  motionButton.title = source + " · " + renderer;
}

function setMotion(reduced) {
  reduceMotion = reduced;
  sparks.length = ripples.length = 0;
  bowls.forEach(b => { b.particles.length = b.trail.length = 0; });
  Scenes.build();
  updateMotionButton();
}

motionButton.addEventListener("click", () => {
  motionChoice = reduceMotion ? "on" : "off";
  try { localStorage.setItem(motionKey, motionChoice); } catch { /* session only */ }
  const url = new URL(location.href);
  if (url.searchParams.has("motion")) {
    url.searchParams.delete("motion");
    history.replaceState(null, "", url);
  }
  setMotion(motionChoice === "off");
});
motionMedia.addEventListener("change", e => {
  if (!motionChoice) setMotion(e.matches);
});
updateMotionButton();

document.getElementById("auto-btn").addEventListener("click", () => AutoPlay.toggle());
document.getElementById("amb-btn").addEventListener("click", () => Ambience.toggle());

document.getElementById("scenes").addEventListener("click", (e) => {
  const btn = e.target.closest(".scene");
  if (btn) Scenes.set(btn.dataset.scene);
});

const helpPanel = document.getElementById("help");
document.getElementById("help-btn").addEventListener("click", () => helpPanel.hidden = false);
document.getElementById("help-close").addEventListener("click", () => helpPanel.hidden = true);
helpPanel.addEventListener("click", (e) => { if (e.target === helpPanel) helpPanel.hidden = true; });

window.addEventListener("resize", () => { layout(); });

// start audio on first gesture (autoplay policy)
const startOverlay = document.getElementById("tap-to-start");
function start() {
  if (audio) return;
  audio = new AudioEngine();
  if (audio.ctx.state === "suspended") audio.ctx.resume();
  audio.master.gain.value = parseFloat(document.getElementById("volume").value);
  bowls.forEach((b) => { b.voice = new BowlVoice(audio, currentMaterial, b.freq, b.pan); });
  audio.setSpace(SCENE_AUDIO[Scenes.current].verb);
  if (!Ambience.enabled) audio.amb.gain.value = 0;
  Ambience.setScene(Scenes.current);
  startOverlay.classList.add("gone");
  setTimeout(() => startOverlay.remove(), 800);
}
startOverlay.addEventListener("pointerdown", start);
startOverlay.addEventListener("click", start);

// boot
setMaterial("metal");
Scenes.set("dusk");
updateOctaveUI();
buildBowls();
layout();
requestAnimationFrame(frame);
