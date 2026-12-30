const paths = {
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  down: 'M6 9l6 6 6-6',
  save: 'M4 3h13l4 4v14H3V3z M8 3v6h8V3M7 21v-8h10v8',
  download: 'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
  upload: 'M12 15V3m-5 5 5-5 5 5M3 15v5h18v-5',
  music: 'M9 17V6l12-3v12M9 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0m12-2a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0',
  land: 'M2 20 10 5l5 9 3-5 5 11zM7 11l3 1 2-2M17 4h.1',
  metro: 'M5 21 9 3h6l4 18zM11 16l10-11M6 16h12',
  speaker: 'M3 9h4l5-5v16l-5-5H3zM16 9q3 3 0 6m3-10q6 7 0 14',
  grid: 'M3 4h4v6H3zM10 4h4v6h-4zM17 4h4v6h-4zM3 14h4v6H3zM10 14h4v6h-4zM17 14h4v6h-4z',
  undo: 'M4 5v6h6m-6 0q5-7 12-4 5 2 5 10',
  redo: 'M20 5v6h-6m6 0Q15 4 8 7q-5 2-5 10',
  dice: 'M6 3h12q3 0 3 3v12q0 3-3 3H6q-3 0-3-3V6q0-3 3-3M8 8h.3m7.7 0h.3M12 12h.3M8 16h.3m7.7 0h.3',
  clear: 'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15m-9 4v7m4-7v7',
  controls: 'M3 7h4m4 0h10M3 17h10m4 0h4M7 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
};
export function icon(key) {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
}
for (const el of document.querySelectorAll('[data-icon]')) {
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon));
}
