'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';

// The reveal as a card comes into view: the page's entrance (globals.css), a 14 px rise and 600 ms fade, staggered
// along a row, started as the card crosses into the bottom of the screen (8% up). A card is visible at rest in plain
// CSS; this script only adds the reveal on top, and nothing it does can leave a card invisible:
//   - A card waiting below the screen for its rise is held back by an animation (HOLD) whose last keyframe is
//     visible. The script renews it every RENEW_MS while the card is still below the line; if nothing renews it (the
//     page is frozen, the script has stopped), it ends visible HOLD_MS after it was last renewed. The browser's
//     compositor runs it, so that holds whatever the main thread is doing.
//   - At the line the hold becomes the rise, itself an animation that ends visible.
//   - A card that arrives faster than a rise can keep up with is simply there: the page moving faster than
//     FAST_PX_S, the card already more than PAST_PX past the line when the script notices it (a jump, a skipped
//     frame, a busy page answering late), or its hold already over.
// Nothing replays: a card that has been shown is marked (.shown) and keeps no animation.
// Every animation the script makes (holds and rises) is in one registry, `owned`, because CSS cannot override one
// (print and reduced-motion rules stop only the page's own CSS animations). settleAll() cancels every one of them,
// stops the renewal and the observers and marks every card shown, so the page is simply there. It runs when reduced
// motion is switched on, before printing, when the page is left (pagehide: navigating away, or into the back/forward
// cache) or frozen by the browser (freeze), and on unmount; once it has, no hold or rise starts again (switching
// reduced motion back off keeps the page settled: nothing replays).
// A tab that is only hidden (another tab in front) is not settled: there the browser slows the renewal timer to once
// a second or less, so every hold runs out and its card ends visible by itself, and a rise under way finishes. Coming
// back, the visitor finds the page as they left it, and the cards further down still rise as they scroll to them.
const HOLD_MS = 150;
const RENEW_MS = 50;
// A hold is renewed once it has run RENEW_AT_MS, leaving it RENEW_MS of slack for a late timer before it ends.
const RENEW_AT_MS = 40;
// Speed is read over at least this long: at the start of a scroll one frame's move over a few milliseconds would
// read as a fling.
const MIN_WINDOW_MS = 100;
const FAST_PX_S = 1000;
const PAST_PX = 64;
const LINE = 0.92;
const RISE_MS = 600;
const STAGGER_MS = 45;
const RISE_PX = 14;
const EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';
const DOWN: Keyframe = { opacity: 0, transform: `translateY(${RISE_PX}px)` };
const UP: Keyframe = { opacity: 1, transform: 'none' };

