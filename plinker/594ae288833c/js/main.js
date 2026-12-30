// Plinker controller: wires the engine, scenes, sequencer, recording, UI,
// persistence and export together.
import { createEngine } from './audio/engine.js';
import { VOICES } from './audio/voices/registry.js';
import { SCENES } from './scenes/scenes.js';
import {
  projectFromScene, makeTrack, deserialize, serialize,
} from './core/state.js';
import { buildTrackOut, renderProject, barAt } from './core/scheduling.js';
import { createTransport } from './seq/transport.js';
import { audioBufferToWav } from './audio/wav.js';
import { audioBufferToMp3 } from './audio/mp3.js';
import { instrument, motion, sceneURL } from './ui/art.js';
import { preloadSamples, projectSampleNames } from './audio/samples.js';
import { DEMOS, buildDemo } from './demos.js';
import * as store from './store/project.js';

import { icon } from './ui/icons.js';
import { createEffects } from './ui/effects.js';

const colors = ['#ff896d','#ffca69','#8bdd9b','#5bdaca','#68bfff','#aa98ff','#ed93cc','#f6a65e'];
const KEYS = [
  'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k',
  'z', 'x', 'c', 'v', 'b', 'n', 'm', 'o', 'p', 'l',
];
const $ = (id) => document.getElementById(id);

const engine = createEngine();

// Single mutable project object (mutated in place so the transport keeps its ref).
const linkedDemo = new URLSearchParams(location.search).get('demo');
const project = Object.hasOwn(DEMOS, linkedDemo)
  ? buildDemo(DEMOS[linkedDemo])
  : store.loadAutosave() || buildDemo(DEMOS.woods);
project.tracks.forEach(attachIO);
let samplesReady;
warmSamples();

function attachIO(t) {
  t.voice = VOICES[t.voiceKey];
  t._io = buildTrackOut(engine.ctx, t, engine.master);
}

// Decode any sample-backed voices' buffers ahead of the first hit (fire and
// forget — a voice that races this just plays its synth fallback once).
function warmSamples() {
  samplesReady = preloadSamples(engine.ctx, projectSampleNames(project));
}

// ---- Transport with UI hooks ----------------------------------------------
const transport = createTransport(engine, project, {
  onStep: (col) => setPlayhead(col),
  onPlay: () => { $('play').textContent = 'Stop'; $('play').classList.add('is-on'); },
  onStop: () => {
    $('play').textContent = 'Play'; $('play').classList.remove('is-on');
    $('rec').classList.remove('is-armed');
    clearPlayhead();
  },
  onRecordStart: () => toast('Recording — tap items or press keys'),
  onTrigger: (track) => flashItem(track),
  onCellChange: (track, step) => {
    if (Math.floor(step / 16) === page) {
      refreshStep(track, step % 16);
      flashCell(track, step % 16);
    }
    scheduleAutosave();
  },
});

// ---- Audio actions ---------------------------------------------------------
async function ensureAudio() { await engine.resume(); }

function audition(track, note) {
  track.voice.trigger(engine.ctx, track._io.input, engine.ctx.currentTime + 0.01, track.knobs, 0.95, note);
}

function hitTrack(track) {
  ensureAudio().then(() => {
    flashItem(track);
    if (transport.recording) transport.recordTap(track);
    audition(track);
  });
}

// ---- Scene rendering -------------------------------------------------------
const sceneEl = $('scene');
const effects = createEffects();
function expandScene(expanded) {
  document.body.classList.toggle('expanded', expanded);
  $('expand').setAttribute('aria-pressed', expanded);
  $('expand').title = expanded ? 'Show sequencer (Esc)' : 'Expand scene';
}
$('expand').onclick = () => expandScene(!document.body.classList.contains('expanded'));
window.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !document.querySelector('dialog[open], :popover-open')) expandScene(false);
});
const itemEls = new Map(); // track.id -> element

