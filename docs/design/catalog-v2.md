# Catalogue design

The design of the twenty effects that lead the catalogue: what each one is for, the app it is shown in, how it
moves and which engine features it needs. The test for every entry: a developer sees it, wants to share it, and it
still looks good inside a real app. Both halves.

## Rules every entry obeys

- One accent colour. Deep black default, a considered light treatment. Default intensity keeps the brightest pixel behind body text below the contrast that hurts reading.
- Demoed on real content (named under "App"), never an abstract square.
- Reduced motion: backgrounds show one still frame chosen to look finished; micro and text show the final state.
- Weight is a first-class knob: "heavier" divides stiffness at a fixed damping ratio, which is exactly what doubling mass does (the spring rules keep mass 1 in the spec). So every spring knob reads as weight, not as a number nobody understands.
- Not a React Bits piece under a new name. Where a React Bits piece is the nearest neighbour, the entry says which and what differs.

## Engine features the entries refer to

| Feature | What it is |
|---|---|
| **G1. Composition** | An effect sits inside host content (a card, behind a button), with alpha, instead of filling the screen on black. |
| **G2. Events and history** | Taps, drags and flicks recorded and replayed, with carried velocity, so a one-shot can be retargeted live. |
| **G3. Groups and clipping** | Scene pieces grouped and clipped together. |
| **G4. Text** | Glyphs drawn by the shader from one shared distance atlas, so both sides draw the same edges. |
| **G5. Opacity** | Scene opacity. |
| **G6. Gradients** | Scene gradients with free start and end points. |
| **G7. Variable fonts** | Font axes as knobs. |
| **G8. Image input** | One host-supplied texture per effect, read texel by texel with filtering written in shader code. |
| **G9. Live input sources** | Tilt, pointer, press and scroll wired into the generated component, smoothed by one shared spring, frozen in test mode. |
| **G10. Scene rotation** | `rotate` about a declared anchor, with the transform order defined on both sides. |
| **G11. Shader-side springs** | A closed-form `isomer_spring(t, stiffness, dampingRatio)` in both GLSL and Metal for one-shots inside a shader. |

docs/spec-format.md says which of these the spec format supports today.

## The twenty

### Backgrounds

#### B1. Shallows

- **Pitch:** The light on the floor of a sunlit pool: a slow net of caustics in one accent on near-black.
- **Screenshot moment:** Tilt the phone and the net slides under the interface with real parallax, as if the screen were the bottom of the pool. On desktop the pointer moves the sun.
- **App:** A travel booking confirmation or a swim tracker home screen; plain dark cards on top.
- **Knobs (6):** accent colour, base colour, cell size (points), focus (how tight the lines are), speed, depth (how far tilt slides it).
- **Kind:** background shader. Inputs `time`, `sizePts`, `tiltX`, `tiltY`.
- **Feasibility:** Today. Build the net from a warped cell field on the pcg2d hash that `voronoi` already passed parity with. Avoid long chains of iterated sin warps: they amplify the small sin differences between Metal and SwiftShader. Live tilt in a shipped component needs G9; the demo wires it by hand.
- **Desirability: 5.**

#### B2. Komorebi

- **Pitch:** Sunlight through leaves on warm paper. Soft shadows sway, and the bright gaps are overlapping discs of sun, which is what real dappled light looks like.
- **Screenshot moment:** The first light-mode effect that looks like a photo of a sunny desk. The sun discs are the detail people notice.
- **App:** A journal or reading app in light mode, a recipe card, a meditation timer. Night treatment: cool moonlight on charcoal.
- **Knobs (6):** paper colour, shadow colour, warmth, leaf density, sway speed, softness.
- **Kind:** background shader, `sizePts`; optional `px`, `py` nudge the sun.
- **Feasibility:** Today. Canopy from integer-hash value noise, sun discs as a bounded loop of soft ellipses, still paper grain borrowed from `grainient`. No gaps for the demo.
- **Desirability: 5.**

#### B3. Rain Pane

- **Pitch:** A window on a rainy evening. Drops bead, merge and run down the glass; each one is a tiny lens that flips the blurred city lights behind it.
- **Screenshot moment:** Turn the phone sideways and the drops run toward the new floor.
- **App:** Weather current conditions, a lo-fi music player, an evening do-not-disturb screen.
- **Knobs (6):** light colour (the bokeh accent), glass tint, rain amount, drop size, run speed, fog.
- **Kind:** background shader. `sizePts`, `tiltX`, `tiltY` as gravity.
- **Feasibility:** Today for the drawing: drops on a cell grid with pcg2d timing, analytic hemisphere normals for the lensing (no derivatives), procedural bokeh behind. Mind rule 8 at cell borders. Live gravity needs G9; refracting the app's own photo instead of bokeh needs G8.
- **Desirability: 5.**

