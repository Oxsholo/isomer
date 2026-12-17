# Isomer visual doctrine

One page. The site (`apps/site`) and the showcase app (`apps/showcase-ios`) are the reference build of every rule here.

**The idea:** a dark room with one light in it. The page is near-black and still. The only thing that moves is the effect, and the only colour is the effect's light. The thing only Isomer can show (the same effect on an iPhone and in a browser, with a score) is always shown, never just claimed.

## Language

One set of tokens, in `apps/site/src/app/globals.css` under "language". Every component uses them; a raw number in the stylesheet is a named layout dimension (a frame, a column), never a one-off spacing, radius, size or timing. A designer should never find two things that are almost the same.

| Token | Values | Use |
|---|---|---|
| Spacing `--s1` to `--s10` | 4, 8, 12, 16, 24, 32, 48, 64, 96, 128 | every gap, padding and margin |
| Radius | control 10, card 20, device 46; pill 999 for status only | buttons, inputs, menus; cards, panels, frames, sheets; the phone. Nested corners are the outer radius minus the padding |
| Type | display, h1, h2, body 15, small 13, mono 13 | Mona Sans for all six text roles, Monaspace Neon for mono only. Weight changes emphasis, never a seventh size |
| Motion | one curve `cubic-bezier(0.2, 0.8, 0.2, 1)`; 120 ms press and colour, 200 ms hover, crossfades and sheets, 600 ms reveals | Things the user drags or toggles that need weight (the segmented pill) move on a spring in JS |
| Border | one 1px line drawn inside (`--border`), 7.5% white on dark, 10% ink on light | panels, controls, the badge. Dividers are the same line |
| Grain | one fixed noise overlay, 5% on dark, 6% multiplied on light, never animated | the whole page |

**The parity badge.** One component for every score on the site: the mark, the number with one decimal, a verdict word. Passed means at least 95. A rounded score of 100.0 can include differences. Hide the badge when no current record is available. Hover or tap opens a sheet with the three raw numbers and the browser and simulator captures of one moment with a seam between them. The badge has a fixed size per variant (small for cards, medium for pages, large for the parity page) and never moves: the number sits in a box wide enough for "100.0", the verdict in a box wide enough for "Passed", and the sheet floats over the page. The sheet always fits the screen: under the badge, over it, or as close as fits; on a short screen the captures shrink first, so the numbers, the rig and the link stay readable.

**Effects never flash.** Every view sits on its effect's own colour (the poster's mean) and its poster; the live layer is drawn under the poster and the poster leaves once the live view has drawn (two frames after its first, so the browser has drawn all of it). Demo frames are that colour from their first paint. A demo's poster is its own demo page at the poster moment, drawn by the same engine in the shape of the view it sits under (a card, a stage, the phone), so the switch joins the same picture, never a raw effect cropped to fit. Same picture means within poster-check's limits, not identical pixels: a raster poster and a live drawing differ in their edges by a level or two. A view shown smaller than its layout (a card) draws its effect at up to twice the layout's pixels and shrinks it, so a fine pattern (Halftone's dots, Grainient's grain) is the page's picture in miniature, not a coarser one.

**Compute goes to the design.** The page's own effects (the hero, the full-bleed sections) always run. A grid of 8 cards or fewer runs them all; a bigger grid stands each card still on its poster moment and plays it on hover, or on the first tap. A card that stands still is its poster and nothing else: no demo page, no canvas, nothing compiled. Played, it gets a live view that starts from the poster moment, and the poster stays until that view has drawn. Left, it is its poster again at once and its view is let go, so played again it starts from the poster moment again. Which card plays is decided by the visitor's most recent input of any kind: the mouse pointer travelling onto it (a card carried under a still pointer by a scroll is not played), a tap, or keyboard focus; on touch the first tap plays and the second opens; Enter always opens. Scrolling makes nothing. The home grid runs the cards on screen, at most 8. A view that exists and goes off screen is paused, clock included, whether or not it has drawn yet, and carries on from that moment when it comes back.

## Type

| Role | Font | Settings |
|---|---|---|
| Display (hero, page titles) | Mona Sans | weight 560 to 580, width 112 to 116%, tracking -0.04em, line height 0.97 |
| Section heads | Mona Sans | weight 540, width 110%, tracking -0.032em |
| UI and body | Mona Sans | weight 420 (body) to 600 (labels), width 100%, 15px base, line height 1.6 |
| Big numbers (scores) | Mona Sans | weight 300, width 125%, tracking -0.05em |
| Code and commands only | Monaspace Neon | weight 380 to 400, 12.5 to 14px |

**Why this pair.** Both are free under the SIL Open Font License, so the exact same file can be served on the web and bundled inside an iOS app. That is what text effects need: the brief says both sides must draw the same letters, and SF is not available on the web. Mona Sans has a width axis, so the wide display cut and the normal text cut come from one file, one licence and one bundle. Monaspace is its sister family from the same foundry (GitHub Next), so the code face sits with the text face instead of fighting it. It is not Inter or Geist, which every developer site already uses.

**Two quirks to respect.** Mona Sans tabular figures draw a slashed zero and a footed 1, which reads as a monospace label: never turn on tabular numbers. Ticking numbers get a fixed-width box, and rolling digits size each column to the digit it shows. Its word space is narrow at medium weights: add `word-spacing: 0.05em` to body text and `0.1em` to buttons.

