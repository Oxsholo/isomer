'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import EffectView from '@/fx/EffectView';
import { getEngine } from '@/fx/engine';
import { modeFor, useOnScreen, type CardMode, type CardPolicy } from '@/fx/policy';
import { categories, defaultKnobs, effects as everything, firstSentence, type Effect } from '@/lib/catalog';
import { fromPress, playOnTap, travelled } from '@/lib/pointer';
import { PlayIc } from './icons';
import ParityBadge from './ParityBadge';
import Segmented from './Segmented';

// Column spans for a 3-column bento, every row full: rows of two (2+1, then 1+2) alternate with rows of
// three; a single card left over takes a whole row.
export function spans(n: number): number[] {
  const out: number[] = [];
  let k = 0, t = 0;
  while (out.length < n) {
    const left = n - out.length;
    if (left === 1) { out.push(3); break; }
    if (k % 2 === 1 && left >= 3 && left !== 4) out.push(1, 1, 1);
    else { out.push(...(t % 2 ? [1, 2] : [2, 1])); t++; }
    k++;
  }
  return out;
}

// A card: the effect live on the thing it is for, its name, one sentence and its badge. In hover mode it is its still
// picture until it is played: the pointer travelling onto it, a tap, or keyboard focus, the most recent of them deciding
// (src/lib/pointer.ts); on touch the first tap plays it, the second opens it; Enter always opens it.
export function EffectCard({ effect, span, i, hidden, mode, live, onHover, blurb = true }: {
  effect: Effect;
  span: number;
  i: number;
  hidden?: boolean;
  blurb?: boolean;
  mode: CardMode;
  live: boolean;
  // Play this card (a name), or stop the one playing if it is this one (null with this card's name as `from`).
  onHover: (name: string | null, from?: string) => void;
}) {
  const href = `/effects/${effect.name}`;
  const el = useRef<HTMLAnchorElement>(null);
  // A card that went live stops again when it leaves the screen: having been on it. (Focus moved by the keyboard
  // plays a card still below the screen, which the browser then scrolls to; the observer's first report, before that
  // scroll, said it was off screen, and stopped it at once: seen in WebKit.)
  useEffect(() => {
    if (mode !== 'hover' || !live || !el.current) return;
    let seen = false;
    const io = new IntersectionObserver((es) => { for (const e of es) { if (e.isIntersecting) seen = true; else if (seen) onHover(null, effect.name); } });
    io.observe(el.current);
    return () => io.disconnect();
  }, [mode, live, onHover, effect.name]);
  return (
    <Link
      ref={el}
      className="card reveal"
      href={href}
      hidden={hidden}
      style={{ '--span': span, '--i': i % 6 } as React.CSSProperties}
      data-card={effect.name}
      data-category={effect.category}
      data-live={live}
      // The mouse: only when the pointer itself travelled onto or off the card (a card carried under a still pointer by
      // a scroll is not played or stopped); one that travelled within the card after such a scroll plays it.
      onPointerEnter={(e) => { if (mode === 'hover' && travelled(e.nativeEvent)) onHover(effect.name); }}
      onPointerMove={(e) => { if (mode === 'hover' && !live && travelled(e.nativeEvent)) onHover(effect.name); }}
      onPointerLeave={(e) => { if (mode === 'hover' && travelled(e.nativeEvent)) onHover(null, effect.name); }}
      // Focus plays it (the keyboard's, or a script's; not the focus a tap or a click gives, which is that press's).
      // Focus moving within the card, onto its badge, is still the card; focus leaving it stops it.
      onFocus={({ currentTarget: card }) => {
        if (fromPress()) return;
        if (mode === 'hover') onHover(effect.name);
        // Safari can stop scrolling as soon as the link touches the viewport.
        // Check the whole card after the browser's own focus scroll, including reverse Tab.
        requestAnimationFrame(() => {
          if (!card.contains(document.activeElement)) return;
          const filters = document.querySelector('.filters[data-sticky]');
          if (!filters) return;
          const top = filters.getBoundingClientRect().bottom + 6;
          const r = card.getBoundingClientRect();
          if (r.top < top) window.scrollBy(0, r.top - top);
          else if (r.bottom > innerHeight - 6 && r.height <= innerHeight - top - 6) window.scrollBy(0, r.bottom - innerHeight + 6);
        });
      }}
      onBlur={(e) => { if (mode === 'hover' && !fromPress() && !e.currentTarget.contains(e.relatedTarget as Node | null)) onHover(null, effect.name); }}
      // Only a previous tap can arm this link. Enter and mouse clicks open it directly.
      onClick={(e) => {
        if (mode === 'hover' && playOnTap(e.currentTarget, e.nativeEvent, live)) { e.preventDefault(); onHover(effect.name); }
      }}
    >
      <div className="preview" data-card-media={effect.name}>
        <EffectView effect={effect} offset={i * 3.7} href={href} live={live} onDemand knobs={effect.cardKnobs ? { ...defaultKnobs(effect), ...effect.cardKnobs } : undefined} />
        {mode === 'hover' && <span className="play" aria-hidden="true"><PlayIc /></span>}
      </div>
      <div className="meta">
        <div className="meta-top">
          <h3>{effect.title}</h3>
          <ParityBadge effect={effect} />
        </div>
        {blurb && <p data-blurb>{firstSentence(effect.description)}</p>}
      </div>
    </Link>
  );
}

