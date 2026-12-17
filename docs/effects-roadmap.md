# Effects roadmap

The public catalogue is `catalog.json`: 78 effects in four categories (25 Backgrounds, 19 Surfaces, 19 Micro, 15
Text). Every entry is our own design (React Bits' license forbids ports). The design of the twenty that lead it is in
[docs/design/catalog-v2.md](design/catalog-v2.md). Each effect's score is in `effects/<name>/PARITY.md`, summarised
in the README table; the site shows the same records.

Rules for every catalogue effect: highp, integer hashes, no derivatives, premultiplied output, demoed on real
content, reduced motion shows a finished frame, and a fixture with at least one wrong-knob control that the checker
must fail. The full list is in [docs/AGENTS.md](AGENTS.md).

## Fixtures

These effects are not in the catalogue. The site, the registry and the app's catalogue do not show them; they are
compiler and checker tests, kept building and scoring:

<!-- fixtures:start -->
counterroll, glassglow, holo, lightning, metallic, plasma, press, shimmerloader, sliderrubber, togglespring, voronoi
<!-- fixtures:end -->

The four native showpieces (`native-hapticspring`, `native-island`, `native-liquidglass`, `native-tiltcard`) live
in the showcase app only; see [native-showpieces.md](native-showpieces.md).

## Ideas

New effects follow the rules above and the design test in `catalog-v2.md`: a developer wants to share it, and it
still looks good inside a real app. Open an issue with the effect, the app it belongs in and the input it uses.
