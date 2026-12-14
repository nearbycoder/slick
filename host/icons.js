const glyphs = {
  gamepad: '<path d="M8 5h8c4 0 5 4 6 10 .7 4-1.9 5-4 3l-3-3H9l-3 3c-2 2-5 1-4-3C3 9 4 5 8 5zM6 10h4M8 8v4m7-1 .01.01M18 9l.01.01"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  code:'<path d="m7 6-5 6 5 6m10-12 5 6-5 6M14 4l-4 16"/>',
  flat: '<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 15h8v-4h4v4h6"/><path d="M7.5 9h.1" stroke-width="3"/>',
  cube: '<path d="M12 2 21 7v10l-9 5-9-5V7zM3 7l9 5 9-5m-9 5v10"/>',
  studio: '<path d="m12 2 10 5.5L12 13 2 7.5zM2 12l10 5.5L22 12M2 16.5 12 22l10-5.5"/>',
  pause: '<rect x="5" y="4" width="5" height="16" rx="1.7" stroke="none" fill="currentColor"/><rect x="14" y="4" width="5" height="16" rx="1.7" stroke="none" fill="currentColor"/>',
  play: '<path fill="currentColor" d="M6 4.5v15l13-7.5z"/>',
  volume: '<path d="M3 9v6h4l5 4V5L7 9zm13-1q4 4 0 8m3-11q6 7 0 14"/>',
  mute: '<path d="M3 9v6h4l5 4V5L7 9zm13 1 5 5m0-5-5 5"/>',
  restart: '<path d="M3 11a9 9 0 1 1 2.3 7M3 5v6h6"/>',
  full: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  exit: '<path d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/>',
  jump: '<path d="M12 21V5m-7 7 7-8 7 8"/>',
  run: '<path d="m4 5 7 7-7 7m9-14 7 7-7 7"/>',
  center: '<circle cx="12" cy="12" r="7"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  trash: '<path d="M3 6h18M6 6l1 14h10l1-14M9 6V3h6v3M10 10v6m4-6v6"/>',
  copy: '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>',
  undo: '<path d="M4 10h10a6 6 0 0 1 0 12H9M9 4l-6 6 6 6"/>',
  redo: '<path d="M20 10H10a6 6 0 0 0 0 12h5M15 4l6 6-6 6"/>',
  download: '<path d="M12 3v12l5-5m-5 5-5-5M4 16v5h16v-5"/>',
  open: '<path d="M3 19V5h7l2 3h8v3M3 19l3-8h16l-3 8Z"/>',
  grid: '<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18"/>',
  move: '<path d="M2 12h20M12 2v20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3"/>',
  camera: '<path d="M3 7h5l2-3h4l2 3h5v13H3z"/><circle cx="12" cy="13" r="4"/>',
  eye: '<path d="M2 12q10-16 20 0-10 16-20 0z"/><circle cx="12" cy="12" r="3"/>',
  close: '<path d="M5 5l14 14M5 19 19 5"/>',
  down: '<path d="m5 9 7 7 7-7"/>',
  wave: '<path d="M3 9v6m4-9v12m5-15v18m5-15v12m4-9v6"/>',
  note: '<path d="M9 17V5l11-2v13M9 9l11-2"/><ellipse cx="6" cy="17" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/>'
};
export const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]}</svg>`;
export function fillIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach(el => el.innerHTML = icon(el.dataset.icon));
}
export const heart = `<svg viewBox="0 0 40 38" aria-hidden="true"><path fill="currentColor" stroke="#42203c" stroke-width="3.3" d="M20 35Q0 22 3 11C5 2 15 0 20 8C26 0 36 3 37 11Q40 22 20 35Z"/><path fill="#9b163e" opacity=".54" d="M6 18Q20 34 35 15Q34 23 20 33Q9 25 6 18"/><path d="M8 13Q10 7 14 9" stroke="#fffadd" stroke-width="4" stroke-linecap="round" fill="none"/></svg>`;
