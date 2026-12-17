# @isomerui/clips: videos and side-by-side images

Records a short video and GIF of each effect for posts, and builds web against iOS side-by-side images from the parity captures. It is a maintainer tool; nothing here ships to users. Where the captures come from: [docs/architecture.md](../../docs/architecture.md).

**Run it:**

```sh
node packages/clips/record.mjs aurora
```

**Inputs:** an effect's web page in `effects/<name>/web/`; for side-by-side images, the captures in `effects/<name>/captures/` and the score in `effects/<name>/parity.json`. **Outputs:** an MP4 and a GIF per effect (or a WebM, see ffmpeg below) in `clips/` by default, and side-by-side PNGs in `clips/sidebyside/`. `clips/` is gitignored.

Requires Node 20 or later and the existing Playwright installation in `packages/checker/web`. No package installation is needed. Chromium uses the checker's SwiftShader flags.

Run from any directory:

```sh
node packages/clips/record.mjs aurora --duration 4 --fps 60
node packages/clips/record.mjs --all --out clips --loop-gif 2
node packages/clips/sidebyside.mjs press --variant base
node packages/clips/sidebyside.mjs press --no-crop
```

Script paths in these examples assume the repo root. Output paths always resolve relative to the repo root, or can be absolute. Recording produces 1080 by 1350 video (h264, crf 18) and a 360 pixel wide, 20 fps GIF from the first two seconds, about 1.4 MB for aurora. DOM effects render once at each fixed frame time, starting at zero. The GIF repeats its selected excerpt; shader endpoints may not match seamlessly.

The recorder captures the entire 1080 by 1350 viewport, including positioned DOM children and iframes, without waiting for a visible element. DOM effects load with `?t=0` and use `window.__isomer.render(t)` for each frame. If that API is absent, the recorder reloads with `?t=<frame time>` instead. Shader effects use a paused Playwright clock, advanced once per frame; if every live frame is identical, they retry through the fixed-time render API. Frame hashes are printed for both paths. Temporary PNG frames are removed after recording, including on failure.

`--all` continues after an individual effect fails and prints a final table with frame counts, video and GIF sizes, or errors. Any failure sets a nonzero exit status. A single-effect run prints the same summary.

Set `ISOMER_FFMPEG` to a full ffmpeg executable to override detection. Otherwise, ffmpeg on PATH is used when it supports libx264. The fallback is Playwright's bundled ffmpeg, which has no h264 and no GIF encoder, so it produces VP9 WebM only and prints a note that MP4 and GIF require full ffmpeg.

Side-by-side images pair captures with identical filenames and show the matching parity score. By default they remove 420 pixels at the top and 102 at the bottom of each capture. Use `--no-crop` to keep the full captures. A missing pair or parity score is reported instead of inventing a comparison.
