# @isomerui/checker: `isomer check`

The parity checker. It compares frozen web and iOS simulator frames, then checks that the effect plays and responds on the web before publishing a passing result. How it fits with the compiler: [docs/architecture.md](../../docs/architecture.md), which also explains the score layers and the pass line.

## Run it

From the repo root:

```
npx isomer check <effect> --variant all --local-ios      # on a Mac; a debug report under out/check/<effect>/
```

Records come from one full fresh run, and only from it:

```
node packages/checker/cli.mjs --all
```

It needs a clean, committed tree. It empties every effect's capture folders, builds the simulator app from the current files (a failed build stops the run; `ios/build.sh`), then checks every catalog effect the same way: web frames in visible Chromium on this Mac's graphics card, iPhone frames from this Mac's simulator, every fixture time and wrong-knob control, then the live checks. It writes `effects/<effect>/parity.json` and `PARITY.md` for each, and last the run manifest `parity-run.json`, which names the run and its commit. A full run of all 78 takes about 90 minutes on a recent Mac.

Which scores may be shown is decided by `lib/proof.mjs`, one rule for the whole repository: the records count only while git finds nothing different from the run's commit, apart from the run's own outputs (the records, the manifest, `docs/runs/`, the README score table, the skill's effect table and the showcase app's two generated score files). Any other change anywhere, a shader, a React component, an atlas, a fixture, a doc, makes every record count as absent until the full run is repeated. `shownScore()` there is the only way anything publishes a score (the registry, the site, the README table, the showcase app, the side-by-side clips), and when it says none they show nothing at all. The run's outputs are an exact list of files and file patterns (`RUN_OUTPUTS` in `lib/proof.mjs`), never whole folders. The rule refuses a repository that tracks a symbolic link or a nested repository (git compares a link's target name and a nested repository's commit, not the files behind them): no score is shown and `--all` will not start. Only `lib/proof.mjs` and the code that writes the records may name the record files; `test/publishers.test.mjs` fails on the names anywhere else. What is published comes only from `npm run release:build`, which builds from an export of one commit (see `registry/README.md`). The working-folder builds carry no guarantee, and nothing is published from them. As a convenience, every command that writes generated outputs in the working folder (the registry build, the site sync, the skill table, the score-file generators, the Swift package) runs one at a time under `lib/outputs.mjs`: an exclusive lock at the repository root naming its holder, an `INCOMPLETE` marker in each folder it writes until its own completeness check and a second look at the proof state pass, and readers that refuse a marked folder. A command that pairs effect code with scores reads the proof state at its start and again at its end, and fails if they differ. These records detect drift; they are not tamper-proof. A hand edit to a record or to the manifest is caught by review, not by the tool.

Everything else is for debugging and never writes or updates a record or the manifest; it writes its report and frames under `out/check/<effect>/`:

```
node packages/checker/cli.mjs <effect> [--ios-host <host>] [--skip-ios] [--only-ios-from <dir>]
                                       [--times 0,1,4] [--variant name|all] [--fixture <path>] [--keep]
                                       [--local-ios] [--web-gpu chromium|webkit] [--live | --frozen-only]
node packages/checker/cli.mjs <effect> --status     what may be shown for it now, and why
```

Exit code: 0 pass, 1 fail, 2 error.

**Inputs:** `effects/<effect>/fixture.json`, the effect's web page (`effects/<effect>/web/index.html`), and the showcase app (`apps/showcase-ios`). **Outputs:** a single-effect run writes its frames, `parity.json` and `PARITY.md` under `out/check/<effect>/` and never touches the records. Only the full run (`--all`) writes the frames to `effects/<effect>/captures/{web,ios}/` (gitignored) and the records `parity.json`, `PARITY.md` and `parity-run.json` (committed).

**Needs:** Playwright with Chromium in `packages/checker/web` (`npm ci` at the repo root, then `npx --prefix packages/checker/web playwright install chromium`). For iOS frames, either `--local-ios` on a Mac with Xcode, XcodeGen and a booted iPhone simulator, or an ssh host that is such a Mac (`--ios-host <host>` or `ISOMER_IOS_HOST`; there is no default). Over ssh the repo is copied to `ISOMER_IOS_DIR` under the remote home folder (default `isomer-check`). Without a Mac, use `--skip-ios` (reuse stored frames) or `--only-ios-from <dir>`.

