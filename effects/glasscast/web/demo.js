// Glasscast demo: a pricing page whose featured plan is a glass card lying on a lit table. Hand-written, not
// generated; index.html (generated from specs/glasscast.yaml) imports it when there is no ?t, or when ?demo is set.
// The shader draws the table and the light the card throws; this page draws the card on top, measures it every
// frame and feeds its rectangle (cardX, cardY, cardW, cardH, cornerRadius, in CSS pixels, which are points).
// Live: the pointer (or the phone's tilt) moves the lamp through the shared critically damped pointer spring, and
// the card's lit edge and sheen turn toward it. Phones: iOS asks for motion only from a tap, so a "Tilt with your
// phone" button appears there. Tilt is read in screen axes, so landscape maps like portrait.
// Attract: until the first real input (a pointer move, press, key or tilt) the lamp circles slowly round home on its
// own, so a card played with no pointer move (a tap, a key) shows the light moving. The first input ends it for good.
// Reduced motion: the poster frame (t=2, lamp at home), no clock, no follow; the preference is re-read when it
// changes, and the still is redrawn on resize and scroll so the cast stays under the card.
// ?t=<s>&demo renders that one frame with the page and sets the title to 'ready' (for screenshots); it too is
// redrawn, with the card measured again, on resize and scroll.
// It is an example page inside a site, so nothing in it pretends: the nav is text, not links; the billing toggle
// changes the prices, and a plan's button picks that plan (it says so, and a second press undoes it).
// Font: Mona Sans, SIL Open Font License 1.1 (../../_shared/fonts/MonaSans-OFL.txt).

