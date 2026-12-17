#!/usr/bin/env node
// vercel.json's buildCommand, which refuses: a host build (Vercel's own, or `vercel build` here) would build the site from a working
// folder; the site is built only by `npm run release:build` and deployed with apps/site/scripts/deploy.mjs.
console.error('a host build of the site is refused: build a release (npm run release:build -- --out <dir>), then node apps/site/scripts/deploy.mjs <dir> --vercel');
process.exit(1);
