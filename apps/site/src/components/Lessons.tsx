'use client';

import { useEffect, useRef } from 'react';

// The parity page's "things we learned", each with a small picture that moves. Plain 2D canvas, drawn only
// while on screen; reduced motion draws one telling frame and stops.

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, t: number) => void;

function useCanvas(draw: Draw, still: number) {
  const ref = useRef<HTMLCanvasElement>(null);
  const fn = useRef(draw);
  fn.current = draw;
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('t');
    let raf = 0, on = false, t0 = performance.now();
    const size = () => { const d = Math.min(2, devicePixelRatio || 1); c.width = Math.round(c.clientWidth * d); c.height = Math.round(c.clientHeight * d); };
    const frame = (now: number) => {
      fn.current(ctx, c.width, c.height, reduce ? still : (now - t0) / 1000);
      if (on && !reduce) raf = requestAnimationFrame(frame);
    };
    const io = new IntersectionObserver((es) => {
      const vis = es.some((e) => e.isIntersecting);
      if (vis && !on) { on = true; size(); raf = requestAnimationFrame(frame); }
      if (!vis) { on = false; cancelAnimationFrame(raf); }
    });
    io.observe(c);
    const ro = new ResizeObserver(() => { size(); fn.current(ctx, c.width, c.height, reduce ? still : (performance.now() - t0) / 1000); });
    ro.observe(c);
    return () => { io.disconnect(); ro.disconnect(); cancelAnimationFrame(raf); };
  }, [still]);
  return ref;
}

const ACCENT = [255, 122, 61];
const fract = (x: number) => x - Math.floor(x);
const grey = (v: number) => { const g = Math.round(18 + v * 200); return `rgb(${g},${g - 2},${g - 6})`; };

// pcg2d, the integer hash every effect uses now: the same bits on any GPU.
function pcg(x: number, y: number): number {
  let qx = (x + 16384) >>> 0, qy = (y + 16384) >>> 0;
  qx = (Math.imul(qx, 1664525) + 1013904223) >>> 0; qy = (Math.imul(qy, 1664525) + 1013904223) >>> 0;
  qx = (qx + Math.imul(qy, 1664525)) >>> 0; qy = (qy + Math.imul(qx, 1664525)) >>> 0;
  qx = (qx ^ (qx >>> 16)) >>> 0; qy = (qy ^ (qy >>> 16)) >>> 0;
  qx = (qx + Math.imul(qy, 1664525)) >>> 0;
  qx = (qx ^ (qx >>> 16)) >>> 0;
  return qx / 4294967296;
}

// The same float hash evaluated twice: once rounding the argument to 32 bits first (one GPU), once not (the
// other). Identical at small inputs; as time grows, the last bit of the argument is magnified into a different
// cell. Then the integer hash, where both agree on every cell.
export function HashDrift() {
  const COLS = 26, ROWS = 11, CYCLE = 11;
  const label = useRef<HTMLSpanElement>(null);
  const code = useRef<HTMLElement>(null);
  const ref = useCanvas((ctx, w, h, t) => {
    const k = t % CYCLE;
    const integer = k > 8;
    const scale = Math.pow(10, Math.min(1, k / 7) * 4.3);   // 1 .. 20000
    const gap = Math.round(w * 0.04), pw = (w - gap * 3) / 2, cell = Math.min(pw / COLS, (h - gap * 2.6) / ROWS);
    const ox = [gap, gap * 2 + pw], oy = gap;
    ctx.fillStyle = '#0a0a0b';
    ctx.fillRect(0, 0, w, h);
    let differ = 0;
    for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) {
      const x = (i * 0.1291 + j * 0.7823 + 0.31) * scale;
      let a: number, b: number;
      if (integer) { a = b = pcg(i, j); }
      else {
        a = fract(Math.fround(Math.fround(Math.sin(Math.fround(x))) * 43758.5453));
        b = fract(Math.sin(x) * 43758.5453);
      }
      const off = Math.abs(a - b) > 0.02;
      if (off) differ++;
      for (let side = 0; side < 2; side++) {
        const v = side ? b : a;
        const px = ox[side] + i * cell + (pw - COLS * cell) / 2, py = oy + j * cell;
        ctx.fillStyle = grey(v);
        ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
        if (side && off) { ctx.strokeStyle = `rgb(${ACCENT.join(',')})`; ctx.lineWidth = Math.max(1, cell * 0.09); ctx.strokeRect(px + 1.5, py + 1.5, cell - 3, cell - 3); }
      }
    }
    if (code.current) code.current.textContent = integer ? 'pcg2d(p)' : 'fract(sin(x) * 43758.5)';
    if (label.current) label.current.textContent = `${Math.round((differ / (COLS * ROWS)) * 100)}% of cells differ`;
  }, 7.5);
  return (
    <div className="lesson wide" data-lesson="hash">
      <div className="pic">
        <canvas ref={ref} aria-label="The same hash on two GPUs: identical cells at first, then the right side diverging" />
        <span className="lbl l">Metal</span>
        <span className="lbl r"><code ref={code}>fract(sin(x) * 43758.5)</code><span ref={label} /></span>
      </div>
      <div className="txt">
        <h3>The same hash, two GPUs</h3>
        <p>The usual shader noise is <code>fract(sin(x) * 43758.5)</code>. One GPU rounds a multiply and add once, the other twice, so the last bit differs. A hash exists to blow up tiny differences, so it did: Aurora, our first test effect, scored 81. Integer hashes only now, and the build rejects the float kind.</p>
      </div>
    </div>
  );
}