#### B4. Strata

- **Pitch:** Layers of cut paper in one ink, each casting a soft shadow on the next, shifting in depth as the phone tilts.
- **Screenshot moment:** The iPhone home-screen parallax, done in paper, inside an app.
- **App:** Onboarding pages, an empty state ("No trips yet"), a hiking or weather header in the top third of the screen.
- **Knobs (5):** ink colour (layers are tints of it), layer count (3 to 6), shadow softness, depth, drift speed.
- **Kind:** background shader, `tiltX`, `tiltY` (or `px`, `py`).
- **Feasibility:** Today. Each layer is a height line from integer-hash value noise; its shadow is the same line shifted along the light, so no blur pass. G9 for live tilt.
- **Desirability: 4.** Can tip into illustration; it earns its place only if the single-ink palette stays strict.

#### B5. Local Sky

- **Pitch:** The actual colour of the sky at a given hour, from real atmospheric scattering: blue at noon, honey at 6:40, violet after sunset.
- **Screenshot moment:** Scrub the hour and watch a real sunset happen behind the interface, horizon glow and all.
- **App:** Weather, an alarm clock, a sleep tracker, a calendar day header. The app passes the hour; the sky is honest.
- **Knobs (5):** hour (0 to 24), haze, sun size, horizon height, exposure.
- **Kind:** background shader. No accent knob on purpose: the physics is the palette, and that is the restraint.
- **Feasibility:** Today. Single scattering in a small fixed loop of `exp`; no hashes, smooth functions, low parity risk. Pixel-geometry dither from the integer hash stops banding.
- **Desirability: 4.**

### Surfaces

#### S1. Glasscast

- **Pitch:** A glass card lying on a lit table: a soft shadow, and inside it a bright focused line of light with a faint spectral fringe, where a real glass block would throw it. Move the light and the cast moves.
- **Screenshot moment:** A pricing card whose shadow has a caustic in it. No UI card has done that.
- **App:** The featured plan on a pricing page, a boarding pass, a Pro upsell. The card is ordinary host content; the effect is the light it throws.
- **Knobs (6):** table colour, light colour, light angle, card height (shadow spread), focus, dispersion (default low).
- **Kind:** background shader with the card's rectangle and corner radius as float inputs. It draws the table and the cast; the host draws the card on top.
- **Feasibility:** Today with a hand-measured rectangle. Shipping needs G1 (a wrapper that measures the card on both sides and feeds the rectangle) and G9 (light from pointer or tilt). Rounded-box distance in points comes from `glassglow`.
- **Nearest React Bits:** GlassSurface and FluidGlass bend what is behind the glass. Glasscast renders the light the glass throws beside itself and samples nothing.
- **Desirability: 5.**

#### S2. Oxide

- **Pitch:** Anodised titanium. Thin-film interference gives one colour, which shifts a few degrees of hue as the viewing angle changes, over a fine brushed grain. Iridescence turned down to a single colour by physics.
- **Screenshot moment:** A membership card that turns from bronze to deep blue as you turn your wrist, and never looks like a rainbow.
- **App:** A wallet or membership pass, a premium tier badge, a car key card in a car app.
- **Knobs (5):** oxide thickness (picks the colour: straw, bronze, purple, blue, teal), angle sensitivity, brush amount, corner radius, sheen.
- **Kind:** surface shader, `tiltX`, `tiltY`.
- **Feasibility:** Today on black, on `holo`'s plumbing. As a card behind real content: G1 (alpha, no black backing). Live tilt: G9. Interference at three wavelengths with `cos` only; low parity risk.
- **Nearest React Bits:** Iridescence and HoloCard are multi-colour foils. Oxide is one colour that moves.
- **Desirability: 5.**

#### S3. Guilloche

- **Pitch:** The engraved rosette from a banknote, blind-embossed into black card stock. Invisible until light rakes across it from your finger or the tilt of the phone.
- **Screenshot moment:** A card that looks blank until you tilt it and an intricate engraving appears in the highlight.
- **App:** A credit or membership card face, an invitation, a premium receipt header, a gift card. White-card treatment for light mode.
- **Knobs (6):** card colour, highlight colour, pattern (rosette, wave, basket), line density, emboss depth, light height.
- **Kind:** surface shader, `px`, `py` or tilt.
- **Feasibility:** Today. Guilloche curves are closed-form sums in polar coordinates; the emboss normal is the hand-written derivative of that function, so no `dFdx`. Cap line density per point to avoid moiré. G1 for the card, G9 for live tilt.
- **Desirability: 4.** Stunning in motion, merely handsome in a still.

#### S4. Newton

