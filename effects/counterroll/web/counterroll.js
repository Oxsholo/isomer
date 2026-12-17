// Plain DOM runtime for Counter Roll. The React component (Phase 2) wraps this; the checker drives it directly.
// Three clipped windows; each holds a strip of ten coloured rounded rectangles that springs to its new digit.
import { springValue } from './spring.js';
export const DEFAULTS = { from: 128, to: 347, stiffness: 120, dampingRatio: 0.8, stagger: 0.06 };
export const PALETTE = ['#FF5A5F', '#FF8A3D', '#FFC23D', '#A6E05A', '#3DDC97', '#2BD9FF', '#3D8BFF', '#7C4DFF', '#C04DFF', '#FF4FD8'];
export function digits(n) {
  const v = Math.min(999, Math.max(0, Math.round(n)));
  return [Math.floor(v / 100) % 10, Math.floor(v / 10) % 10, v % 10];
}
// Continuous digit position of each column at time t (0 = digit 0 fills the window).
export function columnPositions(t, knobs = {}) {
  const k = { ...DEFAULTS, ...knobs };
  const a = digits(k.from), b = digits(k.to);
  const spring = { stiffness: k.stiffness, dampingRatio: k.dampingRatio };
  return a.map((d, i) => springValue(spring, d, b[i], 0, t - i * k.stagger).value);
}
export function mount(row) {
  const strips = [];
  for (let i = 0; i < 3; i++) {
    const win = document.createElement('div');
    win.className = 'win';
    win.style.left = `${-62 + 44 * i}px`;
    win.style.top = '-24px';
    const strip = document.createElement('div');
    strip.className = 'strip';
    for (const c of PALETTE) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.style.background = c;
      strip.appendChild(cell);
    }
    win.appendChild(strip);
    row.appendChild(win);
    strips.push(strip);
  }
  return function render(t, knobs = {}) {
    columnPositions(t, knobs).forEach((p, i) => { strips[i].style.transform = `translateY(${-p * 48}px)`; });
  };
}
