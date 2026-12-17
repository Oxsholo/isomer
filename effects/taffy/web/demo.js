// Taffy demo: an inbox in a custom scroll container that pulls to refresh. Hand-written, not generated; index.html
// (generated from specs/taffy.yaml) imports it when there is no ?t, or when ?demo is set.
// Browsers have no native overscroll outside WebKit, so the container makes its own pull: drag down from the top of the
// list (mouse or touch) and the list follows with rubber-band resistance while a bead of liquid hangs from the top edge
// and stretches. Past the trigger distance the neck snaps (the demo hands the effect the second it did, snapAt), the
// drop falls, and a new message arrives. Let go early and the list springs back and the neck draws up with it.
// The "Refresh" button runs the same pull for keyboard users. Until your first input of your own, the demo pulls by
// itself every nine seconds; the first real touch ends that for good.
// Reduced motion: the poster frame (t=2, neck mid-stretch), no clock, no pull; the Refresh button adds the message at once.
// ?t=<s>&demo renders that one frame (the scripted pull at t) and sets the title to 'ready' (for screenshots).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.tf-stage, .tf-stage * { box-sizing: border-box; }
.tf-stage { position: fixed; inset: 0; display: flex; flex-direction: column; background: #070708; color: #F3F1EC; overflow: hidden;
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; word-spacing: 0.05em; -webkit-font-smoothing: antialiased; }
.tf-head { position: relative; z-index: 4; flex: none; display: flex; align-items: flex-end; justify-content: space-between; padding: 22px 20px 12px; background: #070708; }
.tf-title { margin: 0; font-size: 28px; line-height: 1; font-weight: 570; font-stretch: 112%; letter-spacing: -0.04em; }
.tf-status { margin: 6px 0 0; font-size: 13px; color: #A6A29B; min-height: 1.3em; }
.tf-refresh { border: 0; border-radius: 10px; padding: 9px 13px; font: inherit; font-size: 13px; font-weight: 580; word-spacing: 0.1em; background: #19191C; color: #F3F1EC; cursor: pointer;
  transition: background 200ms cubic-bezier(0.2, 0.8, 0.2, 1), color 200ms cubic-bezier(0.2, 0.8, 0.2, 1), transform 120ms cubic-bezier(0.2, 0.8, 0.2, 1); }
.tf-refresh:hover { color: var(--accent); }
.tf-refresh:active { transform: scale(0.98); }
.tf-refresh:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; }
.tf-body { position: relative; flex: 1; min-height: 0; border-top: 1px solid rgba(243, 241, 236, 0.075); }
.tf-list { position: absolute; inset: 0; overflow-y: auto; overscroll-behavior-y: contain; -webkit-overflow-scrolling: touch; scrollbar-width: none; touch-action: pan-y; user-select: none; -webkit-user-select: none; }
.tf-list::-webkit-scrollbar { display: none; }
.tf-content { will-change: transform; }
.tf-fx { position: absolute; left: 0; top: 0; width: 100%; height: min(100%, 360px); pointer-events: none; z-index: 3; background: transparent; }
.tf-row { position: relative; display: grid; grid-template-columns: 44px 1fr auto; column-gap: 14px; align-items: start; padding: 14px 20px 14px; border-bottom: 1px solid rgba(243, 241, 236, 0.075); background: #070708; overflow: hidden; }
.tf-row[data-new] { animation: tf-in 520ms cubic-bezier(0.2, 0.8, 0.2, 1) both; }
@keyframes tf-in { from { max-height: 0; padding-top: 0; padding-bottom: 0; opacity: 0; } to { max-height: 96px; padding-top: 14px; padding-bottom: 14px; opacity: 1; } }
.tf-avatar { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; font-size: 15px; font-weight: 580; color: #F3F1EC; background: #222226; }
.tf-from { margin: 0; font-size: 15px; font-weight: 580; letter-spacing: -0.01em; display: flex; align-items: center; gap: 8px; }
.tf-dot { width: 8px; height: 8px; border-radius: 50%; background: var(--accent); flex: none; }
.tf-subject { margin: 3px 0 0; font-size: 14px; color: #F3F1EC; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.tf-preview { margin: 2px 0 0; font-size: 13px; line-height: 1.5; color: #A6A29B; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
.tf-time { font-size: 12px; color: #6F6C67; padding-top: 2px; }
.tf-live { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (prefers-reduced-motion: reduce) { .tf-row[data-new] { animation: none; } }
`;

const ROWS = [
  ['Mara Okafor', 'MO', 'Venue is confirmed', 'Saturday works, doors at seven. I booked the back room and asked them to hold the piano until the…', '9:41', true],
  ['Studio Weekly', 'SW', 'Issue 214: the last good typeface', 'This week: why every product page now ships the same hero, and the people quietly drawing a better one.', '8:02', true],
  ['Dev Patel', 'DP', 'Re: invoice 0192', 'Paid on Friday, but the PDF still shows as outstanding. Could you resend the receipt when you get a…', 'Yesterday', false],
  ['Lucia Fernandes', 'LF', 'Photos from the weekend', 'Sending the full set tonight. The ones from the ferry came out better than I thought they would.', 'Yesterday', false],
  ['Northline Air', 'NA', 'Your boarding pass', 'Gate B14, boarding begins at 18:25. Seat 14A. Remember that carry-on bags are weighed at the gate.', 'Tue', false],
  ['Jonas Lindqvist', 'JL', 'Quick question about the roof', 'No rush, but the surveyor wants to come Thursday morning if that suits. He needs the loft key.', 'Tue', false],
  ['Calm Studio', 'CS', 'Receipt for October', 'Thanks for your payment of $24.00. Your plan renews on the 2nd of next month and you can change it any…', 'Mon', false],
  ['Priya Nair', 'PN', 'Notes from the call', 'Three decisions: ship the beta on the 12th, drop the export screen for now, and keep the old pricing until…', 'Mon', false],
  ['The Corner Bakery', 'CB', 'Your order is ready', 'Two sourdough loaves and a box of cardamom buns, under the name Maren. We close at six today.', 'Sun', false],
  ['Tomás Ibarra', 'TI', 'Birthday, Saturday?', 'We are doing dinner at Alma at eight. Bring the speakers if you can, the good ones, not the little ones.', 'Sun', false],
];
const NEW_MAIL = [
  ['Ines Duarte', 'ID', 'Dinner on Thursday?', 'Are you free after seven? I found a place near the harbour that has a table outside and no music at all.'],
  ['Harbour Credit', 'HC', 'Your statement is ready', 'Your October statement is ready to view. No action is needed, and nothing has changed on your account.'],
  ['Sam Whitfield', 'SW', 'Re: the demo', 'Watched it twice. The pull to refresh is the best thing in it, please do not cut it for time.'],
];

const POSTER_T = 2;
const CYCLE = 8.5;        // seconds between the demo's own pulls
const RAMP = [0.4, 2.8];  // the scripted pull: starts and reaches the trigger (the snap) at these seconds into a run
const BACK = 0.7;         // the list springs back after the snap in this long
const clamp01 = x => Math.min(1, Math.max(0, x));
const easeOut = x => 1 - (1 - clamp01(x)) * (1 - clamp01(x));
const easeInOut = x => { x = clamp01(x); return x * x * (3 - 2 * x); };

// The scripted pull at time t for a run that began at start: { pull, snapAt }. Before the ramp the list is at rest; the
// pull eases up to the trigger distance, the neck snaps there, and the list eases back.
function script(t, start, trigger) {
  const x = t - start;
  if (x < RAMP[0]) return { pull: 0, snapAt: -1 };
  const snapT = start + RAMP[1];
  if (x < RAMP[1]) return { pull: trigger * easeOut((x - RAMP[0]) / (RAMP[1] - RAMP[0])), snapAt: -1 };
  return { pull: trigger * (1 - easeInOut((x - RAMP[1]) / BACK)), snapAt: snapT };
}

export default async function demo({ canvas, render, knobs, t }) {
  const trigger = knobs.trigger ?? 100;
  const weight = knobs.weight ?? 1.4;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const stage = document.createElement('main');
  stage.className = 'tf-stage';
  stage.style.setProperty('--accent', knobs.liquid ?? '#F49A2A');
  stage.setAttribute('aria-label', 'Inbox');
  const rowHtml = ([from, ini, subject, preview, time, unread], isNew) => `
    <article class="tf-row"${isNew ? ' data-new' : ''}><span class="tf-avatar" aria-hidden="true">${ini}</span>
      <div><p class="tf-from">${unread ? '<i class="tf-dot" aria-label="Unread"></i>' : ''}${from}</p><p class="tf-subject">${subject}</p><p class="tf-preview">${preview}</p></div>
      <span class="tf-time">${time}</span></article>`;
  stage.innerHTML = `
    <header class="tf-head"><div><h1 class="tf-title">Inbox</h1><p class="tf-status">Updated just now</p></div><button class="tf-refresh" type="button">Refresh</button></header>
    <div class="tf-body"><div class="tf-list"><div class="tf-content">${ROWS.map(r => rowHtml(r, false)).join('')}</div></div></div>
    <span class="tf-live" role="status" aria-live="polite"></span>`;
  document.body.appendChild(stage);
  const body = stage.querySelector('.tf-body'), list = stage.querySelector('.tf-list'), content = stage.querySelector('.tf-content');
  const status = stage.querySelector('.tf-status'), live = stage.querySelector('.tf-live'), button = stage.querySelector('.tf-refresh');
  canvas.className = 'tf-fx';
  canvas.removeAttribute('style');
  body.appendChild(canvas);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * dpr)); canvas.height = Math.max(1, Math.round(canvas.clientHeight * dpr));
  };
  let mail = 0;
  const addMail = () => {
    const m = NEW_MAIL[mail++ % NEW_MAIL.length];
    content.insertAdjacentHTML('afterbegin', rowHtml([...m, 'Now', true], !reduce.matches));
    live.textContent = `New message from ${m[0]}: ${m[2]}.`;
    while (content.children.length > 14) content.lastElementChild.remove();
  };

  const frame = (tt, pull, snapAt) => {
    content.style.transform = pull > 0.05 ? `translate3d(0, ${pull.toFixed(2)}px, 0)` : '';
    render(tt, { ...knobs, pull, snapAt });
    const refreshing = snapAt >= 0 && tt - snapAt < 0.9;
    status.textContent = refreshing ? 'Refreshing…' : 'Updated just now';
  };

  if (t !== null) {
    fit();
    const s = script(t, 0, trigger);
    frame(t, s.pull, s.snapAt);
    addEventListener('resize', () => { fit(); const s2 = script(t, 0, trigger); frame(t, s2.pull, s2.snapAt); });
    button.disabled = true;
    await document.fonts.ready;
    document.title = 'ready';
    return;
  }

  // Live. State of a pull the user makes.
  let t0 = performance.now(), raf = 0;
  let interacted = false;
  let pull = 0, vel = 0;             // the list's offset and its speed while it springs back
  let dragging = false, armed = false, y0 = 0, gestureSnapped = false, snapAt = -1;
  let scripted = null;               // { start, mail } while the Refresh button's run is going; the demo's own cycle before any input
  const now = () => (performance.now() - t0) / 1000;
  const rubber = dy => { const A = trigger * 1.6; return A * (1 - Math.exp(-Math.max(dy, 0) / A)); };
  const stopAttract = () => {
    if (interacted) return;
    interacted = true;
    // Take over from wherever the scripted pull is: the list carries on from there under the user's hand or the spring.
    const s = script(now(), Math.floor(now() / CYCLE) * CYCLE, trigger);
    pull = s.pull; vel = 0; snapAt = s.snapAt;
    if (snapAt >= 0) gestureSnapped = true;
  };

  const step = (tNow, dt) => {
    if (dragging) return { pull, snapAt };
    if (scripted) {
      const s = script(tNow, scripted.start, trigger);
      if (s.snapAt >= 0 && !scripted.mail) { scripted.mail = true; setTimeout(addMail, 550); }
      if (tNow - scripted.start > RAMP[1] + BACK + 1.0) { scripted = null; pull = 0; snapAt = -1; gestureSnapped = false; return { pull: 0, snapAt: -1 }; }
      pull = s.pull; snapAt = s.snapAt;
      return s;
    }
    if (!interacted) return script(tNow, Math.floor(tNow / CYCLE) * CYCLE, trigger);
    // Springing back to rest, heavier with the weight knob.
    const k = 160 / weight, c = 2 * 0.75 * Math.sqrt(k);
    const h = Math.min(dt, 1 / 30);
    vel += (-k * pull - c * vel) * h; pull += vel * h;
    if (pull < 0) { pull = 0; vel = 0; }
    if (pull < 0.3 && Math.abs(vel) < 2) { pull = 0; vel = 0; if (snapAt >= 0 && tNow - snapAt > 1.6) { snapAt = -1; gestureSnapped = false; } }
    return { pull, snapAt };
  };

  let last = performance.now();
  const loop = nowMs => {
    const dt = (nowMs - last) / 1000; last = nowMs;
    const tNow = (nowMs - t0) / 1000;
    const s = step(tNow, dt);
    if (dragging && !gestureSnapped && s.pull >= trigger) { gestureSnapped = true; snapAt = tNow; setTimeout(addMail, 550); }
    frame(tNow, s.pull, dragging ? snapAt : s.snapAt);
    raf = requestAnimationFrame(loop);
  };

  // The pull gesture: only from the top of the list, mouse and touch.
  const begin = y => {
    if (reduce.matches) return;
    stopAttract(); scripted = null;
    armed = list.scrollTop <= 0; y0 = y;
    if (armed) { snapAt = -1; gestureSnapped = false; }
  };
  const move = (y, e) => {
    if (!armed || reduce.matches) return;
    const dy = y - y0;
    if (!dragging) {
      if (dy > 6) { dragging = true; vel = 0; }
      else if (dy < -6) { armed = false; return; }
      else return;
    }
    if (e && e.cancelable) e.preventDefault();
    pull = rubber(dy - 6);
  };
  const end = () => {
    armed = false;
    if (dragging) { dragging = false; vel = 0; }
  };
  list.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') return; begin(e.clientY); if (armed) list.setPointerCapture(e.pointerId); });
  list.addEventListener('pointermove', e => { if (e.pointerType !== 'touch') move(e.clientY, e); });
  list.addEventListener('pointerup', e => { if (e.pointerType !== 'touch') end(); });
  list.addEventListener('pointercancel', e => { if (e.pointerType !== 'touch') end(); });
  list.addEventListener('touchstart', e => begin(e.touches[0].clientY), { passive: true });
  list.addEventListener('touchmove', e => move(e.touches[0].clientY, e), { passive: false });
  list.addEventListener('touchend', end);
  list.addEventListener('touchcancel', end);
  list.addEventListener('wheel', stopAttract, { passive: true });
  addEventListener('keydown', e => { if (!interacted && /^(Arrow|Page|Home|End| )/.test(e.key)) stopAttract(); });

  button.addEventListener('click', () => {
    stopAttract();
    if (reduce.matches) { addMail(); return; }
    if (scripted || dragging) return;
    scripted = { start: now(), mail: false };
    gestureSnapped = false; snapAt = -1;
  });

  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    fit();
    if (reduce.matches) {
      const s = script(POSTER_T, 0, trigger);
      pull = 0; scripted = null; dragging = false;
      frame(POSTER_T, s.pull, s.snapAt);
      return;
    }
    last = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { fit(); if (reduce.matches) { const s = script(POSTER_T, 0, trigger); frame(POSTER_T, s.pull, s.snapAt); } });
  new ResizeObserver(fit).observe(canvas);
  apply();
  await document.fonts.ready;
  document.title = 'ready';
}
