// Schola Cantorum — UI wiring, vespers scheduler, recorder.

import { Engine, NOTE_NAMES } from './audio.js?v=96c9596';
import { Scene, hourFromClock } from './scene.js?v=96c9596';
import { makePlaceholders, PHRASE_SPEC } from './placeholders.js?v=96c9596';

console.log('[schola] build v18');

const $ = (sel) => document.querySelector(sel);
const engine = new Engine();
let scene = null;
let padLoop = new Set();   // pad ids in latch/loop mode
let vespers = null;        // scheduler state
let clockTimer = null;
let recording = false;

const PAD_KEYS = ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']'];

// ------------------------------------------------------------------- helpers

function toast(msg, ms = 3200) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), ms);
}

// ---------------------------------------------------------------------- pads

function buildPads() {
  const holder = $('#pads');
  holder.innerHTML = '';
  const entries = engine.phrasesForChoir();
  // keep the canonical order when ids match the spec
  const specIdx = (id) => PHRASE_SPEC.findIndex((s) => s.id === baseId(id).replace(/_en$/, ''));
  entries.sort((a, b) => {
    const ia = specIdx(a.id);
    const ib = specIdx(b.id);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  entries.forEach((p, i) => {
    const id = p.id;
    const pad = document.createElement('button');
    pad.className = 'pad';
    pad.dataset.id = p.id;
    const initial = (p.label || p.id)[0].toUpperCase();
    const rest = (p.label || p.id).slice(1);
    pad.innerHTML = `
      <span class="dropcap">${initial}</span><span class="pad-label">${rest}</span>
      <span class="pad-lyrics">${p.lyrics || p.latin || ''}</span>
      <span class="pad-key">${PAD_KEYS[i] ?? ''}</span>`;
    pad.setAttribute('aria-label', p.label || p.id);
    pad.addEventListener('click', () => togglePhrase(id));

    const loop = document.createElement('button');
    loop.className = 'pad-loop';
    loop.textContent = '⟳';
    loop.title = 'Sing without ceasing';
    loop.setAttribute('aria-label', `Loop ${p.label || p.id}`);
    loop.setAttribute('aria-pressed', padLoop.has(id));
    loop.addEventListener('click', () => {
      togglePadLoop(id);
      loop.setAttribute('aria-pressed', padLoop.has(id));
    });

    const slot = document.createElement('div');
    slot.className = 'pad-slot';
    slot.append(pad, loop);
    holder.appendChild(slot);
  });

  $('#bank-note').textContent = engine.placeholder
    ? 'Stand-in voices — run `uv run generate/generate.py` to give the schola real ones.'
    : '';
}

function padEl(id) { return document.querySelector(`.pad[data-id="${id}"]`); }

// --------------------------------------------------- antiphonal call/answer
let antiphonal = false;
const chains = new Map(); // baseId -> { remaining } answers still owed
const baseId = (id) => id.replace(/_[sj]$/, '');
// Monks sing on the left. The selected treble choir answers on the right.
const trebleSuffix = () => engine.choir === 'junior' ? '_j' : '_s';
const counterpartId = (id) => id === baseId(id) ? id + trebleSuffix() : baseId(id);
const sideFor = (id) => antiphonal ? (id === baseId(id) ? -1 : 1) : 0;
const panFor = (id) => 0.4 * sideFor(id);
const padForBase = (base) => padEl(base) || padEl(base + trebleSuffix());

function togglePhrase(id, repeat = false, performance = null) {
  if (engine.isPhrasePlaying(id)) {
    engine.stopPhrase(id);
    stopVerba(id);
    chains.delete(baseId(id));
    padEl(id)?.classList.remove('singing');
  } else {
    const entry = engine.playPhrase(id, { repeat, pan: panFor(id), entry: performance?.get(id) });
    if (entry) startVerba(id, entry);
    padEl(id)?.classList.add('singing');
    if (antiphonal && engine.bank.phrases.has(counterpartId(id))) {
      chains.set(baseId(id), {
        remaining: padLoop.has(id) ? Infinity : 1,
        answer: performance?.get(counterpartId(id)),
      });
    }
  }
}

function answerPhrase(endedId) {
  const base = baseId(endedId);
  const c = chains.get(base);
  if (!c || c.remaining <= 0) { chains.delete(base); return; }
  const next = counterpartId(endedId);
  if (!engine.bank.phrases.has(next)) { chains.delete(base); return; }
  c.remaining--;
  setTimeout(() => { // a breath between call and answer
    if (!antiphonal || chains.get(base) !== c || engine.isPhrasePlaying(next)) return;
    const entry = engine.playPhrase(next, {
      pan: panFor(next), repeat: c.remaining === Infinity, entry: c.answer,
    });
    c.answer = undefined;
    if (!entry) return;
    startVerba(next, entry);
    // the visible pad glows red when its own choir sings, gold when the far choir answers
    const pad = padForBase(base);
    if (pad) pad.classList.add(pad.dataset.id === next ? 'singing' : 'answering');
  }, 800);
}

// --- spectral words, synced to each phrase's (tuning-adjusted) duration ---
const verba = new Map(); // id -> { handle, timer }

function startVerba(id, entry) {
  stopVerba(id);
  const { delay, duration } = engine.activePhrases.get(id);
  const rec = {};
  const sing = () => { rec.handle = scene.singWords(entry.lyrics || entry.latin, duration, sideFor(id)); };
  if (delay) rec.timer = setTimeout(sing, delay * 1000);
  else sing();
  verba.set(id, rec);
}

function stopVerba(id) {
  const rec = verba.get(id);
  if (!rec) return;
  clearTimeout(rec.timer);
  if (rec.handle) scene.cancelWords(rec.handle);
  verba.delete(id);
}

function togglePadLoop(id) {
  if (padLoop.has(id)) {
    padLoop.delete(id);
    // if currently looping, let it finish this pass
    const c = chains.get(baseId(id));
    if (c) c.remaining = 0; // let the current exchange finish, then rest
  } else {
    padLoop.add(id);
    // latching mid-antiphony makes the exchange perpetual
    if (antiphonal && (engine.isPhrasePlaying(id) || engine.isPhrasePlaying(counterpartId(id)))) {
      chains.set(baseId(id), { remaining: Infinity });
    }
  }
}

engine.onphraseend = (id) => {
  padEl(id)?.classList.remove('singing');
  padForBase(baseId(id))?.classList.remove('answering');
  stopVerba(id);
  if (antiphonal) answerPhrase(id);
  else if (padLoop.has(id) && padEl(id)) togglePhrase(id, true);
};

function buildAntiphonal() {
  $('#antiphonal').addEventListener('click', () => {
    if (!antiphonal && !engine.phrasesForChoir().some(p => engine.bank.phrases.has(counterpartId(p.id)))) {
      toast('Antiphony needs both choirs — generate the other bank first.');
      return;
    }
    antiphonal = !antiphonal;
    $('#antiphonal').classList.toggle('active', antiphonal);
    if (!antiphonal) {
      chains.clear();
      document.querySelectorAll('.pad.answering').forEach((p) => p.classList.remove('answering'));
    }
    toast(antiphonal
      ? 'Antiphony — the far choir will answer each phrase.'
      : 'The choirs sing apart once more.');
  });
}

// ------------------------------------------------------------------ silence

function silence(quiet = false) {
  stopVespers();
  chains.clear();
  for (const id of [...verba.keys()]) stopVerba(id);
  engine.stopAll();
  document.querySelectorAll('.pad.singing, .pad.answering').forEach((p) => p.classList.remove('singing', 'answering'));
  const btn = $('#drone-toggle');
  btn.textContent = 'Begin the drone';
  btn.classList.remove('active');
  document.querySelectorAll('#ambience input').forEach((i) => { i.value = 0; });
  if (!quiet) toast('Silentium.');
}

// -------------------------------------------------------------------- choir

function stopChants() {
  chains.clear();
  for (const id of [...engine.activePhrases.keys()]) {
    engine.stopPhrase(id);
    stopVerba(id);
  }
}

function buildChantControls() {
  bindSlider('#humanize', '#out-humanize', v => {
    engine.humanize = v / 100;
    return v + '%';
  });

  const buttons = document.querySelectorAll('.ensemble [data-size], [data-language]');
  buttons.forEach(btn => btn.addEventListener('click', async () => {
    const language = btn.dataset.language || engine.language;
    const size = btn.dataset.size || engine.choirSize;
    const languageChanged = language !== engine.language;
    if (!languageChanged && size === engine.choirSize) return;
    buttons.forEach(b => { b.disabled = true; });
    toast(`Loading ${btn.textContent} chants…`, 60000);
    try {
      const phrases = await engine.phrasesIn(language, size);
      // Size changes take effect at the next entrance, including latched pads.
      if (languageChanged) stopChants();
      engine.bank.phrases = phrases;
      engine.language = language;
      engine.choirSize = size;
      if (vespers) vespers.lastSize = null;
      buttons.forEach(b => {
        const active = b.dataset.language === language || b.dataset.size === size;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active);
      });
      if (languageChanged) {
        $('#singing-size').textContent = '';
        buildPads();
      }
      toast(engine.activePhrases.size ? `${btn.textContent} on the next phrase.` : `${btn.textContent} chants ready.`);
    } catch (err) {
      console.warn(err);
      toast(`Couldn’t load ${btn.textContent} chants. Try again.`);
    } finally {
      buttons.forEach(b => { b.disabled = false; });
    }
  }));
}

function buildChoir() {
  document.querySelectorAll('[data-choir-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const choir = btn.dataset.choirBtn;
      if (choir === engine.choir) return;
      if (!engine.choirAvailable(choir) && choir !== 'monks') {
        toast(`${btn.textContent} voices are unavailable.`);
        return;
      }
      document.querySelectorAll('[data-choir-btn]').forEach((b) => b.classList.toggle('active', b === btn));
      stopChants();
      $('#singing-size').textContent = '';
      engine.setChoir(choir);
      buildPads();
      toast(`${btn.textContent} now singing.`);
    });
  });
}