- **Pitch:** Press on dark glass and Newton's rings bloom around the finger, the faint interference rings you see when two panes touch, growing the longer you hold.
- **Screenshot moment:** The feeling of pressing an old LCD, made beautiful.
- **App:** Hold to confirm (send money, delete account), a biometric hold target, the pressed state of a large card.
- **Knobs (5):** glass colour, ring tint (thin-film or single accent), ring count, spread weight, relax damping.
- **Kind:** surface shader, `px`, `py`, `pressure`.
- **Feasibility:** The drawing is today, with `pressure` as a float. Shipping needs G2 (press and release events) and G11 (pressure follows the shared spring). Shares Oxide's thin-film function.
- **Desirability: 4.**

#### S5. Breath

- **Pitch:** A cold window fogged by breath. Wipe it with a finger and the view clears in a streak, beads gather at the edges, and the fog creeps back over a few seconds.
- **Screenshot moment:** Everyone has drawn on a fogged window. Doing it on a phone gets a grin every time.
- **App:** Reveal a gift card code or recovery phrase, a spoiler in a reading app, a weather app on a cold morning.
- **Knobs (5):** fog colour, wipe clarity, bead amount, regrow time, finger width.
- **Kind:** surface shader with a pointer trail.
- **Feasibility:** Needs G2 as a fixed-length trail (the last 32 samples with timestamps, as a uniform array), so the wipe is deterministic at any `t`. Without it only the current finger position clears. Behind the glass: a procedural scene today; the app's photo or text needs G8.
- **Nearest React Bits:** DitherVeil also heals behind the cursor. Different material, different gesture; say so in the docs.
- **Desirability: 5.**

### Micro

#### M1. Wax Seal

- **Pitch:** On confirm, a seal stamps down in accent wax. The press squashes with real weight, the wax spreads past the die and sets with a glossy rim and a crisp embossed rosette.
- **Screenshot moment:** A receipt or contract that ends with a wax seal. The "signed" moment people share.
- **App:** E-signature complete, order confirmed, invitation accepted, a letter-style message marked sent.
- **Knobs (6):** wax colour, size, spread, gloss, weight, damping.
- **Kind:** surface shader with its own one-shot clock: the stamp lands at `t = 0`, as `press.yaml` does. The emblem reuses Guilloche's rosette.
- **Feasibility:** Drawing and one-shot are today (closed-form spring written in the shader; G11 makes it the shared one). Firing on a real confirm, inline: G1 and G2.
- **Desirability: 5.**

#### M2. Lathe

- **Pitch:** A machined aluminium knob with concentric lathe grain and a knurled edge. Flick it and it spins with weight, clicks through detents and settles. The highlight stays still while the metal turns, which is how turned metal behaves and why it reads as real.
- **Screenshot moment:** The Teenage Engineering knob, in a browser and on an iPhone, side by side with its score.
- **App:** Volume, a timer duration, a thermostat in a home app, a scrubber in an audio tool.
- **Knobs (6):** metal colour, indicator accent, detent count, grain amount, weight, damping.
- **Kind:** surface shader for the face, with the angle as a float input; a spring drives the angle. The shader draws the rotation, so no scene rotation is needed.
- **Feasibility:** The face is today (lighting from `metallic`). The control needs G2 (drag, flick with release velocity, snap to a detent as a retarget with carried velocity) and G6 (nearest detent).
- **Nearest React Bits:** CometDial is a tick ring with a streak. Lathe is a material object with mass.
- **Desirability: 5.**

#### M3. Bearing

- **Pitch:** A toggle whose thumb is a polished steel ball rolling in a milled groove. It rolls rather than slides: the reflection stays put while the marks on the ball turn. It overshoots, rolls back, rests.
- **Screenshot moment:** The settings switch that is a ball bearing.
- **App:** Settings rows that matter (airplane mode, private mode), a hardware-style panel in a pro audio app.
- **Knobs (5):** groove colour, on accent, ball size, weight, damping.
- **Kind:** scene spring for the travel (from `togglespring`) feeding a surface shader for ball and groove.
- **Feasibility:** Drawing today. As a real switch with a label, keyboard and accessibility: G1; interrupted toggles: G2.
- **Nearest React Bits:** SquishSwitch deforms its thumb. Bearing's thumb is rigid; the realism is in the roll.
- **Desirability: 4.**

#### M4. Taffy Pull

- **Pitch:** Pull to refresh where a bead of liquid stretches from the top edge, necks thinner as you pull, and pinches off with a snap when the refresh fires. The rest springs back up with weight.
- **Screenshot moment:** The old iOS gum-drop pull to refresh, grown up: glossy, one accent, on both platforms.
- **App:** Any list: inbox, feed, orders.
- **Knobs (5):** liquid colour, thickness, trigger distance, weight, damping.
- **Kind:** surface shader with pull distance as a float; the neck is an analytic metaball; spring after release.
- **Feasibility:** Drawing today. Wiring to overscroll: G2 and G9. Honest limit: browsers expose no native overscroll, so on the web it works only in a custom scroll container.
- **Desirability: 3.**