const CSS = `
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD; }
@font-face { font-family: 'Mona Sans'; src: url('../../_shared/fonts/MonaSans-latin-ext.woff2') format('woff2'); font-weight: 200 900; font-stretch: 75% 125%; font-display: block;
  unicode-range: U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF; }
.gc-page { position: fixed; inset: 0; overflow-y: auto; overflow-x: hidden; color: #F3F1EC;
  font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; font-size: 15px; line-height: 1.55;
  -webkit-font-smoothing: antialiased; }
.gc-wrap { box-sizing: border-box; max-width: 1180px; margin: 0 auto; padding: 0 32px 72px; }
.gc-nav { display: flex; align-items: center; justify-content: space-between; height: 68px; }
.gc-brand { display: flex; align-items: center; gap: 10px; font-weight: 620; font-size: 15.5px; letter-spacing: -0.01em; }
.gc-mark { width: 20px; height: 20px; border-radius: 6px; background: linear-gradient(140deg, rgba(255, 236, 214, 0.9), rgba(255, 236, 214, 0.25));
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.25); }
.gc-links { display: flex; gap: 30px; font-size: 14px; color: #A6A29B; cursor: default; }
.gc-links .gc-here { color: #F3F1EC; }
.gc-signin { font-size: 14px; color: #A6A29B; cursor: default; }
.gc-head { text-align: center; padding: 26px 0 34px; }
.gc-title { margin: 0; font-size: 50px; line-height: 1.02; font-weight: 600; letter-spacing: -0.04em; }
.gc-sub { margin: 14px auto 0; max-width: 560px; font-size: 16.5px; color: #A6A29B; word-spacing: 0.05em; }
.gc-toggle { display: inline-flex; margin-top: 22px; padding: 4px; border-radius: 999px; background: rgba(255, 255, 255, 0.045);
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.06); }
.gc-toggle button { border: 0; background: transparent; color: #A6A29B; font: inherit; font-size: 13.5px; font-weight: 520;
  padding: 7px 16px; border-radius: 999px; cursor: pointer; transition: color 180ms cubic-bezier(.2, .8, .2, 1), background 180ms cubic-bezier(.2, .8, .2, 1); }
.gc-toggle button[aria-pressed='true'] { background: rgba(255, 255, 255, 0.09); color: #F3F1EC; }
.gc-toggle em { font-style: normal; color: var(--light); margin-left: 6px; font-weight: 560; }
.gc-plans { display: grid; grid-template-columns: 1fr 1.12fr 1fr; gap: 40px; align-items: center; max-width: 1080px; margin: 0 auto; }
.gc-plan { padding: 30px 30px 32px; }
.gc-name { display: flex; align-items: center; justify-content: space-between; font-size: 15px; font-weight: 600; letter-spacing: -0.005em; }
.gc-for { margin: 6px 0 0; font-size: 14px; color: #A6A29B; }
.gc-price { display: flex; align-items: baseline; gap: 8px; margin: 22px 0 4px; }
.gc-amt { font-size: 46px; font-weight: 600; letter-spacing: -0.045em; line-height: 1; min-width: 2.2ch; }
.gc-per { font-size: 14px; color: #A6A29B; }
.gc-note { font-size: 12.5px; color: #6F6C67; margin: 0 0 20px; }
.gc-btn { display: block; width: 100%; box-sizing: border-box; border: 0; border-radius: 12px; padding: 12px 16px; font: inherit; font-size: 14.5px;
  font-weight: 600; word-spacing: 0.1em; cursor: pointer; text-align: center;
  transition: transform 160ms cubic-bezier(.2, .8, .2, 1), background 180ms cubic-bezier(.2, .8, .2, 1), box-shadow 180ms cubic-bezier(.2, .8, .2, 1); }
.gc-btn:active { transform: scale(0.985); }
.gc-ghost { background: rgba(255, 255, 255, 0.05); color: #F3F1EC; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08); }
.gc-ghost:hover { background: rgba(255, 255, 255, 0.08); }
.gc-primary { background: #F6EDE1; color: #141210; box-shadow: inset 0 -1px 0 rgba(0, 0, 0, 0.12), 0 8px 24px -12px var(--light); }
.gc-primary:hover { background: #FFF6EA; }
.gc-btn[aria-pressed='true'] { background: transparent; color: #F3F1EC; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--light) 55%, transparent); }
.gc-btn[aria-pressed='true']::before { content: ''; display: inline-block; width: 12px; height: 7px; margin: 0 8px 3px 0; border: solid currentColor;
  border-width: 0 0 1.6px 1.6px; transform: rotate(-45deg); }
.gc-list { list-style: none; margin: 22px 0 0; padding: 20px 0 0; border-top: 1px solid rgba(255, 255, 255, 0.06); display: grid; gap: 8px; font-size: 14px; color: #CFCAC2; }
.gc-list li { display: flex; gap: 10px; align-items: flex-start; }
.gc-list svg { flex: none; width: 16px; height: 16px; margin-top: 2.5px; color: #6F6C67; }
.gc-featured { position: relative; border-radius: 24px; padding: 30px 30px 30px;
  background:
    radial-gradient(560px circle at var(--sx, 20%) var(--sy, 0%), rgba(255, 230, 200, 0.11), transparent 60%),
    linear-gradient(180deg, rgba(40, 36, 31, 0.46), rgba(22, 20, 18, 0.58));
  -webkit-backdrop-filter: blur(12px) saturate(1.2); backdrop-filter: blur(12px) saturate(1.2);
  box-shadow: inset calc(var(--ex, 0.6) * 1px) calc(var(--ey, 0.8) * 1px) 0 rgba(255, 238, 218, 0.34),
    inset calc(var(--ex, 0.6) * -1px) calc(var(--ey, 0.8) * -1px) 0 color-mix(in srgb, var(--light) 16%, transparent),
    inset 0 0 0 1px rgba(255, 236, 214, 0.08); }
.gc-featured .gc-list { color: #E4DFD7; border-top-color: rgba(255, 236, 214, 0.08); }
.gc-featured .gc-list svg { color: var(--light); }
.gc-pill { font-size: 12px; font-weight: 560; color: var(--light); padding: 4px 10px; border-radius: 999px;
  background: color-mix(in srgb, var(--light) 12%, transparent); }
@media (max-width: 860px) {
  .gc-wrap { padding: 0 20px 56px; }
  .gc-nav { height: 60px; }
  .gc-links { display: none; }
  .gc-head { padding: 14px 0 24px; }
  .gc-title { font-size: 34px; }
  .gc-sub { font-size: 14.5px; margin-top: 10px; max-width: 300px; }
  .gc-toggle { margin-top: 18px; }
  .gc-plans { grid-template-columns: 1fr; gap: 12px; }
  .gc-featured { order: -1; padding: 24px 22px 24px; margin-bottom: 76px; }
  .gc-plan:not(.gc-featured) { padding: 20px 4px; border-top: 1px solid rgba(255, 255, 255, 0.06); }
  .gc-plan:not(.gc-featured) .gc-list, .gc-plan:not(.gc-featured) .gc-note { display: none; }
  .gc-plan:not(.gc-featured) .gc-price { margin: 14px 0 16px; }
  .gc-amt { font-size: 40px; }
}
.gc-allow { position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom, 0px) + 20px); transform: translateX(-50%); z-index: 2;
  font: inherit; font-family: 'Mona Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif; font-size: 14px; font-weight: 550; word-spacing: 0.1em; color: #F3F1EC; background: rgba(18, 18, 20, 0.7); border: 0;
  border-radius: 999px; padding: 9px 16px; cursor: pointer; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
  -webkit-backdrop-filter: blur(14px); backdrop-filter: blur(14px); }
`;

