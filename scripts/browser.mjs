#!/usr/bin/env node
// Headless Chrome driven over the DevTools protocol. Zero dependencies: Node's
// built-in WebSocket and fetch are enough. Chrome stays alive between calls;
// each command connects, acts, disconnects.
//
//   browser.mjs open <url> [--timeout ms]        navigate and wait for load
//   browser.mjs snapshot [--text] [--selector CSS]  interactive elements as @eN refs (or page text)
//   browser.mjs click|fill|type|press <@eN|selector> [text|key]
//   browser.mjs text [--full]                    document.body.innerText
//   browser.mjs console|network [--clear]        captured console/page errors and failed requests
//   browser.mjs is <prop> <@eN|selector>         visible|enabled|disabled|checked|editable|focused|exists
//   browser.mjs js <expr>                        evaluate JS, print JSON result
//   browser.mjs screenshot <path> [--full]       PNG screenshot
//   browser.mjs pdf <path>                       print the page to PDF
//   browser.mjs viewport <WxH>                   resize the viewport
//   browser.mjs wait <selector|ms> [--timeout ms]  poll for a selector or sleep
//   browser.mjs url                              current URL
//   browser.mjs cookies [name]                   list cookies for the page; `cookies set <name> <value>`
//   browser.mjs diff                             diff current snapshot vs the previous one
//   browser.mjs close                            kill Chrome and forget the session
//
// Options: --session NAME (default "default"), --home DIR (default ~/.engineering-system/browser)
// Env: ES_BROWSER overrides browser binary discovery.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Usage = the leading // comment block after the shebang.
const SRC_LINES = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8').split('\n');
const USAGE = SRC_LINES.slice(1).reduce((acc, l) => (l.startsWith('//') ? [...acc, l.slice(3)] : acc), []).join('\n').trim();
const HOME = process.env.ES_BROWSER_HOME || path.join(os.homedir(), '.engineering-system/browser');

// ---------- pure helpers (exported for tests) ----------

export function findBrowser(env = process.env, exists = fs.existsSync, readdir = fs.readdirSync) {
  if (env.ES_BROWSER && exists(env.ES_BROWSER)) return env.ES_BROWSER;
  for (const name of ['google-chrome-stable', 'google-chrome', 'chromium', 'chromium-browser']) {
    const r = spawnSync('which', [name], { encoding: 'utf8' });
    const p = (r.stdout || '').trim();
    if (r.status === 0 && p && exists(p)) return p;
  }
  try {
    const base = path.join(os.homedir(), '.cache/ms-playwright');
    const vers = readdir(base).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
    for (const v of vers) {
      const p = path.join(base, v, 'chrome-linux64/chrome');
      if (exists(p)) return p;
    }
  } catch { /* no playwright cache */ }
  return null;
}

export function statePath(home, session) {
  return path.join(home, session.replace(/[^a-zA-Z0-9_-]/g, '_') + '.json');
}
export function readState(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
export function writeState(file, st) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(st, null, 2));
  fs.renameSync(tmp, file);
}

// JS injected into every page (idempotent). Records console calls, page errors,
// and failed fetch/XHR into window.__blog so later CLI invocations can read them.
export const LOGGER_JS = `(() => {
  if (window.__blogInit) return 'already';
  window.__blogInit = true;
  window.__blog = window.__blog || [];
  const push = (kind, text) => { try { window.__blog.push({ kind, text: String(text).slice(0, 2000), url: location.href, ts: Date.now() }); if (window.__blog.length > 500) window.__blog.splice(0, window.__blog.length - 500); } catch {} };
  for (const lvl of ['log', 'info', 'warn', 'error', 'debug']) {
    const orig = console[lvl].bind(console);
    console[lvl] = (...a) => { push('console:' + lvl, a.map(x => { try { return typeof x === 'object' ? JSON.stringify(x) : String(x); } catch { return String(x); } }).join(' ')); orig(...a); };
  }
  window.addEventListener('error', e => push('pageerror', (e.message || 'error') + (e.filename ? ' @' + e.filename + ':' + e.lineno : '')));
  window.addEventListener('unhandledrejection', e => push('pageerror', 'unhandledrejection: ' + (e.reason && (e.reason.stack || e.reason.message || e.reason) || e.reason)));
  const ofetch = window.fetch;
  if (ofetch) window.fetch = async (...a) => { const r = await ofetch(...a); if (!r.ok) push('network', 'fetch ' + r.status + ' ' + (a[0] && a[0].url || a[0])); return r; };
  const oopen = XMLHttpRequest.prototype.open, osend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) { this.__u = u; return oopen.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function () { this.addEventListener('loadend', () => { if (this.status >= 400) push('network', 'xhr ' + this.status + ' ' + this.__u); }); return osend.apply(this, arguments); };
  return 'installed';
})()`;