## Parts

| Path | What |
|---|---|
| `cli.mjs` | the command: runs frozen and live checks, scores frames and writes the verdict |
| `lib/fixture.mjs`, `lib/aggregate.mjs` | fixture loading and the frame plan; pairing scores and the pass or fail verdict |
| `live/runner.mjs`, `live/pixels.mjs`, `live/knobs.mjs` | real-time playback, input, knob ranges, startup flash and browser health checks |
| `live/installed.mjs`, `live/report.mjs` | isolated registry installation and live result reporting |
| `web/capture.mjs` | web capture: `node capture.mjs <effect> <t,t,...> <outdir> [knobsJSON] [402x874] [3]` |
| `web/gate.mjs` | the Phase 0 gate: a WebGL canvas screenshot under SwiftShader |
| `ios/capture.sh` | iOS capture on the Mac: `capture.sh <effect> "<t1 t2 ...>" <outdir> [knobsJSON]` |
| `ios/gate.sh` | the Phase 0 gate on the simulator |
| `score/score.mjs` | the scorer: `node score.mjs a.png b.png [--mask-top px] [--mask-bottom px] [--grid 4x8] [--json] [--motion [--scale 3]]` |
| `score/motion.mjs` | the motion layer, see below |
| `spring/` | the numeric spring check against Apple's `Spring`, see `spring/README.md` |

## The score

`score/score.mjs` compares two PNGs of the same frame, rows inside the masks excluded:

- Layer 1: pixelmatch at threshold 0.05 with anti-aliasing ignored; the ratio of differing pixels.
- Layer 1b: the largest channel difference per pixel, as p99 and max.
- Layer 2: the mean colour of each region on a 4x8 grid in CIE Lab, compared with CIEDE2000; max and mean.
- Layer 3 (`--motion`): tracked element geometry, reported, not scored yet. See "Motion layer".

Headline: `100 - 1000 x pixel ratio - 8 x region dE max - 2 x max(0, p99 - 2)`, clamped at 0, one decimal. A frame passes at 95.

## What it does

1. Reads `effects/<effect>/fixture.json` (optional; `--fixture` overrides the path):
   `{ "times": [0,0.5,1,2,4,8], "knobs": {}, "variants": [{ "name": "...", "knobs": {} }], "mask": { "top": 420, "bottom": 102 } }`.
   Defaults are the values shown. Variant knobs are merged over the base knobs.
2. Web capture (`web/capture.mjs`) into `effects/<effect>/captures/web/<effect>-<variant|base>-t<t>.png`.
3. iOS capture: rsync the repo to the Mac, run `ios/capture.sh` over ssh, scp the PNGs into
   `effects/<effect>/captures/ios/<effect>-base-t<t>.png`. iOS is captured once, with the base knobs.
   `--skip-ios` reuses stored iOS frames and `--only-ios-from <dir>` copies them from a folder: debugging only, never a record.
   It matches either `ios-<effect>-t<t>.png` (capture.sh output) or `<effect>-base-t<t>.png` (the stored `captures/ios` names), by numeric time.
   Two files for the same time are an error.
4. Scores every (web, iOS) pair with `score/score.mjs --json` at the fixture mask (3x pixels).
5. Verdict: base frames must score >= 95; every variant must score < 95 on at least one frame.
   A variant is a calibration control: its web frame uses wrong knobs and is scored against the correct iOS frame, so a checker that cannot see the difference is broken.
   Without `--variant`, only the base runs and the verdict says the controls were not run.

`--keep` keeps the scratch folder (raw capture output) instead of deleting it. `effects/*/captures/` should be gitignored.

## Live layer

Plain `isomer check <name>` runs frozen parity and live checks. `--live` runs only the web live layer and preserves existing frozen results; it needs no Mac. `--frozen-only` runs the original frozen checker and omits a live verdict. A frozen-only result does not establish playback health.