export default function Reveal() {
  const path = usePathname();
  useEffect(() => {
    const els = [...document.querySelectorAll<HTMLElement>('.reveal')];
    const still = document.documentElement.classList.contains('restored') || new URLSearchParams(location.search).has('t') || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const shown = (e: Element) => e.classList.add('shown');
    // Cards on screen now are in the page's entrance; it marks them shown when it ends.
    const settle = (e: HTMLElement) => {
      const css = e.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'reveal-rise');
      if (!css.length) { shown(e); return; }
      Promise.all(css.map((a) => a.finished)).then(() => shown(e), () => shown(e));
    };
    if (still || typeof Element.prototype.animate !== 'function') { els.forEach(shown); return; }

    // How fast the page is scrolling: the distance over its last 250 ms of scroll events. On a busy page the next
    // scroll event can be late, so where the page is now counts too; a page that has not moved for 200 ms is still.
    const samples: [number, number][] = [];
    let lastScroll = -1e9;
    const onScroll = () => {
      const now = performance.now();
      samples.push([now, scrollY]);
      while (samples.length > 2 && now - samples[0][0] > 250) samples.shift();
      lastScroll = now;
    };
    const speed = () => {
      if (!samples.length) return 0;
      const now = performance.now(), y = scrollY, [t0, y0] = samples[0], [t1, y1] = samples[samples.length - 1];
      const moving = y !== y1;
      if (!moving && now - lastScroll > 200) return 0;
      const [t, at] = moving ? [now, y] : [t1, y1];
      return (Math.abs(at - y0) * 1000) / Math.max(MIN_WINDOW_MS, t - t0);
    };
    addEventListener('scroll', onScroll, { passive: true });

    // The registry: each card's one script-owned animation, a hold or a rise.
    const owned = new Map<HTMLElement, { a: Animation; kind: 'hold' | 'rise' }>();
    const heldOf = (e: HTMLElement) => { const o = owned.get(e); return o?.kind === 'hold' ? o.a : undefined; };
    const drop = (e: HTMLElement) => { const o = owned.get(e); owned.delete(e); o?.a.cancel(); };
    const waiting = new Set<HTMLElement>();
    let settled = false;
    const hold = (e: HTMLElement) => {
      if (settled || owned.has(e)) return;
      owned.set(e, { a: e.animate([DOWN, { ...DOWN, offset: 0.95 }, UP], { duration: HOLD_MS, fill: 'forwards' }), kind: 'hold' });
    };
    const lapsed = (a: Animation | undefined) => !a || a.playState !== 'running' || Number(a.currentTime ?? 0) >= HOLD_MS * 0.95;
    const finish = (e: HTMLElement) => { waiting.delete(e); line.unobserve(e); band.unobserve(e); view.unobserve(e); onScreen.delete(e); };
    // Shown at rest: its hold (if any) goes, and it is visible.
    const atRest = (e: HTMLElement) => { drop(e); shown(e); finish(e); };
    const rise = (e: HTMLElement, rect: DOMRectReadOnly) => {
      const a = heldOf(e);
      if (settled || lapsed(a) || speed() > FAST_PX_S || rect.top < innerHeight * LINE - PAST_PX) { atRest(e); return; }
      const i = Number(getComputedStyle(e).getPropertyValue('--i')) || 0;
      const r = e.animate([DOWN, UP], { duration: RISE_MS, delay: i * STAGGER_MS, easing: EASE, fill: 'both' });
      a!.cancel();
      owned.set(e, { a: r, kind: 'rise' });
      shown(e);
      finish(e);
      r.finished.then(() => { if (owned.get(e)?.a === r) owned.delete(e); r.cancel(); }, () => {});
    };
    // The design's trigger: crossing into the bottom 8% of the screen.
    const line = new IntersectionObserver((es) => es.forEach((en) => {
      const e = en.target as HTMLElement;
      if (en.isIntersecting && waiting.has(e)) rise(e, en.boundingClientRect);
    }), { rootMargin: `0px 0px -${Math.round((1 - LINE) * 100)}% 0px` });
    // Within a screen below: held back, ready for its rise. Leaving that band (scrolled back up, or jumped past), let
    // go. A hold sets its card RISE_PX lower, so a card at the band's lower edge is let go only once it is further
    // out than that; otherwise it would be let go, move back into the band and be held again, frame after frame.
    const band = new IntersectionObserver((es) => es.forEach((en) => {
      const e = en.target as HTMLElement, r = en.boundingClientRect;
      if (!waiting.has(e)) return;
      if (en.isIntersecting && r.top >= innerHeight * LINE && speed() <= FAST_PX_S && !printing.matches) hold(e);
      else if (!en.isIntersecting && (r.bottom <= 0 || r.top >= (en.rootBounds?.bottom ?? 2 * innerHeight) + RISE_PX) && heldOf(e)) drop(e);
    }), { rootMargin: '0px 0px 100% 0px' });
    // Which waiting cards have any part on screen. A hold that ran out while its card was entirely off screen (a busy
    // page load, say) is held again, as nobody saw it shown; one on screen stays shown.
    const onScreen = new Set<HTMLElement>();
    const view = new IntersectionObserver((es) => es.forEach((en) => {
      if (en.isIntersecting) onScreen.add(en.target as HTMLElement); else onScreen.delete(en.target as HTMLElement);
    }));
    const printing = matchMedia('print');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const renew = setInterval(() => {
      if (settled || printing.matches) return;
      const fast = speed() > FAST_PX_S;
      // A held card is still below the line (crossing it, or leaving the band, ends its hold), so no layout is read.
      for (const [e, { a, kind }] of owned) {
        if (kind !== 'hold' || fast) continue; // a fast page lets holds run out: what it lands on is there
        if (lapsed(a)) { if (a.playState === 'finished' && !onScreen.has(e)) { a.currentTime = 0; a.play(); } continue; }
        if (Number(a.currentTime ?? 0) >= RENEW_AT_MS) a.currentTime = 0; // renewed once partly spent: fewer restarts
      }
    }, RENEW_MS);

    // Everything simply there, now and from now on.
    const settleAll = () => {
      if (settled) return;
      settled = true;
      clearInterval(renew);
      line.disconnect(); band.disconnect(); view.disconnect();
      for (const [e, { a }] of owned) { a.cancel(); shown(e); }
      owned.clear();
      for (const e of waiting) shown(e);
      waiting.clear();
      onScreen.clear();
    };
    const onPrint = () => { if (printing.matches) settleAll(); };
    const onReduced = () => { if (reduced.matches) settleAll(); };
    printing.addEventListener('change', onPrint);
    reduced.addEventListener('change', onReduced);
    addEventListener('beforeprint', settleAll);
    // A card that takes focus (Tab, find in page) while it waits is simply shown: focus never lands on a blank.
    const onFocus = (ev: FocusEvent) => { const e = (ev.target as Element | null)?.closest?.('.reveal') as HTMLElement | null; if (e && waiting.has(e)) atRest(e); };
    document.addEventListener('focusin', onFocus);
    addEventListener('pagehide', settleAll);
    document.addEventListener('freeze', settleAll);

    const watch = (e: HTMLElement) => {
      if (e.classList.contains('shown') || waiting.has(e)) return;
      const r = e.getBoundingClientRect();
      if (r.top < innerHeight * LINE || e.hidden) { settle(e); return; }
      // Entirely below the screen: not part of the page's entrance (nobody sees it), so that ends now; its own
      // reveal comes as it nears.
      if (r.top >= innerHeight) for (const a of e.getAnimations()) if ((a as CSSAnimation).animationName === 'reveal-rise') a.finish();
      waiting.add(e);
      line.observe(e);
      band.observe(e);
      view.observe(e);
    };
    els.forEach(watch);
    // A back/forward restore: the page was settled as it was left (pagehide), so it comes back simply there.
    return () => {
      settleAll();
      removeEventListener('scroll', onScroll);
      printing.removeEventListener('change', onPrint); reduced.removeEventListener('change', onReduced);
      removeEventListener('beforeprint', settleAll); removeEventListener('pagehide', settleAll);
      document.removeEventListener('freeze', settleAll);
      document.removeEventListener('focusin', onFocus);
    };
  }, [path]);
  return null;
}