const CHECK = '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5l3 3 6-7"/></svg>';
const list = items => `<ul class="gc-list">${items.map(i => `<li>${CHECK}<span>${i}</span></li>`).join('')}</ul>`;

const PRICES = { monthly: [0, 24, 64], yearly: [0, 19, 52] };

const PAGE = `
<div class="gc-wrap">
  <nav class="gc-nav" aria-label="Main">
    <span class="gc-brand"><span class="gc-mark" aria-hidden="true"></span>Northlight</span>
    <span class="gc-links"><span>Product</span><span>Customers</span><span>Changelog</span><span class="gc-here">Pricing</span></span>
    <span class="gc-signin">Sign in</span>
  </nav>
  <header class="gc-head">
    <h1 class="gc-title">Plans that grow with the work</h1>
    <p class="gc-sub">Start free. Upgrade when your team does, cancel whenever you like.</p>
    <div class="gc-toggle" role="group" aria-label="Billing period">
      <button type="button" data-period="monthly" aria-pressed="false">Monthly</button>
      <button type="button" data-period="yearly" aria-pressed="true">Yearly<em>save 20%</em></button>
    </div>
  </header>
  <section class="gc-plans">
    <article class="gc-plan">
      <div class="gc-name">Starter</div>
      <p class="gc-for">For trying things out on your own.</p>
      <div class="gc-price"><span class="gc-amt" data-i="0">$0</span><span class="gc-per">per month</span></div>
      <p class="gc-note">Free forever</p>
      <button class="gc-btn gc-ghost" type="button" aria-pressed="false" data-done="You're on Starter">Start for free</button>
      ${list(['3 projects', '2 GB of storage', '7 days of version history', 'Community support'])}
    </article>
    <article class="gc-plan gc-featured" aria-label="Pro plan, most popular">
      <div class="gc-name">Pro<span class="gc-pill">Most popular</span></div>
      <p class="gc-for">For makers who ship every week.</p>
      <div class="gc-price"><span class="gc-amt" data-i="1">$19</span><span class="gc-per">per month</span></div>
      <p class="gc-note" data-note>Billed yearly at $228</p>
      <button class="gc-btn gc-primary" type="button" aria-pressed="false" data-done="Trial starts today">Start a 14 day trial</button>
      ${list(['Unlimited projects', '200 GB of storage', 'Version history for a year', 'Custom domains and analytics', 'Priority support'])}
    </article>
    <article class="gc-plan">
      <div class="gc-name">Studio</div>
      <p class="gc-for">For teams of five or more.</p>
      <div class="gc-price"><span class="gc-amt" data-i="2">$52</span><span class="gc-per">per seat</span></div>
      <p class="gc-note">Billed yearly</p>
      <button class="gc-btn gc-ghost" type="button" aria-pressed="false" data-done="We'll write today">Talk to sales</button>
      ${list(['Everything in Pro', 'Single sign-on', 'Shared libraries', 'Audit log and roles'])}
    </article>
  </section>
</div>
`;

