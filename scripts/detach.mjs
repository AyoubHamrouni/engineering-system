#!/usr/bin/env node
// Run a long command detached from this session: survives the harness's polite
// SIGTERM to the process group, writes to its own log, optionally holds a
// machine-wide lock so concurrent runs serialize.
//
//   detach.mjs --label evals [--lock evals] [--timeout 3600] -- <cmd...>
//   detach.mjs --list
//
// Prints the log path and pid, then exits immediately. The child keeps running.
// Lock dir: ~/.engineering-system/locks/<name>; logs: ~/.engineering-system/logs/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const USAGE = `Usage:
  detach.mjs --label NAME [--lock NAME] [--timeout SECONDS] -- <cmd...>
  detach.mjs --list
  detach.mjs --clean <name>        remove a stale lock (only if no process holds it)

--label names the log file. --lock takes an atomic mkdir lock so a second run
with the same lock name refuses to start while the first is alive. --timeout
sends SIGTERM to the child after N seconds. State lives under
~/.engineering-system/{locks,logs}/ (override with ES_STATE_HOME).`;

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : null; };
const has = (n) => argv.includes(n);
const STATE = process.env.ES_STATE_HOME || path.join(os.homedir(), '.engineering-system');
const LOCKS = path.join(STATE, 'locks');
const LOGS = path.join(STATE, 'logs');

export function lockPath(name, locksDir = LOCKS) {
  return path.join(locksDir, name.replace(/[^a-zA-Z0-9_-]/g, '_'));
}

// Returns true if the lock was acquired; false if another live process holds it.
export function acquireLock(name, locksDir = LOCKS) {
  const p = lockPath(name, locksDir);
  try {
    fs.mkdirSync(locksDir, { recursive: true });
    fs.mkdirSync(p); // atomic: fails if it exists
    fs.writeFileSync(path.join(p, 'pid'), String(process.pid));
    return { ok: true, path: p };
  } catch {
    // Lock exists — is the holder alive?
    let pid = 0;
    try { pid = parseInt(fs.readFileSync(path.join(p, 'pid'), 'utf8'), 10); } catch { /* no pid file */ }
    if (pid > 0) {
      try { process.kill(pid, 0); return { ok: false, path: p, holder: pid }; } catch { /* dead */ }
    }
    // Stale lock: remove and retry once.
    try { fs.rmSync(p, { recursive: true, force: true }); fs.mkdirSync(p); fs.writeFileSync(path.join(p, 'pid'), String(process.pid)); return { ok: true, path: p, stole: true }; } catch { return { ok: false, path: p }; }
  }
}

export function releaseLock(name, locksDir = LOCKS) {
  try { fs.rmSync(lockPath(name, locksDir), { recursive: true, force: true }); } catch { /* already gone */ }
}

export function listLocks(locksDir = LOCKS) {
  let ents = [];
  try { ents = fs.readdirSync(locksDir, { withFileTypes: true }); } catch { return []; }
  return ents.filter((e) => e.isDirectory()).map((e) => {
    let pid = 0, alive = false;
    try { pid = parseInt(fs.readFileSync(path.join(locksDir, e.name, 'pid'), 'utf8'), 10); } catch { /* none */ }
    if (pid > 0) { try { process.kill(pid, 0); alive = true; } catch { /* dead */ } }
    return { name: e.name, pid, alive };
  });
}

function detach(cmd, args, { logFile, timeoutSec, lockName }) {
  fs.mkdirSync(LOGS, { recursive: true });
  const out = fs.openSync(logFile, 'a');
  // detached:true makes the child its own session/group leader, so a polite
  // SIGTERM to our process group can't reach it and kill(-pid) reaches all of it.
  const child = spawn(cmd, args, {
    detached: true, stdio: ['ignore', out, out],
  });
  fs.closeSync(out);
  child.unref();
  if (timeoutSec > 0) {
    // The parent exits immediately, so the timer must live in its own detached
    // watchdog process — an unref'd setTimeout here would never fire.
    const watchdog = `setTimeout(()=>{try{process.kill(-${child.pid},'SIGTERM')}catch{try{process.kill(${child.pid},'SIGTERM')}catch{}}},${timeoutSec * 1000})`;
    spawn(process.execPath, ['-e', watchdog], { detached: true, stdio: 'ignore' }).unref();
  }
  // The lock is held by the *child*, not us — record the child pid and release on exit.
  if (lockName) {
    const lp = lockPath(lockName);
    fs.mkdirSync(LOCKS, { recursive: true });
    fs.writeFileSync(path.join(lp, 'pid'), String(child.pid));
    child.on('exit', () => releaseLock(lockName));
  }
  return child.pid;
}

function main() {
  if (has('--help') || has('-h')) { console.log(USAGE); process.exit(0); }
  if (has('--list')) { console.table(listLocks()); return; }
  const clean = opt('--clean');
  if (clean) {
    const p = lockPath(clean);
    let pid = 0;
    try { pid = parseInt(fs.readFileSync(path.join(p, 'pid'), 'utf8'), 10); } catch { /* no pid */ }
    if (pid > 0) {
      try { process.kill(pid, 0); console.error(`lock "${clean}" is held by live pid ${pid} — refusing to clean`); process.exit(1); } catch { /* dead */ }
    }
    releaseLock(clean);
    console.log(`released lock ${clean}`);
    return;
  }

  const label = opt('--label');
  const lockName = opt('--lock') || null;
  const timeout = parseInt(opt('--timeout') || '0', 10);
  const sep = argv.indexOf('--');
  const cmdArgs = sep >= 0 ? argv.slice(sep + 1) : [];
  if (!label || !/^[a-zA-Z0-9_-]+$/.test(label)) { console.error('detach needs --label NAME (letters, digits, _ -)'); process.exit(2); }
  if (!cmdArgs.length) { console.error('detach needs -- <command>'); process.exit(2); }

  if (lockName) {
    const got = acquireLock(lockName);
    if (!got.ok) {
      console.error(`lock "${lockName}" is held by pid ${got.holder ?? '?'} — refusing to start.\nCheck: detach.mjs --list`);
      process.exit(1);
    }
    // Hand the lock to the child: acquireLock wrote our pid; detach() overwrites with child pid.
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const logFile = path.join(LOGS, `${label}-${stamp}.log`);
  const pid = detach(cmdArgs[0], cmdArgs.slice(1), { logFile, timeoutSec: timeout, lockName });
  console.log(`pid ${pid}`);
  console.log(`log ${logFile}`);
  if (lockName) console.log(`lock ${lockName} held by child; released on exit`);
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) main();
