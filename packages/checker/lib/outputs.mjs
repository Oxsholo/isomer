// One build at a time, into ordinary folders, checked at the end.
//
// The lock: every command that writes the repository's generated outputs (the registry build, the site sync, the
// skill table, the score-file generators, the Swift package) first creates .isomer-outputs.lock at the repository
// root, exclusively, holding its process id, command and start time. A second command started meanwhile stops at once
// and names the holder. A lock whose process no longer exists is taken over, with a message. A command run by the
// holder (the registry build runs the generators' checks; `isomer registry` runs three builds) inherits it through
// ISOMER_OUTPUTS_LOCK. Commands that write only outside the repository (tests, --out) take no lock.
//
// The marker: before writing, a command puts a file named INCOMPLETE in each of its output folders, and removes it as
// its very last step, after its own completeness check and its final proof check. Anything that publishes, deploys,
// packages or installs from those folders refuses one that has the marker or lacks an expected file. A failed or
// interrupted build therefore leaves folders nothing will ship, and the next successful build repairs them.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, linkSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { runState } from './proof.mjs';

export const LOCK = '.isomer-outputs.lock';
export const MARKER = 'INCOMPLETE';
const ENV = 'ISOMER_OUTPUTS_LOCK';

// A holder is alive only if a process with its id exists AND started when the holder's did: a process id the system
// has since given to another program does not keep a dead build's lock.
const processStart = (pid) => {
  try { return execFileSync('ps', ['-o', 'lstart=', '-p', String(pid)], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim() || null; } catch { return null; }
};
const alive = (holder) => {
  if (!holder || !Number.isInteger(holder.pid)) return false;
  const now = processStart(holder.pid);
  if (now === null) return false;
  if (holder.processStart) return now === holder.processStart;
  // a lock written without the start time: a process that started after the lock was taken is not its holder
  const began = Date.parse(now), taken = Date.parse(holder.started);
  return !(Number.isFinite(began) && Number.isFinite(taken) && began > taken + 1000);
};
const readHolder = (path) => { try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return null; } };

// Takes the lock for `command`, or returns at once when this process (or the one that started it) already holds it.
// Throws a plain error naming the holder when another live process has it. The lock goes when the process exits.
// The lock file appears with its contents already in it (written to a private file, then hard-linked to the lock name,
// which fails if the name exists), so no other process can ever read it empty and take it for abandoned.
export function takeLock(repo, command, { log = (m) => console.error(m) } = {}) {
  const path = join(repo, LOCK);
  const inherited = process.env[ENV];
  if (inherited) {
    const holder = readHolder(path);
    if (holder && String(holder.pid) === inherited && alive(holder)) return () => {};
  }
  const me = { pid: process.pid, command, started: new Date().toISOString(), processStart: processStart(process.pid) };
  const mine = `${path}.${process.pid}.${randomBytes(4).toString('hex')}`;
  writeFileSync(mine, JSON.stringify(me) + '\n');
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      try { linkSync(mine, path); }
      catch (e) {
        if (e.code !== 'EEXIST') throw e;
        const holder = readHolder(path);
        if (alive(holder) && holder.pid !== process.pid) {
          throw new Error(`another command is writing the generated outputs: "${holder.command}" (process ${holder.pid}, started ${holder.started}). ` +
            `Wait for it to finish, or stop it; ${LOCK} at the repository root is its lock`);
        }
        // move the dead holder's file aside and check it is the one judged dead before dropping it
        const aside = `${path}.stale.${process.pid}.${randomBytes(4).toString('hex')}`;
        try { renameSync(path, aside); } catch { continue; }
        if (JSON.stringify(readHolder(aside)) !== JSON.stringify(holder)) {
          try { linkSync(aside, path); } catch { /* someone else holds it now */ }
          rmSync(aside, { force: true });
          continue;
        }
        rmSync(aside, { force: true });
        log(`taking over the outputs lock left by ${holder ? `"${holder.command}" (process ${holder.pid}, started ${holder.started}), which is no longer running` : 'an unreadable lock file'}`);
        continue;
      }
      process.env[ENV] = String(process.pid);
      const release = () => {
        const holder = readHolder(path);
        if (holder?.pid === process.pid) rmSync(path, { force: true });
        if (process.env[ENV] === String(process.pid)) delete process.env[ENV];
      };
      process.on('exit', release);
      return release;
    }
  } finally { rmSync(mine, { force: true }); }
  throw new Error(`could not take the outputs lock (${LOCK})`);
}

// Puts the marker in each folder (made if missing). Returns finish(), which removes them: call it last.
export function markIncomplete(folders) {
  for (const f of folders) { mkdirSync(f, { recursive: true }); writeFileSync(join(f, MARKER), `written by process ${process.pid} at ${new Date().toISOString()}; removed only when the build that wrote this folder finished and checked it\n`); }
  return () => { for (const f of folders) rmSync(join(f, MARKER), { force: true }); };
}

// For readers that ship what is in a folder: why it may not be used, or null. expected: file names it must hold.
export function unfinished(folder, expected = [], root = folder) {
  const where = relative(root, folder) || folder;
  if (!existsSync(folder)) return `${where} does not exist; build it first`;
  if (existsSync(join(folder, MARKER))) return `${where} holds ${MARKER}: the build that wrote it did not finish; build it again`;
  const missing = expected.filter((f) => !existsSync(join(folder, f)));
  if (missing.length) return `${where} lacks ${missing.slice(0, 3).join(', ')}${missing.length > 3 ? ` and ${missing.length - 3} more` : ''}; build it again`;
  return null;
}

// The proof state as one comparable value. A command that pairs effect code with scores takes it at its start and
// again at its end (proofUnchanged) and fails if they differ: anything read in between, and any score shown, then
// belongs to the repository as it was at both ends.
const key = (st) => JSON.stringify([st.current, st.manifest?.id ?? null, st.manifest?.commit ?? null, st.diff ?? [], st.why]);
export function proofUnchanged(repo, start, what = 'this ran') {
  const end = runState(repo);
  return key(end) === key(start) ? null : `the repository changed while ${what} (now: ${end.why}); nothing it wrote counts, run it again`;
}

// The usual shape for a command that writes outputs paired with scores: take the lock, read the proof state once (use
// session.state for every shownScore call), mark the folders, write, then session.done() last. done() checks the
// proof state again and either removes the markers or throws, leaving them.
export function writeOutputs(repo, command, folders) {
  takeLock(repo, command);
  const state = runState(repo);
  const clear = markIncomplete(folders);
  return {
    state,
    done() {
      const moved = proofUnchanged(repo, state, `"${command}" ran`);
      if (moved) throw new Error(`${moved}; ${folders.map((f) => relative(repo, f) || 'the repository root').join(', ')} keep${folders.length > 1 ? '' : 's'} ${MARKER}`);
      clear();
    },
  };
}
