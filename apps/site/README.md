# isomer.sh

The Isomer website. Next.js 16 (app router), static export, plain CSS. No database, no auth, no analytics.
The rules are `docs/design/doctrine.md`; its "Language" section is the token set at the top of `src/app/globals.css`
(one spacing scale, one radius scale, one type scale, one curve with three durations, one border, one grain).

## Commands

```sh
npm ci           # once; npm install would rewrite the lockfile, and a changed tracked file hides every score
npm run dev      # http://localhost:3000
npm run build    # syncs effects, writes the static site to out/, captures the posters from it (capture-posters),
                 # and builds again with them when any changed
npm run smoke    # after a build: drives every page with Playwright, ends with "N passed, 0 failed"
node scripts/reveal-check.mjs    # after a build: from what the page shows (computed opacity, the compositor's own
                                 # frames for a blocked main thread), no card is left invisible: any scroll speed,
                                 # keys, jumps, reload, back, resize, filter, no JavaScript, failed scripts, print,
                                 # reduced motion; the reading-pace reveal is the design's; a broken page must fail it
node scripts/engine-check.mjs   # after a build: the engine compiles nothing before the first screen is drawn (not
                                # waiting for load), never asks about a program before it is done, nothing during a
                                # fast scroll, and a pending font or a never-done compile cannot hold cards back
                                # (Chromium on the graphics card, and WebKit)
npm run live     # after a build: every view shows its live view within 8 s of first appearing on screen (a card:
                 # of being played), keeps showing it, is live (it moves, or responds when poked: the pointer, a
                 # stroke, a tap, a press, its own controls) and no layer it shows is empty; Chromium and WebKit,
                 # 1440x900 and 390x844; eight controls (a poster on top, back at half, a still image, Washi's
                 # sheets copied before the effect drew...)
node scripts/stage-check.mjs   # after a build: Swing's browser and phone frames play as one (Still frame,
                               # Replay, a flick), Chromium and WebKit
npm run posters  # after a build: the switch from a view's poster to its first live frame changes nothing a visitor
                 # sees, on every slot (catalogue, effect pages, home; 1440x900 and 390x844; Chromium and WebKit),
                 # and each phone frame matches the demo laid out alone at the phone's size (the capture page,
                 # kept out of the site in .capture/ by the build); with controls
npm run widths   # after a build: nothing on the docs, effect and catalogue pages gets smaller as the window gets
                 # wider: browser and phone frames, Knobs, sidebar, docs column, body text, catalogue cards, at
                 # every width from 1440 to 1940 px (1 px steps) and 1280; whole pixels, unchanged at 1280 and 1440;
                 # Chromium and WebKit; CSV=file writes the table; a control (the wider spacing switched on at once at 1500 px) must fail
node scripts/shoot.mjs   # after a build: screenshots /, /effects, /effects/<hero>, /method, /install, /docs
                         # at 1440x900 and 390x844, dark and light, into scripts/shots/
```

Smoke and shoot borrow Playwright from `packages/checker/web` (and pngjs from `packages/checker/score`), so run
`npm ci` at the repo root first, and `npx --prefix packages/checker/web playwright install chromium webkit`.

## Where the content comes from

`scripts/sync-effects.mjs` runs before `dev` and `build`. The public catalog is `/catalog.json` at the repo root:
the hero, the categories and the effects in display order. An effect appears only when catalog.json lists it AND
`effects/<name>/web/<name>.js` (the generated web runtime) exists; everything else under `effects/` is a compiler
fixture and never reaches the site. If the hero is not built yet, the first built effect stands in and the
script says so. Per effect it reads `specs/<name>.yaml` (description, knobs, inputs, fixture, poster moment,
`platforms.web.demo`), `parity.json`, the base captures `captures/{web,ios}/<name>-base-t<t>.png`, `web/demo.js`
and a simulator recording at `clips/ios/<name>.mp4` (frame 0 is t = 0). `clips/<name>.mp4` is the web recorder's
output and is never used for the phone.