// Collects interactive elements into window.__brefs = {e1: el, ...} and returns
// one line per element: "e3 button \"Save\" 120x32 @340,220".
export const SNAPSHOT_JS = `(() => {
  const seen = new Set();
  const els = [];
  const sel = 'a,button,input,select,textarea,summary,[onclick],[tabindex],[contenteditable=""],[contenteditable="true"],[role="button"],[role="link"],[role="checkbox"],[role="tab"],[role="menuitem"],[role="switch"],[role="radio"]';
  for (const el of document.querySelectorAll(sel)) {
    if (seen.has(el)) continue; seen.add(el);
    const r = el.getBoundingClientRect();
    const st = getComputedStyle(el);
    if (r.width < 2 || r.height < 2 || st.visibility === 'hidden' || st.display === 'none') continue;
    if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
    const tag = el.tagName.toLowerCase();
    const role = el.getAttribute('role') || (tag === 'input' ? (el.type || 'text') : tag);
    const label = (el.getAttribute('aria-label') || el.innerText || el.value || el.placeholder || el.name || el.id || role || '').trim().replace(/\\s+/g, ' ').slice(0, 60);
    els.push({ el, line: 'e' + (els.length + 1) + ' ' + role + ' "' + label.replace(/"/g, "'") + '" ' + Math.round(r.width) + 'x' + Math.round(r.height) + ' @' + Math.round(r.left + scrollX) + ',' + Math.round(r.top + scrollY) });
  }
  window.__brefs = {};
  els.forEach((x, i) => { window.__brefs['e' + (i + 1)] = x.el; });
  return els.map(x => x.line).join('\\n');
})()`;

const PROPS_JS = {
  visible: `(() => { const el = RES; if (!el) return false; const r = el.getBoundingClientRect(); const s = getComputedStyle(el); return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none'; })()`,
  enabled: `(() => { const el = RES; return !!el && !el.disabled && el.getAttribute('aria-disabled') !== 'true'; })()`,
  disabled: `(() => { const el = RES; return !!el && (el.disabled || el.getAttribute('aria-disabled') === 'true'); })()`,
  checked: `(() => { const el = RES; return !!el && (el.checked === true || el.getAttribute('aria-checked') === 'true'); })()`,
  editable: `(() => { const el = RES; if (!el) return false; return el.isContentEditable || (el.tagName === 'INPUT' && !['checkbox','radio','button','submit','hidden'].includes(el.type)) || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT'; })()`,
  focused: `(() => { const el = RES; return !!el && document.activeElement === el; })()`,
  exists: `(() => { return RES !== null; })()`,
};

// Resolves "@eN" (snapshot ref) or a CSS selector to a JS expression yielding the element or null.
export function resolveExpr(target) {
  if (target.startsWith('@e')) {
    const id = JSON.stringify(target.slice(1));
    return `(window.__brefs && window.__brefs[${id}]) || null`;
  }
  return `document.querySelector(${JSON.stringify(target)})`;
}

export function propExpr(prop, target) {
  const fn = PROPS_JS[prop];
  if (!fn) throw new Error(`unknown prop "${prop}" (expected: ${Object.keys(PROPS_JS).join(', ')})`);
  return fn.replaceAll('RES', `(${resolveExpr(target)})`);
}