// --------------------------------------------------------------------- drone

function buildDroneControls() {
  const sel = $('#drone-note');
  NOTE_NAMES.forEach((n, i) => {
    const opt = document.createElement('option');
    opt.value = i; opt.textContent = n;
    if (i === 2) opt.selected = true; // D — the dorian home
    sel.appendChild(opt);
  });

  $('#drone-toggle').addEventListener('click', toggleDrone);
  sel.addEventListener('change', () => {
    engine.droneState.note = +sel.value;
    engine.droneRetune();
    engine.retunePhrases(); // the chants follow the ison
  });
  $('#drone-octave').addEventListener('change', (e) => { engine.droneState.octave = +e.target.value; engine.droneRetune(); });

  $('#drone-vowel').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-vowel]');
    if (!btn) return;
    document.querySelectorAll('#drone-vowel button').forEach((b) => b.classList.toggle('active', b === btn));
    engine.droneState.vowel = btn.dataset.vowel;
    engine.droneRebuild();
  });

  bindSlider('#drone-voices', '#out-voices', (v) => {
    engine.droneState.voices = v;
    engine.droneRebuild();
    return v;
  });
  bindSlider('#drone-fine', '#out-fine', (v) => {
    engine.droneState.fine = v;
    engine.droneRetune();
    return `${v > 0 ? '+' : ''}${v}¢`;
  });
  bindSlider('#drone-swell', '#out-swell', (v) => {
    engine.droneState.swell = v;
    return v.toFixed(1) + 's';
  });
  bindSlider('#drone-level', '#out-dlevel', (v) => {
    engine.setDroneLevel(v / 100);
    return v;
  });

  $('#org-5').addEventListener('click', () => toggleOrganum('fifth', '#org-5'));
  $('#org-8').addEventListener('click', () => toggleOrganum('octaveUp', '#org-8'));

  $('#tune-chants').addEventListener('click', () => {
    const on = !engine.tuneChants;
    engine.setTuneChants(on);
    $('#tune-chants').classList.toggle('active', on);
  });

  bindSlider('#pad-transpose', '#out-transpose', (v) => {
    engine.setPadTranspose(v);
    return `${v > 0 ? '+' : ''}${v} st`;
  });
}