**Text effects, a proposal.** Bundle Mona Sans in the Swift package and the web component. A shared file is necessary but not enough: Core Text and the browser rasterise glyph edges differently. Until a glyph test proves otherwise, the checker keeps masking text and scores the light, not the letters.

## Colour

| Token | Dark (default) | Light | Use |
|---|---|---|---|
| `bg` | #070708 | #F3F1EC | page |
| `surface` / `surface-2` / `surface-3` | #121214 / #19191C / #222226 | #FFFFFF / #EBE8E2 / #DEDAD3 | panels, controls, pressed |
| `text` / `text-2` / `text-3` | #F3F1EC / #A6A29B / #6F6C67 | #141311 / #57534E / #8B8780 | primary, secondary, captions |
| `accent` | #FF7A3D (sodium) | #E2561A | the light. Live dots, the active pill edge, slider fills, the pass mark |
| `accent-soft` | accent at 13% | accent at 10% | verdict and tag backgrounds |
| `demo` | #0A0A0B | #0A0A0B | the surface every effect sits on, in both themes |
| `fail` | #FF5A52 | #FF5A52 | a parity score below the pass line. Nothing else |

One accent, warm, chosen because it glows on black and sits far from React Bits' violet. Whites are warm (#F3F1EC), never #FFFFFF on dark. Syntax colours are greys plus the accent, nothing else.

## Spacing and radii

4px base. Scale: 4, 8, 12, 16, 24, 32, 48, 64, 96, 128. Sections are 128 apart on desktop, 96 on phones. Page width 1264, gutters 32 (20 on phones).

Radii: the three in Language (control 10, card 20, device 46). Pills (999) only for status: the badge, toggles.

## Motion

| What | How |
|---|---|
| A control that slides (the segmented pill) | a spring, 380 / 0.82 (stiffness / damping ratio, mass 1) |
| Press, colour | 120 ms on the one curve |
| Hover, crossfade, sheets, toggles, card edge | 200 ms on the one curve |
| Section reveal | 14px rise and fade, 600 ms, 45 ms stagger, once |
| Pointer follow | critically damped, about 170ms to settle, never overshoots |
| Ambient effects | slow: one cycle is 10 seconds or more, default speeds at or under 0.6 |
| Grain inside an effect | 24 frames a second, always, independent of speed. The page's own grain overlay never moves |
| Reduced motion | render the effect's poster frame (`poster.t` in the spec) and stop. Both platforms use the time set in the spec |

## What a card is

A card is a window onto a live demo with a caption under it. It is not a bordered box. The preview fills the card (20px radius, `demo` surface, a 1px light edge at 5% only to separate black from black). The caption sits on the page: name, the parity badge, one sentence. Hover brightens the preview's edge (the 1px edge to 22%); it no longer lifts the preview 4px, since in Chromium the lift made each card's live demo a layer of its own and cost a card 125 to 135 ms of frames on a cold first visit. Wide effects take two of three columns, so the grid reads as an editorial layout, not a spreadsheet.

Every preview shows the effect on the thing it is for: a launch hero, a wallet card, a sign-in form, a settings list, a now-playing widget. Never an abstract square, never an empty or black box. Effects render through one shared WebGL context per page and pause when off screen.

**Example pages are honest.** A demo's page is an example inside the site, so it never pretends. Every control in it does one small, real thing (a toggle, a sheet, a change to the effect) and can be undone, or it is plain text with no hand cursor and no hover. Nothing in a demo navigates, not even to a #fragment. A full-bleed example on a phone lays out at the phone's own width and its section grows to hold it; it is never a desktop page shrunk to fit.

## What a hero is

One short line of claim, the install command and one action. Under it, above the fold on every screen size: the same effect running in a browser frame and a phone frame on one clock, live, side by side, with the parity badge under them. No scrubber, no stop points, no captions, nothing dimmed. The phone plays the simulator recording when there is one; until then it runs the same effect at the phone's own width. The scrubber lives on the parity page, where picking a moment is the point. The phone frame shows the browser frame's moment and pointer, and its page says what the browser frame's says (a readout, a ring, an open sheet). On phones the order is the claim, then the browser frame and a smaller phone frame side by side with the badge under them, then the command and the action: all of the comparison on the first screen. The effect page's Still frame shows what reduced motion shows, demo included, and turning it off carries on from that moment.

The rest of the home page is sections that are the effects: full-bleed backgrounds and surfaces doing the page's design work, a heading set in a text effect, and a closing band that holds the two install commands and nothing else. Copy is one line where it exists. No stats rows, no explanation paragraphs.

## Showing parity

Always through the badge (see Language). The sheet gives the three raw numbers in plain words: pixels that differ, largest gap (out of 255), colour shift. Always name the rig: the simulator model, iOS version, browser and date. Never say "device". The parity page shows the deliberate-mistake controls next to the score, because a check that cannot fail proves nothing.

## Light mode

Same layout, paper background, darker accent for contrast. Demo surfaces stay dark in both themes: the page theme frames the effect, it never changes it.

## Forbidden

- More than one accent colour. Rainbow or purple-to-blue defaults.
- Grids of 1px grey bordered cards. Tailwind palette greys (slate, zinc) and indigo.
- Monospace for anything but code and commands. Uppercase letter-spaced labels.
- Empty, black or placeholder previews. Abstract demo shapes.
- Default blue links. Links are text colour with an underline that turns accent on hover.
- Glass blur stacks, emoji, stock gradients, bounce on things the user did not touch.
- Text over a moving effect without a scrim or a dark zone under it.
- Em dashes in any copy.
- Claims the checker has not measured.
