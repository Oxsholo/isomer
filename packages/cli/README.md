# @isomerui/cli: the `isomer` command

The one command for Isomer. `isomer add` installs an effect into your React or SwiftUI project. Inside a checkout of this repo, `build`, `check` and `registry` run the compiler, the checker and the registry build. How those fit together: [docs/architecture.md](../../docs/architecture.md).

Run it as `npx @isomerui/cli`. From a checkout of this repo it is also `npx isomer` (npm links it when you run `npm install` at the repo root). Do not run `npx isomer` outside this repo: the bare `isomer` package on npm is an unrelated project.

## Run it

```sh
npx @isomerui/cli add ember --web .
```

That writes the React files into `./components/isomer/`. Add `--swift ./MyApp` (your app target's folder) for the SwiftUI files too. At least one of `--web` and `--swift` is required: without either, `add` writes nothing and exits 1.

```text
isomer add <name> [--web <dir>] [--swift <dir>] [--registry <url-or-dir>] [--overwrite] [--insecure]
isomer build [--check] <spec.yaml>
isomer check <effect> [--variant name|all] [--skip-ios] [--times 0,1,4] ...
isomer registry
isomer --help
```

| Command | Works where | What it does |
|---|---|---|
| `add` | anywhere | Fetches `<name>.json` from the registry and writes its files. |
| `build` | repo checkout | Runs `packages/compiler/bin/isomer.mjs build`. See the [compiler README](../compiler/README.md). |
| `check` | repo checkout | Runs `packages/checker/cli.mjs`. See the [checker README](../checker/README.md). |
| `registry` | repo checkout | Runs `registry/build.mjs`, then `swift/build.mjs` (the Swift package sources) and `skill/build.mjs` (the effect table in `skill/SKILL.md`). |

Exit codes: `add` returns 0 on success, 1 on a usage or install error and 2 on an unexpected error. The other commands pass through the exit code of the script they run. With no arguments the command prints help and exits 2.

## `isomer add`

**Input:** an effect name and a registry. The registry defaults to `https://isomer.sh/r`. Override it with `--registry <url-or-dir>` or the `ISOMER_REGISTRY` environment variable. From a checkout of this repo, `npx isomer registry` builds a local registry into `registry/out/`; then `npx isomer add ember --registry ./registry/out --web ../my-app` installs from it offline (here `../my-app` is your project).

**Output:**

| Flag | Writes |
|---|---|
| `--web <dir>` | `<dir>/components/isomer/`: the React component, `useIsomerCanvas.ts` (and `live.ts` for a live effect), and the effect's web runtime under `runtimes/<name>/`. Pass `src` for a `src/` layout. |
| `--swift <dir>` | `<dir>/Isomer/`: the SwiftUI view and its `.metal` file (every effect but Swing, which has no shader), and `IsomerMotion.swift` for a live effect. An image effect also gets its PNG (a text effect's glyph atlas), decoded from the item's `isomer.image.png`; the view loads it by name from the app bundle. Everything in `Isomer/` must be in the app target: a synced folder (Xcode 16+) picks it up, an older project needs it dragged in. The Swift package (`swift/README.md`) is the alternative with nothing to add. |

It then prints the usage lines for each platform and the effect's parity score.

Safety rules:

- It never replaces a file you have edited (the PNG is compared byte for byte too). If a destination exists with different content, it writes nothing and lists the files. `--overwrite` replaces them. Identical files show as `unchanged`.
- It refuses symlinked destinations.
- URL registries must be `https`. Redirects are re-checked on each hop, at most 5. Plain `http` works only for `127.0.0.1` or `localhost`, and only with `--insecure`.
- Responses are capped at 5 MB and 20 seconds.

The registry item format is in the [registry README](../../registry/README.md).

## Tests

```sh
cd packages/cli && npm test
```

Covers argument parsing, command dispatch and the registry items. One test installs aurora into an empty folder and checks it renders the same frame the checker scored.

Verified by hand 2026-10-15, from the `npm pack` tarball run through `npx` in empty folders: `add ember --web src` into a fresh Vite (react-ts) app, which built with `tsc -b` and rendered; `add ember --swift` and `add gilt --swift` into a fresh xcodegen iOS project, which built on the iPhone 17 Pro simulator and rendered both.
