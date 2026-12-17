import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const BIN = fileURLToPath(new URL('../bin/isomer.mjs', import.meta.url));
const run = (...args) => spawnSync('node', [BIN, ...args], { encoding: 'utf8' });

test('--help lists every command and exits 0', () => {
  for (const flag of ['--help', '-h', 'help']) {
    const r = run(flag);
    assert.equal(r.status, 0);
    for (const c of ['add', 'build', 'check', 'registry']) assert.match(r.stdout, new RegExp(`^  ${c}\\b`, 'm'));
  }
});

test('no command prints the help and exits 2', () => {
  const r = run();
  assert.equal(r.status, 2);
  assert.match(r.stdout, /usage: isomer <command>/);
});

test('an unknown command exits 1 and points at --help', () => {
  const r = run('frobnicate');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /unknown command "frobnicate"\. Run isomer --help/);
});

test('build passes the compiler usage error and exit code through', () => {
  const r = run('build');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /usage: isomer build \[--check\] <spec\.yaml>/);
});

test('check passes the checker error and exit code through', () => {
  const r = run('check', 'bad name');
  assert.equal(r.status, 2);
  assert.match(r.stderr, /bad effect name: bad name/);
});

test('registry takes no arguments', () => {
  const r = run('registry', 'extra');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /takes no arguments/);
});

test('add --help prints the add usage and exits 0', () => {
  const r = run('add', '--help');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^usage: isomer add <name>/);
});