// A comparison that lands exactly on a tie: one side rounds the division up, the other down.
export function Ties() {
  const N = 15;
  const ref = useCanvas((ctx, w, h, t) => {
    ctx.fillStyle = '#0a0a0b';
    ctx.fillRect(0, 0, w, h);
    const gap = w * 0.06, pw = (w - gap * 3) / 2, cell = Math.min(pw, h - gap * 2) / N;
    const flip = Math.floor(t / 0.9) % 2 === 1;
    for (let side = 0; side < 2; side++) {
      const ox = gap + side * (pw + gap) + (pw - N * cell) / 2, oy = (h - N * cell) / 2;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const gx = (i - (N - 1) / 2) / (N - 1), gy = (j - (N - 1) / 2) / (N - 1);
        const d = 0.5 - Math.abs(gx) - Math.abs(gy);
        const tie = Math.abs(d) < 1e-9 || Math.abs(Math.abs(d) - 0) < 0.036;
        let inside = d > 0;
        if (tie && side === 1 && flip) inside = !inside;
        ctx.fillStyle = tie && side === 1 && flip ? `rgb(${ACCENT.join(',')})` : inside ? '#c9c4bb' : '#1a1a1d';
        ctx.fillRect(ox + i * cell + 1, oy + j * cell + 1, cell - 2, cell - 2);
      }
    }
  }, 1.2);
  return (
    <div className="lesson" data-lesson="ties">
      <div className="pic"><canvas ref={ref} aria-label="A diamond drawn on two GPUs, the edge cells flipping on one side" /><span className="lbl l">Metal</span><span className="lbl r">ANGLE</span></div>
      <div className="txt">
        <h3>Never land on a tie</h3>
        <p>If a test can come out exactly equal, the two GPUs round it differently and the edge flips. Pick the branch with whole numbers, or leave a margin.</p>
      </div>
    </div>
  );
}

