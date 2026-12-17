'use client';

import Link from 'next/link';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { baseFrames, frameAt, proofMoment, rawNumbers, rigLine, VERDICT_WORD, verdictOf, type Effect } from '@/lib/catalog';
import { Arrow, SeamIc } from './icons';
import { travelled } from '@/lib/pointer';

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;

// The one way a parity score appears on the site: the mark, the number with one decimal, a verdict word.
// Hover (or tap) opens a sheet with the raw numbers and the browser and simulator captures of one moment with a
// seam between them. The badge has a fixed size per variant and never moves; the sheet floats over the page.
//   t       scope the badge to one captured moment (the parity page's scrubber); default: the whole check.
//   variant score a deliberate mistake instead of the base check (the parity page's wrong-knob toggle).
//   proof   listen for "See the proof" buttons for this effect (window event isomer:proof, detail = name).
export default function ParityBadge({ effect, size = 'sm', t, variant, onDemo = false, proof = false }: {
  effect: Effect;
  size?: 'sm' | 'md' | 'lg';
  t?: number;
  variant?: string;
  onDemo?: boolean;
  proof?: boolean;
}) {
  const p = effect.parity;
  const frame = p && t !== undefined ? frameAt(p, t, variant ?? 'base') : null;
  const score = !p ? null : t !== undefined ? frame?.headline ?? null : variant ? p.variants?.[variant]?.minHeadline ?? null : p.summary.minHeadline;
  const verdict = verdictOf(score, p?.summary.passLine);
  const word = VERDICT_WORD[verdict];
  const shown = useCount(score, size === 'lg');
  const num = shown === null ? '--.-' : shown.toFixed(1);

  const badge = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState<null | 'hover' | 'pinned'>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const carried = useRef(false);
  const later = (fn: () => void, ms: number) => { clearTimeout(timer.current); timer.current = setTimeout(fn, ms); };

  useEffect(() => {
    if (!proof) return;
    const on = (e: Event) => { if ((e as CustomEvent).detail === effect.name) { setOpen('pinned'); badge.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } };
    addEventListener('isomer:proof', on);
    return () => removeEventListener('isomer:proof', on);
  }, [proof, effect.name]);

  const toggle = (e: React.SyntheticEvent) => {
    // Inside a card the badge must not follow the card's link.
    e.preventDefault();
    e.stopPropagation();
    setOpen((o) => (o === 'pinned' ? null : 'pinned'));
  };

  // no current record: no mark at all (sync-effects.mjs passes parity only for a current passing record)
  if (!p) return null;
  return (
    <>
      <span
        ref={badge}
        className={`badge${onDemo ? ' on-demo' : ''}`}
        data-size={size}
        data-verdict={verdict}
        data-badge={effect.name}
        data-score={score ?? 'pending'}
        role="button"
        tabIndex={0}
        aria-expanded={!!open}
        aria-label={`Match score ${num} out of 100. ${word}. Pass mark ${p.summary.passLine}. Show the proof`}
        onClick={toggle}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') toggle(e); if (e.key === 'Escape') setOpen(null); }}
        // (only when the pointer itself moved onto it: a badge the page scrolls under a still pointer opens nothing)
        // (carried under a still pointer, it waits for the pointer's first move over it)
        onPointerEnter={(e) => { if (e.pointerType === 'mouse' && open !== 'pinned') { if (travelled(e.nativeEvent)) later(() => setOpen((o) => o ?? 'hover'), 140); else carried.current = true; } }}
        onPointerMove={(e) => { if (e.pointerType === 'mouse' && carried.current && travelled(e.nativeEvent)) { carried.current = false; later(() => setOpen((o) => o ?? 'hover'), 140); } }}
        onPointerLeave={(e) => { carried.current = false; if (e.pointerType === 'mouse') later(() => setOpen((o) => (o === 'hover' ? null : o)), 180); }}
      >
        <svg className="mk" viewBox="0 0 15 11" fill="none" aria-hidden="true"><circle cx="5.2" cy="5.5" r="4.3" stroke="currentColor" strokeWidth="1.2" /><circle cx="9.8" cy="5.5" r="4.3" stroke="currentColor" strokeWidth="1.2" /><path d="M7.5 1.85a4.3 4.3 0 0 1 0 7.3a4.3 4.3 0 0 1 0-7.3Z" fill={verdict === 'fail' ? 'var(--fail)' : verdict === 'pending' ? 'currentColor' : 'var(--accent)'} /></svg>
        <span className="num">{num}</span>
        <span className="word">{word}</span>
      </span>
      {open && (
        <Sheet
          effect={effect}
          anchor={badge}
          t={t}
          variant={variant}
          onEnter={() => clearTimeout(timer.current)}
          onLeave={() => { if (open === 'hover') later(() => setOpen(null), 180); }}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

// The large badge counts to a new score (the parity page's wrong-knob toggle) instead of jumping. Only the
// digits change; the box they sit in has a fixed width.
function useCount(score: number | null, animate: boolean): number | null {
  const [shown, setShown] = useState(score);
  const from = useRef(score);
  useEffect(() => {
    if (!animate || score === null || from.current === null || matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(score); from.current = score; return; }
    const a = from.current, b = score, t0 = performance.now(), dur = 600;
    let raf = 0;
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      const v = a + (b - a) * e;
      from.current = v;
      setShown(Math.round(v * 10) / 10);
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [score, animate]);
  return animate ? shown : score;
}

function Sheet({ effect, anchor, t, variant, onEnter, onLeave, onClose }: {
  effect: Effect;
  anchor: React.RefObject<HTMLSpanElement | null>;
  t?: number;
  variant?: string;
  onEnter: () => void;
  onLeave: () => void;
  onClose: () => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const p = effect.parity;
  const at = t ?? proofMoment(effect);

  const place = useCallback(() => {
    const a = anchor.current, s = el.current;
    if (!a || !s) return;
    const r = a.getBoundingClientRect();
    const w = s.offsetWidth, h = s.offsetHeight, gap = 8, edge = 12;
    // Under the badge if it fits, else over it; if neither, as near the badge as keeps the whole sheet on screen
    // (it may cover the badge then). The sheet is never taller than the screen (globals.css).
    const top = r.bottom + gap + h <= innerHeight - edge ? r.bottom + gap
      : r.top - gap - h >= edge ? r.top - gap - h
      : Math.max(edge, Math.min(innerHeight - edge - h, r.bottom + gap));
    const left = Math.min(Math.max(edge, r.left), innerWidth - w - edge);
    setPos({ left, top });
  }, [anchor]);
  useIso(() => { place(); }, [place]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const down = (e: PointerEvent) => { if (!el.current?.contains(e.target as Node) && !anchor.current?.contains(e.target as Node)) onClose(); };
    addEventListener('scroll', place, true);
    addEventListener('resize', place);
    addEventListener('keydown', key);
    addEventListener('pointerdown', down);
    return () => { removeEventListener('scroll', place, true); removeEventListener('resize', place); removeEventListener('keydown', key); removeEventListener('pointerdown', down); };
  }, [place, onClose, anchor]);

  const frames = p ? (t !== undefined ? p.frames.filter((f) => f.t === t && f.variant === (variant ?? 'base')) : variant ? p.frames.filter((f) => f.variant === variant) : baseFrames(p)) : [];
  const raw = frames.length ? rawNumbers(frames) : null;
  const c = effect.captures;
  const web = at !== null ? (variant ? c.variants?.[variant]?.[String(at)] : c.thumbs?.web[String(at)] ?? c.web[String(at)]) : undefined;
  const ios = at !== null ? (variant ? c.ios[String(at)] : c.thumbs?.ios[String(at)] ?? c.ios[String(at)]) : undefined;

  return createPortal(
    <div
      ref={el}
      className="sheet"
      role="dialog"
      aria-label={`Parity proof for ${effect.title}`}
      style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0, visibility: 'hidden' }}
      onPointerEnter={onEnter}
      onPointerLeave={onLeave}
      data-sheet={effect.name}
    >
      <div className="sheet-head">
        <b>{effect.title}{variant ? `, ${variant.replace(/-/g, ' ')}` : ''}</b>
        <span>{at !== null ? `${t !== undefined ? 'at' : 'shown at'} ${at} s` : 'not checked yet'}</span>
      </div>
      {web && ios ? <Seam web={web} ios={ios} title={effect.title} t={at!} /> : <p className="pending-note">The simulator side appears here once {effect.title} has been checked.</p>}
      {raw && (
        <dl>
          <div><dt>Visible differences</dt><dd>{raw.differ}</dd></div>
          <div><dt>Largest gap</dt><dd>{raw.gap}</dd></div>
          <div><dt>Colour shift</dt><dd>{raw.shift}</dd></div>
        </dl>
      )}
      {p && <p className="rig">{rigLine(p)}{t === undefined && !variant ? ' The score is the lowest across all checked moments.' : ''}</p>}
      <div className="foot">
        <span className="c3">{p ? `Pass line ${p.summary.passLine}` : 'Pending'}</span>
        <Link className="more" href="/method" onClick={onClose}>How it is scored <Arrow className="" /></Link>
      </div>
    </div>,
    document.body,
  );
}

// The browser capture left of the seam, the simulator capture right of it. Drag or use the arrow keys.
export function Seam({ web, ios, title, t, className = '' }: { web: string; ios: string; title: string; t: number; className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(50);
  const drag = useRef(false);
  const move = (cx: number) => {
    const r = wrap.current!.getBoundingClientRect();
    setX(Math.min(96, Math.max(4, ((cx - r.left) / r.width) * 100)));
  };
  return (
    <div
      ref={wrap}
      className={`seam ${className}`}
      data-seam
      role="slider"
      aria-label="Compare Chromium on the left with iOS Simulator on the right"
      aria-valuemin={4}
      aria-valuemax={96}
      aria-valuenow={Math.round(x)}
      tabIndex={0}
      onPointerDown={(e) => { drag.current = true; wrap.current!.setPointerCapture(e.pointerId); move(e.clientX); }}
      onPointerMove={(e) => { if (drag.current) move(e.clientX); }}
      onPointerUp={() => { drag.current = false; }}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') setX((v) => Math.max(4, v - 4)); if (e.key === 'ArrowRight') setX((v) => Math.min(96, v + 4)); }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={web} alt={`${title} in Chromium at ${t} s`} data-side="web" />
      <div className="r" style={{ clipPath: `inset(0 0 0 ${x}%)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={ios} alt={`${title} in iOS Simulator at ${t} s`} data-side="ios" />
      </div>
      <span className="side l">Chromium</span><span className="side rr">iOS Simulator</span>
      <div className="bar" style={{ left: `${x}%` }}><SeamIc /></div>
    </div>
  );
}