function renderScene() {
  const sc = SCENES[project.sceneId];
  sceneEl.dataset.scene = project.sceneId;
  sceneEl.style.background = sc ? sc.bg : '#1a1f29';
  sceneEl.innerHTML =
    `<div class="backdrop"><img src="${sceneURL(project.sceneId)}" alt="" fetchpriority="high"></div>`;
  sceneEl.append(effects.canvas);
  effects.scene(project.sceneId);
  sceneEl.classList.toggle('dense', project.tracks.filter(t => !t.voice.melodic).length > 9);
  itemEls.clear();
  project.tracks.forEach((t, i) => {
    if (t.voice.melodic) return;
    const el = document.createElement('button');
    el.style.setProperty('--c', colors[i % colors.length]);
    el.className = 'item';
    el.dataset.anim = motion(t.voiceKey);
    el.dataset.voice = t.voiceKey;
    el.style.left = (t.x ?? 50) + '%';
    el.style.top = Math.min(t.y ?? 50, 79) + '%';
    el.innerHTML =
      `<span class="glyph">${instrument(t.voiceKey)}</span>` +
      '<span class="tag">' +
      (KEYS[i] ? `<span class="key">${KEYS[i].toUpperCase()}</span>` : '') +
      '<span class="cap"></span></span>';
    el.querySelector('.cap').textContent = t.label;
    el.addEventListener('click', () => hitTrack(t));
    el.addEventListener('animationend', () => el.classList.remove('firing'));
    sceneEl.appendChild(el);
    itemEls.set(t.id, el);
  });
}

function flashItem(track) {
  const el = itemEls.get(track.id);
  if (!el) return;
  effects.hit(el, el.style.getPropertyValue('--c'));
  el.classList.remove('firing');
  void el.offsetWidth; // restart animation
  el.classList.add('firing');
}

// ---- Rack rendering --------------------------------------------------------
const rackEl = $('rack');
const stepEls = new Map(); // track.id -> [button,...]

let page = 0;
function showBar(bar) {
  page = bar;
  for (const t of project.tracks) {
    for (let i = 0; i < 16; i++) refreshStep(t, i);
  }
  [...$('bars').children].forEach((b, i) => b.setAttribute('aria-pressed', i === page));
}
function renderBars() {
  $('barNav').hidden = false;
  $('duplicateBar').hidden = project.transport.bars >= 8;
  $('bars').replaceChildren();
  for (let bar = 0; bar < project.transport.bars; bar++) {
    const b = document.createElement('button');
    b.textContent = bar + 1;
    b.title = 'Go to bar ' + (bar + 1);
    b.setAttribute('aria-pressed', page === bar);
    b.onclick = () => {
      const playing = transport.playing;
      transport.stop();
      showBar(bar);
      if (playing) transport.start({ bar });
    };
    $('bars').append(b);
  }
}
$('duplicateBar').onclick = () => {
  transport.stop();
  for (const t of project.tracks) {
    const copy = t.steps.slice(16 * page, 16 * page + 16).map(step => ({ ...step }));
    t.steps.splice(16 * (page + 1), 0, ...copy);
  }
  project.transport.bars++;
  renderBars();
  showBar(page + 1);
  scheduleAutosave();
};
function visibleCell(t, i) { return t.steps[page * 16 + i]; }
function noteName(midi) {
  return ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'][midi % 12] + (Math.floor(midi / 12) - 1);
}

let painting = null;
function finishStroke() {
  if (painting === null) return;
  painting = null;
  checkpoint();
}
window.addEventListener('pointerup', finishStroke);
window.addEventListener('pointercancel', finishStroke);
window.addEventListener('blur', finishStroke);
const numbers = Array.from({ length: 16 }, (_, i) => {
  const number = document.createElement('span');
  number.textContent = i + 1;
  $('numbers').append(number);
  return number;
});