// The diff tool's default let a 37 out of 255 error through.
export function Threshold() {
  const ref = useCanvas((ctx, w, h, t) => {
    ctx.fillStyle = '#0a0a0b';
    ctx.fillRect(0, 0, w, h);
    const strict = Math.floor(t / 2.4) % 2 === 1;
    const pad = w * 0.08, sw = (w - pad * 3) / 2, sh = h * 0.5, y = h * 0.16;
    ctx.fillStyle = 'rgb(255,122,61)';
    ctx.fillRect(pad, y, sw, sh);
    ctx.fillStyle = 'rgb(255,122,98)';
    ctx.fillRect(pad * 2 + sw, y, sw, sh);
    // the verdict row under the swatches
    const ry = y + sh + h * 0.08, rh = h * 0.1;
    ctx.fillStyle = strict ? 'rgb(255,90,82)' : '#2a2a2e';
    const k = strict ? Math.min(1, ((t % 2.4) / 0.5)) : 1;
    ctx.fillRect(pad, ry, (w - pad * 2) * k, rh);
    ctx.fillStyle = '#f3f1ec';
    ctx.font = `${Math.round(h * 0.075)}px "Mona Sans", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText(strict ? 'Isomer checker: 37 of 255 apart, caught' : 'Default threshold: no difference found', pad + h * 0.04, ry + rh / 2 + h * 0.13);
  }, 3.6);
  return (
    <div className="lesson" data-lesson="threshold">
      <div className="pic"><canvas ref={ref} aria-label="Two oranges 37 of 255 apart: the default threshold misses it, the checker does not" /></div>
      <div className="txt">
        <h3>The default forgave 37 out of 255</h3>
        <p>Those two oranges differ by 37 in blue. The diff tool called them the same at its default setting, so the checker runs it far stricter and adds two measures it cannot fool.</p>
      </div>
    </div>
  );
}

// Every effect is also checked with one knob wrong. One lane of real scores, one of wrong-knob scores, on the
// same 0 to 100 line, with the pass line between them.
export function Controls({ rows, total, caught }: { rows: { name: string; base: number; wrong: number[] }[]; total: number; caught: number }) {
  const ref = useCanvas((ctx, w, h, t) => {
    ctx.fillStyle = '#0a0a0b';
    ctx.fillRect(0, 0, w, h);
    const pad = w * 0.07, x = (v: number) => pad + ((w - pad * 2) * v) / 100;
    const laneA = h * 0.34, laneB = h * 0.66, r = Math.max(3, h * 0.022);
    const font = Math.round(h * 0.058);
    ctx.font = `${font}px "Mona Sans", sans-serif`;
    ctx.textBaseline = 'middle';
    // the 0..100 line and the pass line
    ctx.fillStyle = 'rgba(243,241,236,0.12)';
    ctx.fillRect(pad, laneA, w - pad * 2, 1);
    ctx.fillRect(pad, laneB, w - pad * 2, 1);
    ctx.fillStyle = 'rgba(243,241,236,0.45)';
    ctx.fillRect(x(95), h * 0.16, Math.max(1, w * 0.002), h * 0.68);
    ctx.fillText('pass line 95', x(95) - font * 6.2, h * 0.12);
    ctx.fillStyle = 'rgba(243,241,236,0.45)';
    ctx.fillText('0', pad - font * 0.3, h * 0.9);
    ctx.fillText('100', x(100) - font * 1.4, h * 0.9);
    const ease = (k: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
    rows.forEach((row, i) => {
      const k = ease((t - i * 0.05) / 0.9);
      const jitter = ((i * 7) % 5 - 2) * r * 0.7;
      ctx.fillStyle = `rgb(${ACCENT.join(',')})`;
      ctx.beginPath(); ctx.arc(x(row.base * k), laneA + jitter, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgb(255,90,82)';
      row.wrong.forEach((v, j) => { ctx.beginPath(); ctx.arc(x(v + (100 - v) * (1 - k)), laneB + jitter + j * r * 1.2, r, 0, Math.PI * 2); ctx.fill(); });
    });
    ctx.fillStyle = 'rgba(243,241,236,0.62)';
    ctx.fillText('Real score', pad, laneA - h * 0.1);
    ctx.fillText('One knob wrong', pad, laneB - h * 0.1);
  }, 3);
  return (
    <div className="lesson wide" data-lesson="controls">
      <div className="pic"><canvas ref={ref} aria-label="For every effect, the real score next to the score with one knob wrong" /></div>
      <div className="txt">
        <h3>A check that cannot fail proves nothing</h3>
        <p>Every effect is checked again with one knob deliberately wrong. The real scores sit at the top of the line; the wrong ones fall off it. {caught} of {total} caught.</p>
      </div>
    </div>
  );
}
