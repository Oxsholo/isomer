// Shared by the parity scripts (not a test itself; `npm test` runs the scripts by name).
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const requireScore = createRequire(fileURLToPath(new URL('../../checker/score/package.json', import.meta.url)));
const { PNG } = requireScore('pngjs');

/** Two blank frames also score 100, so every parity script first checks the frame has something on it. */
export function nonBlackPixels(file) {
  const { data } = PNG.sync.read(readFileSync(file));
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i] > 8 || data[i + 1] > 8 || data[i + 2] > 8) n++;
  return n;
}
