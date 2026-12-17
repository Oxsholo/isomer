// Checker-only hooks in served DOM runtimes. The installed/generated files remain untouched.
export const SCENE = '[data-isomer-live-scene]';
export const isDom = spec => spec.platforms?.web?.mount === 'dom';

export function instrumentScene(source) {
  if (!/export function mount\(root\)/.test(source)) return source;
  return source.replace('export function mount(root)', 'function __liveMount(root)')
    .replace(/function render\(([^)]*)\) \{/, '$&\n    if (root.__isomerScene?.ready) root.__isomerScene.frames++;') + `
export function mount(root) {
  const state = root.__isomerScene = { ready: false, frames: 0 };
  root.setAttribute('data-isomer-live-scene', '');
  const existing = new Set(root.children);
  const render = __liveMount(root);
  for (const child of root.children) if (!existing.has(child)) child.setAttribute('data-isomer-live-shape', '');
  if (render.ready) Promise.resolve(render.ready).then(() => { state.ready = true; }, error => { state.error = error.message; });
  else state.ready = true;
  return render;
}
`;
}

export async function waitForScene(page) {
  await page.waitForFunction(selector => {
    const roots = [...document.querySelectorAll(selector)];
    const failure = roots.find(root => root.__isomerScene?.error);
    if (failure) throw new Error(failure.__isomerScene.error);
    return roots.length > 0 && roots.every(root => root.__isomerScene?.ready && root.__isomerScene.frames > 0);
  }, SCENE, { timeout: 10000 });
  await page.evaluate(() => document.fonts.ready);
}

// Keep the real rAF loop, but choose its clock during response comparisons. Replay both
// trajectories at identical elapsed times so ordinary animation cannot pass an ignored input.
export async function advanceScene(page, ms = 0) {
  await page.evaluate(ms => {
    const state = window.__isomerLiveProbe;
    state.sceneNow = (state.sceneNow ?? performance.now()) + ms;
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, ms);
}

// Supply a scroll reading and its event together, without moving the capture crop. The
// runtime still selects its own scrolling ancestor and computes velocity and burst timing.
export async function sceneScroll(page, delta) {
  return page.evaluate(({ selector, delta }) => {
    const state = window.__isomerLiveProbe;
    if (!state.scrollProbe) {
      let host = document.querySelector(selector).parentElement;
      while (host && host !== document.body && host !== document.documentElement) {
        if (/^(auto|scroll|overlay)$/.test(getComputedStyle(host).overflowY)) break;
        host = host.parentElement;
      }
      const nested = host && host !== document.body && host !== document.documentElement;
      const element = nested ? host : document.scrollingElement;
      state.scrollProbe = { element, target: nested ? host : window,
        descriptor: Object.getOwnPropertyDescriptor(element, 'scrollTop'), y: element.scrollTop };
    }
    const probe = state.scrollProbe;
    probe.y += delta;
    Object.defineProperty(probe.element, 'scrollTop', { configurable: true, value: probe.y });
    probe.target.dispatchEvent(new Event('scroll'));
  }, { selector: SCENE, delta });
}

export async function restoreSceneScroll(page) {
  await page.evaluate(() => {
    const state = window.__isomerLiveProbe, probe = state.scrollProbe;
    if (probe) {
      if (probe.descriptor) Object.defineProperty(probe.element, 'scrollTop', probe.descriptor);
      else delete probe.element.scrollTop;
      delete state.scrollProbe;
    }
  });
}

export async function sceneInputResponse(page, spec, name, readPixels) {
  const defaults = Object.fromEntries(Object.entries(spec.knobs ?? {}).map(([key, knob]) => [key, knob.default]));
  await page.evaluate(({ defaults, name }) => {
    const state = window.__isomerLiveProbe, player = window.__isomer?.player;
    if (!player?.replay || !player?.setKnobs || !player?.kick) throw new Error('scene exposes no live player');
    state.sceneNow = performance.now();
    state.holdTimers = true;
    player.setKnobs({ ...defaults, [name]: 0 });
  }, { defaults, name });
  const trajectory = async (kind, second = false) => {
    await advanceScene(page, 200); // Re-arm the next burst after the previous trajectory.
    await page.evaluate(() => window.__isomer.player.replay());
    if (kind === 'kick') await page.evaluate(() => window.__isomer.player.kick(360));
    if (kind === 'scroll') await sceneScroll(page, 24);
    await advanceScene(page, 16);
    if (kind === 'scroll') await sceneScroll(page, 24); // Momentum in the same burst.
    await advanceScene(page, 164); // More than 120 ms idle starts another burst.
    const first = await readPixels();
    if (second) await sceneScroll(page, 24);
    await advanceScene(page, 180);
    return [first, await readPixels()];
  };
  try {
    const idle = await trajectory('idle'), kicked = await trajectory('kick');
    const one = await trajectory('scroll'), two = await trajectory('scroll', true);
    return {
      kick: idle[0] !== kicked[0],
      scroll: idle[0] !== one[0] && one[0] === two[0] && one[1] !== two[1],
    };
  } finally { await restoreSceneScroll(page); }
}

export async function sceneReducedMotion(page, readPixels) {
  try {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await advanceScene(page, 100);
    const before = await readPixels();
    await page.evaluate(() => window.__isomer?.player?.kick(360));
    await sceneScroll(page, 24);
    await advanceScene(page, 250);
    return before === await readPixels();
  } finally {
    await restoreSceneScroll(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await advanceScene(page);
  }
}
