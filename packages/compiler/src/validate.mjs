// Optional native validators. Each one runs when its tool is on PATH and is skipped with a warning otherwise.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export function onPath(bin) {
  return spawnSync(process.platform === 'win32' ? 'where' : 'which', [bin], { stdio: 'ignore' }).status === 0;
}

function inTemp(fileName, content, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'isomer-validate-'));
  try { const f = join(dir, fileName); writeFileSync(f, content); return fn(f); } finally { rmSync(dir, { recursive: true, force: true }); }
}

// Compile the exact fragment shader the web runtime builds. mapLine turns a shader line into a spec location.
// A clean compile still returns the validator's warnings, each a line for the build to print.
export function validateGlsl(fragment, { mapLine = n => n } = {}) {
  if (!onPath('glslangValidator')) return { skipped: 'glslangValidator not found on PATH; GLSL not validated' };
  return inTemp('shader.frag', fragment, f => {
    const r = spawnSync('glslangValidator', [f], { encoding: 'utf8' });
    const lines = `${r.stdout}${r.stderr}`.split('\n')
      .map(l => l.replace(/(ERROR|WARNING): 0:(\d+):/, (m, kind, n) => `${kind}: ${mapLine(Number(n))}:`));
    if (r.status === 0) return { ok: true, warnings: lines.filter(l => /WARNING/.test(l)).map(l => `glslangValidator: ${l.trim()}`) };
    return { error: `glslangValidator rejected the shader:\n${lines.filter(l => /ERROR|WARNING/.test(l)).join('\n')}` };
  });
}

// Compile the generated Metal. Only runs where Xcode is installed (the Mac); untested elsewhere.
export function validateMetal(source) {
  if (!onPath('xcrun')) return { skipped: 'xcrun not found; Metal is compiled on the Mac' };
  return inTemp('shader.metal', source, f => {
    const r = spawnSync('xcrun', ['-sdk', 'iphonesimulator', 'metal', '-fno-fast-math', '-c', f, '-o', `${f}.air`], { encoding: 'utf8' });
    if (r.status !== 0) return { error: `metal rejected the shader:\n${r.stdout}${r.stderr}` };
    return { ok: true, warnings: `${r.stdout}${r.stderr}`.split('\n').filter(l => /warning:/.test(l)).map(l => `metal: ${l.trim()}`) };
  });
}