#### M5. Euler Coin

- **Pitch:** A coin drops onto the screen and settles the way a real coin does on a table: it wobbles faster and faster until it lies flat with a click.
- **Screenshot moment:** The settling coin on a payment-success screen. People film it with the sound on.
- **App:** Payment received, reward earned, savings goal hit, tip jar.
- **Knobs (5):** metal colour, size, settle time, shine, emblem (rosette today; an initial needs G8).
- **Kind:** surface shader with a one-shot clock. The coin is a tilted disc and rim drawn analytically, no 3D transforms. The wobble follows the closed-form speed-up of a settling disc, not a spring.
- **Feasibility:** Today as a one-shot. Inline on a real event: G1 and G2. On iOS, haptic ticks synced to the wobble come from the `native-hapticspring` work.
- **Desirability: 4.**

### Text

All five are shader text through the shared atlas (G4, G8) except Swing, which moves native glyphs.

#### T1. Level

- **Pitch:** Big numerals filled with liquid whose surface stays level with the real horizon as you tilt the phone, sloshing a little and settling with weight.
- **Screenshot moment:** "1.8 L" in a hydration app. Tilt the phone and the water in the digits stays flat.
- **App:** Hydration, battery, storage, a savings goal, an upload percentage.
- **Knobs (5):** liquid colour, empty colour, slosh weight, damping, meniscus gloss. The level itself is a content input.
- **Kind:** shader text, tilt inputs.
- **Feasibility:** G4, G8, G9. The liquid surface is a line through the glyph box, rotated by tilt, plus a small spring wave: cheap.
- **Nearest React Bits:** SloshGauge is liquid in a tank control. Level puts it inside type and lets real gravity drive it, which a desktop cannot.
- **Desirability: 5.**

#### T2. Letterpress

- **Pitch:** A heading pressed into thick cotton paper. The letter walls catch light on one side and shade on the other, and the light follows your finger or the phone.
- **Screenshot moment:** An invitation-grade heading on a phone that shows its depth when tilted.
- **App:** Invitations, receipts, a membership welcome, an editorial title in light mode.
- **Knobs (5):** paper colour, ink colour (or none, for a blind press), depth, light height, paper grain.
- **Kind:** shader text. The distance field gives the wall slope directly; its gradient comes from a few manual atlas taps, not derivatives.
- **Feasibility:** G4, G8; G9 for tilt (pointer works today as floats).
- **Nearest React Bits:** DepthText extrudes type outward in layers. Letterpress is a shallow press into a material.
- **Desirability: 4.**

#### T3. Gilt

- **Pitch:** Gold-leaf sign lettering, the kind painted on shop windows. The leaf is a patchwork of squares, each glinting at a slightly different angle as the light moves, inside a thin dark outline.
- **Screenshot moment:** Tilt and the heading glitters square by square like a gilded window.
- **App:** A boutique or hotel header, a premium tier name, an award or certificate screen.
- **Knobs (5):** leaf colour (gold, white gold, copper), outline colour, leaf size, burnish, light follow.
- **Kind:** shader text, tilt or pointer. Per-leaf normals from pcg2d on a point-space lattice.
- **Feasibility:** G4, G8, G9.
- **Nearest React Bits:** ShinyText sweeps a timed band across text. Gilt has no sweep: light comes from the device angle and the response is per leaf.
- **Desirability: 4.**

#### T4. Wet Ink

- **Pitch:** A line written in fountain-pen ink that feathers into the paper fibres as it lands, then dries with the darker edge real ink leaves.
- **Screenshot moment:** A signature line that looks hand-inked, drying in front of you.
- **App:** A journal entry title, the "signed by" line on a contract, a thank-you screen after purchase.
- **Knobs (5):** ink colour, paper colour, feather amount, dry time, edge darkening.
- **Kind:** shader text with a one-shot clock; the distance field drives the spread, fibre noise from the integer hash.
- **Feasibility:** G4, G8, G11.
- **Desirability: 4.**

#### T5. Swing

- **Pitch:** Letters hang from the line above like a shop sign on hooks. Scroll fast and each swings on its own pendulum, heavy capitals slower than light letters, then they settle.
- **Screenshot moment:** A heading that sways when you flick the page and settles letter by letter.
- **App:** A section heading on a long landing page, a portfolio title.
- **Knobs (4):** weight spread (how much more big glyphs lag), stiffness, damping, swing limit (degrees).
- **Kind:** scene: native glyphs, each rotating about a top anchor.
- **Feasibility:** The heaviest list here: G2 (scroll velocity history), G3 and G10 (per-glyph groups and rotation), G4 (per-glyph runs and anchors), G9 (scroll source).
- **Desirability: 3.**