const KEYCODES = {
  Enter: [13, 'Enter', '\r'], Tab: [9, 'Tab', '\t'], Escape: [27, 'Escape', '\x1b'],
  Backspace: [8, 'Backspace', '\b'], Delete: [46, 'Delete', '\x7f'],
  ArrowUp: [38, 'ArrowUp'], ArrowDown: [40, 'ArrowDown'], ArrowLeft: [37, 'ArrowLeft'], ArrowRight: [39, 'ArrowRight'],
  Home: [36, 'Home'], End: [35, 'End'], PageUp: [33, 'PageUp'], PageDown: [34, 'PageDown'],
  ' ': [32, 'Space', ' '],
};

export function keyEvent(key) {
  const named = KEYCODES[key];
  if (named) return { key: named[1] === 'Space' ? ' ' : named[1], code: named[1] === 'Space' ? 'Space' : named[1], windowsVirtualKeyCode: named[0], text: named[2] };
  if (key.length === 1) return { key, code: 'Key' + key.toUpperCase(), windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0), text: key };
  return { key, code: key, windowsVirtualKeyCode: 0 };
}

// Minimal line diff: common prefix/suffix trimmed, middle shown as -/+ blocks.
export function diffLines(a, b) {
  if (a === b) return '(no differences)';
  const A = a.split('\n'), B = b.split('\n');
  let pre = 0;
  while (pre < A.length && pre < B.length && A[pre] === B[pre]) pre++;
  let suf = 0;
  while (suf < A.length - pre && suf < B.length - pre && A[A.length - 1 - suf] === B[B.length - 1 - suf]) suf++;
  const ctx = 2;
  const out = [];
  const s = Math.max(0, pre - ctx), eA = A.length - suf + ctx, eB = B.length - suf + ctx;
  for (let i = s; i < Math.min(pre, eA); i++) out.push('  ' + A[i]);
  for (let i = pre; i < A.length - suf; i++) out.push('- ' + A[i]);
  for (let i = pre; i < B.length - suf; i++) out.push('+ ' + B[i]);
  for (let i = Math.max(pre, A.length - suf); i < Math.min(eA, A.length); i++) out.push('  ' + A[i]);
  for (let i = Math.max(pre, B.length - suf); i < Math.min(eB, B.length); i++) out.push('  ' + B[i]);
  return out.join('\n') || '(no differences)';
}

// ---------- CDP plumbing ----------

class CDP {
  constructor(wsUrl) { this.wsUrl = wsUrl; this.id = 0; this.pending = new Map(); this.events = []; }
  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      ws.onopen = () => resolve();
      ws.onerror = (e) => reject(new Error('websocket error: ' + (e.message || 'connect failed')));
      ws.onclose = () => { for (const p of this.pending.values()) p.reject(new Error('connection closed')); this.pending.clear(); };
      ws.onmessage = (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch { return; }
        if (m.id && this.pending.has(m.id)) {
          const p = this.pending.get(m.id); this.pending.delete(m.id);
          if (m.error) p.reject(new Error(m.error.message || 'CDP error'));
          else p.resolve(m.result);
        } else if (m.method) this.events.push(m);
      };
      this.ws = ws;
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  close() { try { this.ws.close(); } catch { /* already closed */ } }
}

