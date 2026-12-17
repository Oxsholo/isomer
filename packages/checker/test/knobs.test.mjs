import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkKnobs, colorProbe, drivenStates } from '../live/knobs.mjs';

// A fake page: evaluate runs the probe function against a fake window whose render records a
// pixel hash computed by the effect function below.
function fakePage(effect) {
  let last;
  globalThis.window = { __isomer: { render: (t, k) => { last = effect(t, k); } } };
  return { page: { evaluate: async (fn, arg) => fn(arg) }, read: async () => last };
}

test('a knob that only acts under tilt is retried with tilt driven, not called dead', async () => {
  const spec = {
    inputs: ['time', 'size', { name: 'tiltX', default: 0 }, { name: 'tiltY', default: 0 }],
    knobs: { follow: { type: 'float', default: 1, min: 0, max: 2 }, idle: { type: 'float', default: 1, min: 0, max: 2 } },
    fixture: { times: [0, 1] },
  };
  const { page, read } = fakePage((t, k) => JSON.stringify([t, k.tiltX * k.follow]));
  const r = await checkKnobs(page, spec, read);
  assert.equal(r.knobs.follow.pass, true);
  assert.deepEqual(r.knobs.follow.endpoints.find(p => p.endpoint === 'min').driven, { tiltX: 0.7 });
  assert.deepEqual(r.dead, ['idle']);
  assert.equal(r.pass, false);
});

test('a grey colour knob is probed with a tint, since hue +120 of a grey is itself', async () => {
  assert.deepEqual(colorProbe('#383838'), { endpoint: 'tint', value: '#983838' });
  assert.deepEqual(colorProbe('#E0E0E0'), { endpoint: 'tint', value: '#80E0E0' });
  assert.equal(colorProbe('#F49A2A').endpoint, 'hue120');
  const spec = { inputs: ['time'], knobs: { rest: { type: 'color', default: '#383838' } }, fixture: { times: [0] } };
  const { page, read } = fakePage((t, k) => k.rest);
  assert.equal((await checkKnobs(page, spec, read)).pass, true);
});

test('driven states move each numeric input off its default, then all together', () => {
  const states = drivenStates({ inputs: ['time', { name: 'moveT', default: -1 }, { name: 'px', default: 0.7 }] });
  assert.ok(states.every(s => Object.entries(s).every(([n, v]) => v !== (n === 'moveT' ? -1 : 0.7))));
  assert.ok(states.some(s => s.moveT === 1.5));
  assert.deepEqual(states.at(-1), { moveT: 0.7, px: -0.6 });
  assert.deepEqual(drivenStates({ inputs: ['time', 'size'] }), []);
});
