// Speed is judged only where it means something: a Mac's graphics card with the screen unlocked. `npm test` asserts
// no speed at all (it must pass on a machine with no graphics card); `npm run test:speed` runs the timing checks and
// refuses, saying why, anywhere else.
import { execFileSync } from 'node:child_process';

// Why speed cannot be measured on this machine now, or null.
export function screenRefusal() {
  if (process.platform !== 'darwin') return `speed is measured only on a Mac's graphics card (this is ${process.platform})`;
  let out = '';
  try { out = execFileSync('ioreg', ['-n', 'Root', '-d1', '-a'], { encoding: 'utf8' }); } catch { return 'could not tell whether the screen is locked (ioreg failed)'; }
  if (/<key>CGSSessionScreenIsLocked<\/key>\s*<true\/>/.test(out)) return 'the screen is locked: frame timing from a locked screen is not a measurement';
  return null;
}

// Why this renderer cannot be timed, or null. renderer: WebGL's UNMASKED_RENDERER string (or the RENDERER one).
export function rendererRefusal(renderer) {
  return /swiftshader|llvmpipe|softpipe|software/i.test(String(renderer)) ? `the browser draws in software (${renderer}): its frame times say nothing about a visitor's` : null;
}

// For a speed command: exits 2 with the reason when it may not run.
export function refuseUnlessMeasurable(what, renderer = null) {
  const why = screenRefusal() ?? (renderer === null ? null : rendererRefusal(renderer));
  if (why) { console.error(`${what}: not run: ${why}`); process.exit(2); }
}

// The renderer a launched browser really draws with (WebGL's unmasked renderer), for rendererRefusal.
export async function rendererOf(browser) {
  const page = await browser.newPage();
  try {
    return await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2') || document.createElement('canvas').getContext('webgl');
      if (!gl) return 'no WebGL (software or none)';
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    });
  } finally { await page.close(); }
}

// For a speed command once its browser is up: exits 2 (closing the browser) when that browser draws in software.
export async function refuseSoftwareBrowser(what, browser) {
  const renderer = await rendererOf(browser);
  const why = rendererRefusal(renderer) ?? (/no WebGL/.test(renderer) ? `the browser has no WebGL (${renderer})` : null);
  if (why) { console.error(`${what}: not run: ${why}`); await browser.close(); process.exit(2); }
  return renderer;
}