This sync is for development: it carries no guarantee, and nothing is published from it; the site goes out only from a release folder (`npm run release:build`, then `scripts/deploy.mjs`, see `DEPLOY.md`). One sync at a time (`packages/checker/lib/outputs.mjs`): it takes the repository's outputs lock, reads the proof state once (every score it shows comes from that reading), puts `INCOMPLETE` in every folder below (and in `public/` for `og.png` and `skill.md`), and writes in place. At the end it checks that every catalog effect's runtime and registry item, the registry index and the generated data are there, and that the proof state is still the same; only then does it remove the markers. A sync that fails, or whose repository changed while it ran, leaves them, and `scripts/verify-output.mjs`, which `npm run build` runs before `next build`, refuses to build the site (the list of folders is `scripts/output-dirs.mjs`). The next good sync repairs it. `packages/checker/test/site-sync.test.mjs` covers a shader changed after the scores were read, a failed registry build, and a second sync started while the lock is held.

It writes (all gitignored):

- `src/generated/site.json`: everything the pages show, minus source files, including each effect's `bg`: the mean
  colour of its poster, which every view and demo frame sits on before its first frame (cached in
  `node_modules/.cache/isomer-bg.json`).
- `src/generated/sources.json`: each effect's spec, SwiftUI view, Metal shader and React component. Only the effect's
  own page (a server component) reads it, so the catalog every page ships stays small.
- `public/fx/<name>/`: the runtime, `demo.js`, its fonts, and `frame.html`, the demo host (below).
- `public/fx/gilt-heading/`: Gilt compiled by the same compiler with the home page's heading line, for the lettering
  section. If that build fails the heading is set as plain text and the script says so.
- `public/captures/<name>/{web,ios}-t<t>.png`: base captures downscaled to 1.5x, plus a small `.jpg` of each for the
  parity badge's sheet; `<variant>-t<t>.png` for the wrong-knob variants the parity page uses (`src/lib/proof.json`);
  `public/clips/<name>-ios.mp4`.
- `public/posters/<name>.jpg`: the effect alone at its poster moment (the social card and plain views without
  captures). `public/posters/<name>-<shape>[-wk][-d12|-d07].jpg`, and `<name>-plain-<shape>...` for the bands: the
  site's own live view captured at its first shown frame by `scripts/capture-posters.mjs` after the build, in each
  shape a view comes in (`scripts/poster-shapes.mjs`: eleven by width over height, `p` the phone frame, `n` a natural
  phone slot), in each browser engine and at three pixel densities, with `capture.json` saying each one's layout size.
  A view picks its shape by a container query (`src/generated/poster-shapes.css`, right from the first paint) and its
  density by the size it is shown at (EffectView).
- `src/generated/sources.json`'s React file is the registry item's own `components/isomer/<name>.tsx`, exactly what
  `npx shadcn add` installs, and the install panel's web file list is the registry item's.
- `public/r/*.json`: the shadcn registry, copied unchanged from `registry/`. `public/skill.md`: the agent skill.
- `public/og.png`: the social card (hero effect, wordmark, claim).

`src/lib/effect-notes.json` holds the site-only extras per effect: Customize presets, one line per knob for
the knobs table, slider ranges for knobs the spec leaves open, the poster moment when the spec has none, and
the height a `demo.js` was written for (shorter previews scale the demo down instead of cutting it). An effect
without notes still works: one "Default" preset, empty knob lines, poster at 2 s, 560 px.

## One WebGL context per page

`src/fx/engine.ts` renders every view on a page through one shared WebGL2 context and copies each frame into the
view's own 2D canvas (browsers drop contexts past about 16). It runs each effect's own generated runtime: a
stand-in canvas hands `mount()` the shared context, each runtime keeps its state in its own vertex array object,
and the `dpr` uniform gets the view's real backing scale. A text effect's glyph atlas (`<name>.image.js`) is loaded
into its runtime once. The device pixel ratio is capped per view (2 for the stages, 1.5 for cards, 1.25 for the
full-bleed sections).

