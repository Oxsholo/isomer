import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { validateSpec, KNOB_GROUPS, knobGroups } from '../src/spec.mjs';
import { emitKnobsJson, emitKnobGroupsJson } from '../src/emit-web.mjs';
import { emitRegistryItem } from '../src/emit-registry.mjs';
import { build, REPO_ROOT } from '../src/build.mjs';

const raw = parse(readFileSync(`${REPO_ROOT}/specs/aurora.yaml`, 'utf8'));
test('knob groups and core validate and survive the sidecar and registry emitters', () => {
  const name = Object.keys(raw.knobs)[0];
  const built = build(`${REPO_ROOT}/specs/aurora.yaml`);
  for (const group of KNOB_GROUPS) {
    const spec = validateSpec({ ...raw, knobs: { ...raw.knobs, [name]: { ...raw.knobs[name], group, core: true } } });
    const knob = spec.knobs[0];
    assert.equal(knob.group, group); assert.equal(knob.core, true);
    assert.deepEqual(JSON.parse(emitKnobGroupsJson(spec.knobs))[name], { group, core: true });
    const item = JSON.parse(emitRegistryItem({ ...built.spec, ...spec }, built.files));
    assert.equal(item.isomer.knobs[0].group, group); assert.equal(item.isomer.knobs[0].core, true);
    assert.equal(JSON.parse(emitKnobsJson(spec.knobs))[name], raw.knobs[name].default);
  }
  for (const group of ['Color', '', null, 12]) assert.throws(() => validateSpec({ ...raw, knobs: { [name]: { ...raw.knobs[name], group } } }), /Colour, Light, Shape, Motion, Texture, Interaction/);
  for (const core of ['true', 1, null]) assert.throws(() => validateSpec({ ...raw, knobs: { [name]: { ...raw.knobs[name], core } } }), /core must be a boolean/);
});
test('inference order, first four core and explicit core selections stay consistent', () => {
  const names = ['speedTint', 'driftLight', 'noiseDepth', 'tiltGlow', 'sheen', 'scale', 'FLASHRATE', 'followSpeed', 'weight', 'damping', 'wear', 'reach', 'exposure'];
  const knobs = names.map((name, i) => ({ name, type: i === 0 ? 'color' : 'float', default: i === 0 ? '#123456' : 1 }));
  const groups = knobGroups(knobs);
  assert.deepEqual(Object.values(groups).map(k => k.group), ['Colour', 'Motion', 'Texture', 'Interaction', 'Light', 'Shape', 'Motion', 'Motion', 'Motion', 'Motion', 'Texture', 'Interaction', 'Light']);
  assert.deepEqual(Object.values(groups).map(k => k.core), names.map((_, i) => i < 4));
  const explicit = knobGroups(knobs.map((k, i) => ({ ...k, ...(i === 5 && { core: true, group: 'Texture' }) })));
  assert.deepEqual(Object.values(explicit).map(k => k.core), names.map((_, i) => i === 5));
  assert.equal(explicit.scale.group, 'Texture');
  const off = knobGroups([{ ...knobs[0], core: false }]);
  assert.equal(off.speedTint.core, false);
});
test('flat defaults remain unchanged and both shader and scene builds emit only knobs in the sidecar', () => {
  const params = [{ name: 'gain', type: 'float', default: 0.7, min: 0, max: 1, core: false }, { name: 'px', type: 'float', default: 0.5, input: true }];
  assert.equal(emitKnobsJson(params), '{ "gain": 0.7, "px": 0.5 }\n');
  for (const name of ['aurora', 'holo', 'press']) {
    const { spec, files } = build(`${REPO_ROOT}/specs/${name}.yaml`);
    const groups = JSON.parse(files.find(f => f.path.endsWith('/knob-groups.json')).content);
    const item = JSON.parse(files.find(f => f.path.endsWith('/registry-item.json')).content);
    assert.deepEqual(Object.keys(groups), spec.knobs.map(k => k.name));
    assert.deepEqual(item.isomer.knobs.map(({ name, group, core }) => [name, group, core]), Object.entries(groups).map(([name, k]) => [name, k.group, k.core]));
  }
});