async function httpJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(3000) });
  if (!r.ok) throw new Error(`HTTP ${r.status} from ${url}`);
  return r.json();
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launchChrome(bin, home, file) {
  // Serialize launches: two concurrent first-run commands would otherwise both
  // spawn Chrome and the last writeState wins, orphaning the other browser.
  // After acquiring the lock, re-check state — the other launcher may have won.
  fs.mkdirSync(home, { recursive: true });
  const lock = path.join(home, '.launch.lock');
  const deadline = Date.now() + 10000;
  for (;;) {
    try { fs.mkdirSync(lock); break; } catch {
      if (Date.now() > deadline) throw new Error('timed out waiting for another browser launch');
      await sleep(50);
    }
  }
  try {
    const st = readState(file);
    if (st && st.port) {
      try {
        const targets = await httpJson(`http://127.0.0.1:${st.port}/json/list`);
        const page = targets.find((t) => t.id === st.targetId) || targets.find((t) => t.type === 'page');
        if (page) return { ...st, ws: page.webSocketDebuggerUrl, targetId: page.id };
      } catch { /* still launching or gone */ }
    }
    return await launchChromeInner(bin);
  } finally {
    try { fs.rmdirSync(lock); } catch { /* gone */ }
  }
}

async function launchChromeInner(bin) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'es-browser-'));
  const args = ['--headless=new', '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check',
    '--disable-gpu', '--hide-scrollbars', `--user-data-dir=${profile}`, 'about:blank'];
  const child = spawn(bin, args, { detached: true, stdio: 'ignore' });
  child.unref();
  const portFile = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100; i++) {
    try {
      const port = parseInt(fs.readFileSync(portFile, 'utf8').split('\n')[0], 10);
      if (port > 0) {
        const targets = await httpJson(`http://127.0.0.1:${port}/json/list`);
        const page = targets.find((t) => t.type === 'page');
        if (page) return { port, profile, pid: child.pid, targetId: page.id, ws: page.webSocketDebuggerUrl };
      }
    } catch { /* not up yet */ }
    await sleep(100);
  }
  throw new Error('Chrome did not expose a debugging port within 10s');
}

async function ensureSession(name, home) {
  const file = statePath(home, name);
  const st = readState(file);
  if (st && st.port) {
    try {
      const targets = await httpJson(`http://127.0.0.1:${st.port}/json/list`);
      const page = targets.find((t) => t.id === st.targetId) || targets.find((t) => t.type === 'page');
      if (page) return { ...st, ws: page.webSocketDebuggerUrl, targetId: page.id };
    } catch { /* chrome gone */ }
  }
  const bin = findBrowser();
  if (!bin) throw new Error('no Chrome/Chromium found. Install google-chrome-stable, chromium, or set ES_BROWSER=/path/to/chrome');
  const fresh = await launchChrome(bin, home, file);
  writeState(file, fresh);
  return fresh;
}

async function connect(st) {
  const cdp = new CDP(st.ws);
  await cdp.connect();
  return cdp;
}

async function evalValue(cdp, expression, { timeout = 15000 } = {}) {
  const r = await cdp.send('Runtime.evaluate', {
    expression, returnByValue: true, awaitPromise: true, timeout,
  });
  if (r.exceptionDetails) {
    const d = r.exceptionDetails;
    throw new Error('page JS error: ' + (d.exception?.description || d.text || 'unknown'));
  }
  return r.result ? r.result.value : undefined;
}

const elCenter = async (cdp, target) => evalValue(cdp, `(() => {
  const el = (${resolveExpr(target)});
  if (!el) return null;
  el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'instant' });
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height };
})()`);

async function waitForLoad(cdp, timeoutMs) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const rs = await evalValue(cdp, 'document.readyState', { timeout: 5000 });
      if (rs === 'complete') return true;
    } catch { /* navigation in progress */ }
    await sleep(150);
  }
  return false;
}

// ---------- commands ----------

const COMMANDS = {};

COMMANDS.open = async ({ cdp, st, args, home, name }) => {
  const url = args.pos[0];
  if (!url) throw new Error('open needs a URL');
  if (!/^(https?|data|about|file):/i.test(url)) throw new Error(`refusing scheme in ${url} — use http(s), data:, about:, or file:`);
  await cdp.send('Page.enable');
  await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: LOGGER_JS });
  await cdp.send('Runtime.enable');
  await cdp.send('Page.navigate', { url });
  const ok = await waitForLoad(cdp, args.num('--timeout', 15000));
  await evalValue(cdp, LOGGER_JS);
  return ok ? `loaded ${url}` : `load timed out after ${args.num('--timeout', 15000)}ms (page may still be usable)`;
};

