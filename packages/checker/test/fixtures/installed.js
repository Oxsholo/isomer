import { shade } from './shade.js';
export function mount(canvas) {
  const ctx = canvas.getContext('2d');
  return t => { ctx.fillStyle = shade(t); ctx.fillRect(0, 0, canvas.width, canvas.height); };
}
