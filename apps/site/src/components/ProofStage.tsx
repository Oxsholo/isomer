'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { getEffect, type Effect } from '@/lib/catalog';
import ParityBadge from './ParityBadge';
import Segmented from './Segmented';

// The parity page's argument: the browser capture, the simulator capture and the difference between them, at
// every moment the check rendered. The scrubber picks the moment. The wrong-knob switch puts the check's own
// deliberate mistake on the browser side, and the score and the difference show what the checker saw.
// Every image is a capture from the check; nothing here is drawn live.

// Masked in scoring: the simulator's status bar and home indicator (420 and 102 of 2622 rows).
const MASK_TOP = 420 / 2622;
const MASK_BOTTOM = 102 / 2622;
const GAIN = 16;

export type ProofSet = { name: string; variant: string };

export default function ProofStage({ sets }: { sets: ProofSet[] }) {
  const usable = sets.map((s) => ({ ...s, effect: getEffect(s.name)! })).filter((s) => s.effect?.parity && s.effect.captures.variants?.[s.variant]);
  const [pick, setPick] = useState(usable[0]?.name ?? '');
  const set = usable.find((s) => s.name === pick) ?? usable[0];
  if (!set) return null;
  return (
    <div data-proof-stage>
      <div className="proof-top">
        <Segmented items={usable.map((s) => ({ value: s.name, label: s.effect.title }))} value={set.name} onChange={setPick} label="Effect" attr="proof-effect" />
      </div>
      <Proof key={set.name} effect={set.effect} variant={set.variant} />
    </div>
  );
}

