# Isomer

Animated UI effects that ship in SwiftUI and React from one spec. The checker scores pixel and colour differences between Chromium and iOS Simulator at fixed times. Each effect needs at least 95 out of 100 at every checked moment.

<p align="center"><img src="docs/media/sidebyside/ember-base-t3.4.jpg" width="820" alt="Ember at 3.4 seconds in Chromium on the left and iOS Simulator on the right. Match score 100.0."></p>
<p align="center"><sub>Ember at 3.4 seconds. Chromium on the left, iOS Simulator on the right. The score rounds to 100.0. The largest channel difference is 1 out of 255.</sub></p>

<table>
<tr>
<td align="center"><img src="docs/media/posters/ember.jpg" width="140" alt="ember"><br><code>ember</code></td>
<td align="center"><img src="docs/media/posters/shallows.jpg" width="140" alt="shallows"><br><code>shallows</code></td>
<td align="center"><img src="docs/media/posters/komorebi.jpg" width="140" alt="komorebi"><br><code>komorebi</code></td>
<td align="center"><img src="docs/media/posters/rainpane.jpg" width="140" alt="rainpane"><br><code>rainpane</code></td>
<td align="center"><img src="docs/media/posters/localsky.jpg" width="140" alt="localsky"><br><code>localsky</code></td>
<td align="center"><img src="docs/media/posters/strata.jpg" width="140" alt="strata"><br><code>strata</code></td>
</tr>
<tr>
<td align="center"><img src="docs/media/posters/glasscast.jpg" width="140" alt="glasscast"><br><code>glasscast</code></td>
<td align="center"><img src="docs/media/posters/oxide.jpg" width="140" alt="oxide"><br><code>oxide</code></td>
<td align="center"><img src="docs/media/posters/guilloche.jpg" width="140" alt="guilloche"><br><code>guilloche</code></td>
<td align="center"><img src="docs/media/posters/newton.jpg" width="140" alt="newton"><br><code>newton</code></td>
<td align="center"><img src="docs/media/posters/waxseal.jpg" width="140" alt="waxseal"><br><code>waxseal</code></td>
<td align="center"><img src="docs/media/posters/bearing.jpg" width="140" alt="bearing"><br><code>bearing</code></td>
</tr>
<tr>
<td align="center"><img src="docs/media/posters/eulercoin.jpg" width="140" alt="eulercoin"><br><code>eulercoin</code></td>
<td align="center"><img src="docs/media/posters/lathe.jpg" width="140" alt="lathe"><br><code>lathe</code></td>
<td align="center"><img src="docs/media/posters/gilt.jpg" width="140" alt="gilt"><br><code>gilt</code></td>
<td align="center"><img src="docs/media/posters/letterpress.jpg" width="140" alt="letterpress"><br><code>letterpress</code></td>
<td align="center"><img src="docs/media/posters/wetink.jpg" width="140" alt="wetink"><br><code>wetink</code></td>
</tr>
</table>

```sh
# React / Next.js / Vite
npx shadcn@latest add https://isomer.sh/r/<name>.json

# SwiftUI: a Swift package with every effect, or one effect copied into your target
#   Xcode > File > Add Package Dependencies > https://github.com/Oxsholo/isomer, at a release tag (never a branch)
npx @isomerui/cli add <name> --swift ./YourApp
```

