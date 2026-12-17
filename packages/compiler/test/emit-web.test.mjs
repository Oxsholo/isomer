import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, REPO_ROOT } from '../src/build.mjs';

// a WebGL2 context that hands out numbered objects and records every call
function fakeGl() {
  const calls = [];
  let id = 0;
  const gl = new Proxy({}, {
    get(_, name) {
      if (name === 'getShaderParameter') return () => true;
      if (name === 'getExtension') return ext => (calls.push(['getExtension', ext]), { loseContext: () => calls.push(['loseContext']) });
      if (/^[A-Z_0-9]+$/.test(name)) return name;
      return (...args) => { calls.push([name, ...args]); return /^create|^get/.test(name) ? { id: ++id, kind: name } : undefined; };
    },
  });
  return { gl, calls, canvas: { width: 4, height: 4, getContext: () => gl } };
}

test('a shader runtime returns render with render.dispose, which frees what mount created', async () => {
  const { files } = build(join(REPO_ROOT, 'specs/aurora.yaml'));
  const dir = mkdtempSync(join(tmpdir(), 'isomer-web-'));
  try {
    writeFileSync(join(dir, 'package.json'), '{ "type": "module" }');
    for (const f of files.filter(f => f.path.startsWith('effects/aurora/web/') && f.path.endsWith('.js'))) writeFileSync(join(dir, f.path.split('/').pop()), f.content);
    const { mount } = await import(pathToFileURL(join(dir, 'aurora.js')));
    const { canvas, calls } = fakeGl();
    const render = mount(canvas);
    render(1);
    assert.ok(calls.some(c => c[0] === 'drawArrays'));
    const created = name => calls.filter(c => c[0] === name).length;
    assert.equal(typeof render.dispose, 'function');
    const before = calls.length;
    render.dispose();
    const freed = calls.slice(before);
    assert.deepEqual(freed.map(c => c[0]), ['deleteBuffer', 'deleteProgram', 'deleteShader', 'deleteShader']);
    assert.equal(created('createShader'), 2);
    assert.ok(!freed.some(c => c[0] === 'loseContext'), 'the context stays unless asked');
    const at = calls.length;
    render.dispose({ loseContext: true });
    assert.deepEqual(calls.slice(at).map(c => c[0]).slice(-2), ['getExtension', 'loseContext']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// The shader checks assume a drawn view is at least 1/16 of a point (and a pixel position at least 0.5). The runtime
// holds that whatever the host does: a canvas under one pixel draws nothing, and the pixel ratio is held to 1/16..16.
test('the runtime draws nothing on a canvas under one pixel and holds the pixel ratio to 1/16..16', async () => {
  const { files } = build(join(REPO_ROOT, 'specs/bulbs.yaml'));
  const dir = mkdtempSync(join(tmpdir(), 'isomer-web-'));
  try {
    writeFileSync(join(dir, 'package.json'), '{ "type": "module" }');
    for (const f of files.filter(f => f.path.startsWith('effects/bulbs/web/') && f.path.endsWith('.js'))) writeFileSync(join(dir, f.path.split('/').pop()), f.content);
    const { mount } = await import(pathToFileURL(join(dir, 'bulbs.js')));
    for (const [w, h] of [[0, 4], [4, 0], [0.5, 4], [0, 0]]) {
      const { canvas, calls } = fakeGl();
      canvas.width = w; canvas.height = h;
      mount(canvas, { dpr: () => 2 })(1);
      assert.ok(!calls.some(c => c[0] === 'drawArrays'), `${w} x ${h} draws nothing`);
    }
    for (const [given, sent] of [[2, 2], [100, 16], [0, 1], [-3, 1], [NaN, 1], [0.01, 1 / 16]]) {
      const { canvas, calls } = fakeGl();
      const locs = [];
      const gl = canvas.getContext();
      const real = canvas.getContext;
      canvas.getContext = () => new Proxy(gl, { get(t, n) { if (n === 'getUniformLocation') return (p, name) => { const o = { name }; locs.push(o); return o; }; return t[n]; } });
      mount(canvas, { dpr: () => given })(1);
      const set = calls.find(c => c[0] === 'uniform1f' && c[1]?.name === 'dpr');
      assert.equal(set?.[2], sent, `dpr ${given} is sent as ${sent}`);
      canvas.getContext = real;
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
