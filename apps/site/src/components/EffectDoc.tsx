'use client';

import { useEffect, useMemo, useState } from 'react';
import { getEngine } from '@/fx/engine';
import { defaultKnobs, rangeOf, reactName, knobGroups, groupOf, isCore, type Effect, type KnobDef, type Knobs } from '@/lib/catalog';
import { CommandBar } from './Copy';
import { ResetIc } from './icons';
import Stage from './Stage';

const fmt = (n: number, step: number) => (step >= 1 ? String(Math.round(n)) : n.toFixed(step >= 0.1 ? 1 : 2));
const same = (a: Knobs, b: Knobs) => Object.keys(b).every((k) => String(a[k]).toUpperCase() === String(b[k]).toUpperCase());
const label = (name: string) => {
  const words = name.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

// Knobs from ?knobs=<json> (the continuity link lands here), merged over the defaults, unknown keys dropped.
function initialKnobs(e: Effect): Knobs {
  const base = defaultKnobs(e);
  if (typeof window === 'undefined') return base;
  try {
    const q = JSON.parse(new URLSearchParams(location.search).get('knobs') ?? '{}');
    for (const k of e.knobs) {
      const v = q[k.name];
      if (k.type === 'color' && typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) base[k.name] = v.toUpperCase();
      if (k.type === 'float' && typeof v === 'number' && Number.isFinite(v)) base[k.name] = v;
    }
  } catch {}
  return base;
}

// The props that differ from the defaults (the first colour knob always shows), as React and SwiftUI write them.
export function usage(e: Effect, knobs: Knobs) {
  const defs = defaultKnobs(e);
  const first = e.knobs.find((k) => k.type === 'color')?.name;
  const shown = e.knobs.filter((k) => k.name === first || String(knobs[k.name]).toUpperCase() !== String(defs[k.name]).toUpperCase());
  const num = (k: KnobDef) => fmt(Number(knobs[k.name]), rangeOf(e, k).step);
  const react = `<${reactName(e)}${shown.map((k) => (k.type === 'color' ? ` ${k.name}="${String(knobs[k.name]).toUpperCase()}"` : ` ${k.name}={${num(k)}}`)).join('')} />`;
  const swiftArg = (k: KnobDef) => {
    if (k.type !== 'color') return `${k.name}: ${num(k)}`;
    const hex = String(knobs[k.name]);
    return `${k.name}: SIMD3<Float>(${[1, 3, 5].map((i) => `0x${hex.slice(i, i + 2).toUpperCase()}`).join(', ')}) / 255`;
  };
  const swift = `${e.swiftView}(${shown.map(swiftArg).join(', ')})`;
  return { react, swift };
}

// The top of an effect's page: the stage (browser and phone, one clock), the knobs and the props they make.
export default function EffectDoc({ effect }: { effect: Effect }) {
  const defaults = useMemo(() => defaultKnobs(effect), [effect]);
  const [knobs, setKnobs] = useState<Knobs>(defaults);
  const [follow, setFollow] = useState(true);
  const [still, setStill] = useState(false);
  useEffect(() => { setKnobs(initialKnobs(effect)); }, [effect]);
  useEffect(() => () => { getEngine().clock.scrub = null; }, []);

  const set = (name: string, v: string | number) => setKnobs((k) => ({ ...k, [name]: v }));
  const presets = effect.note.presets?.length ? effect.note.presets : [{ name: 'Default', knobs: {} }];
  const colours = effect.knobs.filter((k) => k.type === 'color');
  const core = effect.knobs.filter((k) => isCore(effect.knobs, k));
  const groups = knobGroups.map((name) => ({ name, knobs: effect.knobs.filter((k) => !isCore(effect.knobs, k) && groupOf(k) === name) })).filter((g) => g.knobs.length);
  const u = usage(effect, knobs);
  // Still frame: the stage reloads standing on the poster moment (what reduced motion shows) and stays there;
  // turning it off carries on from that moment.
  const toggleStill = () => setStill((x) => !x);

  const control = (k: KnobDef) => {
    if (k.type === 'color') return (
      <div className="krow" key={k.name}>
        <div className="ktop"><label htmlFor={`k-${k.name}`}>{label(k.name)}</label></div>
        <div className="colorrow">
          <span className="sw" style={{ background: String(knobs[k.name]) }}><input type="color" id={`k-${k.name}`} value={String(knobs[k.name]).toLowerCase()} onChange={(e) => set(k.name, e.target.value.toUpperCase())} data-knob={k.name} /></span>
          <span className="hex">{String(knobs[k.name]).toUpperCase()}</span>
        </div>
      </div>
    );
    const r = rangeOf(effect, k);
    const v = Number(knobs[k.name]);
    const pct = ((v - r.min) / (r.max - r.min)) * 100;
    return (
      <div className="krow" key={k.name}>
        <div className="ktop"><label htmlFor={`k-${k.name}`}>{label(k.name)}</label><output htmlFor={`k-${k.name}`}>{fmt(v, r.step)}</output></div>
        <input type="range" id={`k-${k.name}`} min={r.min} max={r.max} step={r.step} value={v} style={{ '--p': `${Math.min(100, Math.max(0, pct))}%` } as React.CSSProperties} onChange={(e) => set(k.name, Number(e.target.value))} data-knob={k.name} title={effect.note.knobNotes?.[k.name]} />
      </div>
    );
  };

  return (
    <>
      <div className="lead-stage">
        <Stage effect={effect} knobs={knobs} follow={follow} badge={false} live={!still} />
      </div>

      <div className="panel knobs" id="customize" data-knobs>
        <div className="panel-head">
          <h2>Knobs</h2>
          <span className="spacer" />
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => { setKnobs(defaults); setFollow(true); }} data-reset><ResetIc />Reset</button>
        </div>
        <div className="knobs-grid">
          <div className="krow wide">
            <div className="ktop"><span>Preset</span></div>
            <div className="presets" data-presets>
              {presets.map((pr) => {
                const full = { ...defaults, ...pr.knobs };
                return (
                  <button type="button" key={pr.name} aria-pressed={same(knobs, full)} onClick={() => setKnobs(full)} data-preset={pr.name}>
                    <i style={{ background: String(full[colours[0]?.name] ?? effect.bg) }} />{pr.name}
                  </button>
                );
              })}
            </div>
          </div>
          {core.map(control)}
          {groups.map((group) => (
            <details key={group.name} className="knob-group krow wide">
              <summary><span>{group.name}</span><span className="knob-count">{group.knobs.length}</span></summary>
              <div className="knobs-grid knob-group-grid">{group.knobs.map(control)}</div>
            </details>
          ))}
          {effect.pointer && (
            <div className="krow"><div className="switchrow"><div><div className="ktop" style={{ margin: 0 }}><span>Follow the pointer</span></div><p>Drives {effect.pointer.x} and {effect.pointer.y}.</p></div>
              <button type="button" className="switch" role="switch" aria-checked={follow} aria-label="Follow the pointer" onClick={() => setFollow((f) => !f)} data-follow /></div></div>
          )}
          <div className="krow"><div className="switchrow"><div><div className="ktop" style={{ margin: 0 }}><span>Still frame</span></div><p>What reduced motion shows: {effect.posterT} s.</p></div>
            <button type="button" className="switch" role="switch" aria-checked={still} aria-label="Still frame" onClick={toggleStill} data-still /></div></div>
        </div>
        <div className="props-line" data-props>
          <CommandBar label="React" cmd={u.react} prompt="" />
          <CommandBar label="SwiftUI" cmd={u.swift} prompt="" />
        </div>
      </div>
      <style jsx>{`
        .knob-group { min-width: 0; align-self: start; }
        .knob-group summary { display: flex; align-items: center; gap: var(--s3); cursor: pointer; padding: var(--s3) var(--s4); border-radius: var(--r-control); background: var(--surface-2); color: var(--text); font-size: var(--t-small); box-shadow: var(--border); }
        .knob-group summary::before { content: '+'; color: var(--text-2); }
        .knob-group[open] summary::before { content: '−'; }
        .knob-group summary::-webkit-details-marker { display: none; }
        .knob-group summary:focus-visible { outline: solid var(--accent); outline-offset: var(--s1); }
        .knob-count { margin-left: auto; color: var(--text-3); }
        .knob-group-grid { padding: var(--s5) 0 0; }
      `}</style>
    </>
  );
}