Content comes from the effect's hand-written `demo.js` (a booking card, a journal entry), run inside
`public/fx/<name>/frame.html` in an iframe with a 2D canvas whose frames come from the parent's shared context
(`window.IsomerFx.attachFrame`). The frame document is the effect's own colour from its first paint, and it hands
its clock to the page: `performance.now` and animation frames pause while the view is not running, and the demo
carries on exactly where it stopped; the page can also move that clock forward (a card that stood on its poster
moment starts from there). Links inside a demo never navigate. A knob change reaches the demo as an
`isomer:knobs` event on its window, so content it built from a knob (Lathe's ring) is rebuilt. The page never draws
a demo view before the demo's first render, so the effect and its content arrive together. The demo's timers, date
and its render's copies (a demo that copies its canvas straight after drawing) run on that same clock and drawing.

One rule for the picture a visitor sees (src/fx/engine.ts, shown): a view shows its poster until it plays; a view that
has not played never shows its live layer. When it plays, its clock is moved to the poster moment from its last
render and its first frame is pinned to that moment, and its live layer replaces the poster on that frame, at once.
The poster is a capture of exactly that frame, through this same engine and frame, so the two are one picture. No
input (pointer, keys, the page's scroll) reaches a demo before its first shown frame. A lost WebGL context is waited
out and restored, never replaced.

## Compute

The page's own effects (the hero, the full-bleed sections) are live: drawn every frame while on screen. Catalog
cards follow `src/fx/policy.ts`: a grid showing 8 cards or fewer runs them all; a bigger grid stands each card still
on its poster moment (drawn once, no intro, clock paused) and plays it from that moment on hover, or on the first tap
(the second tap opens it); the home grid runs the cards on screen, at most 8. Anything off screen is not drawn and
its clock is paused, drawn yet or not, plain views included (each keeps its own clock). A card that went live stops
when it leaves the screen.

Clock: `?t=<s>` freezes the whole page on that moment (screenshots), `prefers-reduced-motion` freezes each
effect on its poster moment, `?theme=light` or the toggle switches theme (demo surfaces stay dark).

## The stage and the badge

- The stage (`src/components/Stage.tsx`, the home hero and every effect page) runs the effect in a browser frame and
  a phone frame on one clock: the phone frame's demo is its own instance at 402 points, started, stopped and moved
  with the browser frame's, and the visitor's input on the browser frame is replayed into it on the same element, so
  it is its own phone layout at every moment. Swing's scene is copied from the browser frame instead (a flick
  replayed on a smaller sign would swing it differently). On phones the hero puts the two frames side
  by side, the phone scaled, with the badge under them and the command after, so all of it is on the first screen.
  Still frame (effect pages) reloads both demos standing on the poster moment; turning it off carries on from it. It plays the simulator
  recording when `clips/ios/<name>.mp4` exists, synced to that clock; until then it runs the same effect live at the
  phone's width (402 points). No scrubber, no captions, nothing dimmed.
- Each `ParityBadge` shows the score to one decimal place. A score of 95 or more passes. A rounded 100.0 can include pixel differences. Hover or tap opens a sheet with the three raw numbers and the browser and simulator captures of one
  moment with a seam. Fixed size; it never moves. Every number comes from `parity.json`. An effect without a current passing record has no badge.
- The parity page has the scrubber: both captures and their difference at every checked moment, and a wrong-knob
  switch that puts the check's own deliberate mistake on the browser side.

## Pages

- `/` the hero (stage and badge), a full-bleed Shallows band with a live knob, the catalog (cards on screen run),
  Glasscast full-bleed on its pricing page, a heading set in Gilt, and Ember under the two install commands.
- `/effects` the visual grid with a category filter kept in `?kind=`; each card opens the effect's docs page.
- `/effects/<name>` the effect's docs page, with the one sidebar: title and one line, the stage, knobs (presets,
  colour, sliders, switches) with the props they make for React and SwiftUI, install, the code panel (file picker,
  copy, collapsed to about 30 lines with Expand, no inner scrollbar), the parity line, previous and next.
- `/docs` introduction, `/install` installation, `/method` parity, `/skill` the agent skill: docs pages with the same
  sidebar. Plus 404 and `/r/*` (the registry, unchanged).

## Metadata and deploy

Every page has its own title and canonical URL on `https://isomer.sh`; every page shares `og.png`. `vercel.json`
(Vercel) and `public/_headers` (Cloudflare Pages) serve `/r/*` as JSON with `Access-Control-Allow-Origin: *`.
Fonts: Mona Sans and Monaspace Neon in `public/fonts/`, SIL Open Font License. Deploy steps: `DEPLOY.md`.