The live runner uses Chromium with the same SwiftShader flags as `web/capture.mjs`, a 402 x 874 viewport at 1x, and real wall time. It opens the effect's `index.html` without `?t` and again with `?demo`. Some generated pages select the same demo for both URLs; the checker follows the page's routing. No fake clock runs during playback or startup checks. Clock and idle observations cover at least three samples and three seconds; if screenshot readback consumes the window on a busy machine, the runner takes the remaining samples before judging motion. One-shot deadlines still use real elapsed time.

| Check | Pass condition |
|---|---|
| `plays` | At least 3 distinct decoded pixel hashes over at least 3 seconds for `redraw: clock` (the default); exactly 1 for `redraw: inputs`. `{ clockWhile: knob }` is tested with the knob both off and on. A `settleAt` effect must change before its deadline. Runtime and demo pages may replay their attract loop after it; stillness is required only in the installed plain host, for a further 3 seconds. |
| `responds` | Every declared interactive input changes effect pixels. Pointer axes are moved separately, press tests both down and up, and a toggle is clicked. Tilt and other numeric inputs are supplied through `window.__isomer.render`. Image inputs, including baked text atlases, receive alternate pixels and must change the frame; their original asset must restore the frame exactly. |
| `knobs` | Each float knob is rendered at min and max against defaults at the same frozen time. Colour knobs rotate hue by 120 degrees. Every endpoint different from its default must move pixels at the poster or a fixture time; an endpoint equal to its default is exempt. A knob unchanged everywhere fails by name. |
| `flash` | Startup screenshots targeted every 50 ms for the first 1000 ms, compared to the frozen poster. A dark poster (mean RGB luminance below 0.35) rejects a frame above 0.8. Other posters reject a frame within 0.02 of white or black unless the poster is already at that extreme. |
| `clean` | No page errors, console errors, failed requests, HTTP errors, active-context warning or lost WebGL context. Mounted contexts are inspected without opening new ones. |
| `installed` | The files and image payload of the item the registry builder assembles for it are written to a temporary installation. A tiny plain HTML host imports its React-free `<name>.js` mount and runs `plays` and `clean`. Missing catalog items trigger a registry build before browser checks start. |

Playback and response hashes cover the visible effect canvases. Other DOM content is hidden during the pixel read without changing layout, so a label or button over a canvas cannot prove shader motion. Saved inspection screenshots retain the full demo. The test server exposes the generated page's existing image uploader through private probe fields so images can be driven without editing effect files. Startup and playback use separate navigations so startup screenshots cannot consume a one-shot's moving frames. Pointer checks hold the shader's `t` uniform fixed while mouse events and follow springs run. Press checks let the event clock advance and require the press uniform to change in both directions as well as the pixels.

Knob probes use the frozen runtime route (`?t`), with all other knobs and inputs at defaults. They try the poster, every fixture time and t=0.18, so an early motion frame can reveal a speed or spring knob that is still at the poster. Explicit min/max win; missing bounds use the panel's default-derived range. `live.checks.knobs` also records per-knob endpoint values, changed pixels, successful times, and a `dead` list. Grey colour knobs whose hue rotation is identical fail as unchanged. No fixture knob variants or animated demo labels can make a knob pass.

Direct numeric probes hold frame and timer callbacks, including callbacks queued earlier, to prevent the host overwriting the test render. They try the fixture times, t=0, the poster, early frames before settleAt and the earliest changed playback frame before settleAt so burst origins, spring targets and from-values can be observed. Coordinates without a declared pointer binding also receive direct numeric probes when moving the pointer has no effect, as with the host-fed source of an Embers burst. If an input has no visible effect at rest, the runner also tries its declared fixture contexts, changing only that input within each comparison. Tilt proves rendering with changed tilt values. The live sensor path, permissions and device events are checked by the hosts, not here.