// Pointer follow, the same in every Isomer demo: an exact critically damped spring per axis (omega 35, mass 1),
// settled in about 170 ms and never past its target. Moves pos and vel toward target over dt seconds.
const OMEGA = 35;
function follow(pos, vel, target, dt) {
  const decay = Math.exp(-OMEGA * dt);
  for (const a in target) {
    const offset = pos[a] - target[a], b = vel[a] + OMEGA * offset;
    pos[a] = target[a] + (offset + b * dt) * decay;
    vel[a] = (vel[a] - OMEGA * b * dt) * decay;
  }
}
// Phone tilt in screen axes, the same in every Isomer demo that reads it: gravity from beta and gamma, turned by
// the screen angle as Rain Pane does, then read back as degrees. In portrait these are the event's own beta and
// gamma; in landscape they are what beta and gamma would read on an upright phone, so one mapping serves both.
function screenTilt(e) {
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180;
  const dx = Math.cos(b) * Math.sin(g), dy = -Math.sin(b);
  const a = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
  const x = dx * Math.cos(a) - dy * Math.sin(a), y = dx * Math.sin(a) + dy * Math.cos(a);
  const beta = Math.asin(Math.max(-1, Math.min(1, -y)));
  const gamma = Math.asin(Math.max(-1, Math.min(1, x / Math.max(Math.cos(beta), 0.001))));
  return { beta: beta * 180 / Math.PI, gamma: gamma * 180 / Math.PI };
}

