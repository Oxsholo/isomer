# Isomer registry

`isomer registry` (or `node registry/build.mjs`) builds one shadcn registry item per catalog effect (`registry/out/<name>.json`) plus `registry/out/index.json`. The JSON is output, ignored by `registry/.gitignore`; deploy it to `https://isomer.sh/r/`. The command then runs `swift/build.mjs` (the Swift package sources, committed) and `skill/build.mjs` (the effect table in `skill/SKILL.md`).

What ships is exactly `catalog.json`: each listed effect needs `effects/<name>/registry-item.json` from `isomer build`; a catalog effect without one fails the build. Its `parity` is `shownScore()` from `packages/checker/lib/proof.mjs`, the one rule for which scores may be shown (the full checker run's manifest must match the repository); when that gives none, the item has no `parity` field at all. One build at a time (`packages/checker/lib/outputs.mjs`): `node registry/build.mjs` takes the repository's outputs lock (`.isomer-outputs.lock`; a second command started meanwhile stops at once and names the holder, and a lock whose process is gone is taken over with a message), puts `INCOMPLETE` in `registry/out`, writes every item in place, checks the folder and the proof state again, and removes `INCOMPLETE` last. A failed build leaves the marker, and everything that ships from the folder refuses it: the release check, `skill/build.mjs`, `swift/build.mjs` and `isomer add --registry`. The next good build repairs it. `--out <dir>` builds into a folder outside the repository instead (tests each use their own); it refuses anywhere inside the repository, decided from real paths (a folder named `..inside` in the repository is inside). Every file the build reads must be one the parity rule sees: a file ignored by git, one of the run's outputs or a symbolic link fails the build. After assembling, the build checks the repository again and fails, leaving `INCOMPLETE`, if anything changed while it ran. `--release` also fails unless the manifest matches the repository, every catalog effect has a passing record, and the committed score copies (README table, skill table, the showcase app's two generated files) are exactly what their generators give now, and the Swift package (`swift/Sources/Isomer`) is exactly what `swift/build.mjs` makes from this build's registry (`swift/build.mjs --check`, which npm test also runs); run it before publishing. The build refuses an item whose embedded files differ from the generated files on disk.

The compiler item is copied. `build.mjs` adds only what the compiler cannot know: the install layout (shadcn `target` on each web file), the React component from `packages/react/src/`, the `usage` text, `parity` (headline from `parity.json`, URL on isomer.sh) and `platforms.ios.view`.

## Item shape

shadcn `registry-item` plus an `isomer` object:

```
{ name, type: "registry:component", title, description,
  files: [{ path: "isomer/ember.tsx", type, target: "components/isomer/ember.tsx", content }, ...],   // web
  isomer: {
    kind, knobs: [{ name, type, default, min?, max? }], inputs?, live?, image?, poster?,
    platforms: { web: { mount, component }, ios: { effect?, view, files: [{ path: "Isomer/EmberView.swift", content }, ...] } },
    usage: { web: [2 lines], ios: [2 lines] },   // printed by `isomer add`; ios is `EmberView()` (animates) and `EmberView(t: 1.0)` (one frame)
    notes?: [..], parity: { headline, url } } }  // headline = weakest checked base frame
```

## Install layout

Web files land under `components/isomer/`:

```
components/isomer/ember.tsx                  the component ('use client')
components/isomer/useIsomerCanvas.ts         shared hook (live.ts too, for a live effect)
components/isomer/runtimes/ember/ember.js    the plain JS runtime, byte for byte what the checker checked
components/isomer/runtimes/ember/ember.glsl.js
```

The runtime sits under `runtimes/<name>/`, the same place the `@isomerui/react` package keeps it, so the component's import is `./runtimes/ember/ember.js`. It is not flat on purpose: with `ember.js` next to `ember.tsx`, TypeScript resolves `./ember.js` to the component itself and `next build` and `tsc -b` fail (seen in a fresh Next.js 16 app and a fresh Vite app, 2026-10-15).

iOS files land under `Isomer/`: the view, its `.metal` (all but Swing), `IsomerMotion.swift` for a live effect, and the PNG of a text effect (decoded from `isomer.image.png`).

## Install

```
npx shadcn@latest add https://isomer.sh/r/ember.json          # web; needs components.json (npx shadcn@latest init)
npx @isomerui/cli add ember --web . --swift ./MyApp            # web and/or iOS, no shadcn needed
npx isomer add ember --registry ./registry/out --web ../my-app # from a checkout, offline (../my-app is your project)
```

`isomer add` never replaces a file you have edited: if any destination exists with different content it writes nothing and lists the files; pass `--overwrite` to replace them (identical files show as `unchanged`). It refuses symlinked destinations and any registry path with `..`. URL registries must be `https` (redirects are re-checked each hop, at most 5); plain http works only for `127.0.0.1`/`localhost` with `--insecure`. Responses are capped at 5 MB and 20 s.

Verified 2026-10-15 against the live shadcn CLI (3.x) from a local http server: `init` then `add` wrote the four files into `src/components/isomer/` of a fresh Next.js 16 app, honouring `target`, and the app built and rendered Ember and Gilt.

**Releasing:** `npm run release:build -- --out <dir>` (`scripts/release/build.mjs`) is the only way to make what is published, packaged or archived. It refuses a working folder with uncommitted changes to tracked files, exports the commit into a new folder outside the repository, runs every generator check and the parity rule there, builds the registry, the skill, the Swift package, the npm tarballs, the iPhone archive inputs and the site into `<dir>`, and writes `release-manifest.json` with the SHA-256 of every file. The site deploy (`apps/site/scripts/deploy.mjs`), the package publish (`scripts/release/publish-package.mjs`), `archive.sh` and `testflight.sh` verify that manifest and refuse anything else.

The Swift package and the skill are consumed from git, so consumers must use a release tag. `npm run release:tag -- <release> --tag <name>` creates one only on the commit a release folder was just built from, after that folder verifies; it never pushes. A tarball made with `npm pack`, or `npm publish --ignore-scripts`, skips the release and is not supported.

The builds in the working folder (`node registry/build.mjs`, `isomer registry`, the site sync, the dev server, the generators) are for development. They carry no guarantee, and nothing is published from them; their lock and `INCOMPLETE` markers are a convenience against two of them running at once.