78 effects, each scored at parity between Chromium and the iOS Simulator. The registry is at [isomer.sh/r](https://isomer.sh/r/index.json) and the command is `@isomerui/cli` on npm.

## The catalog

78 effects in four categories (25 Backgrounds, 19 Surfaces, 19 Micro, 15 Text), one rule: every effect is demoed on real content, never on an abstract square. A few from each category:

- **Backgrounds.** Ember (warm light over a dark horizon), Shallows (pool caustics that slide with tilt), Komorebi (sun through leaves, light mode), Rain Pane (drops that run toward the floor), Local Sky (the real colour of the sky at a given hour), Strata (cut paper with parallax).
- **Surfaces.** Glasscast (the caustic a glass card throws on a table), Oxide (anodised titanium whose hue shifts as it turns), Guilloche (a blind-embossed rosette that only shows under raking light), Newton (interference rings under a long press).
- **Micro.** Wax Seal (one stamp into oxblood wax), Bearing (a steel-ball toggle that rolls in a groove), Euler Coin (a coin that lands and settles), Lathe (a machined knob with detents).
- **Text.** Gilt (gold leaf that catches the light), Letterpress (a heading pressed into paper), Wet Ink (a line that writes itself and dries).

Every effect has a reduced motion state that shows a finished frame, and its colours and timing are knobs. 46 effects read tilt, pointer, press or scroll themselves through the spec's `live` block; the rest run on their own clock or take those inputs as plain props.

## Parity

Every effect is rendered in Chromium on a Mac's graphics card (WebGL2, or the DOM for Swing) and in the iPhone 17 Pro simulator (Metal, or SwiftUI views for Swing) at fixed times, and the two frames are scored 0 to 100. One full run checks all of them from one commit; its scores are shown only while the code is still that commit (packages/checker/lib/proof.mjs). The pass line is 95. We exclude the top 420 and bottom 102 pixel rows for the status bar and home indicator. The score rounds to one decimal place, so a 100 can include small differences. Each effect also has deliberately wrong settings that must fail at least once. A control that scores 100 at t=0 is a one-shot before its event fires; it still has to fail once the event has happened.

<!-- parity:start -->
<!-- generated by `node docs/launch/parity-table.mjs --write` from catalog.json and the parity records; do not edit by hand -->

| Effect | Category | Demo | Frames checked | Min headline | Mean headline | Controls caught (lowest score) | Live | Verdict |
|---|---|---|---:|---:|---:|---|---|---|
| [ember](effects/ember/PARITY.md) | Backgrounds | Dusk, an evening wind-down app | 4 | 100 | 100 | 4/4 (0) | pass | PASS |
| [shallows](effects/shallows/PARITY.md) | Backgrounds | A travel booking confirmation | 5 | 100 | 100 | 2/2 (0) | pass | PASS |
| [komorebi](effects/komorebi/PARITY.md) | Backgrounds | A journal entry, light mode | 3 | 100 | 100 | 2/2 (0) | pass | PASS |
| [glasscast](effects/glasscast/PARITY.md) | Surfaces | The featured plan on a pricing page | 5 | 100 | 100 | 2/2 (0) | pass | PASS |
| [oxide](effects/oxide/PARITY.md) | Surfaces | A membership pass in a wallet | 5 | 100 | 100 | 4/4 (0) | pass | PASS |
| [rainpane](effects/rainpane/PARITY.md) | Backgrounds | Current conditions in a weather app | 4 | 100 | 100 | 2/2 (0) | pass | PASS |
| [localsky](effects/localsky/PARITY.md) | Backgrounds | An alarm clock, any hour of the day | 4 | 100 | 100 | 5/5 (0) | pass | PASS |
| [strata](effects/strata/PARITY.md) | Backgrounds | An empty state in a travel app | 5 | 100 | 100 | 4/4 (0) | pass | PASS |
| [tideline](effects/tideline/PARITY.md) | Backgrounds | A breathing timer at the water’s edge | 4 | 100 | 100 | 5/5 (0) | pass | PASS |
| [aurora](effects/aurora/PARITY.md) | Backgrounds | A flight tracker arrival card | 4 | 100 | 100 | 5/5 (0) | pass | PASS |
| [silk](effects/silk/PARITY.md) | Backgrounds | A fragrance product page | 4 | 100 | 100 | 5/5 (0) | pass | PASS |
| [frost](effects/frost/PARITY.md) | Backgrounds | A freeze warning in a weather app | 5 | 100 | 100 | 5/5 (0) | pass | PASS |
| [grainient](effects/grainient/PARITY.md) | Backgrounds | After hours, a podcast now-playing screen | 6 | 100 | 100 | 8/8 (0) | pass | PASS |
| [dotgrid](effects/dotgrid/PARITY.md) | Backgrounds | Relay, a developer dashboard with production metrics | 6 | 100 | 100 | 17/17 (0) | pass | PASS |
| [stormglass](effects/stormglass/PARITY.md) | Backgrounds | The barometer card in a weather app | 3 | 100 | 100 | 5/5 (0) | pass | PASS |
| [smoke](effects/smoke/PARITY.md) | Backgrounds | A focus timer beside a thread of incense smoke | 4 | 100 | 100 | 6/6 (0) | pass | PASS |
| [fireflies](effects/fireflies/PARITY.md) | Backgrounds | Wind down, a sleep app at bedtime | 4 | 100 | 100 | 4/4 (0) | pass | PASS |
| [snowfall](effects/snowfall/PARITY.md) | Backgrounds | Chalet Edelweiss, a three-night hotel booking | 4 | 100 | 100 | 4/4 (0) | pass | PASS |
| [contour](effects/contour/PARITY.md) | Backgrounds | Ridge loop, 14 km, a trail app header on a breathing topographic map | 4 | 100 | 100 | 3/3 (0) | pass | PASS |
| [lightleak](effects/lightleak/PARITY.md) | Backgrounds | Memories, a photo app screen with a caption over the film frame | 5 | 100 | 100 | 6/6 (0) | pass | PASS |
| [thunderhead](effects/thunderhead/PARITY.md) | Backgrounds | A severe-storm alert in a weather app | 6 | 100 | 100 | 5/5 (0) | pass | PASS |
| [dunes](effects/dunes/PARITY.md) | Backgrounds | Three nights in Merzouga, a desert hotel booking | 3 | 100 | 100 | 4/4 (0) | pass | PASS |
| [nightwater](effects/nightwater/PARITY.md) | Backgrounds | Ocean playing in a sleep sounds app | 6 | 100 | 100 | 4/4 (0) | pass | PASS |
| [prism](effects/prism/PARITY.md) | Backgrounds | Afternoon listening in a music player | 6 | 100 | 100 | 6/6 (0) | pass | PASS |
| [beams](effects/beams/PARITY.md) | Backgrounds | Doors 7pm, a concert ticket | 6 | 100 | 100 | 5/5 (0) | pass | PASS |
| [ripples](effects/ripples/PARITY.md) | Backgrounds | Tap anywhere, a rain meditation | 6 | 100 | 100 | 4/4 (0) | pass | PASS |
| [halftone](effects/halftone/PARITY.md) | Backgrounds | Fieldnotes, an editorial article header | 6 | 100 | 100 | 6/6 (0) | pass | PASS |
| [guilloche](effects/guilloche/PARITY.md) | Surfaces | A limited-edition membership card | 5 | 100 | 100 | 2/2 (0) | pass | PASS |
| [waxseal](effects/waxseal/PARITY.md) | Micro | An order confirmation | 6 | 100 | 100 | 4/4 (0) | pass | PASS |
| [bearing](effects/bearing/PARITY.md) | Micro | A settings row | 6 | 100 | 100 | 4/4 (42.4) | pass | PASS |
| [eulercoin](effects/eulercoin/PARITY.md) | Micro | A reward moment | 6 | 100 | 100 | 4/4 (0) | pass | PASS |
| [newton](effects/newton/PARITY.md) | Surfaces | A long-press on dark glass | 5 | 100 | 100 | 2/2 (0) | pass | PASS |
| [orb](effects/orb/PARITY.md) | Surfaces | An assistant listening in a voice app | 4 | 100 | 100 | 5/5 (0) | pass | PASS |
| [velvet](effects/velvet/PARITY.md) | Surfaces | A concert ticket in a wallet | 3 | 100 | 100 | 5/5 (0) | pass | PASS |
| [crackle](effects/crackle/PARITY.md) | Surfaces | A glazed tile on a ceramics shop product page | 3 | 99.9 | 99.9 | 6/6 (0) | pass | PASS |
| [leather](effects/leather/PARITY.md) | Surfaces | A members’ club card in full-grain leather | 3 | 100 | 100 | 6/6 (0) | pass | PASS |
| [obsidian](effects/obsidian/PARITY.md) | Surfaces | A black credit card cut from volcanic glass | 3 | 99.8 | 99.8 | 4/4 (0) | pass | PASS |
| [washi](effects/washi/PARITY.md) | Surfaces | A tea ceremony booking card on layered handmade paper | 3 | 99.8 | 99.9 | 7/7 (0) | pass | PASS |
| [carbon](effects/carbon/PARITY.md) | Surfaces | A vehicle card in a car app’s garage, in carbon fibre | 3 | 100 | 100 | 5/5 (0) | pass | PASS |
| [origami](effects/origami/PARITY.md) | Surfaces | A folded paper gift card that says a small thank you | 3 | 99.8 | 99.8 | 5/5 (0) | pass | PASS |
| [glitter](effects/glitter/PARITY.md) | Surfaces | A little sparkle, from all of us, a glitter-coated Lune Cosmetics gift card | 3 | 100 | 100 | 3/3 (0) | pass | PASS |
| [marble](effects/marble/PARITY.md) | Surfaces | A jeweller’s appointment card in Nero Marquina | 3 | 100 | 100 | 4/4 (0) | pass | PASS |
| [foil](effects/foil/PARITY.md) | Surfaces | A concert VIP pass in a ticket wallet | 3 | 100 | 100 | 4/4 (0) | pass | PASS |
| [terrazzo](effects/terrazzo/PARITY.md) | Surfaces | Casa Sola, a hotel home screen with a polished stone header | 5 | 100 | 100 | 6/6 (0) | pass | PASS |
| [breath](effects/breath/PARITY.md) | Surfaces | Feels like 2 degrees in a weather app, through a fogged window | 5 | 100 | 100 | 6/6 (0) | pass | PASS |
| [lacquer](effects/lacquer/PARITY.md) | Surfaces | A black membership card in a wallet | 3 | 100 | 100 | 6/6 (0) | pass | PASS |
| [lantern](effects/lantern/PARITY.md) | Surfaces | A dinner reservation by candlelight | 5 | 100 | 100 | 6/6 (0) | pass | PASS |
| [lathe](effects/lathe/PARITY.md) | Micro | A volume knob in an audio app | 5 | 100 | 100 | 2/2 (0) | pass | PASS |
| [filament](effects/filament/PARITY.md) | Micro | Lights in a smart-home settings screen | 5 | 100 | 100 | 5/5 (89.2) | pass | PASS |
| [compass](effects/compass/PARITY.md) | Micro | Wayfinder, a compass over a hiking trail | 7 | 99.9 | 100 | 7/7 (0) | pass | PASS |
| [orbit](effects/orbit/PARITY.md) | Micro | Backing up 1,204 photos in a photo library | 7 | 100 | 100 | 3/3 (44.1) | pass | PASS |
| [rubber](effects/rubber/PARITY.md) | Micro | Play and Shuffle buttons in an evening music player | 7 | 100 | 100 | 4/4 (0) | pass | PASS |
| [tick](effects/tick/PARITY.md) | Micro | A three-item to-do list with a tick drawn like a pen stroke | 9 | 100 | 100 | 3/3 (0) | pass | PASS |
| [taffy](effects/taffy/PARITY.md) | Micro | Pull to refresh in an inbox, a drop of liquid on a stretching neck | 8 | 100 | 100 | 6/6 (0) | pass | PASS |
| [beacon](effects/beacon/PARITY.md) | Micro | A live audio room header and recording timer | 6 | 100 | 100 | 3/3 (56.7) | pass | PASS |
| [paperfall](effects/paperfall/PARITY.md) | Micro | An order placed screen with a paper celebration | 7 | 100 | 100 | 3/3 (0) | pass | PASS |
| [ruler](effects/ruler/PARITY.md) | Micro | Focus for 25 min, a timer setup with a glass ruler slider | 7 | 100 | 100 | 3/3 (55.2) | pass | PASS |
| [lens](effects/lens/PARITY.md) | Micro | Two liquid-glass switches in a quiet settings list | 7 | 100 | 100 | 2/2 (0) | pass | PASS |
| [shimmer](effects/shimmer/PARITY.md) | Micro | A feed loading three rows, then revealing real updates | 6 | 100 | 100 | 5/5 (0) | pass | PASS |
| [matchstrike](effects/matchstrike/PARITY.md) | Micro | Light the fire, an onboarding step in an evening app | 7 | 100 | 100 | 5/5 (0) | pass | PASS |
| [inkdrop](effects/inkdrop/PARITY.md) | Micro | Syncing your notes in a notebook app | 8 | 100 | 100 | 5/5 (0) | pass | PASS |
| [mercury](effects/mercury/PARITY.md) | Micro | A file upload with a liquid chrome progress bar | 6 | 100 | 100 | 6/6 (0) | pass | PASS |
| [embers](effects/embers/PARITY.md) | Micro | A favourite button on a product card | 7 | 100 | 100 | 6/6 (0) | pass | PASS |
| [gilt](effects/gilt/PARITY.md) | Text | A headline that catches the light | 3 | 100 | 100 | 4/4 (0) | pass | PASS |
| [letterpress](effects/letterpress/PARITY.md) | Text | A heading pressed into paper | 3 | 100 | 100 | 2/2 (35.6) | pass | PASS |
| [wetink](effects/wetink/PARITY.md) | Text | A note that writes itself | 6 | 100 | 100 | 4/4 (0) | pass | PASS |
| [level](effects/level/PARITY.md) | Text | 1.8 of 2.5 L today in a hydration app | 1 | 99.9 | 99.9 | 9/9 (0) | pass | PASS |
| [chalk](effects/chalk/PARITY.md) | Text | Today: cardamom buns, a cafe menu board | 5 | 100 | 100 | 6/6 (0) | pass | PASS |
| [swing](effects/swing/PARITY.md) | Text | Open late, a cafe sign kicked by a scroll or flick | 7 | 95.8 | 96.1 | 3/3 (0) | pass | PASS |
| [typewriter](effects/typewriter/PARITY.md) | Text | Dear June, a greeting in a letter-writing app | 9 | 100 | 100 | 2/2 (9.8) | pass | PASS |
| [embroidery](effects/embroidery/PARITY.md) | Text | Hand finished, a craft shop product title stitched on linen | 8 | 100 | 100 | 2/2 (43.9) | pass | PASS |
| [watercolour](effects/watercolour/PARITY.md) | Text | Spring notes, a painted journaling cover on cold-press paper | 9 | 100 | 100 | 6/6 (0) | pass | PASS |
| [engrave](effects/engrave/PARITY.md) | Text | Suite 12, a brass door sign in a hotel digital key | 3 | 100 | 100 | 4/4 (0) | pass | PASS |
| [stencil](effects/stencil/PARITY.md) | Text | Sold out, an independent gig listing on a concrete wall | 8 | 99.9 | 99.9 | 3/3 (0) | pass | PASS |
| [parallax](effects/parallax/PARITY.md) | Text | Go further, a night-train app headline | 3 | 100 | 100 | 5/5 (0) | pass | PASS |
| [sandscript](effects/sandscript/PARITY.md) | Text | Wish you were here, a travel app postcard written in wet sand | 7 | 100 | 100 | 3/3 (0) | pass | PASS |
| [vapour](effects/vapour/PARITY.md) | Text | Smoked oolong, a tea brand hero where the headline lets go of smoke | 6 | 100 | 100 | 5/5 (0) | pass | PASS |
| [bulbs](effects/bulbs/PARITY.md) | Text | NOW SHOWING, a cinema header on an even grid of warm marquee bulbs | 5 | 100 | 100 | 6/6 (0) | pass | PASS |

<!-- parity:end -->

Full frames and numbers per effect: `effects/<name>/PARITY.md`. To check one effect yourself on a Mac with Xcode: `node packages/checker/cli.mjs <name> --local-ios --variant all` from a checkout. That writes a report and frames under `out/check/<name>/` and never changes the records; only a full run (`node packages/checker/cli.mjs --all`, every effect from a clean commit) writes them.

### Proof images

Each pair shows one moment in Chromium on the left and iOS Simulator on the right. The score is printed on each image.

<table>
<tr>
<td align="center"><img src="docs/media/sidebyside/rainpane-base-t6.jpg" width="400" alt="Rain Pane at 6 s, Chromium and iOS Simulator"><br><code>rainpane</code>, t = 6 s</td>
<td align="center"><img src="docs/media/sidebyside/waxseal-base-t0.45.jpg" width="400" alt="Wax Seal at 0.45 s, Chromium and iOS Simulator"><br><code>waxseal</code>, t = 0.45 s</td>
</tr>
<tr>
<td align="center"><img src="docs/media/sidebyside/gilt-base-t2.jpg" width="400" alt="Gilt at 2 s, Chromium and iOS Simulator"><br><code>gilt</code>, t = 2 s</td>
<td align="center"><img src="docs/media/sidebyside/newton-base-t0.8.jpg" width="400" alt="Newton at 0.8 s, Chromium and iOS Simulator"><br><code>newton</code>, t = 0.8 s</td>
</tr>
</table>

The text effects are the ones to look at twice. Gilt, Letterpress and Wet Ink draw their letters from a distance-field atlas baked at build time from the bundled font (Mona Sans), so the browser and Metal shade the same glyph edges from the same data. That is why a text effect can score 100 at all.

## How it works

**Spec.** Each effect is one YAML file: its knobs with defaults and ranges, its inputs (time, pointer, tilt, press, one image), its springs as `{ stiffness, dampingRatio }`, a `live` block that says which sensor feeds which input, and, for all but one effect, a GLSL shader body. Swing is the exception: a scene of springs and native letters, drawn with DOM elements on the web and SwiftUI views and `Text` on iOS. The spec only allows what both platforms genuinely agree on: pixel shaders, spring scenes and parameters. Anything else is refused at build time.

**Compiler.** `isomer build` turns a shader spec into a dependency-free React component on raw WebGL2 and a SwiftUI view with a `[[stitchable]]` Metal shader (a scene spec into DOM and SwiftUI views), plus the demo screens, the registry entry and the test fixture. The GLSL to Metal step is a rule-table rewrite of the shader body, validated by glslang. Springs are evaluated in closed form on both sides, in the view and inside the shader (`isomer_spring`), so there is no animation library in the shipped code. Text is baked into a signed-distance atlas and shipped as one PNG next to the component.

**Checker.** `isomer check` scores each pair of captures using visible pixel differences, the 99th percentile of the largest channel gap per pixel and the largest regional colour distance (CIEDE2000). The lowest frame score is the headline. The report lists the maximum channel gap separately. A full run writes `effects/<name>/parity.json` next to each effect, and the controls have to fail for the run to count.

**Live inputs.** A spec can declare a `live` block that maps tilt (Core Motion or DeviceOrientation), pointer (hover or touch) and press (a gesture) onto its inputs, each run through one shared follow spring so a jittery sensor arrives as a smooth value. Under a fixed `t` none of that starts, which is how the checker can capture it. 46 catalogue effects use it; the rest take their inputs as props, fed by the demo pages and the showcase app.

## Honest limits

On the site, browsers without `KHR_parallel_shader_compile` compile one shader program at a time, and the page can pause while the first one finishes.

- **Scored on the simulator, not on a device.** The checker compares the browser against the iOS simulator. Apple does not promise the simulator matches a real phone pixel for pixel, so neither do we. Nothing here has been run on a physical iPhone yet: tilt, haptics and frame rate on a real GPU are unverified.
- **Not layout.** No stacks, grids, navigation or settings screens. The rest of your app stays native and that is the point.
- **One line of text.** Text effects draw a single line: no wrapping and no dynamic type. All but one shade it from the bundled Mona Sans font, so the letters are pixels, not text: there is no selection or screen-reader text yet, so give the view an accessibility label yourself. Swing is the exception: its letters are DOM text on the web and SwiftUI `Text` on iOS, in Mona Sans where the font is loaded (on iOS, when the app registers it) and in the system font otherwise.
- **Not a port of React Bits.** React Bits is MIT plus a Commons Clause that forbids redistributing its components "alone, in a bundle, or as a ported version." So we did not port it. Every effect here is our own design. We use React Bits privately as a benchmark for the port tooling and publish only the scores.
- **Some early effects are fixtures.** Eleven effects from the first build (press, holo, plasma, voronoi and the rest, listed in [docs/effects-roadmap.md](docs/effects-roadmap.md)) are compiler and checker tests, not in the catalogue. They still build from their specs (counterroll stays hand-written).

## Things we learned

- **Float hashes drift.** The first shader used the usual float noise hash (`fract(p * k)` and a dot product) and scored 81 at t=4, with one channel off by 37. Metal and ANGLE fuse multiply-add differently, and a hash amplifies the last bit. Turning fast math off changed nothing. An integer hash (pcg2d) is bit-exact on both sides and scored 100. The spec validator now rejects float hashes.
- **Never let a comparison land on a tie.** A gradient picker that tested `0.5 - abs(gx) - abs(gy) <= 0.0` was exactly zero for 39 of 289 hash values, and Metal rounded the division the other way from the web. One noise cell lit wrongly. Integer arithmetic for the test fixed it; the rule is now in the validator.
- **Metal reads textures as half.** `read()` on a `texture2d<half>` cannot hold `c / 255` exactly, so a texel is one level off from what WebGL returns. The compiler rounds each Metal read back to eight bits to reduce differences in text shading.
- **Apple's spring velocity is wrong when over-damped.** `Spring.value(...)` matches our forty-line solver to 4e-16 in every case. `Spring.velocity(...)` is off by a constant 1.0 for an over-damped spring (damping ratio 2.5, starting velocity -3, every t after 0). Pixels only use `value`, so nothing ships wrong, but do not trust that function.
- **Moving edges anti-alias differently.** A moving rounded edge can score 0.00% differing pixels while one edge pixel is off by 245 of 255, because the two rasterizers smooth it differently. The scorer's anti-aliasing detection ignores it, and a wrong spring stiffness is still caught.
- **Corners are circular.** CSS `border-radius` is a circle; SwiftUI's default `.continuous` corner is Apple's squircle. Isomer uses `.circular` on iOS so both use the same corner shape. A spec cannot ask for the squircle in v1.
- **Default thresholds forgive too much.** pixelmatch at its default threshold passed a 37/255 error, so the checker runs it at 0.05 and adds a worst-channel layer on top.

## Repo

| Folder | What |
|---|---|
| `catalog.json` | the public catalog, in display order; anything not listed is a fixture |
| `specs/`, `effects/<name>/` | one spec per effect, its sources, demo page and parity records (the captures a full run makes are not committed) |
| `packages/compiler` | `isomer build`: spec to Swift, React, demos, registry, skill docs |
| `packages/checker` | `isomer check`: web capture (Playwright), iOS capture (simulator), score |
| `packages/cli` | `isomer add`: install an effect into a project |
| `packages/clips` | records a clip per effect for posts, and the web vs iOS side-by-side |
| `apps/showcase-ios` | the iOS app, every effect on real content with live knobs |
| `apps/site` | isomer.sh |
| `registry/` | shadcn-format registry, deployed to isomer.sh/r/ |
| `skill/` | agent skill file, so a coding agent installs effects correctly |
| `docs/` | design, research and decisions |

## Docs

| Doc | For |
|---|---|
| [Architecture](docs/architecture.md) | How a spec becomes a React component and a SwiftUI view, how the checker scores them, and what is out of scope |
| [Spec format](docs/spec-format.md) | Every field of `specs/<name>.yaml`, the shader rules, live inputs, text and images, scenes and springs, fixtures |
| [Design doctrine](docs/design/doctrine.md) | What premium means here: one light, deep blacks, grain, real content, light mode |
| [Catalog](docs/design/catalog-v2.md) | The twenty designs this catalog comes from, and the compiler gaps each one needed |
| [Effects roadmap](docs/effects-roadmap.md) | The catalogue, the fixtures, and how to propose a new effect |
| [Contributing](docs/contributing.md) | Adding an effect, running the tests, the rules for pull requests |
| [Benchmark scorecard](docs/benchmark/scorecard.md) | The private React Bits port benchmark: scores only, no code |
| [Agent skill](skill/SKILL.md) | Teaches a coding agent to install an effect; [PORT.md](skill/PORT.md) teaches it to port one and score it |

Package READMEs: [compiler](packages/compiler/README.md), [checker](packages/checker/README.md), [react](packages/react/README.md), [cli](packages/cli/README.md), [runtime-web](packages/runtime-web/README.md), [clips](packages/clips/README.md), [registry](registry/README.md), [site](apps/site/README.md).

## License

MIT. See `LICENSE`. Mona Sans is bundled under the SIL Open Font License (`effects/_shared/fonts/`).