function renderRack() {
  renderBars();
  rackEl.innerHTML = '';
  stepEls.clear();
  project.tracks.forEach((t, i) => {
    const row = document.createElement('div');
    row.className = 'track' + (t.mute ? ' muted' : '');
    row.dataset.id = t.id;

    const head = document.createElement('div');
    head.className = 'thead';
    row.style.setProperty('--c', colors[i % colors.length]);
    head.innerHTML =
      `<button class="tlabel" title="Audition">${instrument(t.voiceKey)}<span></span></button>` +
      `<button class="mini mute${t.mute ? ' on' : ''}" title="Mute">M</button>` +
      `<button class="mini solo${t.solo ? ' on' : ''}" title="Solo">S</button>` +
      `<button class="mini gear" title="Sound settings">${icon('controls')}</button>`;
    head.querySelector('.tlabel span:last-child').textContent = t.label;
    head.querySelector('.tlabel').addEventListener('click', () => hitTrack(t));
    head.querySelector('.mute').addEventListener('click', () => {
      t.mute = !t.mute; row.classList.toggle('muted', t.mute);
      head.querySelector('.mute').classList.toggle('on', t.mute); scheduleAutosave();
    });
    head.querySelector('.solo').addEventListener('click', (e) => {
      t.solo = !t.solo; e.currentTarget.classList.toggle('on', t.solo); scheduleAutosave();
    });
    head.querySelector('.gear').addEventListener('click', () => openPopover(t));


    const steps = document.createElement('div');
    steps.className = 'steps';
    const cells = [];
    t.steps.slice(0, 16).forEach((_, si) => {
      const current = () => visibleCell(t, si);
      const b = document.createElement('button');
      b.className = 'step';
      steps.appendChild(b);
      cells.push(b);
      b.setAttribute('aria-label', `${t.label}, step ${si + 1}`);
      function paint(on) {
        const cell = current();
        if (cell.on === on || b.disabled) return;
        cell.on = on;
        refreshStep(t, si);
        scheduleAutosave();
        if (on && !transport.playing) ensureAudio().then(() => audition(t, cell.note));
      }
      if (t.voice.melodic) {
        b.addEventListener('keydown', e => {
          if (e.key === 'Enter' && e.shiftKey) {
            e.preventDefault();
            editNote(t, current(), si);
          }
        });
        b.title = 'Right-click or Shift-click to change note';
        b.addEventListener('contextmenu', e => {
          e.preventDefault();
          editNote(t, current(), si);
        });
      }
      b.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.pointerType === 'touch') return;
        if (t.voice.melodic && e.shiftKey) {
          editNote(t, current(), si);
          return;
        }
        painting = !current().on;
        paint(painting);
      });
      b.addEventListener('pointerenter', e => {
        if (painting !== null && e.buttons === 1) paint(painting);
      });
      b.addEventListener('click', e => {
        if (!e.detail || e.pointerType === 'touch') paint(!current().on);
      });
    });
    stepEls.set(t.id, cells);

    row.append(head, steps);
    rackEl.appendChild(row);
    for (let si = 0; si < 16; si++) refreshStep(t, si);
  });
}

function editNote(t, cell, si) {
  transport.stop();
  const select = $('note');
  select.replaceChildren();
  for (let n = 24; n <= 96; n++) select.add(new Option(noteName(n), n));
  select.value = cell.note ?? t.voice.root;
  select.onchange = () => ensureAudio().then(() => audition(t, Number(select.value)));
  $('setNote').onclick = () => {
    cell.note = Number(select.value);
    cell.on = true;
    refreshStep(t, si);
    scheduleAutosave();
    $('noteDialog').close();
  };
  $('noteDialog').showModal();
}

function refreshStep(t, si) {
  const cells = stepEls.get(t.id);
  if (!cells) return;
  const b = cells[si];
  const len = t.useOwnLength ? t.length : project.transport.length;
  b.disabled = si >= len;
  const cell = visibleCell(t, si);
  b.textContent = cell.on && t.voice.melodic ? noteName(cell.note ?? t.voice.root) : '';
  b.style.setProperty('--velocity', 0.35 + cell.vel * 0.65);
  b.setAttribute('aria-pressed', cell.on);
  b.className = 'step' +
    (si % 4 === 0 ? ' beat' : '') +
    (cell.on ? ' on' : '') +
    (si >= len ? ' off-len' : '');
}

function flashCell(t, si) {
  const cells = stepEls.get(t.id);
  if (!cells) return;
  const b = cells[si];
  b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
}

// ---- Playhead --------------------------------------------------------------
let lastCol = -1;
function setPlayhead(tick) {
  const bar = barAt(tick, project.transport);
  if (bar !== page) showBar(bar);
  const col = tick % project.transport.length;
  clearPlayhead();
  project.tracks.forEach(t => {
    const length = t.useOwnLength ? t.length : project.transport.length;
    stepEls.get(t.id)?.[tick % length]?.classList.add('playing');
  });
  numbers[col]?.classList.add('playing');
  lastCol = col;
}
function clearPlayhead() {
  if (lastCol < 0) return;
  rackEl.querySelectorAll('.playing').forEach(b => b.classList.remove('playing'));
  numbers[lastCol]?.classList.remove('playing');
  lastCol = -1;
}