export default async function demo({ canvas, render, knobs, t }) {
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const page = document.createElement('div');
  page.className = 'gc-page';
  page.style.setProperty('--light', knobs.lightColor ?? '#FFD9AE');
  page.innerHTML = PAGE;
  document.body.appendChild(page);
  const card = page.querySelector('.gc-featured');

  // Billing toggle: swap the numbers in place. The price box is fixed width, so the card keeps its size.
  const buttons = [...page.querySelectorAll('.gc-toggle button')];
  for (const b of buttons) b.addEventListener('click', () => {
    for (const o of buttons) o.setAttribute('aria-pressed', String(o === b));
    const p = PRICES[b.dataset.period];
    for (const el of page.querySelectorAll('.gc-amt')) el.textContent = `$${p[+el.dataset.i]}`;
    page.querySelector('[data-note]').textContent = b.dataset.period === 'yearly' ? 'Billed yearly at $228' : 'Billed monthly';
  });

  // A plan's button picks that plan, says so, and a second press undoes it. One plan at a time.
  const plans = [...page.querySelectorAll('.gc-btn')];
  for (const b of plans) b.dataset.label = b.textContent;
  for (const b of plans) b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    for (const o of plans) { o.setAttribute('aria-pressed', String(o === b && on)); o.textContent = o === b && on ? o.dataset.done : o.dataset.label; }
  });

  // The lamp's resting place, 0..1 of the view with y up: above and left of the card, so the cast falls down and right.
  const home = innerWidth > 860 ? { x: 0.26, y: 0.98 } : { x: 0.12, y: 0.97 };

  // Measure the card (CSS pixels are points) and turn its lit edge and sheen toward the lamp.
  const radius = parseFloat(getComputedStyle(card).borderTopLeftRadius) || 24;
  const frame = (time, light) => {
    const r = card.getBoundingClientRect();
    const lx = light.x * innerWidth, ly = (1 - light.y) * innerHeight;
    const vx = lx - (r.left + r.width / 2), vy = ly - (r.top + r.height / 2);
    const n = Math.sqrt(vx * vx + vy * vy + 48 * 48);
    card.style.setProperty('--ex', (-1.4 * vx / n).toFixed(3));
    card.style.setProperty('--ey', (-1.4 * vy / n).toFixed(3));
    card.style.setProperty('--sx', `${(lx - r.left).toFixed(1)}px`);
    card.style.setProperty('--sy', `${(ly - r.top).toFixed(1)}px`);
    render(time, { ...knobs, px: light.x, py: light.y, cardX: r.left, cardY: r.top, cardW: r.width, cardH: r.height, cornerRadius: radius });
  };

  const fit = () => {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(innerWidth * dpr); canvas.height = Math.round(innerHeight * dpr);
  };

  if (t !== null) {
    const light = { x: knobs.px ?? home.x, y: knobs.py ?? home.y };
    await document.fonts.ready;
    frame(t, light);
    addEventListener('resize', () => { fit(); frame(t, light); });
    page.addEventListener('scroll', () => frame(t, light), { passive: true });
    document.title = 'ready';
    return;
  }
  await document.fonts.ready;

  // The lamp follows the pointer on desktop and the phone's tilt once the sensor reports.
  const target = { ...home };
  let motion = false;
  // Attract (see the top): an ellipse that starts at home and swings across the table, about seven seconds a lap, eased in over the first second and a half
  // so the lamp leaves home without a jump. It drives the same target the pointer does.
  let attract = true;
  const stopAttract = () => { attract = false; };
  addEventListener('pointerdown', stopAttract);
  addEventListener('keydown', stopAttract);
  addEventListener('pointermove', e => {
    stopAttract();
    if (motion || e.pointerType === 'touch') return;
    target.x = e.clientX / innerWidth;
    target.y = 1 - e.clientY / innerHeight;
  });
  document.documentElement.addEventListener('pointerleave', () => { if (!motion) { target.x = home.x; target.y = home.y; } });
  // Level is the phone held 40 degrees back.
  const onTilt = e => {
    if (e.gamma == null || e.beta == null) return;
    stopAttract();
    motion = true;
    const { beta, gamma } = screenTilt(e);
    target.x = Math.max(-0.3, Math.min(1.3, home.x + gamma / 40));
    target.y = Math.max(-0.3, Math.min(1.3, home.y - (beta - 40) / 45));
  };
  const coarse = matchMedia('(pointer: coarse)').matches;
  const DOE = window.DeviceOrientationEvent;
  if (coarse && DOE && typeof DOE.requestPermission === 'function') {
    // iOS Safari asks for motion only from a tap. Whatever the answer, the button goes; the lamp rests at home.
    const allow = document.createElement('button');
    allow.className = 'gc-allow'; allow.type = 'button'; allow.textContent = 'Tilt with your phone';
    document.body.appendChild(allow);
    allow.addEventListener('click', async () => {
      try { if (await DOE.requestPermission() === 'granted') addEventListener('deviceorientation', onTilt); } catch { /* denied */ }
      allow.remove();
    });
  } else if (coarse && DOE) {
    addEventListener('deviceorientation', onTilt);
  }

  // Reduced motion: the poster frame with the lamp at home, and nothing follows. Re-read when the preference
  // changes. The card is measured every frame, so scrolling carries the cast with it; the still redraws on scroll.
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => { fit(); frame(2, home); };
  const pos = { ...home }, vel = { x: 0, y: 0 };
  const t0 = performance.now();
  let last = t0, raf = 0;
  const loop = now => {
    if (attract) {
      const s = (now - t0) / 1000, ease = Math.min(1, s / 1.5), grow = ease * ease * (3 - 2 * ease);
      const a = s * (Math.PI * 2 / 7) + Math.PI * 0.75;
      target.x = home.x + 0.24 * (Math.cos(a) - Math.cos(Math.PI * 0.75)) * grow;
      target.y = home.y + 0.14 * (Math.sin(a) - Math.sin(Math.PI * 0.75)) * grow;
    }
    follow(pos, vel, target, Math.min(0.05, (now - last) / 1000)); last = now;
    frame((now - t0) / 1000, pos);
    raf = requestAnimationFrame(loop);
  };
  const apply = () => {
    cancelAnimationFrame(raf); raf = 0;
    if (reduce.matches) { still(); return; }
    last = performance.now();
    loop(last);
  };
  reduce.addEventListener('change', apply);
  addEventListener('resize', () => { if (reduce.matches) still(); else fit(); });
  page.addEventListener('scroll', () => { if (reduce.matches) frame(2, home); }, { passive: true });
  apply();
}
