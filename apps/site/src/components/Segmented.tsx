'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { springValue } from '@/fx/spring';

// A segmented control whose pill slides on a spring (stiffness 380, damping ratio 0.82), never a CSS tween.
export type SegItem = { value: string; label: React.ReactNode; aria?: string; count?: number };

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export default function Segmented({ items, value, onChange, label, className = '', attr }: {
  items: SegItem[];
  value: string;
  onChange: (v: string) => void;
  label?: string;
  className?: string;
  attr?: string; // data attribute name put on each button, for tests (data-filter="micro")
}) {
  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const springs = useRef<{ x: ReturnType<typeof springValue>; w: ReturnType<typeof springValue>; placed: boolean } | null>(null);
  const raf = useRef(0);

  const place = (animate: boolean) => {
    const r = root.current, p = pill.current;
    if (!r || !p) return;
    const sel = r.querySelector<HTMLButtonElement>('button[aria-selected="true"]');
    if (!sel) return;
    springs.current ??= { x: springValue({ stiffness: 380, dampingRatio: 0.82 }, 0), w: springValue({ stiffness: 380, dampingRatio: 0.82 }, 0), placed: false };
    const s = springs.current;
    const now = performance.now() / 1000;
    const still = document.documentElement.classList.contains('static') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!animate || !s.placed || still) { s.x.jump(sel.offsetLeft); s.w.jump(sel.offsetWidth); s.placed = true; }
    else { s.x.set(sel.offsetLeft, now); s.w.set(sel.offsetWidth, now); }
    cancelAnimationFrame(raf.current);
    const draw = () => {
      const t = performance.now() / 1000;
      p.style.transform = `translateX(${s.x.at(t).value}px)`;
      p.style.width = `${s.w.at(t).value}px`;
      if (!(s.x.settled(t) && s.w.settled(t))) raf.current = requestAnimationFrame(draw);
    };
    draw();
  };

  useIso(() => { place(true); }, [value]);
  useEffect(() => {
    const r = root.current;
    if (!r) return;
    const ro = new ResizeObserver(() => place(false));
    ro.observe(r);
    document.fonts?.ready.then(() => place(false));
    return () => { ro.disconnect(); cancelAnimationFrame(raf.current); };
  }, []);

  return (
    <div className={`seg ${className}`} role="tablist" aria-label={label} ref={root}>
      <span className="pill" ref={pill} aria-hidden="true" />
      {items.map((it) => (
        <button
          key={it.value}
          type="button"
          role="tab"
          aria-selected={it.value === value}
          aria-label={it.aria}
          {...(attr ? { [`data-${attr}`]: it.value } : {})}
          onClick={() => it.value !== value && onChange(it.value)}
        >
          {it.label}
          {it.count !== undefined && <span className="count">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}