function toggleDrone() {
  const btn = $('#drone-toggle');
  if (engine.droneState.on) {
    engine.droneOff();
    btn.textContent = 'Begin the drone';
    btn.classList.remove('active');
  } else {
    engine.droneOn();
    btn.textContent = 'Release the drone';
    btn.classList.add('active');
  }
}

function toggleOrganum(which, selector) {
  engine.organum[which] = !engine.organum[which];
  $(selector).classList.toggle('active', engine.organum[which]);
  engine.setOrganum(engine.organum.fifth, engine.organum.octaveUp);
}

function bindSlider(inputSel, outSel, apply) {
  const input = $(inputSel), out = $(outSel);
  const run = () => { out.textContent = apply(+input.value); };
  input.addEventListener('input', run);
  run();
}

// ------------------------------------------------------------------- console

function buildConsole() {
  const venue = $('#venue');
  const applyVenue = () => {
    const v = +venue.value / 100;
    engine.setVenue(v);
    scene.setVenue(v);
  };
  venue.addEventListener('input', applyVenue);

  bindSlider('#wet', '#out-wet', (v) => { engine.setWet(v / 100); return v; });
  bindSlider('#warmth', '#out-warmth', (v) => { engine.setWarmth(v / 100); return v; });
  applyVenue();

  // ambience mixer from whatever loops the bank offers
  const holder = $('#ambience');
  holder.innerHTML = '';
  for (const s of engine.bank.sfx.values()) {
    if (s.kind !== 'loop') continue;
    const row = document.createElement('div');
    row.className = 'mini-slider amb';
    row.innerHTML = `<label>${s.label || s.id}</label><input type="range" min="0" max="100" value="0" aria-label="${s.label || s.id} level">`;
    row.querySelector('input').addEventListener('input', (e) => engine.setAmbience(s.id, +e.target.value / 100));
    holder.appendChild(row);
  }

  $('#bell').addEventListener('click', () => engine.bell());
}