COMMANDS.snapshot = async ({ cdp, args }) => {
  if (args.has('--text')) return String(await evalValue(cdp, 'document.body ? document.body.innerText : ""') ?? '');
  const sel = args.opt('--selector');
  const expr = sel
    ? `(() => {
      const scope = document.querySelector(${JSON.stringify(sel)}) || document;
      const out = [];
      window.__brefs = {};
      let n = 0;
      const walk = (root) => {
        for (const el of root.querySelectorAll('a,button,input,select,textarea,[onclick],[tabindex],[role="button"],[role="link"]')) {
          const r = el.getBoundingClientRect();
          if (r.width < 2 || r.height < 2 || el.disabled) continue;
          n++;
          window.__brefs['e' + n] = el;
          const label = (el.innerText || el.value || el.placeholder || el.id || el.tagName).trim().replace(/\\s+/g, ' ').slice(0, 60).replace(/"/g, "'");
          out.push('e' + n + ' ' + el.tagName.toLowerCase() + ' "' + label + '" ' + Math.round(r.width) + 'x' + Math.round(r.height));
        }
      };
      if (scope === document) walk(document); else walk(scope);
      return out.join('\\n');
    })()`
    : SNAPSHOT_JS;
  return String(await evalValue(cdp, expr) ?? '');
};

COMMANDS.click = async ({ cdp, args }) => {
  const target = args.pos[0];
  if (!target) throw new Error('click needs @eN or a selector');
  const c = await elCenter(cdp, target);
  if (!c) throw new Error(`no element for ${target} — run snapshot first or check the selector`);
  for (const type of ['mousePressed', 'mouseReleased']) {
    await cdp.send('Input.dispatchMouseEvent', { type, x: c.x, y: c.y, button: 'left', clickCount: 1 });
  }
  return `clicked ${target}`;
};

COMMANDS.fill = async ({ cdp, args }) => {
  const [target, ...rest] = args.pos;
  const text = rest.join(' ');
  if (!target || text === undefined) throw new Error('fill needs <@eN|selector> <text>');
  const ok = await evalValue(cdp, `(() => {
    const el = (${resolveExpr(target)});
    if (!el) return 'missing';
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    el.focus();
    if (el.isContentEditable) { el.innerText = ${JSON.stringify(text)}; }
    else if (el.tagName === 'SELECT') { el.value = ${JSON.stringify(text)}; }
    else if (el.type === 'checkbox' || el.type === 'radio') { if (text === 'true' || text === 'check' || text === '1') el.click(); }
    else {
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, ${JSON.stringify(text)});
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return 'ok';
  })()`);
  if (ok !== 'ok') throw new Error(`no element for ${target}`);
  return `filled ${target}`;
};

COMMANDS.type = async ({ cdp, args }) => {
  const [target, ...rest] = args.pos;
  const text = rest.join(' ');
  if (!target || text === undefined) throw new Error('type needs <@eN|selector> <text>');
  const ok = await evalValue(cdp, `(() => { const el = (${resolveExpr(target)}); if (!el) return false; el.scrollIntoView({block:'center',behavior:'instant'}); el.focus(); return true; })()`);
  if (!ok) throw new Error(`no element for ${target}`);
  await cdp.send('Input.insertText', { text });
  return `typed into ${target}`;
};

COMMANDS.press = async ({ cdp, args }) => {
  const [target, key] = args.pos;
  if (!target || !key) throw new Error('press needs <@eN|selector> <key>');
  const ok = await evalValue(cdp, `(() => { const el = (${resolveExpr(target)}); if (!el) return false; el.scrollIntoView({block:'center',behavior:'instant'}); el.focus(); return true; })()`);
  if (!ok) throw new Error(`no element for ${target}`);
  const k = keyEvent(key);
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...k });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
  return `pressed ${key} on ${target}`;
};

