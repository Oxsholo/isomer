'use client';

import { useEffect, useState } from 'react';
import EffectView from '@/fx/EffectView';
import { getEngine } from '@/fx/engine';
import { defaultKnobs, effects, getEffect, lettering, type Effect, type Knobs } from '@/lib/catalog';

// The poster capture's page (scripts/capture-posters.mjs; removed from the published site after it runs). One effect,
// live, in a box exactly the layout size of the shape being captured (scale 1), with no poster: the very view the site
// shows, through the same engine and demo host. The engine holds it on its first shown frame (holdOnShow), the frame
// pinned to the poster moment, and that is what is captured.
//   /capture?fx=<name>&w=<layout width>&h=<layout height>&dpr=<the view's maxDpr>&plain=1 (the effect alone)
//   &fixed=1 lays the demo out at exactly w x h whatever its content needs (the phone frame); &offset=<s> and
//   &preset=<i> as the view that shows it passes them (Bands.tsx)
//   &card=1 with the knobs its catalogue card plays with (cardKnobs); &dens=<d> its effect drawn at d pixels per layout
//   pixel and shrunk onto the screen's grid, as a card under its poster draws it (EffectView density)
//   &fx=lettering (the home page's Gilt heading, plain, transparent); &hold=0 lets it play (poster-check's phone test)
export default function Capture() {
  const [q, setQ] = useState<{ e: Effect; w: number; h: number; dpr: number; plain: boolean; fixed: boolean; offset: number; knobs?: Knobs; dens?: number } | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const name = p.get('fx') ?? '';
    const gilt = getEffect('gilt');
    const e = name === 'lettering' && gilt && lettering.name ? { ...gilt, name: lettering.name, poster: null, placeholder: null, demo: false, bg: 'transparent' } : effects.find((x) => x.name === name);
    if (!e) return;
    getEngine().holdOnShow = p.get('hold') !== '0';
    const preset = p.get('preset') === null ? null : e.note?.presets?.[Number(p.get('preset'))];
    setQ({
      e: { ...e, poster: null, placeholder: null, demoPosters: null, plainPosters: null }, w: Number(p.get('w')), h: Number(p.get('h')), dpr: Number(p.get('dpr') ?? 1.5),
      plain: p.get('plain') === '1' || name === 'lettering', fixed: p.get('fixed') === '1', offset: Number(p.get('offset') ?? 0),
      dens: p.get('dens') ? Number(p.get('dens')) : undefined,
      knobs: preset ? { ...defaultKnobs(e), ...preset.knobs } : p.get('card') === '1' && e.cardKnobs ? { ...defaultKnobs(e), ...e.cardKnobs } : undefined,
    });
  }, []);
  if (!q) return null;
  // Nothing of the site's own page shows: behind a transparent capture (the Gilt heading) its header was captured
  // into the poster, and showed on the home page until the heading went live.
  return (
    <div id="capture" style={{ position: 'fixed', left: 0, top: 0, width: q.w, height: q.h, zIndex: 2147483647, background: q.e.bg }}>
      <style>{'body *:not(#capture):not(#capture *){visibility:hidden!important}#capture{visibility:visible!important}'}</style>
      <EffectView effect={q.e} demo={!q.plain} knobs={q.knobs} offset={q.offset} maxDpr={q.dpr} maxScale={1} minHeight={q.h} designWidth={q.fixed ? q.w : undefined} density={q.dens} title="capture" />
    </div>
  );
}