// ---- Track add / remove ----------------------------------------------------
function addItem(voiceKey) {
  // Fill the largest gap in the scene first.
  let best = -1, pos;
  for (const y of [72, 38]) {
    for (let x = 8; x <= 92; x += 3) {
      const gap = Math.min(...project.tracks.map(t => Math.hypot(x - t.x, (y - t.y) / 3)));
      if (gap > best) { best = gap; pos = { x, y }; }
    }
  }
  const t = makeTrack(voiceKey, pos, project.transport.bars);
  // Distinguish duplicates immediately, e.g. "Pot lid 2" (rename in ⚙ anytime).
  const same = project.tracks.filter((x) => x.voiceKey === voiceKey).length;
  if (same >= 1) t.label = `${t.label} ${same + 1}`;
  attachIO(t);
  project.tracks.push(t);
  warmSamples();
  renderScene(); renderRack(); scheduleAutosave();
  toast(`Added ${t.label}`);
}
function removeTrack(t) {
  const i = project.tracks.indexOf(t);
  if (i < 0) return;
  if (t._io) t._io.input.disconnect();
  project.tracks.splice(i, 1);
  renderScene(); renderRack(); scheduleAutosave();
}

// ---- Per-item knobs popover -----------------------------------------------
const popEl = $('popover');
function openPopover(t) {
  const knobs = Object.keys(t.voice.defaults);
  const knobRows = knobs.map((k) => `
    <div class="knob">
      <label>${k}</label>
      <input type="range" min="0" max="1" step="0.01" data-knob="${k}" value="${t.knobs[k]}">
      <span class="num" data-num="${k}">${Math.round(t.knobs[k] * 100)}</span>
    </div>`).join('');

  popEl.innerHTML = `
    <div class="card">
      <h3><span class="ico" style="--c:${t.color}">${instrument(t.voiceKey)}</span>
        <input id="nameR" class="rename" aria-label="Track name" spellcheck="false"></h3>
      <div class="sub">Rename, shape the sound, mix, and pattern length. Tip: add the
        same item twice (e.g. a high &amp; low pot) and tune each here.</div>
      ${knobRows}
      <hr>
      <label class="chk"><input type="checkbox" id="ownLen" ${t.useOwnLength ? 'checked' : ''}>
        Own length (polyrhythm)</label>
      <div class="knob">
        <label>length</label>
        <input type="range" id="lenR" min="1" max="16" step="1" value="${t.length}" ${t.useOwnLength ? '' : 'disabled'}>
        <span class="num" id="lenN">${t.length}</span>
      </div>
      <div class="knob">
        <label>volume</label>
        <input type="range" id="gainR" min="0" max="1" step="0.01" value="${t.gain}">
        <span class="num" id="gainN">${Math.round(t.gain * 100)}</span>
      </div>
      <div class="knob">
        <label>pan</label>
        <input type="range" id="panR" min="-1" max="1" step="0.02" value="${t.pan}">
        <span class="num" id="panN">${t.pan.toFixed(1)}</span>
      </div>
      <div class="row">
        <button class="btn" id="deleteTrack">Remove</button>
        <button class="btn" id="popPlay">Audition</button>
        <button class="btn primary" id="popClose">Done</button>
      </div>
    </div>`;
  $('nameR').value = t.label;
  popEl.showModal();
  popEl.querySelectorAll('input[type=range]').forEach(fill);
  $('deleteTrack').onclick = () => { closePopover(); removeTrack(t); };

  const nameR = popEl.querySelector('#nameR');
  nameR.addEventListener('input', () => {
    t.label = nameR.value || t.voice.name;
    const itemEl = itemEls.get(t.id);
    if (itemEl) itemEl.querySelector('.cap').textContent = t.label;
    const row = rackEl.querySelector(`.track[data-id="${t.id}"] .tlabel span:last-child`);
    if (row) row.textContent = t.label;
    scheduleAutosave();
  });

  knobs.forEach((k) => {
    const r = popEl.querySelector(`[data-knob="${k}"]`);
    r.addEventListener('input', () => {
      t.knobs[k] = parseFloat(r.value);
      popEl.querySelector(`[data-num="${k}"]`).textContent = Math.round(t.knobs[k] * 100);
      scheduleAutosave();
    });
  });
  const ownLen = popEl.querySelector('#ownLen');
  const lenR = popEl.querySelector('#lenR');
  ownLen.addEventListener('change', () => {
    t.useOwnLength = ownLen.checked; lenR.disabled = !t.useOwnLength;
    for (let si = 0; si < 16; si++) refreshStep(t, si);
    scheduleAutosave();
  });
  lenR.addEventListener('input', () => {
    t.length = parseInt(lenR.value, 10);
    popEl.querySelector('#lenN').textContent = t.length;
    for (let si = 0; si < 16; si++) refreshStep(t, si);
    scheduleAutosave();
  });
  const gainR = popEl.querySelector('#gainR');
  gainR.addEventListener('input', () => {
    t.gain = parseFloat(gainR.value); t._io.setGain(t.gain);
    popEl.querySelector('#gainN').textContent = Math.round(t.gain * 100); scheduleAutosave();
  });
  const panR = popEl.querySelector('#panR');
  panR.addEventListener('input', () => {
    t.pan = parseFloat(panR.value); t._io.setPan(t.pan);
    popEl.querySelector('#panN').textContent = t.pan.toFixed(1); scheduleAutosave();
  });
  popEl.querySelector('#popPlay').addEventListener('click', () => hitTrack(t));
  popEl.querySelector('#popClose').addEventListener('click', closePopover);
}
function closePopover() { popEl.close(); }
popEl.addEventListener('close', () => { popEl.innerHTML = ''; renderRack(); });
popEl.addEventListener('click', (e) => { if (e.target === popEl) closePopover(); });

