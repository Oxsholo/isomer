import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';
import { build } from '../src/build.mjs';
import { validateSpec } from '../src/spec.mjs';
import { emitSwiftView, emitSwiftShim } from '../src/emit-swift.mjs';
import { emitRuntime, emitIndexHtml } from '../src/emit-web.mjs';
import { component } from '../../react/scripts/gen-components.mjs';

const fixture = new URL('./fixtures/springSurface.yaml', import.meta.url);
const raw = () => parse(readFileSync(fixture, 'utf8'));

test('surface.transparent validates its type and kind; absence and false preserve the black default byte for byte', () => {
  const input = raw();
  for (const surface of [true, [], null, { transparent: 'true' }, { background: 'clear' }]) {
    assert.throws(() => validateSpec({ ...input, surface }), /surface/);
  }
  for (const kind of ['background', 'micro']) assert.throws(() => validateSpec({ ...input, kind }), /surface is only allowed on kind: surface/);
  const { surface, ...defaultRaw } = input;
  const defaultSpec = validateSpec(defaultRaw), falseSpec = validateSpec({ ...input, surface: { transparent: false } });
  assert.equal(defaultSpec.transparent, false);
  for (const emit of [emitSwiftView, emitSwiftShim, emitRuntime, emitIndexHtml]) assert.equal(emit(defaultSpec, defaultSpec.knobs), emit(falseSpec, falseSpec.knobs));
  const swift = emitSwiftView(defaultSpec, defaultSpec.knobs);
  assert.match(swift, /Rectangle\(\)\.fill\(\.black\)/);
  assert.match(swift, /\.ignoresSafeArea\(\)\n        \.background\(Color.black\)/);
  assert.doesNotMatch(swift, /captureOnBlack|Canvas\(/);
});

test('transparent Swift view uses nonopaque Canvas and premultiplied colorEffect, while the shim forces black', () => {
  const { files } = build(fixture.pathname);
  const get = suffix => files.find(f => f.path.endsWith(suffix)).content;
  const swift = get('/SpringSurfaceView.swift');
  assert.match(swift, /var captureOnBlack = false/);
  assert.match(swift, /if captureOnBlack \{\s+Rectangle\(\)\.fill\(\.black\)/);
  assert.match(swift, /Canvas\(opaque: false, colorMode: \.nonLinear\)/);
  assert.match(swift, /context.fill\(Path\(CGRect\(origin: \.zero, size: size\)\), with: \.color\(\.white\)\)/);
  assert.match(swift, /\.colorEffect\(ShaderLibrary.springSurface\(/);
  assert.match(swift, /\.ignoresSafeArea\(\.all, edges: captureOnBlack \? \.all : \[\]\)/);
  assert.match(swift, /\.background\(captureOnBlack \? Color.black : Color.clear\)/);
  assert.doesNotMatch(swift, /TestMode/);
  const shim = get('/SpringSurfaceView+TestMode.swift');
  assert.match(shim, /self.init\(t: Optional\(t\)/);
  assert.match(shim, /self.captureOnBlack = true/);
  const registry = JSON.parse(get('/registry-item.json'));
  assert.ok(!registry.isomer.platforms.ios.files.some(f => f.path.includes('TestMode')));
});

test('transparent runtime explicitly preserves alpha and clears transparently; every frozen demo stays black', () => {
  const spec = validateSpec(raw());
  const runtime = emitRuntime(spec, spec.knobs);
  assert.match(runtime, /premultipliedAlpha: true, alpha: true/);
  assert.match(runtime, /gl.clearColor\(0, 0, 0, 0\)/);
  assert.match(runtime, /gl.clear\(gl.COLOR_BUFFER_BIT\)/);
  for (const demo of [undefined, 'demo.js']) {
    const html = emitIndexHtml({ ...spec, demo });
    assert.match(html, /background:transparent/);
    assert.match(html, /if \(q.has\('t'\)\) \{ document.documentElement.style.background = '#000'; document.body.style.background = '#000'; \}/);
  }
});

test('React template passes className and style through without forcing a canvas background', () => {
  const template = component('springSurface', { tint: '#FF0000', stiffness: 220, dampingRatio: 0.5 });
  assert.match(template, /className\?: string/);
  assert.match(template, /style\?: CSSProperties/);
  assert.match(template, /className=\{className\}/);
  assert.match(template, /style=\{\{ display: 'block', width: '100%', height: '100%', \.\.\.style \}\}/);
  assert.doesNotMatch(template, /background/);
});
