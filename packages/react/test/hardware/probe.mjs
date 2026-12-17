// The page-side probe of the by-hand load measurements: how long the main thread is blocked and how long frames take,
// from the moment it is installed until the harness stops it. Nothing is dropped at the end: an interval still open
// when the harness asks (a block in progress, or the frame being waited for) is counted up to that moment, and an
// interval that crosses the stop is counted whole by the call that ends it.
//   page.addInitScript(PROBE)            installs it before any page script
//   await page.evaluate(STOP)            stops it and returns { beats, frames, longtasks, ... } as below
// beats:  gaps between heartbeat messages (a message every 4 ms while the thread is free), [at, ms] pairs
// frames: gaps between animation frames, [at, ms] pairs
// at: when the gap ended, on the page's own clock (performance.now()), so it lines up with every other timing

export const PROBE = () => {
  const t0 = performance.now();
  const m = (window.__m = { t0, beats: [], frames: [], longtasks: [], clicks: [], scrolls: [], fcp: null, wheelAt: [], stopped: false, lastBeat: t0, lastFrame: t0 });
  const ch = new MessageChannel();
  ch.port1.onmessage = () => {
    const now = performance.now();
    m.beats.push([now, now - m.lastBeat]);
    m.lastBeat = now;
    if (!m.stopped) setTimeout(() => ch.port2.postMessage(0), 4);
  };
  ch.port2.postMessage(0);
  const frame = (now) => {
    m.frames.push([now, now - m.lastFrame]);
    m.lastFrame = now;
    if (!m.stopped) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) m.longtasks.push([e.startTime + e.duration, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch {}
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') m.fcp = e.startTime; }).observe({ type: 'paint', buffered: true }); } catch {}
  // the wait from the oldest wheel not yet answered to the scroll that answers it
  addEventListener('wheel', (e) => { m.wheelAt.push(e.timeStamp); }, { passive: true, capture: true });
  addEventListener('scroll', () => { const w = m.wheelAt[0]; if (w !== undefined) { m.scrolls.push(performance.now() - w); m.wheelAt = []; } }, { passive: true });
};

// Stops the probe and returns what it saw, the intervals still open counted up to now.
export const STOP = () => {
  const m = window.__m, now = performance.now();
  m.stopped = true;
  m.beats.push([now, now - m.lastBeat]);
  m.frames.push([now, now - m.lastFrame]);
  const { t0, lastBeat, lastFrame, stopped, ...out } = m;
  return out;
};
