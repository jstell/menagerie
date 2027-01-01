/* ============================
   Aetheremin - Web Theremin Engine
   Multi-touch, Animal Sounds, Mic Sampling, Loop Station
   ============================ */

(() => {
    'use strict';

    // ---- Constants ----
    const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

    const SCALES = {
        free: null,
        chromatic: [0,1,2,3,4,5,6,7,8,9,10,11],
        major: [0,2,4,5,7,9,11],
        minor: [0,2,3,5,7,8,10],
        pentatonic: [0,2,4,7,9],
        blues: [0,3,5,6,7,10],
        'whole-tone': [0,2,4,6,8,10],
        arabic: [0,1,4,5,7,8,11]
    };

    const PRESETS = {
        classic: {
            waveform: 'sine', delayMix: 0, reverbMix: 20, vibratoDepth: 8,
            vibratoRate: 5, distortion: 0, chorusMix: 0, portamento: 50,
            scale: 'free', theme: 'cosmic'
        },
        spooky: {
            waveform: 'sine', delayMix: 40, reverbMix: 60, vibratoDepth: 25,
            vibratoRate: 4, distortion: 0, chorusMix: 20, portamento: 120,
            scale: 'chromatic', snap: 60, theme: 'matrix'
        },
        ambient: {
            waveform: 'triangle', delayMix: 55, reverbMix: 70, vibratoDepth: 10,
            vibratoRate: 3, distortion: 0, chorusMix: 40, portamento: 100,
            scale: 'pentatonic', theme: 'ocean'
        },
        'synth-lead': {
            waveform: 'sawtooth', delayMix: 15, reverbMix: 15, vibratoDepth: 0,
            vibratoRate: 5, distortion: 25, chorusMix: 30, portamento: 20,
            scale: 'free', theme: 'neon'
        },
        'sci-fi': {
            waveform: 'sawtooth', delayMix: 35, reverbMix: 40, vibratoDepth: 50,
            vibratoRate: 12, distortion: 15, chorusMix: 50, portamento: 5,
            scale: 'whole-tone', theme: 'cosmic'
        },
        underwater: {
            waveform: 'sine', delayMix: 50, reverbMix: 80, vibratoDepth: 15,
            vibratoRate: 2, distortion: 0, chorusMix: 60, portamento: 150,
            scale: 'major', theme: 'ocean'
        },
        'cat-chorus': {
            waveform: 'cat', delayMix: 20, reverbMix: 30, vibratoDepth: 30,
            vibratoRate: 6, distortion: 0, chorusMix: 40, portamento: 80,
            scale: 'pentatonic', theme: 'neon'
        },
        'whale-song': {
            waveform: 'whale', delayMix: 60, reverbMix: 90, vibratoDepth: 15,
            vibratoRate: 1.5, distortion: 0, chorusMix: 50, portamento: 180,
            scale: 'major', snap: 50, theme: 'ocean'
        }
    };

    const THEME_COLORS = {
        cosmic:  { primary: [123, 47, 247], secondary: [0, 212, 255] },
        neon:    { primary: [255, 45, 117], secondary: [0, 255, 136] },
        fire:    { primary: [255, 102, 0],  secondary: [255, 204, 0] },
        ocean:   { primary: [0, 119, 204],  secondary: [0, 204, 170] },
        matrix:  { primary: [0, 255, 0],    secondary: [68, 255, 68] },
        // Kids themes
        rainbow: { primary: [255, 51, 153], secondary: [51, 255, 204] },
        candy:   { primary: [255, 45, 117], secondary: [0, 255, 170] },
        space:   { primary: [102, 0, 255],  secondary: [0, 136, 255] },
        jungle:  { primary: [68, 221, 0],   secondary: [255, 204, 0] }
    };

    const ANIMAL_WAVES = ['cat', 'dog', 'bird', 'whale'];
    // Base oscillator type per animal; null = use PeriodicWave
    const ANIMAL_OSC_TYPES = { cat: 'triangle', dog: 'sawtooth', bird: 'sine', whale: null };
    // Approximate fundamental pitch of each real audio sample (Hz)
    const ANIMAL_SAMPLE_BASE_FREQS = { cat: 440, dog: 280, bird: 800, whale: 180 };
    // Samples in audio/ are pre-trimmed loops: sound starts within ~40 ms and
    // there are no long silences, so they loop whole from the beginning.

    // ---- State ----
    let audioCtx = null;
    let currentWaveform = 'sine';
    let octaveLow = 2;
    let octaveHigh = 6;
    let currentScale = 'free';
    let currentKey = 0;
    let snapStrength = 1; // 0..1, soft scale snap
    let currentTheme = 'cosmic';
    let portamentoTime = 50;
    let particleAmount = 60;
    let showGrid = false;

    // Kids mode
    let kidsMode = false;
    let currentKidsTheme = 'rainbow';
    let kidsRainbowHue = 0;

    let animalPeriodicWaves = {};
    let animalSampleBuffers = {}; // Real audio samples, loaded at startup
    let micSampleBuffer = null; // Raw AudioBuffer for sample playback
    let micSampleBaseFreq = 261.63; // Fixed C4 reference — playbackRate = targetHz / 261.63
    let micRecorder = null;
    let micStream = null;
    let micRecording = false;
    let micRecTimerInterval = null;

    // Multi-touch voices: pointerId -> voice
    const voices = new Map();

    // Shared effects chain nodes
    let effectsInput = null;
    let delayNode = null, delayGain = null, delayFeedback = null;
    let convolverNode = null, reverbGain = null, dryGain = null;
    let distortionNode = null, distortionMix = null, distortionDry = null;
    let chorusDelay = null, chorusOsc = null, chorusGain = null;
    let chorusMixGain = null, chorusDryGain = null;
    let masterGain = null;
    let analyser = null;
    let destNode = null;

    // Recording
    let mediaRecorder = null;
    let isRecording = false;
    let recordStartTime = 0;
    let recTimerInterval = null;

    // Loop station
    let loopTracks = [];
    let loopLength = 0;
    let loopStartTime = 0;
    let isLoopRecording = false;
    let loopRecorder = null;
    let loopChunks = [];
    let loopTimerInterval = null;
    let loopPlaybackInterval = null;
    let loopPlaybackStart = 0;
    let isLoopPlaying = false;
    let nextTrackId = 1;
    let countInTimeout = null;
    let countInDisplayInterval = null;
    let countInVisualTimeouts = [];

    // Metronome
    let isMetronomeOn = false;
    let metronomeBpm = 120;
    let metronomeSchedulerInterval = null;
    let metronomeBeat = 0;
    let metronomeNextBeatTime = 0;
    const METRO_BEATS_PER_MEASURE = 4;

    // Visuals
    let vizCanvas, vizCtx, particleCanvas, particleCtx;
    let particles = [];
    let animFrameId = null;
    let waveformData, frequencyData;

    // Air mode (webcam hand tracking)
    let airActive = false;
    let airLoading = false;
    let airLandmarker = null;
    let airStream = null;
    let airDetectToggle = false;
    let airCamVisible = true;
    let airTipShown = false;
    const airHands = new Map(); // handedness label -> {tx, ty, sx, sy, lastSeen, cursorEl}
    let toastTimeout = null;

    // DOM shorthand
    const $ = id => document.getElementById(id);

    // =======================================================
    // AUDIO ENGINE INIT
    // =======================================================

    function initAudio() {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();

        effectsInput = audioCtx.createGain();

        // Distortion
        distortionNode = audioCtx.createWaveShaper();
        distortionNode.oversample = '4x';
        distortionMix = audioCtx.createGain();
        distortionMix.gain.value = 0;
        distortionDry = audioCtx.createGain();
        distortionDry.gain.value = 1;

        // Delay
        delayNode = audioCtx.createDelay(2);
        delayNode.delayTime.value = 0.3;
        delayGain = audioCtx.createGain();
        delayGain.gain.value = 0;
        delayFeedback = audioCtx.createGain();
        delayFeedback.gain.value = 0.4;

        // Reverb
        convolverNode = audioCtx.createConvolver();
        convolverNode.buffer = createReverbIR(3);
        reverbGain = audioCtx.createGain();
        reverbGain.gain.value = 0.2;
        dryGain = audioCtx.createGain();
        dryGain.gain.value = 0.8;

        // Chorus
        chorusDelay = audioCtx.createDelay(0.1);
        chorusDelay.delayTime.value = 0.015;
        chorusOsc = audioCtx.createOscillator();
        chorusOsc.type = 'sine';
        chorusOsc.frequency.value = 1.5;
        chorusGain = audioCtx.createGain();
        chorusGain.gain.value = 0.005;
        chorusOsc.connect(chorusGain);
        chorusGain.connect(chorusDelay.delayTime);
        chorusOsc.start();
        chorusMixGain = audioCtx.createGain();
        chorusMixGain.gain.value = 0;
        chorusDryGain = audioCtx.createGain();
        chorusDryGain.gain.value = 1;

        // Master
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.8;

        // Analyser
        analyser = audioCtx.createAnalyser();
        analyser.fftSize = 512;
        waveformData = new Uint8Array(analyser.frequencyBinCount);
        frequencyData = new Uint8Array(analyser.frequencyBinCount);

        // Recording dest
        destNode = audioCtx.createMediaStreamDestination();

        // ---- Wire effects chain ----
        effectsInput.connect(distortionNode);
        distortionNode.connect(distortionMix);
        effectsInput.connect(distortionDry);

        const postDist = audioCtx.createGain();
        distortionMix.connect(postDist);
        distortionDry.connect(postDist);

        postDist.connect(delayNode);
        delayNode.connect(delayGain);
        delayNode.connect(delayFeedback);
        delayFeedback.connect(delayNode);

        const preChorus = audioCtx.createGain();
        postDist.connect(preChorus);
        delayGain.connect(preChorus);

        preChorus.connect(chorusDelay);
        chorusDelay.connect(chorusMixGain);
        preChorus.connect(chorusDryGain);

        const preReverb = audioCtx.createGain();
        chorusMixGain.connect(preReverb);
        chorusDryGain.connect(preReverb);

        preReverb.connect(convolverNode);
        convolverNode.connect(reverbGain);
        preReverb.connect(dryGain);

        reverbGain.connect(masterGain);
        dryGain.connect(masterGain);

        masterGain.connect(analyser);
        analyser.connect(audioCtx.destination);
        analyser.connect(destNode);

        initDrone();
        buildAnimalWaves();
        loadAnimalSamples(); // non-blocking, samples ready before user selects them
        updateDistortionCurve(0);
    }

    function createReverbIR(duration) {
        const sr = audioCtx.sampleRate;
        const len = sr * duration;
        const buf = audioCtx.createBuffer(2, len, sr);
        for (let ch = 0; ch < 2; ch++) {
            const d = buf.getChannelData(ch);
            for (let i = 0; i < len; i++) {
                d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
            }
        }
        return buf;
    }

    function updateDistortionCurve(amount) {
        if (amount === 0) {
            distortionNode.curve = null;
            distortionMix.gain.setValueAtTime(0, audioCtx.currentTime);
            distortionDry.gain.setValueAtTime(1, audioCtx.currentTime);
            return;
        }
        const k = amount * 4;
        const curve = new Float32Array(256);
        for (let i = 0; i < 256; i++) {
            const x = (i * 2) / 256 - 1;
            curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
        }
        distortionNode.curve = curve;
        const mix = amount / 100;
        distortionMix.gain.setValueAtTime(mix, audioCtx.currentTime);
        distortionDry.gain.setValueAtTime(1 - mix * 0.5, audioCtx.currentTime);
    }

    // =======================================================
    // ANIMAL SOUND SYNTHESIS (PeriodicWave)
    // =======================================================

    function buildAnimalWaves() {
        // Whale only — cat/dog/bird use standard osc types + filter chains
        const whaleR = new Float32Array(16), whaleI = new Float32Array(16);
        whaleI[1] = 1; whaleI[2] = 0.7; whaleI[3] = 0.15; whaleI[4] = 0.1;
        whaleI[5] = 0.05;
        animalPeriodicWaves.whale = audioCtx.createPeriodicWave(whaleR, whaleI);
    }

    async function loadAnimalSamples() {
        const files = { cat: 'audio/cat.mp3', dog: 'audio/dog.wav', bird: 'audio/bird.wav', whale: 'audio/whale.wav' };
        await Promise.all(Object.entries(files).map(async ([name, path]) => {
            try {
                const resp = await fetch(path);
                if (!resp.ok) return;
                const arrayBuf = await resp.arrayBuffer();
                animalSampleBuffers[name] = await audioCtx.decodeAudioData(arrayBuf);
            } catch (_) {}
        }));
    }

    // =======================================================
    // ANIMAL VOICE CHAINS (formant filters + LFOs per animal — fallback if samples not loaded)
    // =======================================================

    function buildAnimalChain(wave, osc) {
        if (wave === 'cat') {
            // Two vocal formant bandpass filters: ~750 Hz (F1) and ~1500 Hz (F2)
            const input = audioCtx.createGain();
            const f1 = audioCtx.createBiquadFilter();
            f1.type = 'bandpass'; f1.frequency.value = 750; f1.Q.value = 5;
            const f2 = audioCtx.createBiquadFilter();
            f2.type = 'bandpass'; f2.frequency.value = 1500; f2.Q.value = 8;
            const merger = audioCtx.createGain();
            merger.gain.value = 0.6;
            input.connect(f1); input.connect(f2);
            f1.connect(merger); f2.connect(merger);
            return { input, output: merger, nodes: [input, f1, f2, merger], f1, f2 };
        }
        if (wave === 'dog') {
            // Bandpass resonance + lowpass + slow AM tremolo (~growl)
            const input = audioCtx.createGain();
            const bpf = audioCtx.createBiquadFilter();
            bpf.type = 'bandpass'; bpf.frequency.value = 480; bpf.Q.value = 3;
            const lpf = audioCtx.createBiquadFilter();
            lpf.type = 'lowpass'; lpf.frequency.value = 2200;
            const amCarrier = audioCtx.createGain();
            amCarrier.gain.value = 0.72;
            const amOsc = audioCtx.createOscillator();
            amOsc.type = 'sine'; amOsc.frequency.value = 7;
            const amDepth = audioCtx.createGain();
            amDepth.gain.value = 0.28; // carrier 0.72 ± 0.28 → range [0.44, 1.0]
            amOsc.connect(amDepth); amDepth.connect(amCarrier.gain);
            input.connect(bpf); bpf.connect(lpf); lpf.connect(amCarrier);
            amOsc.start();
            return { input, output: amCarrier, nodes: [input, bpf, lpf, amCarrier, amOsc, amDepth] };
        }
        if (wave === 'bird') {
            // Highpass to brighten + fast FM flutter
            const input = audioCtx.createGain();
            const hpf = audioCtx.createBiquadFilter();
            hpf.type = 'highpass'; hpf.frequency.value = 800; hpf.Q.value = 1;
            const fmOsc = audioCtx.createOscillator();
            fmOsc.type = 'sine'; fmOsc.frequency.value = 18;
            const fmGain = audioCtx.createGain();
            fmGain.gain.value = 0; // set per-frame: freq * 0.025
            fmOsc.connect(fmGain); fmGain.connect(osc.frequency);
            input.connect(hpf);
            fmOsc.start();
            return { input, output: hpf, nodes: [input, hpf, fmOsc, fmGain], fmGain };
        }
        if (wave === 'whale') {
            // Lowpass + slow AM pulse (whale song pulsation)
            const input = audioCtx.createGain();
            const lpf = audioCtx.createBiquadFilter();
            lpf.type = 'lowpass'; lpf.frequency.value = 1200; lpf.Q.value = 1;
            const amCarrier = audioCtx.createGain();
            amCarrier.gain.value = 0.6;
            const amOsc = audioCtx.createOscillator();
            amOsc.type = 'sine'; amOsc.frequency.value = 0.5;
            const amDepth = audioCtx.createGain();
            amDepth.gain.value = 0.4;
            amOsc.connect(amDepth); amDepth.connect(amCarrier.gain);
            input.connect(lpf); lpf.connect(amCarrier);
            amOsc.start();
            return { input, output: amCarrier, nodes: [input, lpf, amCarrier, amOsc, amDepth] };
        }
        return null;
    }

    // =======================================================
    // MIC SAMPLING
    // =======================================================

    function normalizeBuffer(audioBuf, target = 0.9) {
        const numCh = audioBuf.numberOfChannels;
        let peak = 0;
        for (let ch = 0; ch < numCh; ch++) {
            const data = audioBuf.getChannelData(ch);
            for (let i = 0; i < data.length; i++) {
                const abs = Math.abs(data[i]);
                if (abs > peak) peak = abs;
            }
        }
        if (peak === 0 || peak >= target) return audioBuf;
        const gain = target / peak;
        const out = audioCtx.createBuffer(numCh, audioBuf.length, audioBuf.sampleRate);
        for (let ch = 0; ch < numCh; ch++) {
            const src = audioBuf.getChannelData(ch);
            const dst = out.getChannelData(ch);
            for (let i = 0; i < src.length; i++) dst[i] = src[i] * gain;
        }
        return out;
    }

    function trimSilence(audioBuf, threshold = 0.015) {
        const sr = audioBuf.sampleRate;
        const numCh = audioBuf.numberOfChannels;
        const len = audioBuf.length;

        // Find first and last sample above threshold across all channels
        let startSample = 0, endSample = len - 1;

        outer: for (let i = 0; i < len; i++) {
            for (let ch = 0; ch < numCh; ch++) {
                if (Math.abs(audioBuf.getChannelData(ch)[i]) >= threshold) {
                    startSample = Math.max(0, i - Math.floor(sr * 0.01)); // 10ms pre-roll
                    break outer;
                }
            }
        }

        outer: for (let i = len - 1; i >= startSample; i--) {
            for (let ch = 0; ch < numCh; ch++) {
                if (Math.abs(audioBuf.getChannelData(ch)[i]) >= threshold) {
                    endSample = Math.min(len - 1, i + Math.floor(sr * 0.01)); // 10ms post-roll
                    break outer;
                }
            }
        }

        const trimmedLen = endSample - startSample + 1;
        if (trimmedLen <= 0) return audioBuf; // nothing to trim, return original

        const trimmed = audioCtx.createBuffer(numCh, trimmedLen, sr);
        for (let ch = 0; ch < numCh; ch++) {
            trimmed.copyToChannel(audioBuf.getChannelData(ch).slice(startSample, endSample + 1), ch);
        }
        return trimmed;
    }

    async function startMicSample() {
        if (micRecording) return;
        const btn = $('mic-sample-btn');
        const status = $('mic-status');

        try {
            micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (err) {
            status.textContent = 'Mic denied';
            return;
        }

        const chunks = [];
        const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : '';
        micRecorder = new MediaRecorder(micStream, mimeType ? { mimeType } : undefined);
        micRecorder.ondataavailable = e => { if (e.data.size > 0) chunks.push(e.data); };

        micRecorder.onstop = async () => {
            clearInterval(micRecTimerInterval);
            micRecording = false;
            btn.textContent = '\uD83C\uDFA4 SAMPLE MIC';
            btn.classList.remove('sampling');
            if (kidsMode) {
                const kb = $('kids-mic-btn');
                if (kb) { kb.innerHTML = '&#127908;<span>Sample</span>'; kb.classList.remove('sampling'); }
            }
            status.textContent = 'Processing...';
            status.className = 'mic-status';

            try {
                const blob = new Blob(chunks, { type: mimeType || 'audio/webm' });
                const arrayBuf = await blob.arrayBuffer();
                const decoded = await audioCtx.decodeAudioData(arrayBuf);
                micSampleBuffer = normalizeBuffer(trimSilence(decoded));
                // Fixed C4 as base — playbackRate = targetHz / 261.63
                micSampleBaseFreq = 261.63;

                status.textContent = 'Sampled!';
                status.className = 'mic-status ready';
                addSampleWaveButton();
                $('mic-preview-btn').disabled = false;
                selectWaveform('sample');
            } catch (e) {
                status.textContent = 'Decode error';
            }

            if (micStream) { micStream.getTracks().forEach(t => t.stop()); micStream = null; }
        };

        micRecorder.start();
        micRecording = true;
        btn.textContent = '\u23F9 STOP REC';
        btn.classList.add('sampling');
        if (kidsMode) {
            const kb = $('kids-mic-btn');
            if (kb) { kb.innerHTML = '&#9209;<span>Stop</span>'; kb.classList.add('sampling'); }
        }

        // Auto-stop at 5 seconds, show elapsed time
        clearInterval(micRecTimerInterval);
        let elapsed = 0;
        status.textContent = 'Recording 0s...';
        status.className = 'mic-status sampling';
        micRecTimerInterval = setInterval(() => {
            elapsed++;
            status.textContent = `Recording ${elapsed}s...`;
            if (elapsed >= 5) stopMicSample();
        }, 1000);
    }

    function stopMicSample() {
        clearInterval(micRecTimerInterval);
        micRecTimerInterval = null;
        if (!micRecorder || !micRecording) return;
        micRecording = false;
        micRecorder.stop();
        const btn = $('mic-sample-btn');
        btn.textContent = '🎤 SAMPLE MIC';
        btn.classList.remove('sampling');
        if (kidsMode) {
            const kb = $('kids-mic-btn');
            if (kb) { kb.innerHTML = '&#127908;<span>Sample</span>'; kb.classList.remove('sampling'); }
        }
        $('mic-status').textContent = 'Processing...';
        $('mic-status').className = 'mic-status';
    }

    function playMicPreview() {
        if (!micSampleBuffer) return;
        const src = audioCtx.createBufferSource();
        src.buffer = micSampleBuffer;
        src.connect(audioCtx.destination);
        src.start();
    }

    function hslToRgb(h, s, l) {
        const a = s * Math.min(l, 1 - l);
        const f = n => {
            const k = (n + h * 12) % 12;
            return Math.round((l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)) * 255);
        };
        return [f(0), f(8), f(4)];
    }

    function addSampleWaveButton() {
        if (document.querySelector('[data-wave="sample"]')) return;
        const container = $('mic-sample-btn').parentElement;
        const btn = document.createElement('button');
        btn.className = 'wave-btn sample-btn';
        btn.dataset.wave = 'sample';
        btn.title = 'Mic Sample';
        btn.innerHTML = '<span class="animal-icon">&#127908;</span><span>Sample</span>';
        btn.addEventListener('click', () => selectWaveform('sample'));
        container.appendChild(btn);
    }

    // =======================================================
    // WAVEFORM HELPERS
    // =======================================================

    // Synth Lab. Each note owns its envelopes, independent of pointer volume.
    const synthWaves = ['sine', 'triangle', 'sawtooth', 'square', 'drawn'];
    const defaultCycle = () => Array.from({ length: 128 }, (_, i) => Math.sin(i * Math.PI / 64));
    const synthDefaults = {
        waveB: 'triangle', tuneA: 0, tuneB: 0, fineA: 0, fineB: 7, mix: 0,
        cutoff: 12000, resonance: 0, sweep: 0,
        target: 'filter', rate: 4, depth: 0,
        attack: 10, decay: 200, sustain: 100, release: 100,
        fAttack: 10, fDecay: 400, fSustain: 20, fRelease: 200
    };
    let patch = { ...synthDefaults };
    let cycle = defaultCycle();
    let drawnWave;
    let renderWaveEditor;

    // Keep the custom buffer intact while auditioning other oscillator shapes.
    function editorCycle() {
        if (currentWaveform === 'drawn') return cycle;
        return Array.from({ length: cycle.length }, (_, i) => {
            const phase = i / cycle.length;
            switch (currentWaveform) {
                case 'triangle': return 1 - 4 * Math.abs((phase + 0.25) % 1 - 0.5);
                case 'sawtooth': return 2 * (phase - Math.floor(phase + 0.5));
                case 'square': return phase < 0.5 ? 1 : -1;
                default: return Math.sin(2 * Math.PI * phase);
            }
        });
    }

    function compileCycle() {
        // Project one cycle onto the harmonics used by Web Audio, omitting DC.
        const real = new Float32Array(cycle.length / 2);
        const imag = new Float32Array(real.length);
        for (let k = 1; k < real.length; k++) {
            for (let i = 0; i < cycle.length; i++) {
                const phase = 2 * Math.PI * k * i / cycle.length;
                real[k] += cycle[i] * Math.cos(phase);
                imag[k] += cycle[i] * Math.sin(phase);
            }
        }
        drawnWave = audioCtx.createPeriodicWave(real, imag);
    }

    function startEnvelope(param, peak, attack, decay, sustain, release) {
        const start = audioCtx.currentTime;
        const top = start + attack / 1000;
        const end = top + decay / 1000;
        const level = peak * sustain / 100;
        param.setValueAtTime(0, start);
        param.linearRampToValueAtTime(peak, top);
        param.linearRampToValueAtTime(level, end);
        return now => {
            // Anchor early releases on the current segment, even mid-attack.
            const held = now < top ? peak * (now - start) / (top - start)
                : now < end ? peak + (level - peak) * (now - top) / (end - top) : level;
            param.cancelScheduledValues(now);
            param.linearRampToValueAtTime(held, now);
            param.linearRampToValueAtTime(0, now + release / 1000);
        };
    }

    function createSynth(osc, vibGain, output, instrument) {
        const b = audioCtx.createOscillator();
        const aMix = audioCtx.createGain();
        const bMix = audioCtx.createGain();
        const filter = audioCtx.createBiquadFilter();
        const amp = audioCtx.createGain();
        const tremolo = audioCtx.createGain();
        const lfo = audioCtx.createOscillator();
        const mod = audioCtx.createGain();
        vibGain.connect(b.frequency);
        osc.connect(aMix).connect(filter);
        b.connect(bMix).connect(filter);
        filter.connect(amp).connect(tremolo).connect(output);
        lfo.connect(mod);

        function update(initial = false) {
            const p = instrument?.patch ?? patch;
            const smooth = (param, value) => {
                if (initial) param.value = value;
                else param.setTargetAtTime(value, audioCtx.currentTime, 0.008);
            };
            applyWaveformToOsc(b, p.waveB, instrument?.waveTable);
            smooth(osc.detune, p.tuneA * 100 + p.fineA);
            smooth(b.detune, p.tuneB * 100 + p.fineB);
            smooth(aMix.gain, 1 - p.mix / 100);
            smooth(bMix.gain, p.mix / 100);
            smooth(filter.frequency, p.cutoff);
            smooth(filter.Q, p.resonance);
            smooth(lfo.frequency, p.rate);
            mod.disconnect();
            const depth = p.depth / 100;
            tremolo.gain.value = p.target === 'volume' ? 1 - depth / 2 : 1;
            if (p.target === 'pitch') {
                mod.gain.value = depth * 100;
                mod.connect(osc.detune);
                mod.connect(b.detune);
            } else if (p.target === 'filter') {
                mod.gain.value = depth * 2400;
                mod.connect(filter.detune);
            } else {
                mod.gain.value = depth / 2;
                mod.connect(tremolo.gain);
            }
        }
        const p = instrument?.patch ?? { ...patch };
        const releaseAmp = startEnvelope(amp.gain, 1, p.attack, p.decay, p.sustain, p.release);
        const releaseFilter = startEnvelope(filter.detune, p.sweep * 100,
            p.fAttack, p.fDecay, p.fSustain, p.fRelease);
        update(true);
        b.start();
        lfo.start();
        return {
            b, update,
            mix(amount) {
                aMix.gain.setTargetAtTime(1 - amount, audioCtx.currentTime, 0.018);
                bMix.gain.setTargetAtTime(amount, audioCtx.currentTime, 0.018);
            },
            release(now) {
                releaseAmp(now);
                releaseFilter(now);
                const stop = now + p.release / 1000;
                for (const source of [osc, b, lfo]) source.stop(stop);
                return p.release;
            },
            disconnect() {
                for (const node of [b, aMix, bMix, filter, amp, tremolo, lfo, mod]) node.disconnect();
            }
        };
    }

    function applyWaveformToOsc(osc, wave, table = drawnWave) {
        if (!osc) return;
        if (wave === 'drawn') {
            osc.setPeriodicWave(table);
            return;
        }
        if (ANIMAL_WAVES.includes(wave)) {
            const baseType = ANIMAL_OSC_TYPES[wave];
            if (baseType) {
                osc.type = baseType;
            } else if (animalPeriodicWaves[wave]) {
                osc.setPeriodicWave(animalPeriodicWaves[wave]);
            }
        } else {
            try { osc.type = wave; } catch (e) { osc.type = 'sine'; }
        }
    }

    let lastSynthWave = 'sine';
    function showSoundSource() {
        const synth = $('lab-enabled').checked;
        if (synth && synthWaves.includes(currentWaveform)) lastSynthWave = currentWaveform;
        const drawn = currentWaveform === 'drawn';
        $('sound-select').value = synth ? 'current' : drawn ? 'drawn' : 'wave';
    }

    function selectWaveform(wave) {
        currentWaveform = wave;
        showSoundSource();
        renderWaveEditor?.();
        if (!synthWaves.includes(wave)) enableSynth(false);
        if ($('lab-waveA')) $('lab-waveA').value = synthWaves.includes(wave) ? wave : '';
        document.querySelectorAll('.wave-btn').forEach(b => {
            b.classList.toggle('active', b.dataset.wave === wave);
        });
        if (kidsMode) {
            document.querySelectorAll('.kids-sound-btn').forEach(b => b.classList.remove('active'));
            const kb = document.querySelector(`.kids-sound-btn[data-wave="${wave}"]`);
            if (kb) kb.classList.add('active');
            const kidsMicBtn = $('kids-mic-btn');
            if (kidsMicBtn) kidsMicBtn.classList.toggle('active', wave === 'sample');
        }
        for (const voice of voices.values()) {
            if (!voice.instrument && voice.osc) applyWaveformToOsc(voice.osc, wave);
            // Note: switching to/from sample mid-touch takes effect on next touch
        }
    }

    // =======================================================
    // VOICE MANAGEMENT (Multi-touch polyphony)
    // =======================================================

    // Pin the source and synth settings without duplicating sample buffers.
    // Effects, scale, and spatial controls remain shared across the performance.
    function snapshotSound() {
        return {
            wave: currentWaveform, waveTable: drawnWave,
            patch: $('lab-enabled').checked ? { ...patch } : null,
            mic: currentWaveform === 'sample' ? micSampleBuffer : null
        };
    }

    function createVoice(pointerId, instrument = null) {
        const wave = instrument?.wave ?? currentWaveform;
        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0, audioCtx.currentTime);

        const vibOsc = audioCtx.createOscillator();
        vibOsc.type = 'sine';
        vibOsc.frequency.value = parseFloat($('vibrato-rate').value);
        const vibGain = audioCtx.createGain();
        vibGain.gain.value = 0;
        vibOsc.start();

        let osc = null, srcNode = null, animalChain = null, synth = null;

        const animalBuf = ANIMAL_WAVES.includes(wave) ? animalSampleBuffers[wave] : null;
        const sampleBuf = wave === 'sample' ? instrument?.mic ?? micSampleBuffer : animalBuf;

        if (sampleBuf) {
            // Sample-based voice: loop buffer, pitch via playbackRate
            srcNode = audioCtx.createBufferSource();
            srcNode.buffer = sampleBuf;
            srcNode.loop = true;
            srcNode.playbackRate.value = 1;
            vibOsc.connect(vibGain);
            vibGain.connect(srcNode.playbackRate);
            srcNode.connect(gain);
            srcNode.start();
        } else {
            // Oscillator-based voice
            osc = audioCtx.createOscillator();
            applyWaveformToOsc(osc, wave, instrument?.waveTable);
            osc.frequency.value = 440;
            vibOsc.connect(vibGain);
            vibGain.connect(osc.frequency);

            animalChain = ANIMAL_WAVES.includes(wave)
                ? buildAnimalChain(wave, osc) : null;

            synth = !kidsMode && (instrument ? instrument.patch : $('lab-enabled').checked) && synthWaves.includes(wave)
                ? createSynth(osc, vibGain, gain, instrument) : null;
            if (animalChain) {
                osc.connect(animalChain.input);
                animalChain.output.connect(gain);
            } else if (!synth) {
                osc.connect(gain);
            }
            osc.start();

        }

        // Create glow element
        const glowEl = document.createElement('div');
        glowEl.className = 'touch-glow';
        $('glow-container').appendChild(glowEl);

        const voice = { pointerId, instrument, osc, srcNode, gain, vibOsc, vibGain, animalChain, synth, glowEl,
            baseFreq: ANIMAL_SAMPLE_BASE_FREQS[wave] || micSampleBaseFreq,
            freq: 440, vol: 0, x: 0, y: 0, depth: 0.5 };
        routeExpression(voice);
        voices.set(pointerId, voice);
        return voice;
    }

    function destroyVoice(pointerId) {
        const v = voices.get(pointerId);
        if (!v) return;

        const now = audioCtx.currentTime;
        finishGesture(pointerId);
        const release = v.synth ? v.synth.release(now) : 80;
        if (v.gated) {
            // Pause, erase or a tempo change can interrupt a scheduled step.
            const gain = v.gain.gain;
            const level = gain.value;
            gain.cancelScheduledValues(now);
            gain.setValueAtTime(level, now);
            gain.linearRampToValueAtTime(0, now + 0.005);
        } else if (!v.synth) v.gain.gain.linearRampToValueAtTime(0, now + 0.08);
        v.glowEl.remove();

        setTimeout(() => {
            if (v.osc) { try { v.osc.stop(); v.osc.disconnect(); } catch (_) {} }
            if (v.srcNode) { try { v.srcNode.stop(); v.srcNode.disconnect(); } catch (_) {} }
            if (v.animalChain) {
                for (const node of v.animalChain.nodes) {
                    try { if (typeof node.stop === 'function') node.stop(); node.disconnect(); } catch (_) {}
                }
            }
            try { v.vibOsc.stop(); v.vibOsc.disconnect(); v.vibGain.disconnect(); } catch (_) {}
            try { v.gain.disconnect(); } catch (_) {}
            v.synth?.disconnect();
            v.expression?.disconnect();
        }, release + 70);

        voices.delete(pointerId);
    }

    function updateVoiceFromCoords(voice, coords) {
        const freq = coords.pitch ?? mapXToFreq(coords.xNorm) * 2 ** ((coords.transpose || 0) / 12);
        const vol = coords.level ?? mapYToVol(coords.yNorm);
        const now = audioCtx.currentTime;
        const portSec = (voice.synth || !liveInput(voice.pointerId)) && !voice.started ? 0 : portamentoTime / 1000;
        voice.started = true;

        voice.freq = freq;
        voice.vol = vol;
        voice.x = coords.x;
        voice.y = coords.y;
        voice.coords = coords;
        captureGesture(voice);
        updateExpression(voice);

        if (voice.srcNode) {
            // Sample voice: control pitch via playbackRate
            const rate = freq / voice.baseFreq;
            voice.srcNode.playbackRate.linearRampToValueAtTime(rate, now + portSec);
        } else {
            voice.osc.frequency.linearRampToValueAtTime(freq, now + portSec);
            voice.synth?.b.frequency.linearRampToValueAtTime(freq, now + portSec);
            if (voice.animalChain) {
                const chain = voice.animalChain;
                if (chain.f1) { // cat: scale formants with pitch
                    const ratio = freq / 220;
                    chain.f1.frequency.setValueAtTime(750 * ratio, now);
                    chain.f2.frequency.setValueAtTime(1500 * ratio, now);
                }
                if (chain.fmGain) { // bird: FM depth proportional to freq
                    chain.fmGain.gain.setValueAtTime(freq * 0.025, now);
                }
            }
        }

        const gainScale = voice.srcNode ? 1.0 : 0.4;
        if (coords.gate) {
            // Schedule both edges on the audio clock, even if a frame is late.
            voice.gated = true;
            const gain = voice.gain.gain;
            gain.setValueAtTime(0, now);
            gain.linearRampToValueAtTime(vol * gainScale, now + 0.005);
            gain.setValueAtTime(vol * gainScale, now + coords.gate * 0.8);
            gain.linearRampToValueAtTime(0, now + coords.gate);
        } else if (voice.synth) voice.gain.gain.setTargetAtTime(vol * gainScale, now, 0.004);
        else voice.gain.gain.linearRampToValueAtTime(vol * gainScale, now + 0.05);

        // Glow
        if (voice.glowEl) {
            voice.glowEl.style.left = coords.x + 'px';
            voice.glowEl.style.top = coords.y + 'px';
            const size = 40 + vol * 60;
            voice.glowEl.style.width = size + 'px';
            voice.glowEl.style.height = size + 'px';
        }
    }

    // =======================================================
    // FREQUENCY / NOTE HELPERS
    // =======================================================

    function freqToNote(freq) {
        const n = 12 * Math.log2(freq / 440) + 69;
        const r = Math.round(n);
        return { name: NOTE_NAMES[((r % 12) + 12) % 12], octave: Math.floor(r / 12) - 1, midi: r };
    }

    function noteToFreq(midi) {
        return 440 * Math.pow(2, (midi - 69) / 12);
    }

    // Snap a pitch toward the scale. strength 1 = hard snap, 0 = free.
    // A dead zone of width `strength` (as a fraction of the half-gap between
    // neighbouring scale notes) pulls fully onto the note; beyond it pitch
    // ramps linearly back to the midpoint, so gliding never jumps.
    function snapToScale(freq, scale, key, strength = 1) {
        if (!scale || scale === 'free' || strength <= 0) return freq;
        const intervals = SCALES[scale];
        if (!intervals) return freq;
        const n = 12 * Math.log2(freq / 440) + 69;
        const oct = Math.floor(n / 12);
        let lower = -Infinity, upper = Infinity;
        for (let o = oct - 1; o <= oct + 1; o++) {
            for (const iv of intervals) {
                const midi = o * 12 + ((iv + key) % 12);
                if (midi <= n && midi > lower) lower = midi;
                if (midi > n && midi < upper) upper = midi;
            }
        }
        if (!isFinite(lower) || !isFinite(upper)) return noteToFreq(Math.round(n));
        const half = (upper - lower) / 2;
        const target = (n - lower) <= half ? lower : upper;
        if (strength >= 1) return noteToFreq(target);
        const d = n - target;
        const t = Math.abs(d) / half;
        const t2 = t < strength ? 0 : (t - strength) / (1 - strength);
        return noteToFreq(target + Math.sign(d) * half * t2);
    }

    // Pitch range across the X axis, in (fractional) MIDI notes.
    // Play Along narrows it to the song's notes.
    function getRangeMidi() {
        if (game) return { lo: game.lo, hi: game.hi };
        return { lo: octaveLow * 12 + 12, hi: octaveHigh * 12 + 12 };
    }

    function mapXToFreq(xNorm) {
        const r = getRangeMidi();
        const raw = noteToFreq(r.lo + (r.hi - r.lo) * xNorm);
        if (game && game.assist) return snapToScale(raw, 'major', currentKey, kidsMode ? 0.85 : 0.7);
        return snapToScale(raw, currentScale, currentKey, snapStrength);
    }

    function mapYToVol(yNorm) {
        return Math.pow(1 - yNorm, 1.5);
    }

    // =======================================================
    // POINTER / TOUCH EVENTS
    // =======================================================

    // Expression is per voice. Keep the original signal path when both options are off.
    const expression = { enabled: false, spatial: false, target: 'tone', depth: 0.5, scene: 'classic' };
    const unit = value => Math.max(0, Math.min(1, value));
    const harmonics = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh(9 * (i / 512 - 1)) * 0.38);

    function routeExpression(voice) {
        voice.gain.disconnect();
        voice.expression?.disconnect();
        voice.expression = null;
        let output = voice.gain;
        if (!expression.enabled && !expression.spatial) {
            output.connect(effectsInput);
            return;
        }
        const nodes = [];
        let dry, wet, filter, panner;
        if (expression.enabled) {
            const shaper = audioCtx.createWaveShaper();
            shaper.curve = harmonics;
            shaper.oversample = '2x';
            dry = audioCtx.createGain();
            wet = audioCtx.createGain();
            filter = audioCtx.createBiquadFilter();
            filter.Q.value = -3;
            output.connect(dry).connect(filter);
            output.connect(shaper).connect(wet).connect(filter);
            nodes.push(shaper, dry, wet, filter);
            output = filter;
        }
        if (expression.spatial) {
            panner = audioCtx.createPanner();
            panner.panningModel = 'HRTF';
            panner.rolloffFactor = 0.32;
            output.connect(panner);
            nodes.push(panner);
            output = panner;
        }
        output.connect(effectsInput);
        voice.expression = {
            update(x, y, z, spread) {
                const now = audioCtx.currentTime;
                const set = (param, value) => param.setTargetAtTime(value, now, 0.018);
                if (filter) {
                    const tone = expression.target === 'tone';
                    const amount = unit((tone ? z * z * 0.85 : 0) + spread * 0.8);
                    set(dry.gain, 1 - amount);
                    set(wet.gain, amount);
                    set(filter.frequency, tone ? Math.min(19000, Math.max(160, voice.freq * 0.8) * 2 ** (6 * z)) : 19000);
                }
                if (panner) {
                    set(panner.positionX, 4 * x - 2);
                    set(panner.positionY, 1.5 - y * 3);
                    set(panner.positionZ, -3.5 + 3.2 * z);
                }
            },
            disconnect() { nodes.forEach(node => node.disconnect()); }
        };
    }

    function updateExpression(voice) {
        const { xNorm, yNorm, hand, pressure } = voice.coords;
        const z = expression.enabled ? hand?.depth ?? pressure ?? expression.depth : 0.5;
        voice.depth = z;
        const spread = hand && $('spread').checked ? hand.spread : 0;
        voice.expression?.update(xNorm, yNorm, z, spread);
        if (voice.synth && expression.enabled && expression.target === 'morph') voice.synth.mix(z);
        const tilt = hand && $('tilt').checked ? hand.tilt : 0;
        const extra = expression.enabled ? tilt * 50 + (expression.target === 'vibrato' ? z * 75 : 0) : 0;
        const depth = Math.min(100, Number($('vibrato-depth').value) + extra);
        const base = voice.srcNode ? voice.freq / voice.baseFreq : voice.freq;
        voice.vibGain.gain.setTargetAtTime(base * depth * 0.0005, audioCtx.currentTime, 0.01);
    }

    function bindDock() {
        const tabs = [...$('dock-tabs').querySelectorAll('[role="tab"]')];
        const toggle = $('toggle-controls');
        let selected = tabs[0];

        function display(tab, expanded = true) {
            selected = tab;
            const panel = tab.getAttribute('aria-controls');
            if (panel !== 'create') setBrush('play');
            const target = $(panel === 'create' ? 'export-controls' : 'record-group');
            if ($('record-tools').parentElement !== target) target.append($('record-tools'));
            for (const item of tabs) {
                item.setAttribute('aria-selected', String(item === tab));
                item.tabIndex = item === tab ? 0 : -1;
                $(item.getAttribute('aria-controls')).hidden = !expanded || item !== tab;
            }
            toggle.setAttribute('aria-expanded', String(expanded));
            toggle.title = expanded ? 'Collapse panel' : 'Expand panel';
            toggle.setAttribute('aria-label', toggle.title);
        }

        tabs.forEach((tab, index) => {
            tab.onclick = () => display(tab);
            tab.onkeydown = e => {
                const next = {
                    ArrowRight: (index + 1) % tabs.length,
                    ArrowLeft: (index + tabs.length - 1) % tabs.length,
                    Home: 0, End: tabs.length - 1
                }[e.key];
                if (next === undefined) return;
                e.preventDefault();
                display(tabs[next]);
                tabs[next].focus();
            };
        });
        toggle.onclick = () => display(selected, toggle.getAttribute('aria-expanded') !== 'true');
    }

    function bindExpression() {
        const toggle = $('expression-toggle');
        function sync() {
            const enabled = $('depth-on').checked;
            const spatial = $('spatial').checked;
            const modeChanged = enabled !== expression.enabled;
            const reroute = modeChanged || spatial !== expression.spatial;
            const target = $('depth-target').value;
            const targetChanged = target !== expression.target;
            Object.assign(expression, { enabled, spatial, target, depth: Number($('depth').value) / 100, scene: $('scene').value });
            toggle.classList.toggle('enabled', enabled || spatial || expression.scene !== 'classic');
            $('depth-readout').hidden = !enabled;
            $('depth-tip').textContent = target === 'morph'
                ? 'Uses Synth Lab. Choose different waves for A and B, then play a new note.'
                : 'Use the wheel over the playing area, this slider or pen pressure.';
            if (modeChanged) updateAirStatus();
            if (enabled && target === 'morph' && (modeChanged || targetChanged)) enableSynth(true);
            for (const voice of voices.values()) {
                if (reroute) routeExpression(voice);
                if (!enabled || target !== 'morph') voice.synth?.mix((voice.instrument?.patch ?? patch).mix / 100);
                updateExpression(voice);
            }
        }
        for (const id of ['depth-on', 'spatial', 'scene', 'depth-target', 'depth', 'pinch', 'spread', 'tilt']) {
            $(id).oninput = () => {
                if (!['depth-on', 'spatial', 'scene'].includes(id)) $('depth-on').checked = true;
                sync();
            };
        }
        $('play-area').addEventListener('wheel', e => {
            if (!expression.enabled || e.ctrlKey) return;
            e.preventDefault();
            if (!e.deltaY) return;
            const step = e.deltaMode ? e.deltaY * 3 : e.deltaY / 10;
            $('depth').value = Number($('depth').value) - Math.sign(step) * Math.max(1, Math.abs(step));
            sync();
        }, { passive: false });
        $('calibrate').onclick = () => {
            for (const hand of airHands.values()) {
                hand.neutral = null;
                hand.depth = 0.5;
                hand.tilt = 0;
            }
            showToast('Current hand position set to neutral');
        };
        sync();
        updateAirStatus();
    }

    function updateAirStatus() {
        $('calibrate').disabled = !airHands.size || !expression.enabled;
        $('air-status').textContent = !airActive ? 'Turn on AIR to track hands.'
            : !expression.enabled ? 'Enable 3D expression for gestures.'
            : !airHands.size ? 'Hold a palm up at a comfortable distance.'
            : 'Reach toward the camera to increase depth.';
    }

    // Relative palm size estimates camera distance. Measure in image pixels
    // so a non-square camera frame doesn't turn wrist rotation into depth.
    function measureHand(hand, lm, video) {
        const width = video.videoWidth || 640, height = video.videoHeight || 480;
        const dx = (a, b) => (lm[a].x - lm[b].x) * width;
        const dy = (a, b) => (lm[a].y - lm[b].y) * height;
        const distance = (a, b) => Math.hypot(dx(a, b), dy(a, b));
        const size = Math.max(1, (distance(0, 9) + distance(5, 17)) / 2);
        const angle = Math.atan2(dx(9, 0), dy(0, 9));
        if (!hand.neutral) hand.neutral = { size, angle };
        const delta = angle - hand.neutral.angle;
        const tilt = Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)));
        const smooth = (from, to) => from + 0.24 * (unit(to) - from);
        hand.depth = smooth(hand.depth, 0.5 + Math.log2(size / hand.neutral.size));
        hand.tilt = smooth(hand.tilt, (tilt - 0.12) / 0.8);
        hand.spread = smooth(hand.spread, (distance(8, 20) / size - 1.1) / 1.2);
        // Separate thresholds prevent jitter from retriggering a held note.
        hand.pinched = distance(4, 8) / size < (hand.pinched ? 0.47 : 0.29);
    }

    function getPlayAreaCoords({clientX, clientY, pointerType, pressure}) {
        const rect = $('play-area').getBoundingClientRect();
        const x = clientX - rect.left;
        const y = clientY - rect.top;
        return {
            x, y, pressure: pointerType === 'pen' ? pressure : undefined,
            xNorm: Math.max(0, Math.min(1, x / rect.width)),
            yNorm: Math.max(0, Math.min(1, y / rect.height))
        };
    }

    function onPointerDown(e) {
        if (e.target.closest('button, #controls-panel, #header')) return;
        e.preventDefault();
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
        if (studio.brush !== 'play') return beginPainting(e, getPlayAreaCoords(e));
        const voice = createVoice(e.pointerId);
        updateVoiceFromCoords(voice, getPlayAreaCoords(e));
    }

    function onPointerMove(e) {
        if (studio.dragging.has(e.pointerId)) return dragPainting(e);
        const voice = voices.get(e.pointerId);
        if (!voice) return;
        e.preventDefault();
        updateVoiceFromCoords(voice, getPlayAreaCoords(e));
    }

    function onPointerUp(e) {
        endPainting(e.pointerId);
        destroyVoice(e.pointerId);
    }

    // =======================================================
    // AIR MODE (hand tracking)
    // =======================================================
    // Each tracked hand acts like a touch point: index fingertip
    // position drives the same voice API as pointer events, keyed
    // 'air-Left' / 'air-Right' so it never collides with pointerIds.

    const AIR_CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
    const AIR_MODEL_URL = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
    const AIR_GRACE_MS = 250;   // keep a note alive this long after tracking loss
    const AIR_SMOOTH = 0.35;    // coordinate smoothing alpha (per frame)

    function airSupported() {
        return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    }

    async function loadAirLandmarker() {
        const vision = await import(AIR_CDN + '/+esm');
        const fileset = await vision.FilesetResolver.forVisionTasks(AIR_CDN + '/wasm');
        return vision.HandLandmarker.createFromOptions(fileset, {
            baseOptions: { modelAssetPath: AIR_MODEL_URL, delegate: 'GPU' },
            runningMode: 'VIDEO',
            numHands: 2
        });
    }

    async function startAirMode() {
        if (airActive || airLoading || !airSupported()) return;
        airLoading = true;
        setAirButtonState('loading');
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
        try {
            if (!airLandmarker) airLandmarker = await loadAirLandmarker();
            airStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
            });
            const video = $('air-video');
            video.srcObject = airStream;
            await video.play();
            airActive = true;
            document.body.classList.add('air-mode');
            document.body.classList.toggle('air-cam-hidden', !airCamVisible);
            setAirButtonState('active');
            if (!airTipShown) {
                showToast(expression.enabled && $('pinch').checked
                    ? 'Pinch thumb and index finger to play' : 'Move right for higher pitch, up for louder');
                airTipShown = true;
            }
        } catch (err) {
            const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
            showToast(denied ? 'Camera access needed for Air Mode' : "Couldn't load hand tracking");
            stopAirMode();
        }
        airLoading = false;
    }

    function stopAirMode() {
        airActive = false;
        document.body.classList.remove('air-mode');
        removeAllAirHands();
        if (airStream) {
            airStream.getTracks().forEach(t => t.stop());
            airStream = null;
        }
        $('air-video').srcObject = null;
        setAirButtonState('idle');
    }

    function toggleAirMode() {
        if (airActive) stopAirMode();
        else startAirMode();
    }

    function setAirButtonState(state) {
        updateAirStatus();
        for (const id of ['air-btn', 'kids-air-btn']) {
            const btn = $(id);
            if (!btn) continue;
            btn.classList.toggle('loading', state === 'loading');
            btn.classList.toggle('active', state === 'active');
        }
    }

    // Map a mirrored normalized video coordinate into play-area pixels,
    // matching the object-fit:cover rendering of the overlay video so
    // cursors line up with what the user sees.
    function airToPlayCoords(nx, ny) {
        const pa = $('play-area');
        const W = pa.clientWidth, H = pa.clientHeight;
        const video = $('air-video');
        const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
        const scale = Math.max(W / vw, H / vh);
        const dw = vw * scale, dh = vh * scale;
        const x = Math.max(0, Math.min(W, (W - dw) / 2 + nx * dw));
        const y = Math.max(0, Math.min(H, (H - dh) / 2 + ny * dh));
        return { xNorm: W ? x / W : 0, yNorm: H ? y / H : 0 };
    }

    function updateAirTracking() {
        const video = $('air-video');
        // Detect on every other frame (~30 Hz); smooth/render every frame
        airDetectToggle = !airDetectToggle;
        if (airDetectToggle && airLandmarker && video.readyState >= 2) {
            let result = null;
            try { result = airLandmarker.detectForVideo(video, performance.now()); } catch (_) {}
            if (result && result.landmarks) {
                const handedness = result.handednesses || result.handedness || [];
                result.landmarks.forEach((lm, i) => {
                    const label = (handedness[i] && handedness[i][0] && handedness[i][0].categoryName) || ('hand' + i);
                    const tip = lm[8]; // index fingertip
                    const t = airToPlayCoords(1 - tip.x, tip.y); // mirror X
                    let hand = airHands.get(label);
                    if (!hand) {
                        hand = createAirHand(label, t.xNorm, t.yNorm);
                        airHands.set(label, hand);
                        updateAirStatus();
                    }
                    if (expression.enabled) measureHand(hand, lm, video);
                    else hand.neutral = null;
                    hand.tx = t.xNorm;
                    hand.ty = t.yNorm;
                    hand.lastSeen = performance.now();
                });
            }
        }

        const now = performance.now();
        const pa = $('play-area');
        const W = pa.clientWidth, H = pa.clientHeight;
        for (const [label, hand] of airHands) {
            if (now - hand.lastSeen > AIR_GRACE_MS) { removeAirHand(label); continue; }
            hand.sx += (hand.tx - hand.sx) * AIR_SMOOTH;
            hand.sy += (hand.ty - hand.sy) * AIR_SMOOTH;
            const id = 'air-' + label;
            const waiting = expression.enabled && $('pinch').checked && !hand.pinched;
            if (waiting) destroyVoice(id);
            else {
                const voice = voices.get(id) || createVoice(id);
                updateVoiceFromCoords(voice, { x: hand.sx * W, y: hand.sy * H, xNorm: hand.sx, yNorm: hand.sy, hand });
            }
            hand.cursorEl.classList.toggle('waiting', waiting);
            const scale = expression.enabled ? 0.7 + hand.depth * 0.9 : 1;
            hand.cursorEl.style.transform = 'translate(-50%, -50%) scale(' + scale + ')';
            hand.cursorEl.style.left = (hand.sx * W) + 'px';
            hand.cursorEl.style.top = (hand.sy * H) + 'px';
            hand.cursorEl.classList.toggle('lost', now - hand.lastSeen > 120);
        }

        $('air-hint').classList.toggle('visible', airHands.size === 0);
    }

    function createAirHand(label, xNorm, yNorm) {
        const el = document.createElement('div');
        el.className = 'air-cursor ' + (label === 'Left' ? 'hand-left' : 'hand-right');
        $('air-cursors').appendChild(el);
        return { depth: 0.5, spread: 0, tilt: 0, pinched: false, tx: xNorm, ty: yNorm, sx: xNorm, sy: yNorm, lastSeen: performance.now(), cursorEl: el };
    }

    function removeAirHand(label) {
        const hand = airHands.get(label);
        if (!hand) return;
        destroyVoice('air-' + label);
        if (hand.cursorEl.parentNode) hand.cursorEl.parentNode.removeChild(hand.cursorEl);
        airHands.delete(label);
        updateAirStatus();
    }

    function removeAllAirHands() {
        for (const label of [...airHands.keys()]) removeAirHand(label);
        $('air-hint').classList.remove('visible');
    }

    function bindAirControls() {
        if (!airSupported()) {
            for (const id of ['air-btn', 'kids-air-btn']) {
                const b = $(id);
                if (b) b.style.display = 'none';
            }
            return;
        }
        $('air-btn').addEventListener('click', toggleAirMode);
        $('kids-air-btn').addEventListener('click', toggleAirMode);
        $('air-cam-toggle').addEventListener('click', () => {
            airCamVisible = !airCamVisible;
            document.body.classList.toggle('air-cam-hidden', !airCamVisible);
            $('air-cam-toggle').classList.toggle('cam-off', !airCamVisible);
        });
        // rAF pauses in hidden tabs — release air voices so no note sticks
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) removeAllAirHands();
        });
    }

    function showToast(msg) {
        const t = $('toast');
        t.textContent = msg;
        t.classList.add('show');
        clearTimeout(toastTimeout);
        toastTimeout = setTimeout(() => t.classList.remove('show'), 3500);
    }

    // =======================================================
    // PARTICLES
    // =======================================================

    class Particle {
        constructor(x, y, color) {
            this.x = x; this.y = y;
            this.vx = (Math.random() - 0.5) * 3;
            this.vy = (Math.random() - 0.5) * 3 - 1;
            this.life = 1;
            this.decay = 0.01 + Math.random() * 0.025;
            this.size = 2 + Math.random() * 4;
            this.color = color;
        }
        update() { this.x += this.vx; this.y += this.vy; this.vy += 0.02; this.life -= this.decay; }
        draw(ctx) {
            if (this.life <= 0) return;
            ctx.save();
            ctx.globalAlpha = this.life * 0.8;
            ctx.fillStyle = this.color;
            ctx.shadowColor = this.color;
            ctx.shadowBlur = 8;
            ctx.beginPath();
            ctx.arc(this.x, this.y, this.size * this.life, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }
    }

    function spawnParticles(x, y, count) {
        const c = THEME_COLORS[currentTheme];
        for (let i = 0; i < count; i++) {
            const t = Math.random();
            const r = Math.round(c.primary[0] * (1-t) + c.secondary[0] * t);
            const g = Math.round(c.primary[1] * (1-t) + c.secondary[1] * t);
            const b = Math.round(c.primary[2] * (1-t) + c.secondary[2] * t);
            particles.push(new Particle(x, y, `rgb(${r},${g},${b})`));
        }
        if (particles.length > 600) particles = particles.slice(-500);
    }

    // =======================================================
    // VISUALIZATION
    // =======================================================

    // Cache layered noise as a translucent cloud. Only transforms and blending
    // run per frame, including on devices already running camera inference.
    function cloudTexture(color) {
        const cloud = document.createElement('canvas');
        cloud.width = cloud.height = 384;
        const ctx = cloud.getContext('2d');
        const tile = document.createElement('canvas');
        const noise = tile.getContext('2d');
        for (let n = 6; n <= 384; n *= 2) {
            tile.width = tile.height = n;
            const layer = noise.createImageData(n, n);
            for (let i = 3; i < layer.data.length; i += 4) layer.data[i] = Math.random() * 255;
            noise.putImageData(layer, 0, 0);
            ctx.globalAlpha = 0.7 * (6 / n) ** 0.42;
            ctx.drawImage(tile, 0, 0, 384, 384);
        }
        const pixels = ctx.getImageData(0, 0, 384, 384);
        for (let i = 0; i < pixels.data.length; i += 4) {
            const x = (i / 4 % 384) / 192 - 1, y = Math.floor(i / 1536) / 192 - 1;
            const density = unit((pixels.data[i + 3] - 102) / 130);
            pixels.data[i] = color[0];
            pixels.data[i + 1] = color[1];
            pixels.data[i + 2] = color[2];
            pixels.data[i + 3] = 255 * density ** 2 * unit(1 - x * x - y * y) ** 2;
        }
        ctx.putImageData(pixels, 0, 0);
        return cloud;
    }

    let clouds, cloudTheme;
    const focus = { x: 0.5, y: 0.5, depth: 0.5 };
    function drawScene(W, H, colors) {
        const ctx = vizCtx;
        const time = performance.now() / 1000;
        const voice = voices.values().next().value;
        focus.x += ((voice?.coords.xNorm ?? 0.5) - focus.x) * 0.075;
        focus.y += ((voice?.coords.yNorm ?? 0.5) - focus.y) * 0.075;
        focus.depth += ((voice?.depth ?? (expression.enabled ? expression.depth : 0.5)) - focus.depth) * 0.1;
        const z = focus.depth;
        analyser.getByteFrequencyData(frequencyData);
        let energy = 0;
        for (let i = 0; i < 48; i++) energy += frequencyData[i];
        energy = Math.min(1, energy / 3000);
        const primary = colors.primary.join(','), secondary = colors.secondary.join(',');
        ctx.save();
        ctx.globalCompositeOperation = document.body.classList.contains('light-mode') ? 'multiply' : 'lighter';
        const radius = Math.hypot(W, H);
        if (expression.scene === 'portal') {
            ctx.translate(W * focus.x, H * focus.y);
            for (let i = 0; i < 38; i++) {
                const t = ((i + time * 2) % 38) / 38;
                const r = (0.018 + t ** 3) * radius * (0.85 + 0.4 * z);
                const color = i % 3 ? primary : secondary;
                ctx.strokeStyle = 'rgb(' + color + ')';
                ctx.globalAlpha = Math.sin(Math.PI * t) * (0.35 + energy * 0.5);
                ctx.lineWidth = 0.6 + 2 * t * t;
                ctx.beginPath();
                for (let j = 0; j <= 120; j++) {
                    const a = j * Math.PI / 60;
                    const ripple = Math.sin(5 * a + time + t * 8) * (0.06 + energy * 0.12);
                    const spectrum = frequencyData[Math.round(20 * (1 + Math.cos(a * 3)))] / 255;
                    const d = r * (1 + ripple + spectrum * 0.12);
                    ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.86);
                }
                ctx.closePath();
                ctx.stroke();
            }
        } else if (expression.scene === 'aurora') {
            for (let layer = 0; layer < 3; layer++) {
                const color = layer === 1 ? secondary : primary;
                const length = H * (0.38 + z * 0.42);
                const glow = ctx.createLinearGradient(0, -length, 0, 0);
                glow.addColorStop(0, 'rgba(' + color + ',0)');
                glow.addColorStop(0.86, 'rgba(' + color + ',0.3)');
                glow.addColorStop(1, 'rgb(' + color + ')');
                ctx.fillStyle = glow;
                const step = Math.max(2, Math.ceil(W / 500));
                for (let x = 0; x < W; x += step) {
                    const u = x / W, phase = 9 * u + time * 0.38 + layer * 2;
                    const bin = 64 * u;
                    const low = Math.floor(bin);
                    const power = (frequencyData[low] + (bin - low) * (frequencyData[low + 1] - frequencyData[low])) / 255;
                    const wave = 0.12 * Math.sin(phase) + 0.046 * Math.cos(phase * 2.6 + time);
                    const y = H * (0.32 + focus.y * 0.48 + layer * 0.07 + wave - power * 0.1);
                    ctx.globalAlpha = (0.35 + power * 0.55) * (0.8 + 0.2 * Math.sin(phase * 27));
                    ctx.setTransform(1, 0, (focus.x - u) * 0.38, 1, x, y);
                    ctx.fillRect(0, -length, step + 1, length);
                }
            }
        } else {
            if (cloudTheme !== currentTheme) {
                clouds = [cloudTexture(colors.primary), cloudTexture(colors.secondary)];
                cloudTheme = currentTheme;
            }
            for (let i = 0; i < 8; i++) {
                const a = i * 2.4 + time * 0.08;
                const size = radius * (0.55 + z * 0.42 + energy * 0.25);
                ctx.save();
                ctx.translate(W * (focus.x + 0.28 * Math.cos(a)), H * (focus.y + 0.35 * Math.sin(a)));
                ctx.rotate(a + Math.sin(time * 0.15 + i));
                ctx.globalAlpha = 0.25 + energy * 0.26;
                ctx.drawImage(clouds[i % 2], -size / 2, -size / 3, size, size * 2 / 3);
                ctx.restore();
            }
            for (let i = 1; i <= 280; i++) {
                const d = (i * 0.617 % 1);
                const x = ((i * 0.754877 + time * 0.004 * d + focus.x * d * 0.08) % 1) * W;
                const y = ((i * 0.56984 + focus.y * d * 0.08) % 1) * H;
                ctx.fillStyle = i % 4 ? 'rgb(' + secondary + ')' : 'rgb(' + primary + ')';
                ctx.globalAlpha = 0.46 + 0.32 * Math.sin(time * 1.3 + i);
                ctx.beginPath();
                ctx.arc(x, y, 0.3 + d * (1 + energy), 0, Math.PI * 2);
                ctx.fill();
            }
        }
        ctx.restore();
    }

    function drawVisualization() {
        if (!vizCtx || !analyser) return;
        const W = vizCanvas.width, H = vizCanvas.height;
        const c = THEME_COLORS[currentTheme];
        vizCtx.clearRect(0, 0, W, H);

        if (expression.scene !== 'classic') {
            if (W && H) drawScene(W, H, c);
            if (game) drawGame(vizCtx, W, H);
            return;
        }
        // Waveform
        analyser.getByteTimeDomainData(waveformData);
        vizCtx.beginPath();
        const sw = W / waveformData.length;
        for (let i = 0; i < waveformData.length; i++) {
            const y = (waveformData[i] / 128) * H / 2;
            i === 0 ? vizCtx.moveTo(0, y) : vizCtx.lineTo(i * sw, y);
        }
        const grad = vizCtx.createLinearGradient(0, 0, W, 0);
        const waveAlpha = game ? 0.15 : 0.6; // keep the hit line the only strong horizontal in Play Along
        grad.addColorStop(0, `rgba(${c.primary.join(',')},${waveAlpha})`);
        grad.addColorStop(1, `rgba(${c.secondary.join(',')},${waveAlpha})`);
        vizCtx.strokeStyle = grad;
        vizCtx.lineWidth = 2;
        vizCtx.shadowColor = `rgba(${c.primary.join(',')},0.4)`;
        vizCtx.shadowBlur = 10;
        vizCtx.stroke();
        vizCtx.shadowBlur = 0;

        // Frequency bars
        if (voices.size > 0) {
            analyser.getByteFrequencyData(frequencyData);
            const bc = 64, bw = W / bc;
            for (let i = 0; i < bc; i++) {
                const bh = (frequencyData[i] / 255) * H * 0.4;
                const t = i / bc;
                const r = Math.round(c.primary[0]*(1-t) + c.secondary[0]*t);
                const g = Math.round(c.primary[1]*(1-t) + c.secondary[1]*t);
                const b = Math.round(c.primary[2]*(1-t) + c.secondary[2]*t);
                vizCtx.fillStyle = `rgba(${r},${g},${b},0.15)`;
                vizCtx.fillRect(i * bw, H - bh, bw - 1, bh);
            }
        }

        // Multi-touch connection lines
        if (voices.size > 1) {
            const pts = Array.from(voices.values());
            vizCtx.strokeStyle = `rgba(${c.secondary.join(',')},0.2)`;
            vizCtx.lineWidth = 1;
            vizCtx.setLineDash([4, 8]);
            vizCtx.beginPath();
            for (let i = 0; i < pts.length; i++) {
                for (let j = i + 1; j < pts.length; j++) {
                    vizCtx.moveTo(pts[i].x, pts[i].y);
                    vizCtx.lineTo(pts[j].x, pts[j].y);
                }
            }
            vizCtx.stroke();
            vizCtx.setLineDash([]);
        }

        if (game) drawGame(vizCtx, W, H);
    }

    function drawParticles() {
        if (!particleCtx) return;
        particleCtx.clearRect(0, 0, particleCanvas.width, particleCanvas.height);
        particles.forEach(p => { p.update(); p.draw(particleCtx); });
        particles = particles.filter(p => p.life > 0);
    }

    // =======================================================
    // ANIMATION LOOP
    // =======================================================

    function animate() {
        if (kidsMode && currentKidsTheme === 'rainbow') {
            kidsRainbowHue = (kidsRainbowHue + 0.7) % 360;
            const p = hslToRgb(kidsRainbowHue / 360, 1, 0.6);
            const s = hslToRgb(((kidsRainbowHue + 150) % 360) / 360, 1, 0.6);
            THEME_COLORS.rainbow.primary = p;
            THEME_COLORS.rainbow.secondary = s;
            const root = document.documentElement;
            root.style.setProperty('--theme-primary', `rgb(${p.join(',')})`);
            root.style.setProperty('--theme-secondary', `rgb(${s.join(',')})`);
            root.style.setProperty('--theme-glow', `rgba(${p.join(',')},0.45)`);
            root.style.setProperty('--theme-particle', `rgb(${p.join(',')})`);
        }
        if (airActive) updateAirTracking();
        const now = clock();
        if (studio.layers.length || studio.recording) tickGhosts(now);
        if (studio.paintings.length) tickPaint(Math.min(100, now - studio.lastFrame) * $('paint-speed').value / 100);
        studio.lastFrame = now;
        if (game) { updateGame(); updateGameHud(); }
        drawVisualization();
        drawParticles();
        if (studio.layers.length || studio.paintings.length) drawStudio();
        if (movieCanvas) drawMovieFrame();
        for (const v of voices.values()) {
            if (v.vol > 0.05) {
                spawnParticles(v.x, v.y, Math.ceil(v.vol * particleAmount / 50));
            }
        }
        updateUI();
        updateLoopProgress();
        animFrameId = requestAnimationFrame(animate);
    }

    // =======================================================
    // UI
    // =======================================================

    function updateUI() {
        if (expression.enabled) {
            const depths = [...airHands.values()].map(hand => hand.depth);
            if (!depths.length) depths.push(voices.values().next().value?.depth ?? expression.depth);
            const label = 'DEPTH  ' + depths.map(z => Math.round(z * 100) + '%').join('  ·  ');
            if ($('depth-readout').textContent !== label) $('depth-readout').textContent = label;
        }
        let pVoice = null;
        for (const v of voices.values()) { pVoice = v; break; }

        if (pVoice && pVoice.vol > 0.01) {
            const note = freqToNote(pVoice.freq);
            $('note-display').textContent = note.name + note.octave;
            $('freq-display').textContent = Math.round(pVoice.freq) + ' Hz';
        } else {
            $('note-display').textContent = '--';
            $('freq-display').textContent = '0 Hz';
        }

        $('touch-count').textContent = voices.size > 1 ? voices.size + ' voices' : '';

        let maxVol = 0;
        for (const v of voices.values()) if (v.vol > maxVol) maxVol = v.vol;
        $('volume-fill').style.height = (maxVol * 100) + '%';

        if (pVoice) {
            const midi = 69 + 12 * Math.log2(pVoice.freq / 440);
            const { lo, hi } = getRangeMidi();
            const pct = 100 * (midi - lo) / (hi - lo);
            $('pitch-indicator').style.left = Math.max(0, Math.min(100, pct)) + '%';
        }
    }

    // =======================================================
    // FREQUENCY GUIDES
    // =======================================================

    function buildFreqGuides() {
        const el = $('freq-guides');
        el.innerHTML = '';
        const lo = noteToFreq(octaveLow * 12 + 12);
        const hi = noteToFreq(octaveHigh * 12 + 12);

        // Octave markers (C notes)
        for (let oct = octaveLow; oct <= octaveHigh; oct++) {
            const f = noteToFreq(oct * 12 + 12);
            const x = Math.log(f / lo) / Math.log(hi / lo);
            if (x < 0 || x > 1) continue;
            const g = document.createElement('div');
            g.className = 'freq-guide';
            g.style.left = (x * 100) + '%';
            const lbl = document.createElement('span');
            lbl.className = 'freq-guide-label';
            lbl.textContent = 'C' + oct;
            lbl.style.left = (x * 100) + '%';
            el.appendChild(g);
            el.appendChild(lbl);
        }

        if (!showGrid) return;

        // Scale grid lines: use the active scale intervals, or all 12 chromatic for free mode
        const intervals = (currentScale === 'free' || !SCALES[currentScale])
            ? [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
            : SCALES[currentScale];
        // Only show note labels when there are few enough notes to be readable
        const showLabels = intervals.length < 12;

        for (let oct = octaveLow; oct <= octaveHigh; oct++) {
            for (const iv of intervals) {
                const semitone = (iv + currentKey) % 12;
                const midi = oct * 12 + 12 + semitone;
                const f = noteToFreq(midi);
                const x = Math.log(f / lo) / Math.log(hi / lo);
                if (x < 0 || x > 1) continue;

                // Tonic highlights only make sense when a scale is active
                const isTonic = iv === 0 && currentScale !== 'free';

                const g = document.createElement('div');
                g.className = 'scale-guide' + (isTonic ? ' is-tonic' : '');
                g.style.left = (x * 100) + '%';
                el.appendChild(g);

                if (showLabels) {
                    const noteOct = Math.floor(midi / 12) - 1;
                    const lbl = document.createElement('span');
                    lbl.className = 'scale-guide-label' + (isTonic ? ' is-tonic' : '');
                    lbl.textContent = NOTE_NAMES[semitone] + noteOct;
                    lbl.style.left = (x * 100) + '%';
                    el.appendChild(lbl);
                }
            }
        }
    }

    // =======================================================
    // LOOP STATION
    // =======================================================

    function startLoopRecording() {
        if (isLoopRecording) { stopLoopRecording(); return; }
        if (countInTimeout !== null) { cancelCountIn(); return; }

        if (loopLength > 0) {
            beginCountInSync();
        } else {
            beginCountInFirst();
        }
    }

    function cancelCountIn() {
        clearTimeout(countInTimeout);
        clearInterval(countInDisplayInterval);
        countInVisualTimeouts.forEach(clearTimeout);
        countInTimeout = null;
        countInDisplayInterval = null;
        countInVisualTimeouts = [];
        $('loop-rec-btn').innerHTML = '&#9679; LOOP';
        $('loop-rec-btn').classList.remove('counting');
        $('loop-timer').textContent = '0:00';
    }

    function playCountInClick(accent) {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination); // bypass destNode so clicks don't end up in recording
        osc.frequency.value = accent ? 1200 : 900;
        gain.gain.setValueAtTime(0.35, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.06);
        osc.start();
        osc.stop(audioCtx.currentTime + 0.06);
    }

    // =======================================================
    // METRONOME
    // =======================================================

    function startMetronome() {
        stopMetronome();
        isMetronomeOn = true;
        metronomeBeat = 0;
        metronomeNextBeatTime = audioCtx.currentTime;
        syncArpeggio();
        metronomeSchedulerInterval = setInterval(metronomeScheduler, 25);
        $('metro-btn').textContent = '\u25a0 METRO';
        $('metro-btn').classList.add('metro-on');
    }

    function stopMetronome() {
        isMetronomeOn = false;
        clearImpact();
        clearInterval(metronomeSchedulerInterval);
        metronomeSchedulerInterval = null;
        $('metro-btn').textContent = '\u25b6 METRO';
        $('metro-btn').classList.remove('metro-on');
        document.querySelectorAll('.metro-beat-dot').forEach(d => d.classList.remove('active', 'accent'));
    }

    function toggleMetronome() {
        if (isMetronomeOn) stopMetronome(); else startMetronome();
    }

    function metronomeScheduler() {
        const lookahead = 0.1; // seconds to schedule ahead
        const interval = 60 / metronomeBpm;
        while (metronomeNextBeatTime < audioCtx.currentTime + lookahead) {
            const isAccent = metronomeBeat === 0;
            // Schedule audio click via AudioContext clock for accurate timing
            scheduleMetronomeClick(metronomeNextBeatTime, isAccent);
            // Pad chord changes follow the metronome's downbeat
            if (isAccent && droneMode === 'pad' && !droneSuspended()) droneBar(metronomeNextBeatTime);
            // Schedule visual update with matching delay
            const delayMs = Math.max(0, (metronomeNextBeatTime - audioCtx.currentTime) * 1000);
            const beatIdx = metronomeBeat;
            setTimeout(() => updateMetronomeDots(beatIdx), delayMs);
            metronomeBeat = (metronomeBeat + 1) % METRO_BEATS_PER_MEASURE;
            metronomeNextBeatTime += interval;
        }
    }

    function scheduleMetronomeClick(time, accent) {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.frequency.value = accent ? 1200 : 900;
        gain.gain.setValueAtTime(0.3, time);
        gain.gain.exponentialRampToValueAtTime(0.001, time + 0.06);
        osc.start(time);
        osc.stop(time + 0.06);
    }

    function updateMetronomeDots(beatIdx) {
        document.querySelectorAll('.metro-beat-dot').forEach((d, i) => {
            d.classList.toggle('active', i === beatIdx);
            d.classList.toggle('accent', i === beatIdx && beatIdx === 0);
        });
    }

    function setMetronomeBpm(bpm) {
        clearImpact();
        metronomeBpm = Math.max(40, Math.min(240, bpm));
        $('metro-bpm').value = metronomeBpm;
        $('metro-bpm-val').textContent = metronomeBpm;
        // If running, reset the scheduler so tempo change takes effect immediately
        if (isMetronomeOn) {
            metronomeNextBeatTime = audioCtx.currentTime;
            metronomeBeat = 0;
        }
        syncArpeggio();
    }

    function beginCountInFirst() {
        if (isMetronomeOn) {
            beginCountInFirstMetroSync();
        } else {
            beginCountInFirstFixed();
        }
    }

    function beginCountInFirstFixed() {
        // 3-2-1 count-in at 1s per beat
        let count = 3;
        $('loop-rec-btn').innerHTML = 'IN ' + count + '...';
        $('loop-rec-btn').classList.add('counting');
        $('loop-timer').textContent = count.toString();
        playCountInClick(true);

        const tick = () => {
            count--;
            if (count <= 0) {
                countInTimeout = null;
                $('loop-rec-btn').classList.remove('counting');
                _actuallyStartLoopRecording();
            } else {
                $('loop-timer').textContent = count.toString();
                $('loop-rec-btn').innerHTML = 'IN ' + count + '...';
                playCountInClick(count === 1);
                countInTimeout = setTimeout(tick, 1000);
            }
        };
        countInTimeout = setTimeout(tick, 1000);
    }

    function beginCountInFirstMetroSync() {
        // Align count-in and recording start to metronome beat boundaries.
        // Recording starts on the first beat-1 (downbeat) that is at least
        // 3 beats away, so 3, 2, 1 fall on the preceding metronome beats.
        // Audio clicks come from the metronome itself — no duplicates needed.
        const beatInterval = 60 / metronomeBpm; // seconds
        const now = audioCtx.currentTime;

        // metronomeNextBeatTime is the AudioContext time of the next scheduled beat,
        // whose index is metronomeBeat. Walk forward to find the next downbeat (0)
        // that leaves room for a 3-beat count-in.
        const beatsToNext0 = (METRO_BEATS_PER_MEASURE - metronomeBeat) % METRO_BEATS_PER_MEASURE;
        let beat0Time = metronomeNextBeatTime + beatsToNext0 * beatInterval;
        while (beat0Time - now < 3 * beatInterval + 0.1) {
            beat0Time += METRO_BEATS_PER_MEASURE * beatInterval;
        }

        $('loop-rec-btn').classList.add('counting');
        $('loop-rec-btn').innerHTML = 'IN...';
        $('loop-timer').textContent = '...';

        // Schedule visual count-in labels on the 3 beats before beat0Time
        [3, 2, 1].forEach((n, i) => {
            const delayMs = (beat0Time - (3 - i) * beatInterval - now) * 1000;
            countInVisualTimeouts.push(setTimeout(() => {
                $('loop-timer').textContent = n.toString();
                $('loop-rec-btn').innerHTML = 'IN ' + n + '...';
            }, delayMs));
        });

        // Start recording exactly on the downbeat
        countInTimeout = setTimeout(() => {
            countInVisualTimeouts = [];
            countInTimeout = null;
            $('loop-rec-btn').classList.remove('counting');
            _actuallyStartLoopRecording();
        }, (beat0Time - now) * 1000);
    }

    function beginCountInSync() {
        // Wait for the next loop boundary, playing click cues in the lead-up
        const waitStart = Date.now();
        const elapsed = (waitStart - loopPlaybackStart) % loopLength;
        const timeToNext = loopLength - elapsed;

        $('loop-rec-btn').innerHTML = 'SYNC...';
        $('loop-rec-btn').classList.add('counting');

        // Schedule clicks at 1s intervals counting down to the loop boundary
        // (accent on the 1-second-out click so you know "now!")
        const numClicks = Math.min(3, Math.floor(timeToNext / 1000));
        for (let i = numClicks; i >= 1; i--) {
            setTimeout(() => playCountInClick(i === 1), timeToNext - i * 1000);
        }

        countInDisplayInterval = setInterval(() => {
            const remaining = timeToNext - (Date.now() - waitStart);
            if (remaining <= 0) { clearInterval(countInDisplayInterval); countInDisplayInterval = null; return; }
            $('loop-timer').textContent = (remaining / 1000).toFixed(1) + 's';
        }, 50);

        countInTimeout = setTimeout(() => {
            clearInterval(countInDisplayInterval);
            countInDisplayInterval = null;
            countInTimeout = null;
            $('loop-rec-btn').classList.remove('counting');
            _actuallyStartLoopRecording();
        }, timeToNext);
    }

    function _actuallyStartLoopRecording() {
        loopChunks = [];
        loopRecorder = new MediaRecorder(destNode.stream, { mimeType: 'audio/webm' });
        loopRecorder.ondataavailable = e => { if (e.data.size > 0) loopChunks.push(e.data); };
        loopRecorder.onstop = () => {
            if (loopChunks.length === 0) return;
            const blob = new Blob(loopChunks, { type: 'audio/webm' });
            const dur = Date.now() - loopStartTime;
            if (loopTracks.length === 0) loopLength = dur;
            loopTracks.push({ id: nextTrackId++, blob, audio: null, muted: false, duration: Math.min(dur, loopLength || dur) });
            renderLoopTracks();
            startLoopPlayback();
            updateLoopButtons();
        };

        isLoopRecording = true;
        loopStartTime = Date.now();
        loopRecorder.start();
        $('loop-rec-btn').classList.add('recording');
        $('loop-rec-btn').innerHTML = '&#9632; END';

        loopTimerInterval = setInterval(() => {
            const s = Math.floor((Date.now() - loopStartTime) / 1000);
            $('loop-timer').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
            if (loopLength > 0 && (Date.now() - loopStartTime) >= loopLength + 100) stopLoopRecording();
        }, 100);
    }

    function stopLoopRecording() {
        if (!isLoopRecording) return;
        isLoopRecording = false;
        if (loopRecorder && loopRecorder.state !== 'inactive') loopRecorder.stop();
        $('loop-rec-btn').classList.remove('recording');
        $('loop-rec-btn').innerHTML = '&#9679; LOOP';
        clearInterval(loopTimerInterval);
    }

    function startLoopPlayback() {
        stopLoopPlayback();
        if (loopTracks.length === 0) return;
        isLoopPlaying = true;
        playAllLoopTracks();
        if (loopLength > 0) {
            loopPlaybackInterval = setInterval(playAllLoopTracks, loopLength);
        }
        updateLoopButtons();
    }

    function releaseLoopAudio(t) {
        if (!t.audio) return;
        t.audio.pause();
        URL.revokeObjectURL(t.audio.src);
        t.node.disconnect();
        t.audio = t.node = null;
    }

    function playAllLoopTracks() {
        loopPlaybackStart = Date.now();
        for (const t of loopTracks) {
            if (t.muted) continue;
            releaseLoopAudio(t);
            const a = new Audio(URL.createObjectURL(t.blob));
            a.volume = 0.8;
            t.audio = a;
            t.node = audioCtx.createMediaElementSource(a);
            t.node.connect(audioCtx.destination);
            t.node.connect(exportMix);
            a.play().catch(() => {});
            a.onended = () => { if (t.audio === a) releaseLoopAudio(t); };
        }
    }

    function stopLoopPlayback() {
        isLoopPlaying = false;
        clearInterval(loopPlaybackInterval);
        loopPlaybackInterval = null;
        for (const t of loopTracks) {
            releaseLoopAudio(t);
        }
        updateLoopButtons();
    }

    function updateLoopButtons() {
        const hasTracks = loopTracks.length > 0;
        $('loop-play-btn').disabled = !hasTracks || isLoopPlaying;
        $('loop-stop-btn').disabled = !hasTracks || !isLoopPlaying;
        $('loop-clear-btn').disabled = !hasTracks;
    }

    function clearLoopTracks() {
        stopLoopPlayback();
        loopTracks = [];
        loopLength = 0;
        nextTrackId = 1;
        renderLoopTracks();
        updateLoopButtons();
        $('loop-timer').textContent = '0:00';
    }

    function renderLoopTracks() {
        const c = $('loop-tracks');
        c.innerHTML = '';
        for (const t of loopTracks) {
            const el = document.createElement('div');
            el.className = 'loop-track';
            el.innerHTML = `
                <span class="loop-track-name">Track ${t.id}</span>
                <div class="loop-track-bar"><div class="loop-track-progress" data-track-id="${t.id}"></div></div>
                <button class="loop-track-btn ${t.muted ? 'muted' : ''}" data-action="mute" data-track-id="${t.id}">${t.muted ? 'MUTED' : 'MUTE'}</button>
                <button class="loop-track-btn" data-action="delete" data-track-id="${t.id}">&#10005;</button>
            `;
            c.appendChild(el);
        }
        c.querySelectorAll('.loop-track-btn').forEach(btn => {
            btn.addEventListener('click', e => {
                const id = parseInt(e.target.dataset.trackId);
                if (e.target.dataset.action === 'mute') {
                    const tr = loopTracks.find(x => x.id === id);
                    if (tr) { tr.muted = !tr.muted; if (tr.muted) releaseLoopAudio(tr); }
                    renderLoopTracks();
                } else {
                    const tr = loopTracks.find(x => x.id === id);
                    if (tr) releaseLoopAudio(tr);
                    loopTracks = loopTracks.filter(x => x.id !== id);
                    loopTracks.length === 0 ? clearLoopTracks() : renderLoopTracks();
                }
            });
        });
    }

    function updateLoopProgress() {
        if (loopLength <= 0 || loopTracks.length === 0) return;
        const pct = ((Date.now() - loopPlaybackStart) % loopLength) / loopLength * 100;
        document.querySelectorAll('.loop-track-progress').forEach(el => { el.style.width = pct + '%'; });
    }

    // =======================================================
    // RECORDING / EXPORT
    // =======================================================

    // Gesture layers use normalized coordinates and the audio clock, so changing
    // the dock height doesn't move the pitch or interrupt held notes.
    const studio = {
        layers: [], recording: null, period: 0, epoch: 0, pausedAt: null,
        paintings: [], brush: 'play', dragging: new Map(), paused: false,
        lastFrame: 0, nextId: 1
    };
    const clock = () => audioCtx.currentTime * 1000;
    const liveInput = id => typeof id === 'number' || id.startsWith('air-');
    const paintTips = {
        play: 'Try Wall, then flick a ball with Throw. Use Path to draw a looping melody.',
        path: 'Draw a melody at your own speed. Tap for a sustained note.',
        steps: 'Tap to add one note or draw to add eight. They play in order, two per beat at 1× speed.',
        bounce: 'Flick a ball. With Physics on, each wall or edge can sound a short note.',
        wall: 'Drag a straight wall. Its center sets the note. Move it sideways to retune.',
        well: 'Tap to place a silent gravity well. Nearby balls curve toward it.',
        move: 'Drag a painted line or note to change pitch and volume.',
        erase: 'Touch a painted note or line to remove it.'
    };

    function point(coords, t) {
        return { x: coords.xNorm, y: coords.yNorm, t,
            z: coords.hand?.depth ?? coords.pressure ?? expression.depth,
            tilt: coords.hand?.tilt || 0, spread: coords.hand?.spread || 0 };
    }

    function captureGesture(voice) {
        const rec = studio.recording;
        if (!rec || !liveInput(voice.pointerId)) return;
        const t = clock() - rec.start;
        if (t < 0 || t > rec.limit) return;
        let stroke = rec.active.get(voice.pointerId);
        if (!stroke) {
            stroke = { id: 'ghost-' + studio.nextId++, points: [], start: t };
            rec.active.set(voice.pointerId, stroke);
            rec.strokes.push(stroke);
        }
        const last = stroke.points.at(-1);
        if (!last || t - last.t >= 12) stroke.points.push(point(voice.coords, t));
    }

    function finishGesture(id) {
        const rec = studio.recording;
        const stroke = rec?.active.get(id);
        if (!stroke) return;
        stroke.end = Math.max(stroke.start + 40, clock() - rec.start);
        rec.active.delete(id);
    }

    function toggleGhostRecord() {
        if (studio.recording) return endGhostRecord();
        if (studio.layers.length >= 8) return showToast('Remove a layer before recording another');
        if (studio.pausedAt !== null) toggleGhostPlayback();
        const now = clock();
        const period = studio.period;
        const delay = period ? period - ((now - studio.epoch) % period) : 0;
        studio.recording = { original: snapshotSound(), start: now + delay, limit: period || 60000, strokes: [], active: new Map() };
        for (const button of $('ghost-list').querySelectorAll('[aria-label^="Delete layer"]')) button.disabled = true;
        $('ghost-rec').textContent = delay ? 'Cancel' : '■ End';
        $('ghost-rec').classList.add('recording');
        $('ghost-play').disabled = true;
        $('ghost-clear').disabled = true;
        updateStudioBadge();
        for (const v of voices.values()) captureGesture(v);
    }

    function endGhostRecord(cancel = false) {
        const rec = studio.recording;
        if (!rec) return;
        studio.recording = null;
        const length = studio.period || Math.min(60000, Math.max(300, clock() - rec.start));
        if (!cancel && rec.strokes.length) {
            if (!studio.period) {
                studio.period = length;
                studio.epoch = clock();
            }
            for (const stroke of rec.strokes) stroke.end = Math.min(stroke.end ?? length, length);
            studio.layers.push({ original: rec.original, instrument: null, strokes: rec.strokes, speed: 1, transpose: 0, reverse: false, mirror: false, muted: false });
        }
        $('ghost-rec').classList.remove('recording');
        renderGhostLayers();
        if (!cancel && !rec.strokes.length) $('ghost-status').textContent = 'No gestures recorded. Play a note while recording.';
    }

    function silenceLayer(layer) {
        for (const stroke of layer.strokes) destroyVoice(stroke.id);
    }

    function toggleGhostPlayback() {
        if (studio.pausedAt === null) {
            studio.pausedAt = clock();
            studio.layers.forEach(silenceLayer);
        } else {
            studio.epoch += clock() - studio.pausedAt;
            studio.pausedAt = null;
        }
        renderGhostLayers();
    }

    function renderGhostLayers() {
        const list = $('ghost-list');
        const empty = !studio.layers.length;
        if (empty) {
            studio.period = 0;
            studio.pausedAt = null;
            $('ghost-progress').value = 0;
        }
        list.textContent = empty ? 'Each new layer follows the first loop.' : '';
        $('ghost-play').disabled = $('ghost-clear').disabled = empty || !!studio.recording;
        $('ghost-play').textContent = studio.pausedAt === null ? 'Pause' : 'Play';
        $('ghost-rec').textContent = empty ? '● Record' : '● Add layer';
        $('ghost-status').textContent = empty ? 'Record fingers, mouse or Air gestures. Replay with the current sound.'
            : (studio.period / 1000).toFixed(2) + ' s · Change Sound to revoice the next pass.';
        studio.layers.forEach((layer, i) => {
            const row = document.createElement('div');
            row.className = 'ghost-row';
            row.textContent = '#' + (i + 1);
            const sound = document.createElement('select');
            sound.setAttribute('aria-label', 'Sound for layer ' + (i + 1));
            sound.add(new Option('Live sound', 'live'));
            sound.add(new Option('Original', 'original'));
            sound.add(new Option('Pin current', 'pin'));
            sound.value = layer.instrument ? (layer.instrument === layer.original ? 'original' : 'pin') : 'live';
            sound.onchange = () => {
                layer.instrument = sound.value === 'original' ? layer.original : sound.value === 'pin' ? snapshotSound() : null;
                silenceLayer(layer);
            };
            row.append(sound);
            for (const [key, text] of [['muted','Mute'], ['reverse','Reverse'], ['mirror','Mirror']]) {
                const button = document.createElement('button');
                button.textContent = text;
                button.setAttribute('aria-pressed', layer[key]);
                button.onclick = () => {
                    layer[key] = !layer[key];
                    button.setAttribute('aria-pressed', layer[key]);
                    silenceLayer(layer);
                };
                row.append(button);
            }
            for (const [key, options] of [['speed',[0.5,1,2]], ['transpose',[-12,-7,-5,0,5,7,12]]]) {
                const select = document.createElement('select');
                select.setAttribute('aria-label', key + ' layer ' + (i + 1));
                for (const value of options) select.add(new Option(value + (key === 'speed' ? '×' : ' st'), value));
                select.value = layer[key];
                select.onchange = () => { layer[key] = Number(select.value); silenceLayer(layer); };
                row.append(select);
            }
            const remove = document.createElement('button');
            remove.textContent = '×';
            remove.setAttribute('aria-label', 'Delete layer ' + (i + 1));
            remove.disabled = !!studio.recording;
            remove.onclick = () => {
                if (studio.recording) return;
                silenceLayer(layer);
                studio.layers.splice(i, 1);
                renderGhostLayers();
            };
            row.append(remove);
            list.append(row);
        });
        updateStudioBadge();
    }

    function samplePath(points, time) {
        let lo = 0, hi = points.length - 1;
        while (hi - lo > 1) {
            const mid = (lo + hi) >> 1;
            if (points[mid].t <= time) lo = mid;
            else hi = mid;
        }
        const a = points[lo], b = points[hi];
        const f = unit((time - a.t) / (b.t - a.t || 1));
        return { ...a, x: a.x + f * (b.x - a.x), y: a.y + f * (b.y - a.y), z: a.z + f * (b.z - a.z) };
    }

    function playPoint(item, p, layer, cycle, gate = 0) {
        const x = layer?.mirror ? 1 - p.x : p.x;
        if (item.cycle !== cycle) {
            destroyVoice(item.id);
            item.tail = [];
        }
        item.cycle = cycle;
        let instrument = layer ? layer.instrument : item.instrument;
        if (gate && instrument?.patch) {
            // Fit slow pads inside a short step without editing the user's patch.
            const patch = { ...instrument.patch };
            const gateMs = gate * 1000;
            patch.attack = Math.min(patch.attack, gateMs * 0.4);
            patch.release = Math.min(patch.release, 25);
            instrument = { ...instrument, patch };
        }
        const voice = voices.get(item.id) || createVoice(item.id, instrument);
        updateVoiceFromCoords(voice, {
            xNorm: x, yNorm: p.y, x: x * vizCanvas.width, y: p.y * vizCanvas.height,
            pressure: p.z, hand: layer ? { depth: p.z, tilt: p.tilt, spread: p.spread } : null,
            gate, pitch: p.pitch, level: p.level, transpose: layer?.transpose || 0
        });
    }

    function tickGhosts(now) {
        const rec = studio.recording;
        if (rec) {
            const t = now - rec.start;
            if (t >= rec.limit) endGhostRecord();
            else {
                $('ghost-rec').textContent = t < 0 ? 'Cancel' : '■ End';
                $('ghost-status').textContent = t < 0 ? 'Next layer in ' + (-t / 1000).toFixed(1) + ' s'
                    : 'Recording · ' + (t / 1000).toFixed(1) + ' s';
                for (const v of voices.values()) captureGesture(v);
            }
        }
        if (!studio.period || studio.pausedAt !== null) return;
        const loops = (now - studio.epoch) / studio.period;
        $('ghost-progress').value = loops % 1;
        for (const layer of studio.layers) {
            if (layer.muted) continue;
            const phase = loops * layer.speed;
            const t = (layer.reverse ? 1 - phase % 1 : phase % 1) * studio.period;
            for (const stroke of layer.strokes) {
                if (t < stroke.start || t >= stroke.end) { destroyVoice(stroke.id); continue; }
                playPoint(stroke, samplePath(stroke.points, t), layer, Math.floor(phase));
            }
        }
    }

    // Keep undo history about edits only. Moving balls don't fill up the stack,
    // and undoing a wall leaves the other objects in motion.
    const paintHistory = { undo: [], redo: [] };
    function rememberEdit(edit) {
        paintHistory.undo.push(edit);
        if (paintHistory.undo.length > 32) paintHistory.undo.shift();
        paintHistory.redo.length = 0;
        updateStudioBadge();
    }

    function restoreEdit(from, to) {
        if (studio.dragging.size || !from.length) return;
        const edit = from.pop();
        if (edit.positions) {
            const current = edit.item.points;
            edit.item.points = edit.positions;
            edit.positions = current;
        } else if (edit.removed) {
            if (!studio.paintings.length) studio.paused = edit.paused;
            for (const { item, index } of edit.entries) studio.paintings.splice(index, 0, item);
            edit.removed = false;
        } else {
            edit.paused = studio.paused;
            for (const { item } of edit.entries) removePainting(item);
            edit.removed = true;
        }
        to.push(edit);
        rebuildArpeggio();
        updateStudioBadge();
    }

    function erasePaintings(items) {
        const paused = studio.paused;
        const entries = items.map(item => ({ item, index: studio.paintings.indexOf(item) }));
        for (const { item } of entries) removePainting(item);
        rememberEdit({ entries, paused, removed: true });
    }

    // Balls move in canvas pixels for angle-correct reflections. Positions and
    // velocities are stored normalized so resizing the instrument keeps the scene.
    const ballRadius = 8;
    const impact = { pending: null, next: 0, off: 0, last: -Infinity };
    function nearestOnWall(wall, x, y, W, H) {
        const a = wall.points[0], b = wall.points.at(-1);
        const dx = (b.x - a.x) * W, dy = (b.y - a.y) * H;
        const t = unit(((x - a.x * W) * dx + (y - a.y * H) * dy) / (dx * dx + dy * dy || 1));
        const nx = x - a.x * W - t * dx, ny = y - a.y * H - t * dy;
        const distance = Math.hypot(nx, ny);
        return { distance, nx: nx / (distance || 1), ny: ny / (distance || 1) };
    }

    function impactPitch(x) {
        // Keep impact notes in the middle two octaves of the performance range.
        const { lo, hi } = getRangeMidi();
        const midi = (hi + lo) / 2 + (x - 0.5) * Math.min(24, hi - lo);
        const scale = currentScale === 'free' ? 'pentatonic' : currentScale;
        return snapToScale(noteToFreq(midi), scale, currentKey);
    }

    function clearImpact() {
        impact.pending = null;
        impact.next = 0;
        destroyVoice('impact');
    }

    function hitSurface(ball, surface, x, y) {
        const now = audioCtx.currentTime;
        ball.flash = now;
        if (surface) surface.flash = now;
        // Only the first hit in a beat gets a note. Never queue a backlog.
        if (impact.pending || now - (ball.lastHit ?? -Infinity) < 0.22) return;
        if (!isMetronomeOn && now < impact.next) return;
        const pitchX = surface ? (surface.points[0].x + surface.points[1].x) / 2 : x;
        impact.pending = { ball, surface, x, y, pitchX };
        ball.lastHit = now;
    }

    function tickImpact() {
        const now = audioCtx.currentTime;
        if (impact.off && now >= impact.off) {
            destroyVoice('impact');
            impact.off = 0;
        }
        const beat = 60 / metronomeBpm;
        if (!impact.next && isMetronomeOn) impact.next = metronomeNextBeatTime;
        if (now < impact.next || (!impact.pending && !isMetronomeOn)) return;
        const hit = impact.pending;
        impact.pending = null;
        if (isMetronomeOn) {
            // Advance from the beat boundary so animation jitter doesn't compound.
            impact.next += beat * (1 + Math.floor((now - impact.next) / beat));
        } else {
            impact.next = now + beat;
        }
        if (!hit || now - impact.last < beat * 0.8) return;
        const { ball, surface, x, y, pitchX } = hit;
        const gate = Math.min(0.21, beat * 0.55);
        const note = { id: 'impact', instrument: (surface || ball).instrument };
        playPoint(note, { x, y, z: 0.5, pitch: impactPitch(pitchX), level: 0.28 }, null, 0, gate);
        impact.last = now;
        impact.off = now + gate;
    }

    function advanceBall(ball, dt, walls, wells) {
        const W = vizCanvas.width, H = vizCanvas.height;
        const r = ballRadius;
        if (W <= 2 * r || H <= 2 * r) return;
        const p = ball.points[0];
        let x = p.x * W, y = p.y * H;
        let vx = ball.vx * W, vy = ball.vy * H;
        const limit = Math.min(W, H) * 1.35;
        // Substeps shorter than the radius keep fast throws on the correct side
        // of thin walls, including at double speed and after a dropped frame.
        const steps = Math.max(1, Math.ceil(dt * limit / (r * 0.6)));
        const delta = dt / steps;
        for (let i = 0; i < steps; i++) {
            for (const well of wells) {
                const dx = well.points[0].x * W - x, dy = well.points[0].y * H - y;
                const range = Math.min(W, H) * 0.35;
                const force = 12 * delta / (1 + (dx * dx + dy * dy) / (range * range)) ** 1.5;
                vx += dx * force;
                vy += dy * force;
            }
            const cap = Math.max(1, Math.hypot(vx, vy) / limit);
            vx /= cap;
            vy /= cap;
            x += vx * delta;
            y += vy * delta;
            for (const wall of walls) {
                const { distance, nx, ny } = nearestOnWall(wall, x, y, W, H);
                if (distance >= r + 2) continue;
                const speed = vx * nx + vy * ny;
                x += nx * (r + 2 - distance);
                y += ny * (r + 2 - distance);
                if (speed >= 0) continue;
                vx -= 2 * speed * nx;
                vy -= 2 * speed * ny;
                if (speed < -15) hitSurface(ball, wall, x / W, y / H);
            }
            if ((x < r && vx < 0) || (x > W - r && vx > 0)) {
                vx = -vx;
                if (Math.abs(vx) > 15) hitSurface(ball, null, unit(x / W), unit(y / H));
            }
            if ((y < r && vy < 0) || (y > H - r && vy > 0)) {
                vy = -vy;
                if (Math.abs(vy) > 15) hitSurface(ball, null, unit(x / W), unit(y / H));
            }
            x = Math.max(r, Math.min(W - r, x));
            y = Math.max(r, Math.min(H - r, y));
        }
        p.x = x / W;
        p.y = y / H;
        ball.vx = vx / W;
        ball.vy = vy / H;
    }

    function removePainting(item) {
        if (!item) return;
        destroyVoice(item.id);
        if (impact.pending?.ball === item || impact.pending?.surface === item) impact.pending = null;
        if (item.brush === 'bounce' || item.brush === 'wall') destroyVoice('impact');
        studio.paintings.splice(studio.paintings.indexOf(item), 1);
        if (item.brush === 'steps') rebuildArpeggio();
        for (const [id, drag] of studio.dragging) if (drag.item === item) studio.dragging.delete(id);
        updateStudioBadge();
    }

    function beginPainting(e, coords) {
        const brush = studio.brush;
        const pos = point(coords, 0);
        if (brush === 'move' || brush === 'erase') {
            const W = vizCanvas.width, H = vizCanvas.height;
            const item = studio.paintings.findLast(obj => obj.brush === 'wall'
                ? nearestOnWall(obj, pos.x * W, pos.y * H, W, H).distance < 22
                : obj.points.some(p => Math.hypot((p.x - pos.x) * W, (p.y - pos.y) * H) < 30));
            if (!item) return;
            if (brush === 'erase') return erasePaintings([item]);
            if ([...studio.dragging.values()].some(d => d.item === item)) return;
            item.moving = true;
            const positions = item.points.map(p => ({ ...p }));
            studio.dragging.set(e.pointerId, { item, pos, move: true, positions });
            updateStudioBadge();
        } else {
            if (studio.paintings.length >= 12) return showToast('Canvas full · remove a shape first');
            const item = { id: 'paint-' + studio.nextId++, instrument: snapshotSound(), brush, points: [pos], age: 0, vx: 0, vy: 0, drawing: true };
            studio.paintings.push(item);
            studio.dragging.set(e.pointerId, { item, pos, start: clock() });
            updateStudioBadge();
        }
        $('play-area').setPointerCapture(e.pointerId);
    }

    function dragPainting(e) {
        const drag = studio.dragging.get(e.pointerId);
        if (!drag) return;
        const item = drag.item;
        const pos = point(getPlayAreaCoords(e), clock() - (drag.start || 0));
        if (drag.move) {
            let dx = pos.x - drag.pos.x, dy = pos.y - drag.pos.y;
            for (const p of item.points) {
                dx = Math.max(-p.x, Math.min(dx, 1 - p.x));
                dy = Math.max(-p.y, Math.min(dy, 1 - p.y));
            }
            for (const p of item.points) {
                p.x += dx;
                p.y += dy;
            }
        } else if (item.brush === 'wall') {
            item.points[1] = pos;
        } else if (item.brush === 'well') {
            item.points[0] = pos;
        } else if (item.brush === 'bounce') {
            const dt = Math.max(16, pos.t - drag.pos.t) / 1000;
            item.vx = Math.max(-1.2, Math.min(1.2, (pos.x - drag.pos.x) / dt));
            item.vy = Math.max(-1.2, Math.min(1.2, (pos.y - drag.pos.y) / dt));
            item.points[0] = pos;
        } else if (item.points.length < 2000) {
            // Space steps by distance along the stroke, independent of drawing speed.
            if (item.brush === 'steps') {
                pos.t = drag.pos.t + Math.hypot((pos.x - drag.pos.x) * vizCanvas.width,
                    (pos.y - drag.pos.y) * vizCanvas.height);
            }
            item.points.push(pos);
        }
        drag.pos = pos;
    }

    function endPainting(id) {
        const drag = studio.dragging.get(id);
        if (!drag) return;
        const { item } = drag;
        studio.dragging.delete(id);
        item.drawing = item.moving = false;
        if (!drag.move && item.brush === 'wall') {
            const [a, b] = item.points;
            if (!b || Math.hypot((b.x - a.x) * vizCanvas.width, (b.y - a.y) * vizCanvas.height) < 12) {
                removePainting(item);
                return;
            }
        }
        if (item.brush === 'steps') rebuildArpeggio();
        rememberEdit(drag.move ? { item, positions: drag.positions }
            : { entries: [{ item, index: studio.paintings.indexOf(item) }], removed: false });
    }

    // Arpeggio strokes share one playhead. Path and Throw remain independent.
    const arp = { notes: [], index: 0, active: null, next: 0, off: 0 };
    function stepCount(item) {
        return item.points.at(-1).t < 8 ? 1 : 8;
    }

    function rebuildArpeggio() {
        arp.notes = [];
        for (const item of studio.paintings) {
            if (item.brush !== 'steps' || item.drawing) continue;
            for (let n = 0; n < stepCount(item); n++) arp.notes.push({ item, n });
        }
        if (arp.active && !studio.paintings.includes(arp.active.item)) arp.active = null;
        if (!arp.notes.length) {
            arp.index = 0;
            arp.next = 0;
        }
    }

    function syncArpeggio() {
        if (arp.active) destroyVoice(arp.active.item.id);
        arp.active = null;
        arp.next = 0;
    }

    function tickArpeggio() {
        const now = audioCtx.currentTime;
        if (arp.active && now >= arp.off) {
            destroyVoice(arp.active.item.id);
            arp.active = null;
        }
        const duration = 30 / metronomeBpm / ($('paint-speed').value / 100);
        if (!arp.next) {
            arp.next = now;
            if (isMetronomeOn) {
                arp.next = metronomeNextBeatTime;
                while (arp.next - duration >= now) arp.next -= duration;
            }
        }
        if (now < arp.next) return;
        // Stay on the beat after dropped frames without replaying missed notes.
        const missed = Math.floor((now - arp.next) / duration);
        arp.next += (missed + 1) * duration;
        arp.index = (arp.index + missed) % arp.notes.length;
        const note = arp.notes[arp.index++];
        const gate = Math.min(duration * 0.68, arp.next - now - duration * 0.12);
        if (gate < 0.015) return;
        const points = note.item.points;
        const p = samplePath(points, points.at(-1).t * note.n / 7);
        playPoint(note.item, p, null, note.n, gate);
        arp.active = note;
        arp.off = now + gate;
    }

    function togglePaint() {
        studio.paused = !studio.paused;
        syncArpeggio();
        clearImpact();
        if (studio.paused) for (const item of studio.paintings) destroyVoice(item.id);
        updateStudioBadge();
    }

    function tickPaint(dt) {
        if (studio.paused) return;
        if (arp.notes.length) tickArpeggio();
        const physics = $('physics-on').checked;
        const walls = studio.paintings.filter(item => item.brush === 'wall' && !item.drawing && !item.moving);
        const wells = studio.paintings.filter(item => item.brush === 'well' && !item.drawing);
        for (const item of studio.paintings) {
            const { points, brush } = item;
            if (brush === 'well' && physics) item.age += dt;
            if (brush === 'steps' || brush === 'wall' || brush === 'well') continue;
            if (brush === 'bounce' && physics) {
                if (!item.drawing && !item.moving) advanceBall(item, dt / 1000, walls, wells);
                continue;
            }
            let p = points.at(-1);
            if (!item.drawing) {
                item.age += dt;
                if (brush === 'bounce') {
                    p.x += dt * item.vx / 1000;
                    p.y += dt * item.vy / 1000;
                    if (p.x < 0 || p.x > 1) item.vx *= -1;
                    if (p.y < 0 || p.y > 1) item.vy *= -1;
                    p.x = unit(p.x);
                    p.y = unit(p.y);
                } else if (points.length > 1) {
                    p = samplePath(points, item.age % Math.max(300, p.t));
                }
            }
            playPoint(item, p, null, 0);
        }
        if (physics) tickImpact();
    }

    function drawPhysicsObject(ctx, item, W, H) {
        const a = item.points[0], b = item.points.at(-1);
        const x = a.x * W, y = a.y * H;
        const elapsed = audioCtx.currentTime - (item.flash ?? -1);
        const pulse = unit(1 - elapsed / 0.34);
        const enabled = $('physics-on').checked;
        const light = document.body.classList.contains('light-mode');
        const color = item.brush === 'well' ? (light ? '#7327a6' : '#c098ff')
            : item.brush === 'wall' ? (light ? '#006c85' : '#5be3ff') : (light ? '#af5700' : '#ffd184');
        ctx.save();
        ctx.translate(x, y);
        ctx.globalAlpha = enabled ? 1 : 0.3;
        ctx.strokeStyle = ctx.fillStyle = ctx.shadowColor = color;
        ctx.shadowBlur = 6 + pulse * 14;
        ctx.lineWidth = 2;
        if (item.brush === 'wall') {
            const dx = (b.x - a.x) * W, dy = (b.y - a.y) * H;
            ctx.lineWidth = 4 + 3 * pulse;
            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.lineTo(dx, dy);
            ctx.stroke();
            for (const t of [0, 1]) {
                ctx.beginPath();
                ctx.arc(t * dx, t * dy, 5, 0, Math.PI * 2);
                ctx.fill();
            }
            const note = freqToNote(impactPitch((a.x + b.x) / 2));
            ctx.shadowBlur = 0;
            ctx.translate(dx / 2, dy / 2);
            const offset = y + dy / 2 < 36 ? 20 : -20;
            ctx.font = 'bold 12px system-ui';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillStyle = light ? '#fff' : '#12121e';
            ctx.fillRect(-18, offset - 10, 36, 20);
            ctx.fillStyle = color;
            ctx.fillText(note.name + note.octave, 0, offset);
        } else if (item.brush === 'well') {
            ctx.rotate(item.age / 1300);
            ctx.beginPath();
            ctx.arc(0, 0, 5, 0, 2 * Math.PI);
            ctx.fill();
            for (let n = 0; n < 3; n++) {
                ctx.rotate(2 * Math.PI / 3);
                ctx.beginPath();
                ctx.moveTo(10, 0);
                ctx.bezierCurveTo(14, 14, -12, 30, -33, 6);
                ctx.stroke();
            }
        } else {
            if (pulse > 0) {
                ctx.globalAlpha = pulse;
                ctx.beginPath();
                ctx.arc(0, 0, ballRadius + (1 - pulse) * 24, 0, 2 * Math.PI);
                ctx.stroke();
            }
            ctx.globalAlpha = 1;
            ctx.beginPath();
            ctx.arc(0, 0, ballRadius, 0, 2 * Math.PI);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(-2, -2, 3, 0, 2 * Math.PI);
            ctx.fill();
        }
        ctx.restore();
    }

    function drawStudio() {
        const ctx = particleCtx, W = particleCanvas.width, H = particleCanvas.height;
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        function trail(points, color) {
            ctx.strokeStyle = ctx.fillStyle = color;
            ctx.beginPath();
            for (const p of points) ctx.lineTo(p.x * W, p.y * H);
            ctx.globalAlpha = 0.12;
            ctx.lineWidth = 10;
            ctx.stroke();
            ctx.globalAlpha = 0.65;
            ctx.lineWidth = 2;
            ctx.stroke();
        }
        for (const [i, item] of studio.paintings.entries()) {
            if (item.brush === 'wall' || item.brush === 'well' || item.brush === 'bounce') {
                drawPhysicsObject(ctx, item, W, H);
                continue;
            }
            trail(item.points, 'hsl(' + (185 + i * 47) + ' 85% 62%)');
            const count = item.brush === 'steps' ? stepCount(item) : 1;
            for (let n = 0; n < count; n++) {
                const p = samplePath(item.points, item.points.at(-1).t * n / 7);
                ctx.beginPath();
                const active = arp.active?.item === item && arp.active.n === n;
                ctx.arc(p.x * W, p.y * H, active ? 10 : count === 1 ? 8 : 4, 0, 2 * Math.PI);
                ctx.fill();
                if (active) {
                    ctx.save();
                    ctx.strokeStyle = 'white';
                    ctx.globalAlpha = 1;
                    ctx.stroke();
                    ctx.restore();
                }
            }
        }
        for (const [index, layer] of studio.layers.entries()) {
            if (layer.muted) continue;
            for (const stroke of layer.strokes) {
                const v = voices.get(stroke.id);
                if (!v) { stroke.tail = []; continue; }
                stroke.tail ??= [];
                stroke.tail.push({ x: v.coords.xNorm, y: v.coords.yNorm });
                if (stroke.tail.length > 36) stroke.tail.shift();
                trail(stroke.tail, 'hsl(' + (175 + index * 57) + ' 95% 72%)');
                ctx.save();
                ctx.translate(v.x, v.y);
                ctx.scale(layer.mirror ? -1 : 1, 1);
                ctx.beginPath();
                ctx.moveTo(-4, 19);
                ctx.lineTo(-4, 1);
                ctx.bezierCurveTo(-4, -5, 4, -5, 4, 1);
                ctx.lineTo(4, 13);
                ctx.bezierCurveTo(13, 10, 24, 15, 24, 21);
                ctx.lineTo(21, 37);
                ctx.lineTo(1, 37);
                ctx.lineTo(-14, 21);
                ctx.quadraticCurveTo(-17, 14, -10, 16);
                ctx.closePath();
                ctx.globalAlpha = 0.3;
                ctx.fill();
                ctx.globalAlpha = 0.92;
                ctx.stroke();
                ctx.restore();
            }
        }
        ctx.restore();
    }

    function updateStudioBadge() {
        const empty = !studio.paintings.length;
        if (empty) {
            studio.paused = false;
            clearImpact();
        }
        $('paint-play').disabled = empty;
        $('paint-clear').disabled = empty || !!studio.dragging.size;
        $('paint-undo').disabled = !paintHistory.undo.length || !!studio.dragging.size;
        $('paint-redo').disabled = !paintHistory.redo.length || !!studio.dragging.size;
        $('paint-play').textContent = studio.paused ? 'Play' : 'Pause';
        $('create-toggle').classList.toggle('enabled', !!(studio.recording || studio.layers.length || !empty || isRecording));
    }

    function setBrush(brush) {
        studio.brush = brush;
        for (const button of document.querySelectorAll('[data-brush]')) {
            button.setAttribute('aria-pressed', button.dataset.brush === brush);
        }
        if ((brush === 'wall' || brush === 'well') && !$('physics-on').checked) {
            $('physics-on').checked = true;
            changePhysics();
        }
        $('paint-tip').textContent = paintTips[brush];
        $('play-area').style.cursor = brush === 'play' ? '' : brush === 'move' ? 'move' : 'crosshair';
    }

    function pauseStudio() {
        endGhostRecord(true);
        if (studio.layers.length && studio.pausedAt === null) toggleGhostPlayback();
        if (studio.paintings.length && !studio.paused) togglePaint();
        setBrush('play');
        if (isLoopPlaying) stopLoopPlayback();
        $('preview').pause();
    }

    function changePhysics() {
        clearImpact();
        const enabled = $('physics-on').checked;
        const balls = studio.paintings.filter(item => item.brush === 'bounce');
        for (const ball of balls) destroyVoice(ball.id);
        if (!enabled && balls.length > 1 && !studio.paused) {
            togglePaint();
            showToast('Paused · classic Throw sustains every ball');
        }
        $('physics-status').textContent = enabled ? 'One hit per beat max · Free uses pentatonic' : 'Classic Throw · continuous notes';
        if (!enabled && ['wall','well'].includes(studio.brush)) setBrush('play');
    }

    function bindStudio() {
        const tabs = document.querySelectorAll('[data-tool]');
        for (const tab of tabs) tab.onclick = () => {
            for (const other of tabs) {
                $(other.dataset.tool).hidden = tab !== other;
                other.setAttribute('aria-pressed', tab === other);
            }
            setBrush('play');
            $('create').scrollTop = 0;
        };
        for (const b of document.querySelectorAll('[data-brush]')) b.onclick = () => setBrush(b.dataset.brush);
        $('silence').onclick = pauseStudio;
        $('ghost-rec').onclick = toggleGhostRecord;
        $('ghost-play').onclick = toggleGhostPlayback;
        $('ghost-clear').onclick = () => {
            studio.layers.forEach(silenceLayer);
            studio.layers = [];
            renderGhostLayers();
        };
        $('physics-on').onchange = changePhysics;
        changePhysics();
        $('paint-undo').onclick = () => restoreEdit(paintHistory.undo, paintHistory.redo);
        $('paint-redo').onclick = () => restoreEdit(paintHistory.redo, paintHistory.undo);
        $('paint-clear').onclick = () => erasePaintings([...studio.paintings]);
        $('paint-play').onclick = togglePaint;
        $('paint-speed').onchange = syncArpeggio;
        $('paint-speed').oninput = e => { $('paint-rate').value = e.target.value / 100 + '×'; };
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && (studio.layers.length || studio.paintings.length || studio.recording)) pauseStudio();
        });
        bindExport();
    }

    // Export has a separate mix. Audio loop playback belongs in the final
    // performance, but must never feed back into the next loop overdub.
    let exportMix, movieCanvas, take, previewUrl, lastFrameTime = 0;
    function bindExport() {
        exportMix = audioCtx.createMediaStreamDestination();
        analyser.connect(exportMix);
        const videoOK = !!HTMLCanvasElement.prototype.captureStream && !!window.MediaRecorder &&
            ['video/webm', 'video/mp4'].some(type => MediaRecorder.isTypeSupported(type));
        $('video-mode').disabled = !videoOK;
        if (!videoOK) $('export-tip').textContent = 'Video capture unavailable in this browser.';
        $('video-mode').dataset.supported = String(videoOK);
    }

    function drawMovieFrame() {
        if (!movieCanvas || performance.now() - lastFrameTime < 31 || !vizCanvas.width || !vizCanvas.height) return;
        lastFrameTime = performance.now();
        const ctx = movieCanvas.getContext('2d');
        const W = movieCanvas.width, H = movieCanvas.height;
        ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--bg-dark').trim();
        ctx.fillRect(0, 0, W, H);
        ctx.drawImage(vizCanvas, 0, 0, W, H);
        for (const v of voices.values()) {
            const x = v.coords.xNorm * W, y = v.coords.yNorm * H;
            const r = 22 + v.vol * 32;
            const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
            halo.addColorStop(0, 'rgba(' + THEME_COLORS[currentTheme].secondary + ',0.8)');
            halo.addColorStop(1, 'transparent');
            ctx.fillStyle = halo;
            ctx.fillRect(x - r, y - r, r * 2, r * 2);
        }
        ctx.drawImage(particleCanvas, 0, 0, W, H);
    }

    function toggleRecording() {
        if (mediaRecorder && !isRecording) return;
        isRecording ? stopRecording() : startRecording();
    }

    function startRecording() {
        if (!window.MediaRecorder) return showToast('Recording unavailable in this browser');
        const video = $('video-mode').checked;
        const stream = new MediaStream(exportMix.stream.getAudioTracks());
        const types = video ? ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'] : ['audio/webm', 'audio/mp4'];
        const mimeType = types.find(type => MediaRecorder.isTypeSupported(type));
        const chunks = [];
        function cleanup() {
            for (const track of stream.getVideoTracks()) track.stop();
            movieCanvas = null;
            mediaRecorder = null;
            isRecording = false;
            $('record-btn').disabled = false;
            $('video-mode').disabled = $('video-mode').dataset.supported !== 'true';
            $('record-btn').classList.remove('recording');
            $('record-btn').textContent = '● REC';
            $('play-btn').disabled = $('download-btn').disabled = !take;
            clearInterval(recTimerInterval);
            updateStudioBadge();
        }
        try {
            $('preview').pause();
            if (video) {
                movieCanvas = document.createElement('canvas');
                movieCanvas.width = Math.max(2, vizCanvas.width & ~1);
                movieCanvas.height = Math.max(2, vizCanvas.height & ~1);
                stream.addTrack(movieCanvas.captureStream(30).getVideoTracks()[0]);
                drawMovieFrame();
            }
            const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : {});
            recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
            recorder.onerror = () => showToast('Recording interrupted');
            recorder.onstop = () => {
                if (chunks.length) {
                    take = new Blob(chunks, { type: recorder.mimeType || chunks[0].type });
                    if (previewUrl) URL.revokeObjectURL(previewUrl);
                    previewUrl = URL.createObjectURL(take);
                    $('preview').src = previewUrl;
                    $('preview').hidden = !video;
                    $('preview-tip').textContent = video ? '' : 'Audio ready. Press Play or Save.';
                } else showToast('No media captured');
                cleanup();
            };
            recorder.start(1000);
            mediaRecorder = recorder;
        } catch {
            cleanup();
            showToast('Could not start recording in this browser');
            return;
        }
        isRecording = true;
        recordStartTime = Date.now();
        $('record-btn').classList.add('recording');
        $('record-btn').textContent = '■ STOP';
        $('play-btn').disabled = $('download-btn').disabled = $('video-mode').disabled = true;
        $('rec-timer').textContent = '0:00';
        updateStudioBadge();
        recTimerInterval = setInterval(() => {
            const s = Math.floor((Date.now() - recordStartTime) / 1000);
            $('rec-timer').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        }, 200);
    }

    function stopRecording() {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') mediaRecorder.stop();
        isRecording = false;
        $('record-btn').disabled = true;
    }

    function playRecording() {
        if (!take) return;
        const preview = $('preview');
        if (preview.paused) preview.play().catch(() => showToast('Preview unavailable. Save to play locally.'));
        else preview.pause();
    }

    function downloadRecording() {
        if (!take) return;
        const a = document.createElement('a');
        a.href = previewUrl;
        a.download = 'aetheremin-recording.' + (take.type.includes('mp4') ? 'mp4' : 'webm');
        a.click();
    }


    // =======================================================
    // BACKING DRONE / PAD
    // =======================================================
    // Routed straight to the speakers (like the metronome), not into the
    // recorder: loop tracks would otherwise bake in a drone that doubles up
    // and drifts against the live one on playback.

    const CHORD_QUALITIES = { maj: [0, 4, 7], min: [0, 3, 7], dom7: [0, 4, 7, 10], aug: [0, 4, 8], fifth: [0, 7] };
    const CHORD_SUFFIX = { maj: '', min: 'm', dom7: '7', aug: '+', fifth: '5' };
    // [degree in semitones above key, quality], one chord per bar
    const PROGRESSIONS = {
        major:        [[0, 'maj'], [7, 'maj'], [9, 'min'], [5, 'maj']],   // I–V–vi–IV
        minor:        [[0, 'min'], [8, 'maj'], [3, 'maj'], [10, 'maj']],  // i–VI–III–VII
        blues:        [[0, 'dom7'], [5, 'dom7'], [0, 'dom7'], [7, 'dom7']],
        arabic:       [[0, 'maj'], [1, 'maj'], [0, 'maj'], [5, 'min']],
        'whole-tone': [[0, 'aug'], [2, 'aug']]
    };

    let droneMode = 'off'; // 'off' | 'drone' | 'pad'
    let droneBus = null, droneOut = null, droneLfoGain = null;
    let droneSegments = [];
    let droneSchedulerInterval = null;
    let droneNextBarTime = 0;
    let droneBarIdx = 0;
    let droneLabelTimeouts = [];

    function initDrone() {
        droneBus = audioCtx.createGain();
        droneOut = audioCtx.createGain();
        droneOut.gain.value = 0.4;
        droneBus.connect(droneOut);
        const verb = audioCtx.createConvolver();
        verb.buffer = createReverbIR(4);
        const wet = audioCtx.createGain();
        wet.gain.value = 0.5;
        droneOut.connect(audioCtx.destination);
        droneOut.connect(verb);
        verb.connect(wet);
        wet.connect(audioCtx.destination);
        // Slow shared LFO sweeping every chord's filter cutoff
        const lfo = audioCtx.createOscillator();
        lfo.frequency.value = 0.07;
        droneLfoGain = audioCtx.createGain();
        droneLfoGain.gain.value = 220;
        lfo.connect(droneLfoGain);
        lfo.start();
    }

    function chordMidis(degree, quality) {
        let root = 48 + ((currentKey + degree) % 12);
        if (root > 54) root -= 12;
        return [root - 12, ...CHORD_QUALITIES[quality].map(iv => root + iv)];
    }

    function chordName(degree, quality) {
        return NOTE_NAMES[(currentKey + degree) % 12] + CHORD_SUFFIX[quality];
    }

    // Start a sustained chord at time t0, fading in over `fade` seconds.
    function startDroneChord(midis, t0, fade, cutoff) {
        const gain = audioCtx.createGain();
        gain.gain.setValueAtTime(0, t0);
        gain.gain.linearRampToValueAtTime(0.13 / Math.sqrt(midis.length), t0 + fade);
        const filter = audioCtx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = cutoff;
        filter.Q.value = 0.7;
        droneLfoGain.connect(filter.frequency);
        filter.connect(gain);
        gain.connect(droneBus);
        const oscs = [];
        for (const m of midis) {
            for (const detune of [-7, 7]) {
                const o = audioCtx.createOscillator();
                o.type = 'sawtooth';
                o.frequency.value = noteToFreq(m);
                o.detune.value = detune;
                o.connect(filter);
                o.start(t0);
                oscs.push(o);
            }
        }
        const seg = { oscs, gain, filter, end: Infinity };
        droneSegments.push(seg);
        return seg;
    }

    // Fade a chord out starting at `when` (clamped to now) and free its nodes.
    function endDroneChord(seg, when, fade) {
        const now = audioCtx.currentTime;
        when = Math.max(when, now);
        if (when >= seg.end) return;
        seg.end = when;
        const gp = seg.gain.gain;
        if (when <= now + 0.02) {
            const v = gp.value;
            gp.cancelScheduledValues(now);
            gp.setValueAtTime(v, now);
        }
        gp.setTargetAtTime(0, when, fade / 3);
        const stopAt = when + fade * 2;
        for (const o of seg.oscs) { try { o.stop(stopAt); } catch (_) {} }
        setTimeout(() => {
            for (const o of seg.oscs) { try { o.disconnect(); } catch (_) {} }
            try { droneLfoGain.disconnect(seg.filter.frequency); } catch (_) {}
            try { seg.filter.disconnect(); seg.gain.disconnect(); } catch (_) {}
            droneSegments = droneSegments.filter(s => s !== seg);
        }, (stopAt - now) * 1000 + 250);
    }

    // Crossfade from whatever is sounding into a new chord at time t.
    function playDroneChordAt(t, degree, quality, fade, cutoff) {
        for (const seg of droneSegments) endDroneChord(seg, t, fade);
        startDroneChord(chordMidis(degree, quality), t, fade, cutoff);
        const name = chordName(degree, quality);
        const delay = Math.max(0, (t - audioCtx.currentTime) * 1000);
        droneLabelTimeouts.push(setTimeout(() => { $('drone-chord').textContent = name; }, delay));
    }

    function stopDroneSound(fade = 0.6) {
        for (const seg of droneSegments) endDroneChord(seg, audioCtx.currentTime, fade);
        droneLabelTimeouts.forEach(clearTimeout);
        droneLabelTimeouts = [];
        $('drone-chord').textContent = '—';
    }

    function droneSuspended() {
        return !!(game && game.chords);
    }

    function droneBarSeconds() {
        return METRO_BEATS_PER_MEASURE * 60 / metronomeBpm;
    }

    // One pad bar starting at time t. Called by the pad's own clock, or by
    // the metronome on its downbeat so chord changes land on beat 1.
    function droneBar(t) {
        const prog = PROGRESSIONS[currentScale] || PROGRESSIONS.major;
        const [deg, q] = prog[droneBarIdx % prog.length];
        droneBarIdx++;
        const fade = Math.min(0.9, droneBarSeconds() * 0.35);
        playDroneChordAt(t, deg, q, fade, 950);
        droneNextBarTime = t + droneBarSeconds();
    }

    function droneScheduler() {
        if (droneMode !== 'pad' || isMetronomeOn || droneSuspended()) return;
        const now = audioCtx.currentTime;
        if (droneNextBarTime < now) droneNextBarTime = now + 0.03;
        while (droneNextBarTime < now + 0.15) droneBar(droneNextBarTime);
    }

    function startStaticDrone() {
        if (droneMode !== 'drone' || droneSuspended()) return;
        playDroneChordAt(audioCtx.currentTime + 0.02, 0, 'fifth', 0.8, 650);
    }

    function setDroneMode(mode) {
        droneMode = mode;
        stopDroneSound(0.6);
        clearInterval(droneSchedulerInterval);
        droneSchedulerInterval = null;
        if (mode === 'drone') {
            startStaticDrone();
        } else if (mode === 'pad') {
            droneBarIdx = 0;
            droneNextBarTime = audioCtx.currentTime + 0.03;
            droneSchedulerInterval = setInterval(droneScheduler, 50);
            if (isMetronomeOn && !droneSuspended()) droneBar(audioCtx.currentTime + 0.03);
            else droneScheduler();
        }
        document.querySelectorAll('#drone-mode-buttons .seg-btn').forEach(b =>
            b.classList.toggle('active', b.dataset.mode === mode));
        const kb = $('kids-music-btn');
        if (kb) kb.classList.toggle('active', mode !== 'off');
    }

    function cycleDroneMode() {
        const order = ['off', 'drone', 'pad'];
        setDroneMode(order[(order.indexOf(droneMode) + 1) % order.length]);
        showToast('Backing: ' + droneMode.charAt(0).toUpperCase() + droneMode.slice(1));
    }

    // Key changes retune the static drone at once; the pad picks them up next bar.
    function onKeyOrScaleChangeForDrone() {
        if (droneMode === 'drone') startStaticDrone();
    }

    // =======================================================
    // PLAY ALONG (trace-the-melody game)
    // =======================================================
    // Melodies are written in C (C4 = MIDI 60); "NOTE:beats", default 1 beat,
    // "R:beats" is a rest. Chords are "beat:Name", both transposed to the key.

    const SONG_CHORDS = { C: [0, 'maj'], F: [5, 'maj'], G: [7, 'maj'], G7: [7, 'dom7'], Am: [9, 'min'], Dm: [2, 'min'] };
    const SONGS = [
        {
            id: 'twinkle', title: 'Twinkle Twinkle', icon: '⭐', bpm: 100,
            melody: 'C4 C4 G4 G4 A4 A4 G4:2 | F4 F4 E4 E4 D4 D4 C4:2 | G4 G4 F4 F4 E4 E4 D4:2 | ' +
                    'G4 G4 F4 F4 E4 E4 D4:2 | C4 C4 G4 G4 A4 A4 G4:2 | F4 F4 E4 E4 D4 D4 C4:2',
            chords: '0:C 4:F 6:C 8:F 10:C 12:G 14:C 16:C 18:F 20:C 22:G 24:C 26:F 28:C 30:G ' +
                    '32:C 36:F 38:C 40:F 42:C 44:G 46:C'
        },
        {
            id: 'mary', title: 'Mary Had a Little Lamb', icon: '🐑', bpm: 108,
            melody: 'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4',
            chords: '0:C 8:G 12:C 24:G 28:C'
        },
        {
            id: 'frere', title: 'Frère Jacques', icon: '🔔', bpm: 100,
            melody: 'C4 D4 E4 C4 | C4 D4 E4 C4 | E4 F4 G4:2 | E4 F4 G4:2 | ' +
                    'G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 | G4:0.5 A4:0.5 G4:0.5 F4:0.5 E4 C4 | C4 G3 C4:2 | C4 G3 C4:2',
            chords: '0:C 25:G 26:C 29:G 30:C'
        },
        {
            id: 'ode', title: 'Ode to Joy', icon: '🎉', bpm: 104,
            melody: 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:0.5 D4:2 | ' +
                    'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:0.5 C4:2',
            chords: '0:C 4:G 8:C 12:C 14:G 16:C 20:G 24:C 28:G 30:C'
        }
    ];

    // Boomwhacker-style colour per pitch class (C red … B magenta)
    const PITCH_CLASS_COLORS = [
        '255,64,64', '255,110,60', '255,150,30', '255,190,30', '255,230,60', '140,220,70',
        '60,220,120', '0,210,190', '0,170,255', '80,110,255', '160,80,255', '240,70,190'
    ];
    const GAME_FALL_SEC = 3.0;  // time for a note bar to fall from the top to the hit line
    const GAME_LINE = 0.62;     // hit line, as a fraction of play-area height
    const GAME_SPEEDS = { slow: 0.7, medium: 0.85, normal: 1.0 };
    const GRADES = [
        { min: 0.8, key: 'perfect', text: 'Perfect!', color: '255,230,80' },
        { min: 0.5, key: 'great', text: 'Great!', color: '80,255,170' },
        { min: 0.2, key: 'ok', text: 'OK', color: '120,190,255' },
        { min: -1, key: 'miss', text: 'Miss', color: '255,110,130' }
    ];

    let game = null; // active Play Along round
    let gameLastSong = null;
    const gameOpts = { speed: 'medium', guide: true, assist: true, chords: true };

    function parseMelody(str) {
        const out = [];
        let beat = 0;
        for (const tok of str.split(/\s+/)) {
            const m = tok.match(/^(R|[A-G]#?)(-?\d)?(?::([\d.]+))?$/);
            if (!m) continue;
            const dur = m[3] ? parseFloat(m[3]) : 1;
            if (m[1] !== 'R') {
                out.push({ midi: NOTE_NAMES.indexOf(m[1]) + (parseInt(m[2]) + 1) * 12, beat, dur });
            }
            beat += dur;
        }
        return out;
    }

    function parseChords(str) {
        return str.split(/\s+/).filter(Boolean).map(tok => {
            const [beat, name] = tok.split(':');
            return { beat: parseFloat(beat), chord: SONG_CHORDS[name] };
        });
    }

    function gameBest(id) {
        return parseInt(localStorage.getItem('aetheremin-best-' + id) || '0', 10);
    }

    function starsFor(pct) {
        return pct >= 88 ? 3 : pct >= 70 ? 2 : pct >= 45 ? 1 : 0;
    }

    function starString(n) {
        return '★'.repeat(n) + '☆'.repeat(3 - n);
    }

    function startGame(songId) {
        const song = SONGS.find(s => s.id === songId);
        if (!song) return;
        if (game) teardownGame();
        if (!kidsMode) setBrush('play');
        hideGameOverlays();
        if (audioCtx.state === 'suspended') audioCtx.resume();

        const opts = kidsMode
            ? { speed: 'slow', guide: true, assist: true, chords: true }
            : { ...gameOpts };
        const shift = currentKey <= 6 ? currentKey : currentKey - 12;
        const spb = 60 / (song.bpm * GAME_SPEEDS[opts.speed]);
        const t0 = audioCtx.currentTime + GAME_FALL_SEC + 0.4;

        const notes = parseMelody(song.melody).map(n => ({
            midi: n.midi + shift,
            t0: t0 + n.beat * spb,
            t1: t0 + (n.beat + n.dur) * spb,
            on: 0, judged: false, grade: null, hitNow: false
        }));
        const midis = notes.map(n => n.midi);

        game = {
            song, opts, notes, spb, t0,
            end: notes[notes.length - 1].t1,
            lo: Math.min(...midis) - 1.5,
            hi: Math.max(...midis) + 1.5,
            lanes: [...new Set(midis)],
            assist: opts.assist,
            chords: opts.chords,
            tolerance: kidsMode ? 100 : 50,
            weighted: 0, judgedDur: 0, totalDur: 0,
            counts: { perfect: 0, great: 0, ok: 0, miss: 0 },
            combo: 0, maxCombo: 0,
            popups: [], guide: null,
            lastTime: audioCtx.currentTime, finished: false
        };
        game.totalDur = notes.reduce((a, n) => a + (n.t1 - n.t0), 0);
        gameLastSong = song.id;

        if (opts.guide) scheduleGameGuide();
        if (opts.chords) scheduleGameChords(shift);

        document.body.classList.add('game-active');
        if ($('songs-btn')) $('songs-btn').classList.add('active');
        $('game-title').textContent = song.icon + ' ' + song.title;
        updateGameHud();
    }

    function scheduleGameGuide() {
        const osc = audioCtx.createOscillator();
        osc.type = 'sine';
        const g = audioCtx.createGain();
        g.gain.value = 0;
        osc.connect(g);
        g.connect(audioCtx.destination);
        for (const n of game.notes) {
            osc.frequency.setValueAtTime(noteToFreq(n.midi), n.t0);
            g.gain.setTargetAtTime(0.08, n.t0, 0.015);
            g.gain.setTargetAtTime(0, Math.max(n.t0 + 0.05, n.t1 - 0.06), 0.015);
        }
        osc.start();
        osc.stop(game.end + 0.5);
        game.guide = { osc, g };
    }

    // The pad plays the song's own harmony, scheduled on the audio clock.
    function scheduleGameChords() {
        stopDroneSound(0.4);
        const evs = parseChords(game.song.chords);
        const fade = Math.min(0.5, game.spb * 0.5);
        evs.forEach((ev, i) => {
            const t = game.t0 + ev.beat * game.spb;
            const tEnd = i + 1 < evs.length ? game.t0 + evs[i + 1].beat * game.spb : game.end + 0.3;
            const seg = startDroneChord(chordMidis(ev.chord[0], ev.chord[1]), t, fade, 1000);
            endDroneChord(seg, tEnd, i + 1 < evs.length ? fade : 1.2);
            const name = chordName(ev.chord[0], ev.chord[1]);
            droneLabelTimeouts.push(setTimeout(() => { $('drone-chord').textContent = name; },
                Math.max(0, (t - audioCtx.currentTime) * 1000)));
        });
    }

    function gameOnPitch(midi) {
        const target = noteToFreq(midi);
        for (const v of voices.values()) {
            if (!liveInput(v.pointerId) || v.vol < 0.03) continue;
            if (Math.abs(1200 * Math.log2(v.freq / target)) <= game.tolerance) return true;
        }
        return false;
    }

    function gameXOf(midi, W) {
        return (midi - game.lo) / (game.hi - game.lo) * W;
    }

    function judgeGameNote(n) {
        n.judged = true;
        const dur = n.t1 - n.t0;
        const acc = Math.min(1, n.on / Math.max(0.1, dur - 0.12));
        const grade = GRADES.find(g => acc >= g.min);
        n.grade = grade.key;
        game.counts[grade.key]++;
        game.weighted += acc * dur;
        game.judgedDur += dur;
        if (grade.key === 'perfect' || grade.key === 'great') {
            game.combo++;
            game.maxCombo = Math.max(game.maxCombo, game.combo);
        } else {
            game.combo = 0;
        }
        const W = vizCanvas.width, H = vizCanvas.height;
        const x = gameXOf(n.midi, W);
        game.popups.push({ x, text: grade.text, color: grade.color, t: audioCtx.currentTime });
        if (grade.key === 'perfect') spawnParticles(x, H * GAME_LINE, 24);
        else if (grade.key === 'great') spawnParticles(x, H * GAME_LINE, 12);
        updateGameHud();
    }

    function updateGame() {
        if (!game || game.finished) return;
        const now = audioCtx.currentTime;
        const dt = Math.min(0.1, Math.max(0, now - game.lastTime));
        game.lastTime = now;
        for (const n of game.notes) {
            if (n.judged) continue;
            if (now < n.t0) break;
            if (now < n.t1) {
                n.hitNow = gameOnPitch(n.midi);
                if (n.hitNow) n.on += dt;
            } else {
                n.hitNow = false;
                judgeGameNote(n);
            }
        }
        if (now > game.end + 0.8) finishGame();
    }

    function updateGameHud() {
        if (!game) return;
        const pct = game.judgedDur > 0 ? Math.round(100 * game.weighted / game.judgedDur) : 0;
        $('game-score').textContent = game.judgedDur > 0 ? pct + '%' : '';
        $('game-combo').textContent = game.combo >= 2 ? 'combo ×' + game.combo : '';
        const now = audioCtx.currentTime;
        const prog = Math.max(0, Math.min(1, (now - game.t0) / (game.end - game.t0)));
        $('game-progress-fill').style.width = (prog * 100) + '%';
    }

    function finishGame() {
        const g = game;
        g.finished = true;
        const pct = Math.round(100 * g.weighted / g.totalDur);
        const stars = starsFor(pct);
        const prevBest = gameBest(g.song.id);
        if (pct > prevBest) localStorage.setItem('aetheremin-best-' + g.song.id, String(pct));
        teardownGame();

        const msgs = ['Keep practicing!', 'Nice start!', 'Great job!', 'Amazing!'];
        $('game-stars').textContent = starString(stars);
        $('game-final').textContent = pct + '%';
        $('game-message').textContent = msgs[stars];
        $('game-breakdown').textContent =
            `${g.counts.perfect} perfect · ${g.counts.great} great · ${g.counts.ok} ok · ` +
            `${g.counts.miss} miss · best combo ${g.maxCombo}`;
        $('game-newbest').classList.toggle('show', pct > prevBest && prevBest > 0);
        $('game-results').classList.add('open');
        if (stars >= 2) {
            const W = vizCanvas.width, H = vizCanvas.height;
            for (let i = 0; i < 6; i++) spawnParticles(W * (0.15 + 0.14 * i), H * 0.5, 20);
        }
    }

    // Stop a round (finished or quit) and restore normal playing.
    function teardownGame() {
        if (!game) return;
        const now = audioCtx.currentTime;
        if (game.guide) {
            const gp = game.guide.g.gain;
            gp.cancelScheduledValues(now);
            gp.setTargetAtTime(0, now, 0.02);
            try { game.guide.osc.stop(now + 0.15); } catch (_) {}
        }
        const hadChords = game.chords;
        if (hadChords) stopDroneSound(0.6);
        game = null;
        document.body.classList.remove('game-active');
        if ($('songs-btn')) $('songs-btn').classList.remove('active');
        if (hadChords && droneMode !== 'off') setDroneMode(droneMode);
        buildFreqGuides();
    }

    function quitGame() {
        teardownGame();
    }

    function drawGame(ctx, W, H) {
        const now = audioCtx.currentTime;
        const lineY = H * GAME_LINE;
        const pps = lineY / GAME_FALL_SEC;
        const laneW = W / (game.hi - game.lo);
        const barW = Math.max(14, Math.min(laneW * 0.72, 90));
        const light = document.body.classList.contains('light-mode');
        const c = THEME_COLORS[currentTheme];
        const current = game.notes.find(n => now >= n.t0 && now < n.t1);

        // Lanes + note-name labels
        ctx.textAlign = 'center';
        ctx.font = `bold ${kidsMode ? 18 : 13}px system-ui, sans-serif`;
        for (const m of game.lanes) {
            const col = PITCH_CLASS_COLORS[((m % 12) + 12) % 12];
            const x = gameXOf(m, W);
            ctx.fillStyle = `rgba(${col},${light ? 0.1 : 0.06})`;
            ctx.fillRect(x - barW / 2, 0, barW, H);
            ctx.fillStyle = `rgba(${col},0.9)`;
            ctx.fillText(NOTE_NAMES[((m % 12) + 12) % 12], x, H - 34);
        }

        // Full-height glow on the column you should be in right now
        if (current) {
            const col = PITCH_CLASS_COLORS[((current.midi % 12) + 12) % 12];
            const x = gameXOf(current.midi, W);
            const a = current.hitNow ? 0.38 : 0.2;
            const grad = ctx.createLinearGradient(x - barW, 0, x + barW, 0);
            grad.addColorStop(0, `rgba(${col},0)`);
            grad.addColorStop(0.5, `rgba(${col},${a})`);
            grad.addColorStop(1, `rgba(${col},0)`);
            ctx.fillStyle = grad;
            ctx.fillRect(x - barW, 0, barW * 2, H);
        }

        // Hit line
        ctx.save();
        ctx.strokeStyle = `rgba(${c.secondary.join(',')},0.8)`;
        ctx.lineWidth = 2;
        ctx.shadowColor = `rgba(${c.secondary.join(',')},0.8)`;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(0, lineY);
        ctx.lineTo(W, lineY);
        ctx.stroke();
        ctx.restore();

        // Falling note bars: bottom edge reaches the line at the note's start
        for (const n of game.notes) {
            const yBottom = lineY - (n.t0 - now) * pps;
            const yTop = lineY - (n.t1 - now) * pps;
            if (yBottom < 0) break;
            if (yTop > H) continue;
            const col = PITCH_CLASS_COLORS[((n.midi % 12) + 12) % 12];
            const x = gameXOf(n.midi, W) - barW / 2;
            const h = Math.max(4, yBottom - yTop - 3);
            let alpha = 0.85;
            if (n.judged) alpha = n.grade === 'miss' ? 0.15 : 0.3;
            ctx.save();
            ctx.fillStyle = `rgba(${col},${alpha})`;
            if (n.hitNow) {
                ctx.shadowColor = `rgba(${col},1)`;
                ctx.shadowBlur = 24;
            }
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(x, yTop + 1.5, barW, h, Math.min(10, barW / 3));
            else ctx.rect(x, yTop + 1.5, barW, h);
            ctx.fill();
            if (n.hitNow) {
                ctx.strokeStyle = 'rgba(255,255,255,0.9)';
                ctx.lineWidth = 2;
                ctx.stroke();
            }
            ctx.restore();
        }

        // Grade popups
        ctx.font = `bold ${kidsMode ? 26 : 18}px system-ui, sans-serif`;
        game.popups = game.popups.filter(p => now - p.t < 0.9);
        for (const p of game.popups) {
            const age = now - p.t;
            ctx.fillStyle = `rgba(${p.color},${1 - age / 0.9})`;
            ctx.fillText(p.text, p.x, lineY - 24 - age * 45);
        }

        // Lead-in countdown
        if (now < game.t0) {
            const secs = Math.ceil(game.t0 - now);
            ctx.font = `bold ${kidsMode ? 72 : 56}px system-ui, sans-serif`;
            ctx.fillStyle = light ? 'rgba(40,40,80,0.5)' : 'rgba(255,255,255,0.5)';
            ctx.fillText(secs <= 3 ? String(secs) : '', W / 2, H * 0.3);
        }
    }

    function renderSongList() {
        const list = $('game-song-list');
        list.innerHTML = '';
        for (const s of SONGS) {
            const best = gameBest(s.id);
            const btn = document.createElement('button');
            btn.className = 'game-song-btn';
            btn.dataset.song = s.id;
            btn.innerHTML = `<span class="game-song-icon">${s.icon}</span>` +
                `<span class="game-song-name">${s.title}</span>` +
                `<span class="game-song-best">${best ? starString(starsFor(best)) + ' ' + best + '%' : 'New'}</span>`;
            btn.addEventListener('click', () => startGame(s.id));
            list.appendChild(btn);
        }
    }

    function openGamePicker() {
        if (game) quitGame();
        $('game-results').classList.remove('open');
        renderSongList();
        $('game-picker').classList.add('open');
    }

    function hideGameOverlays() {
        $('game-picker').classList.remove('open');
        $('game-results').classList.remove('open');
    }

    function gameOverlayOpen() {
        return $('game-picker').classList.contains('open') || $('game-results').classList.contains('open');
    }

    function syncGameOptionUI() {
        document.querySelectorAll('#game-speed .seg-btn').forEach(b =>
            b.classList.toggle('active', b.dataset.speed === gameOpts.speed));
        document.querySelectorAll('.game-opt-toggle').forEach(b => {
            const on = gameOpts[b.dataset.opt];
            b.classList.toggle('active', on);
        });
    }

    function bindGameControls() {
        const songsBtn = kidsMode ? $('kids-songs-btn') : $('songs-btn');
        songsBtn.addEventListener('click', openGamePicker);
        $('game-quit').addEventListener('click', quitGame);
        $('game-picker-close').addEventListener('click', hideGameOverlays);
        $('game-again').addEventListener('click', () => startGame(gameLastSong));
        $('game-songs').addEventListener('click', openGamePicker);
        $('game-done').addEventListener('click', hideGameOverlays);
        document.querySelectorAll('.game-overlay').forEach(ov =>
            ov.addEventListener('click', e => { if (e.target === ov) hideGameOverlays(); }));
        document.querySelectorAll('#game-speed .seg-btn').forEach(b =>
            b.addEventListener('click', () => { gameOpts.speed = b.dataset.speed; syncGameOptionUI(); }));
        document.querySelectorAll('.game-opt-toggle').forEach(b =>
            b.addEventListener('click', () => { gameOpts[b.dataset.opt] = !gameOpts[b.dataset.opt]; syncGameOptionUI(); }));
        syncGameOptionUI();
    }

    // =======================================================
    // CONTROLS BINDING
    // =======================================================

    function updateGravity() {
        snapStrength = Number($('gravity').value) / 100;
        const free = currentScale === 'free';
        $('gravity').disabled = free;
        $('gravity-val').textContent = free ? 'Free' : $('gravity').value + '%';
    }

    function enableSynth(on) {
        $('lab-enabled').checked = on;
        showSoundSource();
        $('lab-toggle').classList.toggle('enabled', on);
        if (on && !synthWaves.includes(currentWaveform)) selectWaveform('sine');
    }

    function bindLab() {
        const lab = $('lab');
        $('light-mode-btn').addEventListener('click', () => graphs.forEach(draw => draw()));
        const tabs = lab.querySelectorAll('[data-panel]');
        for (const tab of tabs) {
            tab.onclick = () => {
                for (const other of tabs) {
                    other.setAttribute('aria-pressed', String(tab === other));
                    $(other.dataset.panel).hidden = tab !== other;
                }
                lab.scrollTop = 0;
            };
        }
        $('lab-enabled').onchange = e => enableSynth(e.target.checked);
        const fields = new Map();
        const graphs = [];
        function refresh() {
            for (const [key, field] of fields) {
                field.input.value = key === 'waveA' ? currentWaveform : patch[key];
                if (field.output) field.output.value = patch[key] + field.unit;
            }
            for (const draw of graphs) draw();
            for (const v of voices.values()) {
                v.synth?.update();
                if (expression.enabled) updateExpression(v);
            }
        }
        function change(key, value) {
            enableSynth(true);
            if (key === 'waveA') {
                if (patch.mix === 100) patch.mix = 0;
                selectWaveform(value);
            } else patch[key] = value;
            refresh();
        }
        function field(parent, key, title, range, unit = '') {
            const label = document.createElement('label');
            const span = document.createElement('span');
            span.textContent = title;
            const numeric = typeof range[0] === 'number';
            const input = document.createElement(numeric ? 'input' : 'select');
            input.id = 'lab-' + key;
            label.append(span, input);
            let output;
            if (numeric) {
                const [min, max, step = 1] = range;
                Object.assign(input, { type: 'range', min, max, step });
                output = document.createElement('output');
                label.append(output);
            } else {
                for (const option of range) input.add(new Option(option[0].toUpperCase() + option.slice(1), option));
            }
            input.oninput = () => change(key, numeric ? Number(input.value) : input.value);
            $(parent).append(label);
            fields.set(key, { input, output, unit, range });
        }
        for (const side of ['A', 'B']) {
            const id = 'osc-' + side.toLowerCase();
            field(id, 'wave' + side, 'Wave ' + side, synthWaves);
            field(id, 'tune' + side, 'Tune', [-24, 24], ' st');
            field(id, 'fine' + side, 'Fine', [-50, 50], ' ct');
        }
        field('osc-a', 'mix', 'A → B', [0, 100], '%');
        field('filter-controls', 'cutoff', 'Cutoff', [80, 18000, 10], ' Hz');
        field('filter-controls', 'resonance', 'Peak', [0, 12, 0.5], ' dB');
        field('filter-controls', 'sweep', 'Envelope', [-48, 48], ' st');
        field('mod-controls', 'target', 'Target', ['filter', 'pitch', 'volume']);
        field('mod-controls', 'rate', 'Rate', [0.1, 20, 0.1], ' Hz');
        field('mod-controls', 'depth', 'Depth', [0, 100], '%');

        // Each graph has its own normalized coordinate system.
        function plot(canvas, points, handles = false) {
            const ctx = canvas.getContext('2d');
            const { width, height } = canvas;
            ctx.clearRect(0, 0, width, height);
            ctx.strokeStyle = getComputedStyle(canvas).getPropertyValue('--border-color');
            ctx.lineWidth = 2;
            ctx.beginPath();
            for (let i = 1; i < 8; i++) {
                ctx.moveTo(i * width / 8, 0);
                ctx.lineTo(i * width / 8, height);
            }
            ctx.moveTo(0, height / 2);
            ctx.lineTo(width, height / 2);
            ctx.stroke();
            ctx.strokeStyle = ctx.fillStyle = getComputedStyle(canvas).getPropertyValue('--accent2');
            ctx.lineWidth = 4;
            ctx.beginPath();
            for (const [x, y] of points) ctx.lineTo(x * width, y * height);
            ctx.stroke();
            if (handles) {
                for (const [x, y] of points.slice(1)) {
                    ctx.beginPath();
                    ctx.arc(x * width, y * height, 10, 0, Math.PI * 2);
                    ctx.fill();
                }
            }
        }
        function drag(canvas, handle) {
            let active = null;
            function move(e, first) {
                const rect = canvas.getBoundingClientRect();
                const clamp = n => Math.max(0, Math.min(1, n));
                handle(clamp((e.clientX - rect.left) / rect.width),
                    clamp((e.clientY - rect.top) / rect.height), first);
            }
            canvas.onpointerdown = e => {
                if (active !== null) return;
                active = e.pointerId;
                canvas.setPointerCapture(active);
                move(e, true);
            };
            canvas.onpointermove = e => { if (active === e.pointerId) move(e, false); };
            canvas.onlostpointercapture = () => { active = null; };
        }
        function envelope(id, keys) {
            const canvas = document.createElement('canvas');
            canvas.width = 520;
            canvas.height = 280;
            canvas.title = 'Drag the points to shape the next note';
            $(id).append(canvas);
            const [a, d, s, r] = keys;
            field(id, a, 'Attack', [5, 3000, 5], ' ms');
            field(id, d, 'Decay', [5, 3000, 5], ' ms');
            field(id, s, 'Sustain', [0, 100], '%');
            field(id, r, 'Release', [5, 5000, 5], ' ms');
            let points, selected;
            graphs.push(() => {
                const level = 0.94 - 0.88 * patch[s] / 100;
                const peak = 0.05 + 0.25 * patch[a] / 3000;
                points = [[0, 0.94], [peak, 0.06], [peak + 0.05 + 0.25 * patch[d] / 3000, level],
                    [0.68, level], [0.73 + 0.24 * patch[r] / 5000, 0.94]];
                plot(canvas, points, true);
            });
            drag(canvas, (x, y, first) => {
                if (first) {
                    const distance = i => Math.hypot(x - points[i][0], y - points[i][1]);
                    selected = [1, 2, 3, 4].reduce((i, j) => distance(i) < distance(j) ? i : j);
                }
                const ms = (t, max) => Math.max(5, Math.min(max, Math.round(t * max / 5) * 5));
                if (selected === 1) change(a, ms((x - 0.05) / 0.25, 3000));
                if (selected === 2) change(d, ms((x - points[1][0] - 0.05) / 0.25, 3000));
                if (selected === 2 || selected === 3) change(s, Math.max(0, Math.min(100, Math.round((0.94 - y) * 100 / 0.88))));
                if (selected === 4) change(r, ms((x - 0.73) / 0.24, 5000));
            });
        }
        envelope('amp-envelope', ['attack', 'decay', 'sustain', 'release']);
        envelope('filter-envelope', ['fAttack', 'fDecay', 'fSustain', 'fRelease']);
        const editor = $('wave-editor');
        renderWaveEditor = () => {
            const data = editorCycle();
            $('wave-source').textContent = synthWaves.includes(currentWaveform)
                ? 'Oscillator A · ' + currentWaveform
                : 'Sample active · sine template';
            plot(editor, data.map((v, i) => [i / (data.length - 1), 0.5 - v * 0.48]));
        };
        renderWaveEditor();
        $('light-mode-btn').addEventListener('click', renderWaveEditor);
        let last;
        drag(editor, (x, y, first) => {
            if (first) cycle = editorCycle();
            const index = Math.round(x * (cycle.length - 1));
            const value = 1 - 2 * y;
            if (!first && index !== last) {
                const start = cycle[last];
                for (let i = last; i !== index; i += Math.sign(index - last)) {
                    cycle[i] = start + (value - start) * (i - last) / (index - last);
                }
            }
            cycle[index] = value;
            last = index;
            compileCycle();
            change('waveA', 'drawn');
        });
        $('wave-use').onclick = () => change('waveA', 'drawn');
        $('wave-reset').onclick = () => {
            cycle = defaultCycle();
            compileCycle();
            change('waveA', 'drawn');
        };

        function startSound(wave, settings) {
            patch = { ...synthDefaults, ...settings };
            enableSynth(true);
            selectWaveform(wave);
            refresh();
        }
        const picker = $('sound-select');
        const starters = {
            pluck: () => startSound('triangle', {
                mix: 30, waveB: 'sine', tuneB: 19, attack: 5, decay: 490, sustain: 5,
                release: 420, cutoff: 950, sweep: 36, fDecay: 260
            }),
            pad: () => startSound('sawtooth', {
                mix: 48, waveB: 'sawtooth', fineB: -11, attack: 950, decay: 820, sustain: 75,
                release: 1950, cutoff: 580, sweep: 24, fAttack: 1600, fDecay: 2100,
                fRelease: 1600, depth: 18, rate: 0.3
            })
        };
        function playStarter(id) {
            starters[id]();
            picker.value = id;
        }
        for (const id of Object.keys(starters)) $('lab-' + id).onclick = () => playStarter(id);
        $('lab-reset').onclick = () => startSound('sine', {});
        function vary(amount) {
            const pick = list => list[Math.floor(Math.random() * list.length)];
            const wave = amount === 1 ? pick(synthWaves) : currentWaveform;
            for (const [key, { input, range }] of fields) {
                if (input.type !== 'range') {
                    if (key !== 'waveA' && Math.random() < amount) patch[key] = pick(range);
                    continue;
                }
                const [min, max] = range;
                const raw = amount === 1 ? min + Math.random() * (max - min)
                    : patch[key] + amount * (Math.random() * 2 - 1) * (max - min);
                input.value = raw;
                patch[key] = Number(input.value);
            }
            if (amount === 1) {
                patch.tuneA = 0;
                patch.tuneB = pick([-12, 0, 7, 12, 19]);
                patch.attack = Math.max(5, Math.round(patch.attack / 20) * 5);
                patch.depth = Math.round(patch.depth / 3);
            }
            change('waveA', synthWaves.includes(wave) ? wave : 'sine');
        }
        $('lab-random').onclick = () => vary(1);
        $('lab-mutate').onclick = () => vary(0.05);

        const storageKey = 'aetheremin-patches-v1';
        const list = $('patch-list');
        const status = $('patch-status');
        const controls = ['scale-select', 'key-select', 'gravity', 'delay-mix', 'delay-time',
            'delay-feedback', 'reverb-mix', 'reverb-decay', 'vibrato-depth', 'vibrato-rate',
            'distortion-amount', 'chorus-mix', 'portamento'];
        function readSounds() {
            return new Map(JSON.parse(localStorage.getItem(storageKey) || '[]'));
        }
        function populate(sounds) {
            const saved = $('sound-saved');
            const selected = picker.value;
            list.replaceChildren();
            saved.replaceChildren();
            saved.hidden = !sounds.size;
            for (const name of sounds.keys()) {
                list.add(new Option(name, name));
                saved.append(new Option(name, 'saved:' + name));
            }
            picker.value = selected;
            if (!picker.value) showSoundSource();
            list.disabled = $('patch-load').disabled = $('patch-delete').disabled = !sounds.size;
        }
        function withSounds(action) {
            try {
                action(readSounds());
            } catch {
                status.textContent = 'Could not access saved sounds. Check browser storage.';
            }
        }
        withSounds(populate);
        $('patch-save').onclick = () => withSounds(sounds => {
            const name = $('patch-name').value.trim();
            if (!name) { status.textContent = 'Give your sound a name.'; return; }
            if (!synthWaves.includes(currentWaveform)) {
                status.textContent = 'Choose a synth wave in Tone first.';
                return;
            }
            if (sounds.has(name) && !confirm('Replace “' + name + '”?')) return;
            sounds.set(name, {
                wave: currentWaveform, enabled: $('lab-enabled').checked, patch, cycle,
                controls: Object.fromEntries(controls.map(id => [id, $(id).value]))
            });
            localStorage.setItem(storageKey, JSON.stringify([...sounds]));
            populate(sounds);
            list.value = name;
            picker.value = 'saved:' + name;
            status.textContent = 'Saved ' + name;
        });
        function loadSound(sounds, name) {
            const sound = sounds.get(name);
            if (!sound) { populate(sounds); return; }
            cycle = sound.cycle;
            compileCycle();
            startSound(sound.wave, sound.patch);
            enableSynth(sound.enabled);
            for (const id of controls) {
                $(id).value = sound.controls[id];
                $(id).dispatchEvent(new Event($(id).matches('select') ? 'change' : 'input'));
            }
            list.value = name;
            $('patch-name').value = name;
            picker.value = 'saved:' + name;
            status.textContent = 'Loaded ' + name;
        }
        $('patch-load').onclick = () => withSounds(sounds => loadSound(sounds, list.value));
        picker.onchange = () => {
            const id = picker.value;
            if (id.startsWith('saved:')) withSounds(sounds => loadSound(sounds, id.slice(6)));
            else if (id === 'current') {
                selectWaveform(lastSynthWave);
                enableSynth(true);
            }
            else if (id === 'wave' || id === 'drawn') {
                enableSynth(false);
                if (id === 'drawn') selectWaveform('drawn');
                else if (currentWaveform === 'drawn') selectWaveform('sine');
            } else playStarter(id);
        };
        for (const id of controls) {
            $(id).addEventListener('input', () => {
                if (picker.value.startsWith('saved:')) showSoundSource();
            });
        }
        $('patch-delete').onclick = () => withSounds(sounds => {
            if (!confirm('Delete “' + list.value + '”?')) return;
            sounds.delete(list.value);
            localStorage.setItem(storageKey, JSON.stringify([...sounds]));
            populate(sounds);
            status.textContent = 'Sound deleted.';
        });
        compileCycle();
        refresh();
    }

    function bindControls() {
        const pa = $('play-area');
        pa.style.touchAction = 'none';
        pa.addEventListener('pointerdown', onPointerDown);
        pa.addEventListener('pointermove', onPointerMove);
        pa.addEventListener('pointerup', onPointerUp);
        pa.addEventListener('pointercancel', onPointerUp);
        pa.addEventListener('pointerleave', onPointerUp);
        pa.addEventListener('contextmenu', e => e.preventDefault());

        // Waveform buttons (standard + animal)
        document.querySelectorAll('#waveform-buttons .wave-btn, #animal-buttons .wave-btn').forEach(btn => {
            btn.addEventListener('click', () => selectWaveform(btn.dataset.wave));
        });

        // Octave range
        $('octave-low').addEventListener('input', e => {
            octaveLow = parseInt(e.target.value);
            if (octaveLow >= octaveHigh) { octaveHigh = octaveLow + 1; $('octave-high').value = octaveHigh; }
            $('octave-label').textContent = octaveLow + ' - ' + octaveHigh;
            buildFreqGuides();
        });
        $('octave-high').addEventListener('input', e => {
            octaveHigh = parseInt(e.target.value);
            if (octaveHigh <= octaveLow) { octaveLow = octaveHigh - 1; $('octave-low').value = octaveLow; }
            $('octave-label').textContent = octaveLow + ' - ' + octaveHigh;
            buildFreqGuides();
        });

        // Scale & key
        $('scale-select').addEventListener('change', e => { currentScale = e.target.value; buildFreqGuides(); updateGravity(); });
        $('key-select').addEventListener('change', e => {
            currentKey = parseInt(e.target.value);
            buildFreqGuides();
            onKeyOrScaleChangeForDrone();
        });

        $('gravity').addEventListener('input', updateGravity);
        updateGravity();

        // Grid toggle
        $('grid-toggle').addEventListener('click', () => {
            showGrid = !showGrid;
            $('grid-toggle').textContent = showGrid ? 'On' : 'Off';
            $('grid-toggle').classList.toggle('active', showGrid);
            buildFreqGuides();
        });

        // Effects
        $('delay-mix').addEventListener('input', e => {
            delayGain.gain.setValueAtTime(e.target.value / 100, audioCtx.currentTime);
            $('delay-val').textContent = e.target.value + '%';
        });
        $('delay-time').addEventListener('input', e => {
            delayNode.delayTime.setValueAtTime(e.target.value / 1000, audioCtx.currentTime);
            $('delay-time-val').textContent = e.target.value + 'ms';
        });
        $('delay-feedback').addEventListener('input', e => {
            delayFeedback.gain.setValueAtTime(e.target.value / 100, audioCtx.currentTime);
            $('delay-fb-val').textContent = e.target.value + '%';
        });
        $('reverb-mix').addEventListener('input', e => {
            const v = e.target.value / 100;
            reverbGain.gain.setValueAtTime(v, audioCtx.currentTime);
            dryGain.gain.setValueAtTime(1 - v * 0.5, audioCtx.currentTime);
            $('reverb-val').textContent = e.target.value + '%';
        });
        $('reverb-decay').addEventListener('input', e => {
            convolverNode.buffer = createReverbIR(parseFloat(e.target.value));
            $('reverb-decay-val').textContent = e.target.value + 's';
        });
        $('vibrato-depth').addEventListener('input', e => { $('vibrato-val').textContent = e.target.value + '%'; });
        $('vibrato-rate').addEventListener('input', e => {
            const r = parseFloat(e.target.value);
            for (const v of voices.values()) v.vibOsc.frequency.setValueAtTime(r, audioCtx.currentTime);
            $('vibrato-rate-val').textContent = e.target.value + ' Hz';
        });
        $('distortion-amount').addEventListener('input', e => {
            updateDistortionCurve(parseFloat(e.target.value));
            $('distortion-val').textContent = e.target.value + '%';
        });
        $('chorus-mix').addEventListener('input', e => {
            const v = e.target.value / 100;
            chorusMixGain.gain.setValueAtTime(v, audioCtx.currentTime);
            chorusDryGain.gain.setValueAtTime(1 - v * 0.3, audioCtx.currentTime);
            $('chorus-val').textContent = e.target.value + '%';
        });
        $('portamento').addEventListener('input', e => {
            portamentoTime = parseFloat(e.target.value);
            $('portamento-val').textContent = e.target.value + 'ms';
        });
        $('particle-amount').addEventListener('input', e => {
            particleAmount = parseInt(e.target.value);
            $('particle-val').textContent = e.target.value;
        });
        $('theme-select').addEventListener('change', e => setTheme(e.target.value));
        $('light-mode-btn').addEventListener('click', () => {
            setLightMode(!document.body.classList.contains('light-mode'));
        });

        // Toggle controls
        bindDock();

        // Presets
        $('preset-buttons').addEventListener('click', e => {
            const btn = e.target.closest('.preset-btn');
            if (btn) applyPreset(btn.dataset.preset);
        });

        // Record/Export
        $('record-btn').addEventListener('click', toggleRecording);
        $('play-btn').addEventListener('click', playRecording);
        $('download-btn').addEventListener('click', downloadRecording);

        // Metronome
        const metroDots = $('metro-beats');
        for (let i = 0; i < METRO_BEATS_PER_MEASURE; i++) {
            const d = document.createElement('div');
            d.className = 'metro-beat-dot';
            metroDots.appendChild(d);
        }
        $('metro-btn').addEventListener('click', toggleMetronome);
        $('metro-bpm').addEventListener('input', e => setMetronomeBpm(parseInt(e.target.value)));
        $('metro-minus').addEventListener('click', () => setMetronomeBpm(metronomeBpm - 1));
        $('metro-plus').addEventListener('click', () => setMetronomeBpm(metronomeBpm + 1));

        // Loop station
        $('loop-rec-btn').addEventListener('click', startLoopRecording);
        $('loop-play-btn').addEventListener('click', startLoopPlayback);
        $('loop-stop-btn').addEventListener('click', () => { stopLoopRecording(); stopLoopPlayback(); });
        $('loop-clear-btn').addEventListener('click', clearLoopTracks);

        // Mic sample — click/tap to start, click/tap again to stop
        const micBtn = $('mic-sample-btn');
        micBtn.addEventListener('click', () => {
            if (micRecording) stopMicSample();
            else startMicSample();
        });
        $('mic-preview-btn').addEventListener('click', playMicPreview);

        // Backing drone / pad
        document.querySelectorAll('#drone-mode-buttons .seg-btn').forEach(b =>
            b.addEventListener('click', () => setDroneMode(b.dataset.mode)));
        $('drone-volume').addEventListener('input', e => {
            droneOut.gain.setTargetAtTime(e.target.value / 100, audioCtx.currentTime, 0.05);
            $('drone-vol-val').textContent = e.target.value + '%';
        });

        // Play Along
        bindGameControls();

        // Air mode
        bindAirControls();

        // Resize
        window.addEventListener('resize', resizeCanvases);
    }

    // =======================================================
    // KIDS MODE CONTROLS
    // =======================================================

    function bindKidsControls() {
        document.body.classList.add('kids-mode');

        // Play area — same pointer handling as normal mode
        const pa = $('play-area');
        pa.style.touchAction = 'none';
        pa.addEventListener('pointerdown', onPointerDown);
        pa.addEventListener('pointermove', onPointerMove);
        pa.addEventListener('pointerup', onPointerUp);
        pa.addEventListener('pointercancel', onPointerUp);
        pa.addEventListener('pointerleave', onPointerUp);
        pa.addEventListener('contextmenu', e => e.preventDefault());

        // Animal sound buttons
        document.querySelectorAll('.kids-sound-btn').forEach(btn => {
            btn.addEventListener('click', () => selectWaveform(btn.dataset.wave));
        });

        // Preset buttons
        document.querySelectorAll('.kids-preset-btn').forEach(btn => {
            btn.addEventListener('click', () => applyPreset(btn.dataset.preset));
        });

        // Mic sample button
        $('kids-mic-btn').addEventListener('click', () => {
            if (micRecording) stopMicSample();
            else startMicSample();
        });

        // Effect sliders
        $('kids-echo').addEventListener('input', e => {
            const v = e.target.value / 100;
            delayGain.gain.setValueAtTime(v, audioCtx.currentTime);
            $('delay-mix').value = e.target.value;
            $('delay-val').textContent = e.target.value + '%';
        });
        $('kids-space').addEventListener('input', e => {
            const v = e.target.value / 100;
            reverbGain.gain.setValueAtTime(v, audioCtx.currentTime);
            dryGain.gain.setValueAtTime(1 - v * 0.5, audioCtx.currentTime);
            $('reverb-mix').value = e.target.value;
            $('reverb-val').textContent = e.target.value + '%';
        });
        $('kids-wobble').addEventListener('input', e => {
            $('vibrato-depth').value = e.target.value;
            $('vibrato-val').textContent = e.target.value + '%';
        });
        $('kids-shimmer').addEventListener('input', e => {
            const v = e.target.value / 100;
            chorusMixGain.gain.setValueAtTime(v, audioCtx.currentTime);
            chorusDryGain.gain.setValueAtTime(1 - v * 0.3, audioCtx.currentTime);
            $('chorus-mix').value = e.target.value;
            $('chorus-val').textContent = e.target.value + '%';
        });

        // Theme picker
        document.querySelectorAll('.kids-theme-btn').forEach(btn => {
            btn.addEventListener('click', () => setKidsTheme(btn.dataset.ktheme));
        });

        // Backing music + Play Along
        $('kids-music-btn').addEventListener('click', () => setDroneMode(droneMode === 'off' ? 'pad' : 'off'));
        bindGameControls();

        // Air mode
        bindAirControls();

        // Boost particles and start on cat
        particleAmount = 90;
        selectWaveform('cat');

        window.addEventListener('resize', resizeCanvases);
    }

    function setKidsTheme(ktheme) {
        currentKidsTheme = ktheme;
        currentTheme = ktheme;
        [...document.body.classList].filter(c => c.startsWith('kids-theme-')).forEach(c => document.body.classList.remove(c));
        document.body.classList.add('kids-theme-' + ktheme);
        document.querySelectorAll('.kids-theme-btn').forEach(b =>
            b.classList.toggle('active', b.dataset.ktheme === ktheme)
        );
        // For non-rainbow themes, push colors into CSS vars immediately
        if (ktheme !== 'rainbow') {
            const c = THEME_COLORS[ktheme];
            const root = document.documentElement;
            root.style.setProperty('--theme-primary', `rgb(${c.primary.join(',')})`);
            root.style.setProperty('--theme-secondary', `rgb(${c.secondary.join(',')})`);
            root.style.setProperty('--theme-glow', `rgba(${c.primary.join(',')},0.45)`);
            root.style.setProperty('--theme-particle', `rgb(${c.primary.join(',')})`);
        }
    }

    // =======================================================
    // THEME & PRESETS
    // =======================================================

    function setTheme(theme) {
        currentTheme = theme;
        [...document.body.classList].filter(c => c.startsWith('theme-')).forEach(c => document.body.classList.remove(c));
        document.body.classList.add('theme-' + theme);
        $('theme-select').value = theme;
    }

    function setLightMode(enabled) {
        if (enabled) {
            document.body.classList.add('light-mode');
            $('light-mode-btn').textContent = '\u263D'; // moon
            $('light-mode-btn').title = 'Switch to Dark Mode';
        } else {
            document.body.classList.remove('light-mode');
            $('light-mode-btn').textContent = '\u2600'; // sun
            $('light-mode-btn').title = 'Switch to Light Mode';
        }
        localStorage.setItem('aetheremin-light-mode', enabled ? '1' : '0');
    }

    function applyPreset(name) {
        const p = PRESETS[name];
        if (!p) return;

        selectWaveform(p.waveform);

        $('delay-mix').value = p.delayMix;
        delayGain.gain.setValueAtTime(p.delayMix / 100, audioCtx.currentTime);
        $('delay-val').textContent = p.delayMix + '%';

        $('reverb-mix').value = p.reverbMix;
        reverbGain.gain.setValueAtTime(p.reverbMix / 100, audioCtx.currentTime);
        dryGain.gain.setValueAtTime(1 - (p.reverbMix / 100) * 0.5, audioCtx.currentTime);
        $('reverb-val').textContent = p.reverbMix + '%';

        $('vibrato-depth').value = p.vibratoDepth;
        $('vibrato-val').textContent = p.vibratoDepth + '%';
        $('vibrato-rate').value = p.vibratoRate;
        for (const v of voices.values()) v.vibOsc.frequency.setValueAtTime(p.vibratoRate, audioCtx.currentTime);
        $('vibrato-rate-val').textContent = p.vibratoRate + ' Hz';

        $('distortion-amount').value = p.distortion;
        updateDistortionCurve(p.distortion);
        $('distortion-val').textContent = p.distortion + '%';

        $('chorus-mix').value = p.chorusMix;
        chorusMixGain.gain.setValueAtTime(p.chorusMix / 100, audioCtx.currentTime);
        chorusDryGain.gain.setValueAtTime(1 - (p.chorusMix / 100) * 0.3, audioCtx.currentTime);
        $('chorus-val').textContent = p.chorusMix + '%';

        $('portamento').value = p.portamento;
        portamentoTime = p.portamento;
        $('portamento-val').textContent = p.portamento + 'ms';

        $('scale-select').value = p.scale;
        currentScale = p.scale;
        if (!kidsMode) enableSynth(false);
        $('gravity').value = p.snap ?? 100;
        updateGravity();
        buildFreqGuides();

        if (!kidsMode) setTheme(p.theme);
        if (kidsMode) {
            $('kids-echo').value = p.delayMix;
            $('kids-space').value = p.reverbMix;
            $('kids-wobble').value = p.vibratoDepth;
            $('kids-shimmer').value = p.chorusMix;
        }
    }

    // =======================================================
    // KEYBOARD SHORTCUTS
    // =======================================================

    function bindKeyboard() {
        document.addEventListener('keydown', e => {
            if (e.key === 'Escape') pauseStudio();
            if (e.target.closest('input, select')) return;
            // 1-4: standard waveforms
            if (e.key >= '1' && e.key <= '4') {
                selectWaveform(['sine','triangle','sawtooth','square'][e.key - 1]);
            }
            // 5-8: animal waveforms
            if (e.key >= '5' && e.key <= '8') {
                selectWaveform(ANIMAL_WAVES[e.key - 5]);
            }
            // 9: mic sample
            if (e.key === '9' && micSampleBuffer) selectWaveform('sample');
            // Space: toggle controls
            if (e.key === ' ' && !e.target.closest('button')) {
                e.preventDefault();
                $('toggle-controls').click();
            }
            // R: record
            if (e.key === 'r' || e.key === 'R') toggleRecording();
            // L: loop
            if (e.key === 'l' || e.key === 'L') startLoopRecording();
            // T: metronome
            if (e.key === 't' || e.key === 'T') toggleMetronome();
            // M: mic sample
            if (e.key === 'm' || e.key === 'M') { if (micRecording) stopMicSample(); else startMicSample(); }
            // A: air mode
            if (e.key === 'a' || e.key === 'A') toggleAirMode();
            // D: cycle backing (off / drone / pad)
            if (e.key === 'd' || e.key === 'D') cycleDroneMode();
            // G: Play Along — open song picker, or quit the current round
            if (e.key === 'g' || e.key === 'G') {
                if (game) quitGame();
                else if (gameOverlayOpen()) hideGameOverlays();
                else openGamePicker();
            }
            // Esc: quit round / close Play Along dialogs
            if (e.key === 'Escape') {
                if (game) quitGame();
                hideGameOverlays();
            }
        });
    }

    // =======================================================
    // CANVAS RESIZE
    // =======================================================

    function resizeCanvases() {
        const pa = $('play-area');
        vizCanvas.width = particleCanvas.width = pa.clientWidth;
        vizCanvas.height = particleCanvas.height = pa.clientHeight;
    }

    // =======================================================
    // INIT
    // =======================================================

    function init() {
        if ($('build-info').textContent === '__BUILD_INFO__') $('build-info').textContent = 'dev';
        vizCanvas = $('viz-canvas');
        vizCtx = vizCanvas.getContext('2d');
        particleCanvas = $('particle-canvas');
        particleCtx = particleCanvas.getContext('2d');
        resizeCanvases();

        $('start-btn').addEventListener('click', () => {
            initAudio();
            $('start-screen').classList.add('hidden');
            buildFreqGuides();
            bindControls();
            bindLab();
            bindExpression();
            bindStudio();
            new ResizeObserver(resizeCanvases).observe($('play-area'));
            bindKeyboard();
            setTheme('cosmic');
            setLightMode(localStorage.getItem('aetheremin-light-mode') === '1');
            animate();
        });

        $('kids-start-btn').addEventListener('click', () => {
            kidsMode = true;
            initAudio();
            $('start-screen').classList.add('hidden');
            buildFreqGuides();
            bindKidsControls();
            setKidsTheme('rainbow');
            animate();
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
