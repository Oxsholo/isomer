'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { defaultKnobs, posterFile, POSTER_DENSITIES, shapeFor, type Effect, type Knobs, type Posters } from '@/lib/catalog';
import { getEngine, type View } from './engine';

const useIso = typeof window === 'undefined' ? useEffect : useLayoutEffect;
// The widest box that shows a natural slot's phone layout (Bands.tsx: its section's height follows the same rule).
export const NATURAL_MAX = 500;
// The natural shape (n<width>, scripts/poster-shapes.mjs NATURAL_SHAPES) a box of width W shows: the narrowest at or
// above W, so it is shown at 98% of its size or more.
export function naturalKey(posters: Posters | null | undefined, W: number): string | null {
  const ws = Object.keys(posters ?? {}).filter((k) => /^n\d+$/.test(k)).map((k) => Number(k.slice(1))).sort((a, b) => a - b);
  const w = ws.find((x) => x >= W) ?? ws[ws.length - 1];
  return w === undefined ? null : `n${w}`;
}

// One live view of an effect through the page's shared WebGL2 context (./engine.ts).
//   demo: on its real content. web/demo.js runs in the demo host iframe.
//   plain: the effect alone (the full-bleed sections, the lettering).
// Poster and live are one picture. A view with captured posters (scripts/capture-posters.mjs) lays its demo (or its
// canvas) out at exactly the layout its poster was captured at, for the view's shape (eleven by width over height,
// `p` the phone frame at 402 wide, `n` a natural phone slot), scaled to cover the view and centred on the device
// pixel grid; the poster is placed with the same numbers. The poster is the capture of that very live layer at the
// pinned first frame (engine.ts: shown), so when the view plays its live layer replaces the poster with the same
// picture. A view that does not play keeps its poster. With `natural`, a box at most NATURAL_MAX wide shows the
// phone layout (`n`, 402 wide and as tall as its content) scaled to the box's width; its section takes its height
// from that shape, from the first paint.
export default function EffectView({
  effect, knobs, demo = true, offset = 0, fixed = null, maxDpr = 1.5, follow = true, href, minHeight, maxScale = 1, designWidth,
  live = true, onDemand = false, mirror = null, inert = false, onView, title, reload = 0, natural, onGrow, onPinned, density,
}: {
  effect: Effect;
  knobs?: Knobs;
  demo?: boolean;
  offset?: number;
  fixed?: number | null;
  maxDpr?: number;
  // The pixels per layout pixel its effect is drawn at, for a view with no poster to match (the capture page drawing
  // scripts/screen-check.mjs's reference as a card draws it: engine.ts gridOf()).
  density?: number;
  follow?: boolean;
  // With href the view is the face of a link (a catalog card): the demo takes no clicks, so the whole card is a
  // real link, and the card's pointer is handed to the demo so hover-reactive effects still follow it.
  href?: string;
  minHeight?: number;
  maxScale?: number;
  designWidth?: number;
  // Live: drawn every frame on screen. Still: plays to its poster moment, then stops (./engine.ts).
  live?: boolean;
  // A catalogue card: it is its still picture and nothing else (no demo page, no canvas, no view in the engine) unless
  // it is being played (`live`). Its live view is made when it is played; the poster stands until that view has drawn
  // its first frame at the poster moment, then fades to it. When it stops, the poster shows again at once and the view
  // is let go: played again, it is made again from the poster moment.
  onDemand?: boolean;
  // Show this other view's moment and live inputs (the phone frame follows the browser frame).
  mirror?: View | null;
  inert?: boolean;
  onView?: (v: View | null) => void;
  title?: string;
  reload?: number;
  natural?: number;
  // With `natural`: the height the box needs for the whole demo, or null when it fits (or the box is wider).
  onGrow?: (h: number | null) => void;
  // At the first frame shown after it starts (engine.ts: View.onPinned), synchronously: the poster capture holds there.
  onPinned?: () => void;
}) {
  const router = useRouter();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const view = useRef<View | null>(null);
  const hrefRef = useRef(href);
  hrefRef.current = href;
  const onViewRef = useRef(onView);
  onViewRef.current = onView;
  const onGrowRef = useRef(onGrow);
  onGrowRef.current = onGrow;
  const onPinnedRef = useRef(onPinned);
  onPinnedRef.current = onPinned;
  const [viewId, setViewId] = useState<string | null>(null);
  const [fit, setFit] = useState<{ s: number; w: number; h: number; x?: number; y?: number; img?: string; dens?: number } | null>(null);
  // Whether it has a live view at all (always, unless it is a catalogue card that is not being played).
  const mounted = !onDemand || live;
  // How tall the demo's content turned out to be (reported by the host after layout). Only ever grows.
  const [need, setNeed] = useState(0);

  const inFrame = demo && effect.demo;
  const all = knobs ?? defaultKnobs(effect);
  const knobKey = JSON.stringify(all);
  // demo.js reads colour knobs once, for its own DOM (an accent dot, a paper colour); reload it when they change.
  // A DOM scene draws itself from the knobs it was handed, so any knob reloads it.
  const dom = effect.mount === 'dom';
  const colourKey = dom ? knobKey : JSON.stringify(effect.knobs.filter((k) => k.type === 'color').map((k) => all[k.name]));
  const [frameKey, setFrameKey] = useState(colourKey);
  useEffect(() => {
    if (colourKey === frameKey) return;
    const t = setTimeout(() => setFrameKey(colourKey), 280);
    return () => clearTimeout(t);
  }, [colourKey, frameKey]);

  const minH = Math.max(minHeight ?? effect.note.demoMinHeight ?? 560, need);
  // A demo with shaped posters is laid out exactly as its poster for this view's shape was (scripts/sync-effects.mjs,
  // DEMO_SHAPES): at that layout size, scaled to cover the view and centred, as the poster is (background-size:
  // cover). Poster and live are then the same layout at the same scale and crop, so the crossfade moves nothing.
  const posters = (inFrame ? effect.demoPosters : effect.plainPosters) ?? null;
  useIso(() => {
    if (!box.current || (!inFrame && !posters)) return;
    const el = box.current;
    // The new size written onto the page at once, in the resize observer's own turn, before the browser paints: left to
    // the next render, a resized card showed its pictures at the old size for a frame or more (WebKit, widening).
    const paint = (f: { s: number; w: number; h: number; x?: number; y?: number; img?: string }) => {
      const ds = el.querySelector<HTMLElement>(':scope > .fxv-live .demo-scale');
      if (ds) { ds.style.width = `${f.w}px`; ds.style.height = `${f.h}px`; ds.style.transform = `translate(${f.x ?? 0}px, ${f.y ?? 0}px) scale(${f.s})`; }
      const po = el.querySelector<HTMLElement>(':scope > .fxv-poster[data-shaped]');
      if (po && f.img) { po.style.backgroundImage = f.img; po.style.backgroundSize = `${f.w * f.s}px ${f.h * f.s}px`; po.style.backgroundPosition = `${f.x ?? 0}px ${f.y ?? 0}px`; }
    };
    const measure = () => {
      const W = el.clientWidth, H = el.clientHeight;
      if (!W || !H) return;
      if (posters) {
        // a natural slot: the narrowest natural shape at or above the box's exact width (as poster-shapes.css picks it)
        const Wx = parseFloat(getComputedStyle(el).width) || W;
        const nk = natural && Wx <= NATURAL_MAX ? naturalKey(posters, Wx) : null;
        const nat = !!nk;
        const key = nk ?? (designWidth ? 'p' : shapeFor(W / H)), shape = posters[key] ?? posters.p;
        const wk = document.documentElement.dataset.engine === 'webkit';
        const w = wk ? shape[4] : shape[1], h = wk ? shape[5] : shape[2];
        // The offset on the device's pixel grid, the same for the poster (its background position) and the live layer.
        const dp = window.devicePixelRatio || 1;
        const s = nat ? Wx / w : Math.max(W / w, H / h);
        const x = nat ? 0 : Math.round(((W - w * s) / 2) * dp) / dp, y = nat ? 0 : Math.round(((H - h * s) / 2) * dp) / dp;
        // the poster drawn at the density it is shown at, or the next above it (scripts/poster-shapes.mjs DENSITIES)
        // (on screen: its layout scale, the device's pixel ratio, and any scale on the way, the phone frame's). WebKit
        // draws a scaled frame at the scale it is shown and puts each line of text on that grid's whole pixels: its
        // poster is the one drawn at the device's ratio, whose lines land closest (on Chromium's rule, 90 WebKit views
        // drifted by a pixel at the switch instead of 64).
        const shrink = el.offsetWidth ? el.getBoundingClientRect().width / el.offsetWidth : 1;
        const shown = wk ? dp : s * dp * shrink, d = [...POSTER_DENSITIES].sort((a, b) => a - b).find((q) => q >= shown * 0.98) ?? Math.max(...POSTER_DENSITIES);
        // (over the file the stylesheet already chose for this shape, poster-shapes.css: until this one has loaded, that
        // one shows, and a card is never an empty box while its picture changes file)
        const img = `url(${posterFile(wk ? shape[3] : shape[0], d, shape[6])}), var(--${wk ? 'q' : 'p'}-${posters[key] ? key : 'p'})`;
        // The live effect is drawn on the same pixel grid as its poster's: the poster's canvas was drawn at d pixels per
        // layout pixel (capped at maxDpr, as the capture page's engine does), and so is the live one's effect, then
        // shrunk onto the screen's grid through a box filter, as the poster image is (engine.ts gridOf(), draw()). Drawn
        // on another grid, or shrunk by the compositor, per-pixel grain and flares differ (Grainient, Lightleak).
        const dens = Math.min(d, maxDpr);
        paint({ s, w, h, x, y, img });
        setFit((f) => (f && f.s === s && f.w === w && f.h === h && f.x === x && f.y === y && f.img === img && f.dens === dens ? f : { s, w, h, x, y, img, dens }));
        return;
      }
      const real = !!natural && W <= natural;
      onGrowRef.current?.(real && need > 0 ? need : null);
      const s = real ? 1 : designWidth ? W / designWidth : Math.min(maxScale, H / minH);
      paint({ s, w: W / s, h: H / s });
      setFit((f) => (f && f.s === s && f.w === W / s && f.h === H / s ? f : { s, w: W / s, h: H / s }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [inFrame, minH, maxScale, designWidth, natural, need, posters, maxDpr]);
  const fitRef = useRef(fit);
  fitRef.current = fit;
  // A plain view whose canvas is laid out at its poster's shape: the engine sizes it from its new box.
  useEffect(() => { if (!inFrame && fit && view.current && canvas.current) getEngine().resizeAll(); }, [inFrame, fit]);
  useEffect(() => { if (view.current) view.current.density = fit?.dens ?? density ?? null; getEngine().resizeAll(); }, [fit, density]);

  useEffect(() => {
    if (!mounted) return;
    const engine = getEngine();
    const v = engine.addView({
      effect: effect.name,
      knobs: JSON.parse(knobKey),
      inputs: effect.inputs,
      posterT: effect.posterT,
      offset,
      fixed,
      maxDpr,
      live,
      pointer: inFrame ? null : effect.pointer,
      pointerHost: inFrame ? null : box.current,
      onClick: () => { if (hrefRef.current) router.push(hrefRef.current); },
      onMeasure: (h) => setNeed((n) => (h > n + 2 ? Math.ceil(h + 24) : n)),
      dom,
      restOnPoster: onDemand,
    });
    view.current = v;
    v.density = fitRef.current?.dens ?? density ?? null;
    if (!inFrame && canvas.current) engine.attachCanvas(v, canvas.current, canvas.current);
    if (onPinnedRef.current) v.onPinned = () => onPinnedRef.current?.();
    setViewId(v.id);
    onViewRef.current?.(v);
    const el = box.current;
    return () => {
      engine.removeView(v); view.current = null; onViewRef.current?.(null);
      // released (or rebuilt): its demo document goes with it, and the poster shows again
      setViewId(null);
      for (const a of ['data-ready', 'data-live']) el?.removeAttribute(a);
    };
    // A view is rebuilt only when what it shows changes kind; knobs and policy go to the live view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effect.name, inFrame, mounted]);

  useEffect(() => { if (view.current) getEngine().setKnobs(view.current, JSON.parse(knobKey)); }, [knobKey, viewId]);
  useEffect(() => { if (view.current) getEngine().setFollow(view.current, follow); }, [follow, viewId]);
  useEffect(() => { if (view.current) getEngine().setLive(view.current, live); }, [live, viewId]);
  useEffect(() => { if (view.current) getEngine().setMirror(view.current, mirror); }, [mirror, viewId]);
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    v.offset = offset;
    v.fixed = fixed;
    v.drawnKey = '';
  }, [offset, fixed]);
  useEffect(() => {
    if (!inFrame || !view.current || !frame.current) return;
    const v = view.current;
    // A fresh demo document: the poster stands in again until its first frame. After Replay it plays from its start.
    v.ready = false;
    v.fromStart = reload > 0;
    box.current?.removeAttribute('data-ready');
    box.current?.removeAttribute('data-live');
    getEngine().attachHostElement(v, frame.current);
  }, [inFrame, viewId, frameKey, reload, fit !== null]);

  // Card mode: forward hover from the card to the demo inside the iframe (see the href note above).
  const linked = !!href;
  useEffect(() => {
    if (!inFrame || !linked || !box.current) return;
    const el = box.current;
    let last: Element | null = null;
    const inner = () => { const f = frame.current; try { return f?.contentWindow && f.contentDocument ? { f, w: f.contentWindow as Window & typeof globalThis, d: f.contentDocument } : null; } catch { return null; } };
    const move = (e: PointerEvent) => {
      const t = inner();
      if (!t) return;
      const r = t.f.getBoundingClientRect();
      const s = t.f.offsetWidth ? r.width / t.f.offsetWidth : 1;
      const x = (e.clientX - r.left) / s, y = (e.clientY - r.top) / s;
      const target = t.d.elementFromPoint(x, y) ?? t.d.documentElement;
      last = target;
      target.dispatchEvent(new t.w.PointerEvent('pointermove', { clientX: x, clientY: y, bubbles: true, composed: true, pointerType: e.pointerType, pointerId: 1, isPrimary: true }));
    };
    const leave = () => {
      const t = inner();
      if (!t) return;
      // pointerleave does not bubble: tell every element the pointer was over, up to the document.
      for (let n: Element | null = last ?? t.d.documentElement; n; n = n.parentElement) n.dispatchEvent(new t.w.PointerEvent('pointerleave', { bubbles: false, pointerType: 'mouse', pointerId: 1, isPrimary: true }));
      last = null;
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerleave', leave); };
  }, [inFrame, linked, viewId]);

  const style = { '--fx-bg': effect.bg, ...(effect.placeholder ? { '--fx-ph': `url(${effect.placeholder})` } : {}) } as React.CSSProperties;
  const shaped = posters;
  // (natural: the n shape until JS knows the box; poster-shapes.css picks by shape otherwise)
  const poster = shaped
    ? <div className="fxv-poster" data-shaped data-natural={natural && naturalKey(shaped, 0) ? '' : undefined} style={{ ...Object.fromEntries(Object.entries(shaped).flatMap(([k, v]) => [[`--p-${k}`, `url(${posterFile(v[0], POSTER_DENSITIES[0], v[6])})`], [`--q-${k}`, `url(${posterFile(v[3], 2, v[6])})`]])), ...(fit && posters ? { backgroundImage: fit.img, backgroundSize: `${fit.w * fit.s}px ${fit.h * fit.s}px`, backgroundPosition: `${fit.x ?? 0}px ${fit.y ?? 0}px` } : {}) } as React.CSSProperties} aria-hidden="true" />
    : effect.poster ? <div className="fxv-poster" style={{ backgroundImage: `url(${effect.poster})` }} aria-hidden="true" /> : null;
  if (inFrame) {
    return (
      <div className="fxv" ref={box} style={style} data-fx={effect.name} data-fx-view={viewId ?? undefined} data-demo="frame" data-linked={linked || undefined} data-inert={inert || undefined}>
        {poster}
        <div className="fxv-live">
          <div className="demo-scale" style={fit ? { width: fit.w, height: fit.h, transform: `translate(${fit.x ?? 0}px, ${fit.y ?? 0}px) scale(${fit.s})` } : { width: '100%', height: '100%' }}>
            {viewId && fit && (
              <iframe
                key={`${viewId}-${frameKey}-${reload}`}
                ref={frame}
                src={`/fx/${effect.name}/frame.html?view=${viewId}`}
                title={title ?? `${effect.title}: ${effect.demoCaption}`}
                tabIndex={-1}
                data-effect={effect.name}
                data-view={viewId}
              />
            )}
          </div>
        </div>
      </div>
    );
  }
  return (
    <div className="fxv" ref={box} style={style} data-fx={effect.name} data-fx-view={viewId ?? undefined} data-demo="plain">
      {poster}
      <div className="fxv-live">
        {posters
          ? <div className="demo-scale" style={fit ? { width: fit.w, height: fit.h, transform: `translate(${fit.x ?? 0}px, ${fit.y ?? 0}px) scale(${fit.s})` } : { width: '100%', height: '100%' }}><canvas className="fx" ref={canvas} aria-hidden="true" /></div>
          : <canvas className="fx" ref={canvas} aria-hidden="true" />}
      </div>
    </div>
  );
}
