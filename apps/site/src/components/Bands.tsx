'use client';

import Link from 'next/link';
import { useState } from 'react';
import EffectView, { NATURAL_MAX } from '@/fx/EffectView';
import { defaultKnobs, getEffect, reactName, singular, type Effect, type Posters } from '@/lib/catalog';
import { swiftInstall, webInstall } from '@/lib/install';
import { CommandBar } from './Copy';
import { Arrow } from './icons';
import ParityBadge from './ParityBadge';

// The home page's full-bleed sections. Each one is an effect doing the page's design work, live.

// Shallows under one line, with a knob anyone can touch: the light and the code change together.
export function ShallowsBand({ effect }: { effect: Effect }) {
  const presets = effect.note.presets ?? [];
  const [knobs, setKnobs] = useState(() => ({ ...defaultKnobs(effect), ...presets[0]?.knobs }));
  const cell = effect.knobs.find((k) => k.name === 'cellSize');
  const range = effect.note.ranges?.cellSize ?? [60, 320];
  const size = Number(knobs.cellSize ?? cell?.default ?? 140);
  const pct = ((size - range[0]) / (range[1] - range[0])) * 100;
  const accent = String(knobs.accent);
  return (
    <section className="bleed shallows" data-band="shallows">
      <EffectView effect={effect} demo={false} knobs={knobs} maxDpr={1.25} title={`${effect.title}, live`} />
      <div className="over wrap">
        <h2 className="t-display">It&apos;s a shader. It ships as SwiftUI and React.</h2>
        <div className="row">
          <div className="who">
            <ParityBadge effect={effect} onDemo />
            <Link className="caption" href={`/effects/${effect.name}`}><b>{effect.title}</b>{singular(effect.category)}<Arrow className="" /></Link>
          </div>
          <div className="knob" data-knob-live>
            <div className="top"><label htmlFor="live-cell">Cell size</label><output htmlFor="live-cell">{Math.round(size)} pt</output></div>
            <input id="live-cell" type="range" min={range[0]} max={range[1]} step={1} value={size} style={{ '--p': `${pct}%` } as React.CSSProperties}
              onChange={(e) => setKnobs((k) => ({ ...k, cellSize: Number(e.target.value) }))} data-live-knob="cellSize" />
            <div className="sws" role="group" aria-label="Colour">
              {presets.map((p) => (
                <button key={p.name} type="button" aria-label={p.name} aria-pressed={String(p.knobs.accent).toUpperCase() === accent.toUpperCase()} style={{ background: String(p.knobs.accent) }}
                  onClick={() => setKnobs((k) => ({ ...k, ...p.knobs }))} data-live-preset={p.name} />
              ))}
            </div>
            <pre className="t-mono" data-live-code>
              <span className="p">&lt;</span><span className="t">{reactName(effect)}</span> accent=<span className="n">&quot;{accent.toUpperCase()}&quot;</span> cellSize=<span className="n">{`{${Math.round(size)}}`}</span> <span className="p">/&gt;</span>
            </pre>
          </div>
        </div>
      </div>
    </section>
  );
}

// Glasscast on the pricing page it was made for, edge to edge. On a phone (at most NATURAL_MAX wide) the page is laid
// out at the narrowest of its natural widths at or above the screen's (scripts/poster-shapes.mjs NATURAL_SHAPES, at most
// 1.95% wider), as tall as its content, scaled to the screen's width, and the section is that shape from the first paint
// (its poster is a capture of exactly that layout: scripts/capture-posters.mjs), so nothing grows when it goes live.
export function GlassBand({ effect }: { effect: Effect }) {
  const ns = Object.entries(effect.demoPosters ?? {}).filter(([k]) => /^n\d+$/.test(k));
  const n = ns.length > 0;
  const shape = n ? (Object.fromEntries(ns.flatMap(([k, v]) => [[`--nat-c-${k}`, `${v[1]} / ${v[2]}`], [`--nat-w-${k}`, `${v[4]} / ${v[5]}`]])) as React.CSSProperties) : undefined;
  return (
    <section data-band="glasscast" className="glassband">
      <div className="bleed glass" data-natural={n ? '' : undefined} style={shape}>
        <EffectView effect={effect} maxScale={1.15} maxDpr={1.25} natural={NATURAL_MAX} title={`${effect.title}: ${effect.demoCaption}`} />
      </div>
      <div className="wrap band-foot">
        <ParityBadge effect={effect} />
        <span><b>{effect.title}</b>. Light through a glass card, on the pricing page it was made for.</span>
        <Link className="more" href={`/effects/${effect.name}`}>Open <Arrow className="" /></Link>
      </div>
    </section>
  );
}

// The section heading is Gilt itself, compiled with this line (scripts/sync-effects.mjs).
export function Lettering({ gilt, heading, text, posters = null }: { gilt: Effect; heading: string | null; text: string; posters?: Posters | null }) {
  const sign: Effect | null = heading ? { ...gilt, name: heading, poster: null, placeholder: null, demo: false, bg: 'transparent', plainPosters: posters } : null;
  const letterpress = getEffect('letterpress');
  const wetink = getEffect('wetink');
  return (
    <section className="lettering" data-band="lettering">
      <div className="wrap">
        <div className="sign" role="img" aria-label={text}>
          {sign ? <EffectView effect={sign} demo={false} maxDpr={2} title={text} /> : <h2 className="t-display" style={{ textAlign: 'center' }}>{text}</h2>}
        </div>
        <p>That heading is Gilt. Text effects bake Mona Sans into the shader, so the letters are scored like everything else.</p>
        <pre className="t-mono" data-lettering-spec>text: {'{'} string: <span className="n">&quot;{text}&quot;</span>, font: Mona Sans, weight: <span className="n">800</span> {'}'}</pre>
        <div className="links">
          <Link href={`/effects/${gilt.name}`}>Gilt <Arrow className="" /></Link>
          {letterpress && <Link href={`/effects/${letterpress.name}`}>{letterpress.title} <Arrow className="" /></Link>}
          {wetink && <Link href={`/effects/${wetink.name}`}>{wetink.title} <Arrow className="" /></Link>}
        </div>
      </div>
    </section>
  );
}

// Ember at the bottom of the page, and the two lines that install it.
export function Closing({ effect }: { effect: Effect }) {
  const web = webInstall(effect.name);
  return (
    <section className="bleed closing" data-band="closing">
      <EffectView effect={effect} demo={false} maxDpr={1.25} offset={11} title={`${effect.title}, live`} />
      <div className="over wrap">
        <div className="cmds" data-closing-cmds>
          <CommandBar label="React" cmd={web} shown={web.replace('https://', '')} bold={effect.name} />
          <CommandBar label="SwiftUI" cmd={swiftInstall(effect.name)} bold={effect.name} />
        </div>
      </div>
    </section>
  );
}
