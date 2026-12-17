// Knobs are compared at the same frozen time, with every other value at its default. A knob that
// changes nothing at rest is retried with its inputs driven (see drivenStates) before it is dead.
// Hue +120 degrees is a cyclic RGB permutation, preserving saturation and lightness.
export function hue120(hex) {
  return '#' + hex.slice(5, 7) + hex.slice(1, 3) + hex.slice(3, 5);
}

// A grey has no hue to turn, so hue +120 returns the same colour. Tint it red instead.
export function colorProbe(hex) {
  const turned = hue120(hex);
  if (turned.toLowerCase() !== hex.toLowerCase()) return { endpoint: 'hue120', value: turned };
  const r = parseInt(hex.slice(1, 3), 16), up = r > 159 ? r - 96 : r + 96;
  return { endpoint: 'tint', value: '#' + up.toString(16).padStart(2, '0') + hex.slice(3) };
}

// Values tried for each numeric input when a knob changes nothing at rest. Many knobs only act
// under input (tilt, pointer, time since the last movement), so a knob is dead only if it also
// changes nothing while its inputs are driven.
export function inputProbes(input) {
  const d = input.default ?? 0;
  return [...new Set([0.7, -0.6, 1.5, d * 0.5])].filter(v => v !== d);
}

export function drivenStates(spec) {
  const dom = spec.platforms?.web?.mount === 'dom';
  const declared = dom ? [...new Set([...(spec.inputs ?? []).map(i => typeof i === 'string' ? i : i.name), ...Object.keys(spec.live?.inputs ?? {})])]
    .filter(name => !['time', 'size', 'scroll'].includes(name))
    .map(name => ({ name, ...spec.knobs?.[name], ...(spec.inputs ?? []).find(i => typeof i === 'object' && i.name === name) })) : spec.inputs ?? [];
  const inputs = declared.filter(i => typeof i === 'object' && typeof (i.default ?? 0) === 'number');
  if (!inputs.length) return [];
  const probes = input => dom ? [...new Set([input.min, input.max, ...inputProbes(input)])].filter(v => Number.isFinite(v) && v !== (input.default ?? 0)) : inputProbes(input);
  const states = [];
  for (const input of inputs) for (const v of probes(input)) states.push({ [input.name]: v });
  // Two-axis inputs (tiltX with tiltY, px with py) often only act together.
  states.push(Object.fromEntries(inputs.map(i => [i.name, probes(i)[0]])));
  return states;
}

export function knobTimes(spec) {
  return [...new Set([spec.poster?.t, ...(spec.fixture?.times ?? []), 0.18]
    .filter(t => Number.isFinite(t) && t >= 0))];
}

export function knobProbes(knob) {
  if (knob.type === 'color') return [colorProbe(knob.default)];
  const d = knob.default;
  return [
    { endpoint: 'min', value: knob.min ?? (d === 0 ? -1 : d > 0 ? 0 : d * 2) },
    { endpoint: 'max', value: knob.max ?? (d === 0 ? 1 : d > 0 ? Math.max(1, d * 2) : -d * 2) },
  ];
}

export async function checkKnobs(page, spec, readPixels) {
  const defaults = Object.fromEntries([
    ...(spec.inputs ?? []).filter(i => typeof i === 'object').map(i => [i.name, i.default ?? 0]),
    ...Object.entries(spec.knobs ?? {}).map(([name, k]) => [name, k.default]),
  ]);
  const draw = async (t, knobs) => {
    await page.evaluate(({ t, knobs }) => {
      if (!window.__isomer?.render) throw new Error('window.__isomer.render is missing');
      // Stop queued live/demo callbacks from replacing the frozen render.
      if (window.__isomerLiveProbe) {
        window.__isomerLiveProbe.holdCallbacks = true;
        window.__isomerLiveProbe.freezeTime = false;
      }
      window.__isomer.render(t, knobs);
    }, { t, knobs });
    return readPixels();
  };
  const times = knobTimes(spec), baselines = new Map();
  const changes = async (state, key, name, value) => {
    for (const t of times) {
      const id = key + '@' + t;
      if (!baselines.has(id)) baselines.set(id, await draw(t, { ...defaults, ...state }));
      const hash = await draw(t, { ...defaults, ...state, [name]: value });
      if (hash !== baselines.get(id)) return t;
    }
  };
  const driven = drivenStates(spec);
  const knobs = {};
  for (const [name, knob] of Object.entries(spec.knobs ?? {})) {
    const endpoints = [];
    for (const probe of knobProbes(knob)) {
      const sameAsDefault = probe.value === knob.default;
      let at = await changes({}, 'rest', name, probe.value), drive;
      for (let i = 0; at === undefined && !sameAsDefault && i < driven.length; i++) {
        at = await changes(driven[i], 'driven' + i, name, probe.value);
        if (at !== undefined) drive = driven[i];
      }
      const changed = at !== undefined;
      endpoints.push({ ...probe, changed, ...(changed && { t: at }), ...(drive && { driven: drive }), sameAsDefault });
    }
    const dead = endpoints.every(p => !p.changed);
    const failed = endpoints.filter(p => !p.changed && !p.sameAsDefault);
    knobs[name] = { pass: !dead && !failed.length, dead, endpoints };
  }
  const failed = Object.entries(knobs).filter(([, k]) => !k.pass);
  const dead = Object.entries(knobs).filter(([, k]) => k.dead).map(([name]) => name);
  return { pass: !failed.length, detail: failed.length
    ? failed.map(([name, k]) => `${name}: ${k.dead ? 'pixels unchanged everywhere' : 'pixels unchanged at ' + k.endpoints.filter(p => !p.changed && !p.sameAsDefault).map(p => p.endpoint).join(', ')}`).join('; ')
    : `${Object.keys(knobs).length} knobs change pixels across their ranges (default endpoints excluded)`, dead, knobs };
}