// ---- Transport bar wiring --------------------------------------------------
function fill(input) {
  const percent = (input.value - input.min) / (input.max - input.min) * 100;
  input.style.setProperty('--fill', percent + '%');
}
document.addEventListener('input', e => { if (e.target.type === 'range') fill(e.target); });
for (const button of document.querySelectorAll('[popovertarget]')) {
  const menu = $(button.getAttribute('popovertarget'));
  menu.addEventListener('toggle', () => {
    const rect = button.getBoundingClientRect();
    menu.style.top = rect.bottom + 6 + 'px';
    menu.style.left = Math.max(5, rect.right - menu.offsetWidth) + 'px';
  });
  menu.addEventListener('click', e => { if (e.target.closest('button')) menu.hidePopover(); });
  menu.addEventListener('change', () => menu.hidePopover());
}
$('bpm').onchange = () => { $('bpm').value = project.transport.bpm; };
for (const [key, delta] of [['slower', -1], ['faster', 1]]) {
  $(key).onclick = () => {
    project.transport.bpm = Math.min(240, Math.max(40, project.transport.bpm + delta));
    $('bpm').value = project.transport.bpm;
    scheduleAutosave();
  };
}

function syncBar() {
  $('bpm').value = project.transport.bpm;
  $('swing').value = Math.round(project.transport.swing * 100);
  $('swingVal').textContent = Math.round(project.transport.swing * 100) + '%';
  $('vol').value = Math.round(project.transport.master * 100);
  engine.setVolume(project.transport.master);
  $('reverb').value = Math.round((project.transport.reverb || 0) * 100);
  engine.setReverb(project.transport.reverb || 0);
  document.querySelectorAll('input[type=range]').forEach(fill);
  $('name').value = project.name;
  $('sceneSel').value = project.sceneId;
  $('metro').classList.toggle('on', project.transport.metronome);
}

$('play').addEventListener('click', async () => {
  const ready = samplesReady;
  await Promise.all([ensureAudio(), ready]);
  if (ready !== samplesReady) return;
  if (transport.playing) transport.stop(); else transport.start({ bar: page });
});
$('rec').addEventListener('click', async () => {
  await ensureAudio();
  if (transport.armed) { transport.stop(); return; }
  transport.stop();
  $('rec').classList.add('is-armed');
  transport.start({ record: true, bar: page });
  toast('Count-in…');
});
$('metro').addEventListener('click', () => {
  project.transport.metronome = !project.transport.metronome;
  $('metro').classList.toggle('on', project.transport.metronome); scheduleAutosave();
});
$('bpm').addEventListener('input', (e) => {
  project.transport.bpm = Math.min(240, Math.max(40, Number(e.target.value) || 110));
  scheduleAutosave();
});
$('swing').addEventListener('input', (e) => {
  project.transport.swing = Number(e.target.value) / 100;
  $('swingVal').textContent = e.target.value + '%'; scheduleAutosave();
});
$('vol').addEventListener('input', (e) => {
  project.transport.master = Number(e.target.value) / 100;
  engine.setVolume(project.transport.master); scheduleAutosave();
});
$('reverb').addEventListener('input', (e) => {
  project.transport.reverb = Number(e.target.value) / 100;
  engine.setReverb(project.transport.reverb); scheduleAutosave();
});
$('name').addEventListener('input', (e) => { project.name = e.target.value; scheduleAutosave(); });

