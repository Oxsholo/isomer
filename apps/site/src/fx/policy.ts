'use client';

import { useEffect, useState } from 'react';

// Which catalog cards run live. The page's own design effects (the hero, the full-bleed sections) always do;
// cards follow this:
//   a grid showing LIVE_LIMIT cards or fewer: every card is live (still paused off screen, like any view);
//   a bigger grid: each card stands still on its poster moment and plays on hover, or on a first tap;
//   the home page: the cards on screen are live, up to LIVE_LIMIT, the rest stand still.
export const LIVE_LIMIT = 8;

export type CardPolicy = 'auto' | 'viewport';
export type CardMode = 'all' | 'hover' | 'viewport';

export const modeFor = (policy: CardPolicy, shown: number): CardMode => (policy === 'viewport' ? 'viewport' : shown <= LIVE_LIMIT ? 'all' : 'hover');

// The names of the cards most on screen, at most `limit`, recomputed as the page scrolls.
export function useOnScreen(selector: string, attr: string, enabled: boolean, limit = LIVE_LIMIT): Set<string> {
  const [names, setNames] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (!enabled) return;
    const ratios = new Map<string, number>();
    const pick = () => {
      const next = new Set([...ratios].filter(([, r]) => r > 0.15).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([n]) => n));
      setNames((cur) => (cur.size === next.size && [...next].every((n) => cur.has(n)) ? cur : next));
    };
    const io = new IntersectionObserver((es) => {
      for (const e of es) {
        const n = (e.target as HTMLElement).getAttribute(attr);
        if (n) ratios.set(n, e.isIntersecting ? e.intersectionRatio : 0);
      }
      pick();
    }, { threshold: [0, 0.15, 0.35, 0.6, 0.85, 1] });
    document.querySelectorAll<HTMLElement>(selector).forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [selector, attr, enabled, limit]);
  return names;
}