COMMANDS.text = async ({ cdp, args }) => {
  const t = String(await evalValue(cdp, 'document.body ? document.body.innerText : ""') ?? '');
  return args.has('--full') ? t : t.slice(0, 8000);
};

COMMANDS.console = async ({ cdp, args }) => {
  const rows = await evalValue(cdp, 'window.__blog ? window.__blog.filter(b => b.kind.startsWith("console:") || b.kind === "pageerror") : []');
  if (args.has('--clear')) await evalValue(cdp, 'window.__blog = []');
  const list = Array.isArray(rows) ? rows : [];
  return list.length ? list.map((b) => `${b.kind} ${b.text}`).join('\n') : '(no console output captured)';
};

COMMANDS.network = async ({ cdp, args }) => {
  const rows = await evalValue(cdp, 'window.__blog ? window.__blog.filter(b => b.kind === "network") : []');
  if (args.has('--clear')) await evalValue(cdp, 'window.__blog = []');
  const list = Array.isArray(rows) ? rows : [];
  return list.length ? list.map((b) => `${b.text}  <- ${b.url}`).join('\n') : '(no failed requests captured)';
};

COMMANDS.is = async ({ cdp, args }) => {
  const [prop, target] = args.pos;
  if (!prop || !target) throw new Error('is needs <prop> <@eN|selector>');
  const v = await evalValue(cdp, propExpr(prop, target));
  return `${prop}: ${v === true ? 'yes' : 'no'}`;
};

COMMANDS.js = async ({ cdp, args }) => {
  const expr = args.pos.join(' ');
  if (!expr) throw new Error('js needs an expression');
  const v = await evalValue(cdp, expr);
  return typeof v === 'string' ? v : JSON.stringify(v, null, 2);
};

COMMANDS.screenshot = async ({ cdp, args }) => {
  const file = args.pos[0];
  if (!file) throw new Error('screenshot needs an output path');
  const r = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: args.has('--full') });
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  return `saved ${file}`;
};

COMMANDS.pdf = async ({ cdp, args }) => {
  const file = args.pos[0];
  if (!file) throw new Error('pdf needs an output path');
  const r = await cdp.send('Page.printToPDF', { printBackground: true, preferCSSPageSize: true });
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
  return `saved ${file}`;
};

COMMANDS.viewport = async ({ cdp, args }) => {
  const m = /^(\d+)x(\d+)$/.exec(args.pos[0] || '');
  if (!m) throw new Error('viewport needs <WxH> e.g. 375x812');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: +m[1], height: +m[2], deviceScaleFactor: 1, mobile: +m[1] < 500 });
  return `viewport ${m[1]}x${m[2]}`;
};

COMMANDS.wait = async ({ cdp, args }) => {
  const what = args.pos[0];
  if (!what) throw new Error('wait needs <selector|ms>');
  const timeout = args.num('--timeout', 10000);
  if (/^\d+$/.test(what)) { await sleep(+what); return `waited ${what}ms`; }
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const found = await evalValue(cdp, `!!document.querySelector(${JSON.stringify(what)})`);
    if (found) return `found ${what}`;
    await sleep(200);
  }
  throw new Error(`timed out after ${timeout}ms waiting for ${what}`);
};

COMMANDS.url = async ({ cdp }) => String(await evalValue(cdp, 'location.href') ?? '');

COMMANDS.cookies = async ({ cdp, args }) => {
  const url = String(await evalValue(cdp, 'location.href') ?? '');
  if (args.pos[0] === 'set') {
    const [name, value] = args.pos.slice(1);
    if (!name || value === undefined) throw new Error('cookies set needs <name> <value>');
    await cdp.send('Network.setCookie', { name, value, url });
    return `set cookie ${name}`;
  }
  const name = args.pos[0];
  const r = await cdp.send('Network.getCookies', { urls: [url] });
  const cookies = (r.cookies || []).filter((c) => !name || c.name === name);
  return cookies.length ? cookies.map((c) => `${c.name}=${c.value} (${c.domain})`).join('\n') : '(no cookies)';
};