// The catalog grid with its category filter. On /effects the filter is kept in ?kind=.
// `only` narrows it to a list (the home page's featured nine, in that order). `dense` is the full catalog's
// layout: equal columns, shorter cards, title and badge only, and the filter bar sticks under the nav.
export default function Catalog({ urlState = false, policy = 'auto', filter = true, only, dense = false }: {
  urlState?: boolean; policy?: CardPolicy; filter?: boolean; only?: Effect[]; dense?: boolean;
}) {
  const all = only ?? everything;
  const [kind, setKind] = useState('all');
  useEffect(() => {
    if (!dense || !/Chrom(e|ium)\//.test(navigator.userAgent)) return;
    // A wheel racing a reload can move Chromium's old compositor surface after its last scroll position has been
    // saved, showing rows it has not painted. Only while the page is leaving is the wheel the page's to cancel: the
    // listener that can cancel it exists from beforeunload on, so at every other time the wheel scrolls without
    // waiting for the page (a listener that can cancel makes each wheel gesture wait for the main thread, up to a
    // shader compile on a machine without parallel compiling). A navigation that does not go ahead (cancelled, or a
    // return from the back/forward cache) gives the wheel back within half a second.
    let timer = 0;
    const stop = (e: WheelEvent) => { if (e.cancelable) e.preventDefault(); };
    const stay = () => { clearTimeout(timer); window.removeEventListener('wheel', stop, true); };
    const leave = () => {
      window.addEventListener('wheel', stop, { capture: true, passive: false });
      clearTimeout(timer);
      timer = window.setTimeout(stay, 500);
    };
    window.addEventListener('beforeunload', leave);
    window.addEventListener('pageshow', stay);
    return () => {
      stay();
      window.removeEventListener('beforeunload', leave);
      window.removeEventListener('pageshow', stay);
    };
  }, [dense]);
  // The one card being played (hover mode): the latest input decides (EffectCard). A card left stops at once and its
  // view is let go: played again, it is made again from its still picture's moment. Every other card is its still
  // picture and nothing else.
  const [hover, setHover] = useState<string | null>(null);
  const onHover = useCallback((name: string | null, from?: string) => setHover((h) => (name !== null ? name : from === undefined || h === from ? null : h)), []);
  useEffect(() => {
    if (!urlState) return;
    const k = new URLSearchParams(location.search).get('kind');
    if (k && categories.includes(k)) setKind(k);
  }, [urlState]);
  const choose = (k: string) => {
    setKind(k);
    setHover(null);
    if (urlState) {
      const u = new URL(location.href);
      if (k === 'all') u.searchParams.delete('kind'); else u.searchParams.set('kind', k);
      history.replaceState(null, '', u);
    }
    requestAnimationFrame(() => getEngine().resizeAll());
  };
  // Every card stays mounted and filtered cards are hidden, so their views survive a filter change.
  const shown = useMemo(() => all.filter((e) => kind === 'all' || e.category === kind), [kind]);
  const mode = modeFor(policy, shown.length);
  const onScreen = useOnScreen('#catalog-grid [data-card]', 'data-card', mode === 'viewport');
  const sp = dense ? shown.map(() => 1) : spans(shown.length);
  const items = [{ value: 'all', label: 'All', count: all.length }, ...categories.map((c) => ({ value: c, label: c, count: all.filter((e) => e.category === c).length }))];
  const isLive = (n: string) => (mode === 'all' ? true : mode === 'viewport' ? onScreen.has(n) : hover === n);
  return (
    <>
      {filter && (
        <div className="filters" data-sticky={dense || undefined}>
          <Segmented items={items} value={kind} onChange={choose} label="Filter effects" attr="filter" />
          <span className="t-small c3" data-catalog-mode={mode}>
            {mode === 'hover' && <><span className="hint-hover">Hover a card to play it</span><span className="hint-touch">Tap a card to play it, tap again to open it</span></>}
          </span>
        </div>
      )}
      <div className="grid" id="catalog-grid" data-mode={mode} data-dense={dense || undefined}>
        {all.map((e, i) => {
          const at = shown.indexOf(e);
          const card = <EffectCard key={e.name} effect={e} span={at >= 0 ? sp[at] : 1} i={i} hidden={at < 0} mode={mode} live={at >= 0 && isLive(e.name)} onHover={onHover} blurb={!dense} />;
          // A wheel can put a whole screen of held reveals in view before the
          // observer runs. Keep the static fallback outside the animated link.
          if (!dense) return card;
          return (
            <div key={e.name} className="card-slot" hidden={at < 0}>
              {/* A small inline image can paint synchronously even on a newly exposed scroll tile. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img alt="" decoding="sync" src={e.placeholder ?? e.poster ?? undefined} />
              {card}
            </div>
          );
        })}
      </div>
    </>
  );
}