Installed playback proves the shipped runtime and assets under a minimal host. For `redraw: inputs` and a disabled `clockWhile`, it requires still frames at rest and then drives a declared input or knob and requires changed pixels. A live sensor effect that is still until its input changes, such as Velvet or Level, must also pass that input probe instead of proving autonomous motion. The runner assembles the effect's item with the registry builder on its own (`registry/build.mjs --only <name> --out <temp>`), into a temporary folder outside the repository, so it needs no parity record and publishes nothing. Empty frames and a failing frozen summary cannot claim simulator parity. Absent build output is a setup error rather than an effect failure. The installed check does not exercise the React wrapper.

`parity.json` keeps all frozen frame and score fields and adds `live: { date, checks: { plays, responds, flash, clean, installed, knobs }, pass }`. Each check has `{ pass, detail }` with a one-line reason including both page routes. A live failure forces `summary.pass` false without changing frozen scores. `PARITY.md` gains a separate `## Live` table. `--live` preserves its frozen sections. When no frozen results exist, `--live` writes an empty frame list with `summary.pass: false` and marks frozen parity as not run. A live result alone cannot claim cross-platform parity.

The runner requests all 21 startup screenshots on 50 ms deadlines without waiting for preceding GPU readbacks. The startup report records their count and a flash's request time; readback completion can lag on a slow host. `runLive(name, { artifacts: directory })` can save startup, late-playback and input screenshots for inspection. The CLI accepts the same output root through `ISOMER_LIVE_ARTIFACTS`, with one subfolder per effect. Temporary installations, browser contexts, Chromium and local servers close after each run, including failures.

## Motion layer

Layer 3 of the score: tracked element geometry per frame on both sides, never pixels. Code: `score/motion.mjs`.

- `trackFrame(png, { maskTop, maskBottom, bg, scale })`: foreground is every pixel whose max channel is more than 24 above the background (default black).
  Components are 4-connected runs of the same colour class (each channel in 8 levels), so a white knob on a green track stays its own element.
  Components under 64 px, under 1% of the largest, or thinner than 4 px (anti-aliased edge lines) are dropped; the largest 4 are kept.
  Each is `{ cx, cy, w, h, area, meanColor }` in points (pixels / `scale`, default 3).
  Expect: press = the card; togglespring = track and knob; sliderrubber = fill, track and thumb; counterroll = the columns.
  Limit: a gradient fill that spans several colour classes splits into several components; both sides split the same way only if they render the same gradient.
- `compareMotion(framesA, framesB, { times })`: pairs components by nearest centre per frame; reports per-frame max abs error in cx, cy, w, h (points) and the scale ratio (sqrt of the area ratio of the largest element), then `maxPositionError`, `maxSizeError` and `timeToRest` per side.
  `timeToRest` is the first fixture time from which the largest element's size never again changes by 0.5 pt or more between consecutive frames. `n/a` with fewer than 3 frames; `not reached` when the last sampled step still moves (sparse times can hide a settled spring: press at t=0.6 to 1 still moves 1 pt of overshoot).
- `score.mjs --motion [--scale 3]` prints `motion: pos err max X pt, size err max Y pt` and adds `motion: {...}` to `--json`. The headline is unchanged: with the flag off the output is identical.
- `cli.mjs` runs motion when `fixture.json` has `"motion": true`, or the effect's kind is `micro` (read from `registry-item.json`, then `specs/<effect>.yaml`; `"motion": false` opts a micro effect out; `"scale"` overrides 3).
  It adds `motion` to every frame in `parity.json`, a `motionSummary` (base frames only) to the summary, and a PARITY.md line like
  `Motion: max position error 0.3 pt, max size error 0.7 pt, time to rest web 0.6 s, iOS 0.6 s`.

**Reported, not scored yet.** Measured on stored frames, press / togglespring / sliderrubber sit at 0 to 0.7 pt, which is edge anti-aliasing (1 to 2 px at 3x), not motion error.
Proposed penalty once enough effects have a baseline: 1 headline point per 0.5 pt of position error beyond 1 pt (`max(0, posErrMax - 1) / 0.5`). Size error and time to rest stay reported until a wrong-stiffness control shows what they separate.

## Tests

`cd packages/checker && node --test` covers aggregation, synthetic motion tracking, live verdicts and real Chromium fixture pages under `test/fixtures/`. The live tests require the installed Playwright Chromium. Run browser tests inside the machine's memory limit.
