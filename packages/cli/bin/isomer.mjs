#!/usr/bin/env node
// isomer: the one command.
//   isomer add <name> ...        install an effect into a project (works anywhere)
//   isomer build <spec> ...      compile a spec into both platforms (Isomer repo)
//   isomer check <effect> ...    capture and score web vs iPhone (Isomer repo)
//   isomer registry              rebuild registry/out, swift/Sources and the skill's effect table (Isomer repo)
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { add, CliError } from '../src/add.mjs';

const REPO = fileURLToPath(new URL('../../../', import.meta.url));
const at = p => fileURLToPath(new URL(`../../../${p}`, import.meta.url));

const HELP = `isomer: one effect, SwiftUI and React, scored against the iOS Simulator (see each effect's score)

usage: isomer <command> [args]

  add <name> [--web <dir>] [--swift <dir>] [--registry <url-or-dir>] [--overwrite] [--insecure]
                     install an effect into your project (--overwrite replaces edited files)
  build [--check] <spec.yaml>
                     compile a spec into the web runtime, SwiftUI view and Metal shader
  check <effect> [--variant name|all] [--skip-ios] [--times 0,1,4] ...
                     capture web and iPhone frames and score them; the report goes to out/check/<effect>/
                     (only a full run, check --all on a clean commit, writes the published records)
  registry           rebuild registry/out/*.json, the Swift package sources and the effect table in skill/SKILL.md
  --help, -h         this text

build, check and registry run from a checkout of the Isomer repo.`;

// Runs another script of this repo with the same stdio and passes its exit code through.
function run(script, args) {
  const file = at(script);
  if (!existsSync(file)) throw new CliError(`${script} not found. This command runs from a checkout of the Isomer repo (looked in ${REPO}).`);
  const r = spawnSync(process.execPath, [file, ...args], { stdio: 'inherit', cwd: REPO });
  if (r.error) throw r.error;
  if (r.signal) throw new CliError(`${script} was stopped by ${r.signal}`);
  return r.status ?? 2;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  switch (cmd) {
    case undefined: case '--help': case '-h': case 'help':
      console.log(HELP);
      return cmd === undefined ? 2 : 0;
    case 'add':
      return add(argv);
    case 'build':
      // compiler/bin/isomer.mjs takes the verb as its first argument
      return run('packages/compiler/bin/isomer.mjs', ['build', ...rest]);
    case 'check':
      return run('packages/checker/cli.mjs', rest);
    case 'registry': {
      if (rest.length) throw new CliError('usage: isomer registry (takes no arguments)');
      // one lock for the three builds, which each would take it; they inherit it from here
      const { takeLock } = await import(pathToFileURL(join(REPO, 'packages/checker/lib/outputs.mjs')));
      try { takeLock(REPO, 'isomer registry'); } catch (e) { throw new CliError(e.message); }
      for (const script of ['registry/build.mjs', 'swift/build.mjs', 'skill/build.mjs']) {
        const code = run(script, []);
        if (code !== 0) return code;
      }
      return 0;
    }
    default:
      throw new CliError(`unknown command "${cmd}". Run isomer --help.`);
  }
}

main(process.argv.slice(2)).then(
  c => process.exit(c),
  e => { console.error(`isomer: ${e instanceof CliError ? e.message : e.stack}`); process.exit(e instanceof CliError ? 1 : 2); },
);
