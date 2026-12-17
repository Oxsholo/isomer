#!/usr/bin/env node
// prepublishOnly of the npm packages: `npm publish` from the working folder is refused. Packages go out only as the
// tarballs a release folder holds: node scripts/release/publish-package.mjs <release> react|cli
if (!process.env.ISOMER_RELEASE_PUBLISH) {
  console.error('npm publish from the working folder is refused: build a release (npm run release:build -- --out <dir>) and run node scripts/release/publish-package.mjs <dir> react|cli');
  process.exit(1);
}