// --------------------------------------------------------------------- hours

function buildHours() {
  document.querySelectorAll('[data-hour-btn]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-hour-btn]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      const h = btn.dataset.hourBtn;
      clearInterval(clockTimer);
      if (h === 'auto') {
        const apply = () => scene.setHour(hourFromClock());
        apply();
        clockTimer = setInterval(apply, 60000);
      } else {
        scene.setHour(h);
      }
    });
  });
}

// ------------------------------------------------------------------ recorder

function buildRecorder() {
  const btn = $('#record');
  if (!Engine.recordingMime()) { btn.remove(); return; }
  btn.addEventListener('click', async () => {
    if (!recording) {
      engine.startRecording();
      recording = true;
      btn.classList.add('recording');
      btn.textContent = '■ Stop';
      toast('Recording — the room is listening.');
    } else {
      const blob = await engine.stopRecording();
      recording = false;
      btn.classList.remove('recording');
      btn.textContent = '● Record';
      const a = document.createElement('a');
      const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      a.href = URL.createObjectURL(blob);
      a.download = `schola-${stamp}.${blob.type.includes('mp4') ? 'm4a' : 'webm'}`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      toast('Saved the performance.');
    }
  });
}

// -------------------------------------------------------- vespers (self-sing)

function startVespers() {
  const session = { timers: [], lastSize: null, previousSize: null };
  vespers = session;
  $('#vespers-mode').classList.add('active');
  toast('The schola sings by itself. Play a chant or adjust the drone to take over.');

  if (!engine.droneState.on) toggleDrone();

  const later = (fn, ms) => { const t = setTimeout(fn, ms); vespers.timers.push(t); };

  const singNext = async () => {
    if (!vespers) return;
    const ids = engine.phrasesForChoir().map(p => p.id).filter(id =>
      !engine.isPhrasePlaying(id) && (!antiphonal || !engine.isPhrasePlaying(counterpartId(id))));
    if (ids.length) {
      const id = ids[Math.floor(Math.random() * ids.length)];
      const vary = $('#vary-size').checked;
      const { choirSize, language, choir } = engine;
      // Use all three sizes before returning to the first.
      const sizes = ['solo', 'small', 'full'].filter(s =>
        s !== session.lastSize && s !== session.previousSize);
      const size = vary && session.lastSize ? sizes[Math.floor(Math.random() * sizes.length)] : choirSize;
      const answer = antiphonal ? counterpartId(id) : null;
      let performance = engine.bank.phrases;
      if (size !== choirSize) {
        try {
          // Fetch only this phrase and its answer, never two more full banks.
          performance = await engine.phrasesIn(language, size, answer ? [id, answer] : [id]);
        } catch (err) {
          console.warn('Could not load alternate choir size', err);
        }
        if (vespers !== session) return;
        if (choir !== engine.choir || language !== engine.language || choirSize !== engine.choirSize ||
            vary !== $('#vary-size').checked || !!answer !== antiphonal || engine.isPhrasePlaying(id)) {
          later(singNext, 250);
          return;
        }
      }
      session.previousSize = session.lastSize;
      session.lastSize = performance.get(id).size || choirSize;
      $('#singing-size').textContent = vary ? 'Now singing · ' + session.lastSize : '';
      togglePhrase(id, false, performance);
      const callDuration = engine.activePhrases.get(id).duration;
      const reply = performance.get(answer);
      const replyDuration = reply ? 0.8 + (reply.end_s - reply.start_s) / 2 ** (engine.phraseCents(reply) / 1200) : 0;
      later(singNext, (callDuration + replyDuration + 1 + Math.random() * 3) * 1000);
    } else {
      later(singNext, 2000);
    }
  };
  later(singNext, 2500);

  const toll = () => {
    if (!vespers) return;
    engine.bell();
    later(toll, 120000 + Math.random() * 90000);
  };
  later(toll, 30000 + Math.random() * 60000);
}