function Proof({ effect, variant }: { effect: Effect; variant: string }) {
  const times = useMemo(() => Object.keys(effect.captures.ios).map(Number).sort((a, b) => a - b), [effect]);
  const [i, setI] = useState(Math.max(0, times.indexOf(effect.posterT)));
  const [wrong, setWrong] = useState(false);
  const t = times[i];
  const web = wrong ? effect.captures.variants![variant][String(t)] : effect.captures.web[String(t)];
  const ios = effect.captures.ios[String(t)];
  const what = effect.fixture?.variants.find((v) => v.name === variant)?.knobs ?? {};
  const whatText = Object.entries(what).map(([k, v]) => `${k} ${typeof v === 'number' ? v : String(v).toUpperCase()}`).join(', ');
  const defaults = Object.fromEntries(effect.knobs.map((k) => [k.name, k.default]));
  const wasText = Object.keys(what).map((k) => `${k} ${defaults[k] ?? effect.inputs.find((x) => x.name === k)?.default ?? 0}`).join(', ');

  const track = useRef<HTMLDivElement>(null);
  const drag = useRef(false);
  const at = (x: number) => {
    const r = track.current!.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (x - r.left) / r.width));
    setI(Math.round(f * (times.length - 1)));
  };
  const pct = times.length > 1 ? (i / (times.length - 1)) * 100 : 0;

  // Preload every capture of this effect so scrubbing never waits on the network.
  useEffect(() => {
    for (const x of times) for (const src of [effect.captures.web[String(x)], effect.captures.ios[String(x)], effect.captures.variants?.[variant]?.[String(x)]]) if (src) { const im = new Image(); im.src = src; }
  }, [effect, variant, times]);

  return (
    <>
      <div className="proof">
        <figure>
          <div className="pane">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={web} alt={`${effect.title} in Chromium at ${t} s${wrong ? `, with ${whatText}` : ''}`} data-proof-web />
            <span className={`tag${wrong ? ' wrong' : ''}`}>{wrong ? `Chromium, ${whatText}` : 'Chromium'}</span>
          </div>
          <figcaption><span>{effect.parity!.web.includes('graphics card') ? 'Chromium, graphics card' : 'Chromium, software'}</span><b>{t} s</b></figcaption>
        </figure>
        <figure>
          <div className="pane">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={ios} alt={`${effect.title} in iOS Simulator at ${t} s`} data-proof-ios />
            <span className="tag">iOS Simulator</span>
          </div>
          <figcaption><span>{effect.parity!.device.replace(/, iOS.*$/, '')}</span><b>{t} s</b></figcaption>
        </figure>
        <figure className="heatfig">
          <div className="pane"><Heat a={web} b={ios} /><span className="tag">Difference, {GAIN}x</span></div>
          <figcaption><span>Black means no gap</span><b>Top and bottom masked</b></figcaption>
        </figure>
      </div>
      <div className="proof-bar">
        <ParityBadge effect={effect} size="lg" t={t} variant={wrong ? variant : undefined} />
        <div
          className="scrub" ref={track} role="slider" tabIndex={0} aria-label="Moment" aria-valuemin={0} aria-valuemax={times.length - 1} aria-valuenow={i} aria-valuetext={`${t} s`} data-proof-scrub
          onPointerDown={(e) => { drag.current = true; track.current!.setPointerCapture(e.pointerId); at(e.clientX); }}
          onPointerMove={(e) => { if (drag.current) at(e.clientX); }}
          onPointerUp={() => { drag.current = false; }}
          onKeyDown={(e) => { if (e.key === 'ArrowRight' || e.key === 'ArrowUp') setI((x) => Math.min(times.length - 1, x + 1)); if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') setI((x) => Math.max(0, x - 1)); }}
        >
          <div className="rail" /><div className="fill" style={{ width: `${pct}%` }} />
          {times.map((x, n) => <span key={x} className={`stop${n <= i ? ' on' : ''}`} style={{ left: `${times.length > 1 ? (n / (times.length - 1)) * 100 : 0}%` }}><i>{x} s</i></span>)}
          <span className="handle" style={{ left: `${pct}%` }} />
        </div>
        <div className="wrongrow">
          <div><div>Wrong knob</div><small>{wrong ? `${whatText}, not ${wasText}` : `Sets ${whatText}`}</small></div>
          <button type="button" className="switch" role="switch" aria-checked={wrong} aria-label="Wrong knob" onClick={() => setWrong((w) => !w)} data-wrong />
        </div>
      </div>
    </>
  );
}

// The per-pixel difference between two captures, gained so a 1 in 255 gap is visible, in the accent's ramp.
function Heat({ a, b }: { a: string; b: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    let dead = false;
    const load = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
    Promise.all([load(a), load(b)]).then(([ia, ib]) => {
      const c = canvas.current;
      if (dead || !c) return;
      const w = ia.naturalWidth, h = ia.naturalHeight;
      const read = (im: HTMLImageElement) => { const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0, w, h); return x.getImageData(0, 0, w, h).data; };
      const da = read(ia), db = read(ib);
      c.width = w; c.height = h;
      const ctx = c.getContext('2d')!;
      const out = ctx.createImageData(w, h);
      const top = Math.round(h * MASK_TOP), bottom = h - Math.round(h * MASK_BOTTOM);
      for (let y = 0; y < h; y++) {
        const masked = y < top || y >= bottom;
        for (let x = 0; x < w; x++) {
          const o = (y * w + x) * 4;
          if (masked) {
            const stripe = ((x + y) >> 3) & 1;
            out.data[o] = out.data[o + 1] = out.data[o + 2] = stripe ? 22 : 14; out.data[o + 3] = 255;
            continue;
          }
          const d = Math.max(Math.abs(da[o] - db[o]), Math.abs(da[o + 1] - db[o + 1]), Math.abs(da[o + 2] - db[o + 2]));
          const v = Math.min(1, (d * GAIN) / 255);
          // black, through the accent, to warm white
          out.data[o] = Math.round(10 + v * 245);
          out.data[o + 1] = Math.round(10 + Math.max(0, v - 0.35) * 1.6 * 200 + v * 40);
          out.data[o + 2] = Math.round(11 + Math.max(0, v - 0.6) * 2.4 * 170 + v * 20);
          out.data[o + 3] = 255;
        }
      }
      ctx.putImageData(out, 0, 0);
      c.dataset.ready = '1';
    }).catch(() => {});
    return () => { dead = true; };
  }, [a, b]);
  return <canvas ref={canvas} aria-label="Difference between Chromium and iOS Simulator captures" data-heat />;
}