COMMANDS.diff = async ({ cdp, args, st, home, name }) => {
  const cur = await evalValue(cdp, SNAPSHOT_JS);
  const file = statePath(home, name);
  const prev = readState(file)?.lastSnapshot || '';
  const next = String(cur ?? '');
  writeState(file, { ...st, lastSnapshot: next });
  return diffLines(prev, next);
};

// True if pid's command line looks like our headless Chrome (guards against
// killing an unrelated process after pid reuse on a stale state file).
function pidIsOurBrowser(pid, profile) {
  try {
    let cmd = '';
    try { cmd = fs.readFileSync(`/proc/${pid}/cmdline`, 'utf8'); } catch {
      const r = spawnSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8' });
      cmd = r.stdout || '';
    }
    return cmd.includes('es-browser-') || (profile && cmd.includes(profile)) || /chrom(e|ium)/.test(cmd);
  } catch { return false; }
}

COMMANDS.close = async ({ st, home, name }) => {
  if (st.pid && pidIsOurBrowser(st.pid, st.profile)) {
    try { process.kill(st.pid, 'SIGTERM'); } catch { /* already gone */ }
  }
  if (st.profile) { try { fs.rmSync(st.profile, { recursive: true, force: true }); } catch { /* fine */ } }
  try { fs.rmSync(statePath(home, name), { force: true }); } catch { /* fine */ }
  return 'closed';
};

// ---------- arg parsing ----------

function parseArgs(argv) {
  const pos = [];
  const flags = new Set();
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') { console.log(USAGE); process.exit(0); }
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      if (eq > 0) { opts[a.slice(2, eq)] = a.slice(eq + 1); continue; }
      const k = a.slice(2);
      if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) opts[k] = argv[++i];
      else flags.add(k);
      continue;
    }
    pos.push(a);
  }
  return {
    pos, flags, opts,
    has: (k) => flags.has(k) || k in opts,
    opt: (k) => opts[k],
    num: (k, d) => (k in opts ? parseInt(opts[k], 10) : d),
  };
}

async function main() {
  const [cmd, ...restAll] = process.argv.slice(2);
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') { console.log(USAGE); process.exit(cmd ? 0 : 2); }
  if (!COMMANDS[cmd]) { console.error(`unknown command: ${cmd}\n\n${USAGE}`); process.exit(2); }

  // Pre-scan for --session/--home which apply to every command.
  let session = 'default', home = HOME;
  const rest = [];
  for (let i = 0; i < restAll.length; i++) {
    const a = restAll[i];
    if (a === '--session') { session = restAll[++i]; continue; }
    if (a.startsWith('--session=')) { session = a.slice(10); continue; }
    if (a === '--home') { home = restAll[++i]; continue; }
    if (a.startsWith('--home=')) { home = a.slice(7); continue; }
    rest.push(a);
  }

  const args = parseArgs(rest);

  if (cmd === 'close') {
    const file = statePath(home, session);
    const st = readState(file);
    if (!st) { console.log('no session'); return; }
    console.log(await COMMANDS.close({ st, home, name: session }));
    return;
  }

  const st = await ensureSession(session, home);
  const cdp = await connect(st);
  try {
    // Ensure logger is installed on the current page (idempotent).
    try { await evalValue(cdp, LOGGER_JS, { timeout: 5000 }); } catch { /* page may be mid-navigation */ }
    const out = await COMMANDS[cmd]({ cdp, st, args, home, name: session });
    if (cmd === 'snapshot' && !args.has('--text') && !args.has('--selector')) {
      const file = statePath(home, session);
      const cur = readState(file) || st;
      writeState(file, { ...cur, lastSnapshot: String(out) });
    }
    if (out !== undefined && out !== '') console.log(out);
  } finally {
    cdp.close();
  }
}

// Real path: the installed launcher is a symlink to this file.
const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().catch((e) => { console.error('browser: ' + (e.message || e)); process.exit(1); });
}