function stopVespers() {
  if (!vespers) return;
  vespers.timers.forEach(clearTimeout);
  vespers = null;
  $('#vespers-mode').classList.remove('active');
  $('#singing-size').textContent = '';
}

function buildVespers() {
  $('#vary-size').addEventListener('change', () => {
    if (vespers) vespers.lastSize = null;
    $('#singing-size').textContent = '';
  });
  $('#vespers-mode').addEventListener('click', () => (vespers ? stopVespers() : startVespers()));
  // Scrolling across the instrument should leave the performance running.
  $('#pads').addEventListener('click', (e) => {
    if (e.target.closest('button')) stopVespers();
  }, true);
  $('#drone-rail').addEventListener('click', (e) => {
    if (e.target.closest('button')) stopVespers();
  }, true);
  $('#drone-rail').addEventListener('input', stopVespers, true);
}

// ------------------------------------------------------------------ keyboard

function setNaveView(visible) {
  document.body.classList.toggle('nave-view', visible);
  $('#ui').inert = visible;
  $('#restore-controls').hidden = !visible;
  const target = visible ? $('#restore-controls') : $('#view-nave');
  target.focus({ preventScroll: true });
  if (visible) toast('Tap anywhere or press V to show controls.', 2000);
  else $('#toast').classList.remove('show');
}

function buildKeyboard() {
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (/^(input|select|textarea)$/i.test(document.activeElement?.tagName || '')) return;
    const k = e.key.toLowerCase();
    if (k === 'v') {
      setNaveView($('#restore-controls').hidden);
      return;
    }
    const padIdx = PAD_KEYS.indexOf(k);
    if (padIdx >= 0) {
      const pad = document.querySelectorAll('#pads .pad')[padIdx];
      if (pad) { stopVespers(); togglePhrase(pad.dataset.id); }
      e.preventDefault();
    } else if (k === ' ') {
      stopVespers();
      toggleDrone();
      e.preventDefault();
    } else if (k === 'b') {
      engine.bell();
    } else if (k === 'a') {
      $('#antiphonal').click();
    } else if (k === 'escape') {
      if (!$('#restore-controls').hidden) setNaveView(false);
      silence();
    }
  });
}

// ---------------------------------------------------------------------- boot

async function enter() {
  const btn = $('#enter');
  const note = $('#veil-note');
  const step = (msg) => { note.textContent = msg; console.log('[schola]', msg); };
  btn.disabled = true;
  btn.textContent = 'Lighting the candles…';
  step('waking the organ…');
  await engine.init();
  step('summoning the choir…');
  await engine.loadBank(makePlaceholders);
  step('');
  scene = new Scene(engine);

  buildPads();
  buildChoir();
  buildChantControls();
  buildAntiphonal();
  buildDroneControls();
  buildConsole();
  buildHours();
  buildRecorder();
  buildVespers();
  buildKeyboard();
  $('#view-nave').addEventListener('click', () => setNaveView(true));
  $('#restore-controls').addEventListener('click', () => setNaveView(false));
  $('#silence').addEventListener('click', () => silence());

  window.schola = { engine, scene, debug: { chains, isAntiphonal: () => antiphonal } }; // console/debug handle
  document.body.dataset.started = 'yes';
  $('#veil').classList.add('lifted');
  setTimeout(() => $('#veil').remove(), 2600);
  setTimeout(() => scene.singWords('Deo gratias', 5), 2200); // greet — and prove the words work
  if (engine.placeholder) {
    toast('Singing with stand-in voices until the bank is generated.', 5000);
  }
}

$('#enter').addEventListener('click', enter);

// automated-testing hook: /?enter skips the veil (audio may stay suspended
// until a real gesture unless the browser allows autoplay)
if (new URLSearchParams(location.search).has('enter')) enter();

// quick capability note on the veil
if (!('AudioContext' in window || 'webkitAudioContext' in window)) {
  $('#veil-note').textContent = 'This browser lacks Web Audio — the schola cannot sing here.';
  $('#enter').disabled = true;
}