// Scene + add-item selects
const sceneSel = $('sceneSel');
Object.entries(SCENES).forEach(([id, sc]) => {
  sceneSel.add(new Option(sc.name, id));
});
sceneSel.addEventListener('change', () => loadScene(sceneSel.value));

const demoSel = $('demoSel');
demoSel.add(new Option('Demos', ''));
Object.entries(DEMOS).forEach(([id, d]) => demoSel.add(new Option(`${SCENES[id].name}: ${d.name}`, id)));
demoSel.addEventListener('change', async () => {
  if (!demoSel.value) return;
  const id = demoSel.value;
  applyProject(buildDemo(DEMOS[id]), true);
  demoSel.value = '';
  const demoReady = samplesReady;
  await Promise.all([ensureAudio(), demoReady]);
  if (demoReady !== samplesReady) return;
  if (!transport.playing) transport.start();
  toast('Demo: ' + DEMOS[id].name);
});

const addSel = $('addSel');
addSel.add(new Option('+ Add sound', ''));
const listed = new Set();
for (const scene of Object.values(SCENES)) {
  const group = document.createElement('optgroup');
  group.label = scene.name;
  for (const { key } of scene.items) {
    if (listed.has(key)) continue;
    listed.add(key);
    const v = VOICES[key];
    group.append(new Option(v.emoji + ' ' + v.name, key));
  }
  addSel.append(group);
}
const tuned = document.createElement('optgroup');
tuned.label = 'Tuned instruments';
for (const [key, voice] of Object.entries(VOICES)) {
  if (voice.melodic) tuned.append(new Option('♫ ' + voice.name, key));
}
addSel.append(tuned);
addSel.addEventListener('change', () => {
  if (addSel.value) { addItem(addSel.value); addSel.value = ''; }
});

function loadScene(id) {
  if (transport.playing) transport.stop();
  applyProject(projectFromScene(id));
  toast('Loaded scene: ' + SCENES[id].name);
}

// ---- Save / load / export --------------------------------------------------
function refreshSlots() {
  const sel = $('slotSel');
  sel.innerHTML = '';
  sel.add(new Option('Load…', ''));
  Object.keys(store.listSlots()).forEach((n) => sel.add(new Option(n, n)));
}
$('save').addEventListener('click', () => {
  const name = prompt('Save as:', project.name);
  if (!name) return;
  try { store.saveSlot(name, project); }
  catch { toast('Storage unavailable. Export your project instead.'); return; }
  refreshSlots();
  toast('Saved "' + name + '"');
});
$('slotSel').addEventListener('change', (e) => {
  if (!e.target.value) return;
  const p = store.loadSlot(e.target.value);
  if (p) { applyProject(p); toast('Loaded "' + e.target.value + '"'); }
  e.target.value = '';
});
$('exportJson').addEventListener('click', () => { store.exportFile(project); toast('Exported .plink.json'); });
$('importBtn').addEventListener('click', () => $('fileInput').click());
$('fileInput').addEventListener('change', (e) => {
  const f = e.target.files[0]; if (!f) return;
  store.importFile(f).then((p) => { applyProject(p); toast('Imported project'); })
    .catch(() => toast('Could not read file'));
  e.target.value = '';
});
const slug = () => (project.name || 'plinker').replace(/\s+/g, '-');
$('exportWav').addEventListener('click', async () => {
  toast('Rendering WAV…');
  try {
    const buf = await renderProject(project, { loops: project.transport.bars > 1 ? 1 : 2, tail: 2 });
    store.download(audioBufferToWav(buf), slug() + '.wav');
    toast('Saved .wav');
  } catch (err) { toast('Export failed'); }
});
$('exportMp3').addEventListener('click', async () => {
  toast('Rendering MP3…');
  try {
    const buf = await renderProject(project, { loops: project.transport.bars > 1 ? 1 : 2, tail: 2 });
    store.download(audioBufferToMp3(buf), slug() + '.mp3');
    toast('Saved .mp3');
  } catch (err) { toast('MP3 export failed'); }
});

