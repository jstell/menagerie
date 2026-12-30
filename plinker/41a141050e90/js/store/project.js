// Persistence: autosave + named slots in localStorage, plus file import/export.
import { serialize, deserialize } from '../core/state.js';

const SLOTS = 'plinker.slots';
const AUTOSAVE = 'plinker.autosave';

export function autosave(project) {
  try { localStorage.setItem(AUTOSAVE, JSON.stringify(serialize(project))); }
  catch (e) { /* storage full / disabled — non-fatal */ }
}

export function loadAutosave() {
  const j = localStorage.getItem(AUTOSAVE);
  if (!j) return null;
  try { return deserialize(JSON.parse(j)); } catch { return null; }
}

export function listSlots() {
  try { return JSON.parse(localStorage.getItem(SLOTS) || '{}'); } catch { return {}; }
}

export function saveSlot(name, project) {
  const slots = listSlots();
  slots[name] = serialize(project);
  localStorage.setItem(SLOTS, JSON.stringify(slots));
}

export function loadSlot(name) {
  const slots = listSlots();
  return slots[name] ? deserialize(slots[name]) : null;
}

export function deleteSlot(name) {
  const slots = listSlots();
  delete slots[name];
  localStorage.setItem(SLOTS, JSON.stringify(slots));
}

export function download(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(a._blob = blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function exportFile(project) {
  const blob = new Blob([JSON.stringify(serialize(project), null, 2)],
    { type: 'application/json' });
  download(blob, (project.name || 'project').replace(/\s+/g, '-') + '.plink.json');
}

export function importFile(file) {
  return file.text().then((txt) => deserialize(JSON.parse(txt)));
}