// Replace the live project in place so the transport keeps its reference.
function applyProject(p, preview = false) {
  if (preview && saveTimer) {
    clearTimeout(saveTimer);
    saveTimer = null;
    store.autosave(project);
  }
  if (transport.playing) transport.stop();
  project.tracks.forEach((t) => t._io && t._io.input.disconnect());
  project.name = p.name;
  project.transport = p.transport;
  page = 0;
  project.sceneId = p.sceneId;
  project.tracks.splice(0, project.tracks.length, ...p.tracks);
  project.tracks.forEach(attachIO);
  warmSamples();
  syncBar(); renderScene(); renderRack();
  if (preview) checkpoint(); else scheduleAutosave();
}

// ---- Keyboard --------------------------------------------------------------
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input:not([type=range]),select')) return;
  if (document.querySelector('dialog[open]') || e.altKey) return;
  if (e.ctrlKey || e.metaKey) {
    if (e.key.toLowerCase() === 'z') {
      e.preventDefault(); $(e.shiftKey ? 'redo' : 'undo').click();
    }
    return;
  }
  if (e.code === 'Space' && e.target.matches('button:focus-visible')) return;
  if (e.code === 'Space') { e.preventDefault(); $('play').click(); return; }
  const idx = KEYS.indexOf(e.key.toLowerCase());
  if (idx >= 0 && project.tracks[idx]) { e.preventDefault(); hitTrack(project.tracks[idx]); }
});

// ---- Misc helpers ----------------------------------------------------------
// Keep complete, serializable snapshots so even kit changes are reversible.
const snapshots = [JSON.stringify(serialize(project))];
let cursor = 0;
function showHistory() {
  $('undo').disabled = cursor === 0;
  $('redo').disabled = cursor === snapshots.length - 1;
}
function checkpoint() {
  const next = JSON.stringify(serialize(project));
  if (snapshots[cursor] === next) return;
  snapshots.splice(cursor + 1, Infinity, next);
  if (snapshots.length > 64) snapshots.shift();
  cursor = snapshots.length - 1;
  showHistory();
}
function restore(delta) {
  const playing = transport.playing && !transport.armed;
  cursor += delta;
  const oldPage = page;
  const restored = deserialize(JSON.parse(snapshots[cursor]));
  snapshots[cursor] = JSON.stringify(serialize(restored));
  applyProject(restored);
  showBar(Math.min(oldPage, project.transport.bars - 1));
  showHistory();
  if (playing) transport.start({bar: page});
}
$('undo').onclick = () => restore(-1);
$('redo').onclick = () => restore(1);
showHistory();

function changePattern(random) {
  project.tracks.forEach((t, i) => t.steps.slice(page * 16, page * 16 + 16).forEach((cell, step) => {
    const probability = step % 4 === 0 && i === 0 ? 1 : (i < 4 ? 0.24 : 0.1);
    cell.on = random && Math.random() < probability && (!t.useOwnLength || step < t.length);
    cell.vel = 0.9;
    refreshStep(t, step);
  }));
  scheduleAutosave();
}
$('random').onclick = () => changePattern(true);
$('clear').onclick = () => changePattern(false);
document.addEventListener('change', e => {
  if (e.target.tagName === 'INPUT') checkpoint();
});
let saveTimer = null;
window.addEventListener('pagehide', () => { if (saveTimer) store.autosave(project); });
function scheduleAutosave() {
  if (location.search.includes('demo=')) {
    const url = new URL(location.href);
    url.searchParams.delete('demo');
    history.replaceState(null, '', url);
  }
  if (painting === null && !document.activeElement?.matches('input:not([type=checkbox])')) checkpoint();
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    store.autosave(project);
    saveTimer = null;
  }, 400);
}
let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

// ---- Boot ------------------------------------------------------------------
syncBar();
refreshSlots();
renderScene();
renderRack();

// Deep-link a scene: ?scene=workshop (overrides the autosaved session).
const urlScene = new URLSearchParams(location.search).get('scene');
if (urlScene && Object.hasOwn(SCENES, urlScene) && urlScene !== project.sceneId) loadScene(urlScene);
