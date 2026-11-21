// Copies the owner's existing Claude Code skills into a trial project, so the eval can measure how
// ours behaves next to them. Markdown, scripts and templates only; credential-like files never.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const CREDENTIAL_NAME = /(^|\/)(\.credentials\.json|auth\.json|auth\.lock|oauth_creds\.json|google_accounts\.json|\.claude\.json|credential-user-scope|Cookies.*|Local State|history.*|sessions?|cache|Cache|.*\.sqlite.*|.*oauth-token.*)$/i;
const ALLOWED_EXT = new Set(['.md', '.sh', '.mjs', '.js', '.ts', '.py', '.tmpl', '.txt', '.json', '.yaml', '.yml']);

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    let st; try { st = fs.statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, out); else out.push(p);
  }
  return out;
}

// A skill folder is copyable when every file is an allowed type and none looks like a credential.
export function skillCopyPlan(dir) {
  const files = walk(dir);
  const bad = files.filter((f) => !ALLOWED_EXT.has(path.extname(f).toLowerCase()) && path.basename(f) !== 'SKILL.md');
  return { ok: !bad.length && files.some((f) => path.basename(f) === 'SKILL.md'), files: files.filter((f) => !CREDENTIAL_NAME.test(f)), bad };
}

function sources(home) {
  const list = [path.join(home, '.claude/skills')];
  try {
    const ip = JSON.parse(fs.readFileSync(path.join(home, '.claude/plugins/installed_plugins.json'), 'utf8'));
    for (const arr of Object.values(ip.plugins ?? {})) for (const i of arr) if (i.installPath) list.push(path.join(i.installPath, 'skills'));
  } catch { /* no plugins */ }
  return list;
}

// Returns { copied: [names], excluded: [{name, reason}] }.
export function copyExisting(trial, { home = os.homedir(), prune = [] } = {}) {
  const dst = path.join(trial, '.claude/skills');
  fs.mkdirSync(dst, { recursive: true });
  const copied = [], excluded = [];
  for (const root of sources(home)) {
    let names = [];
    try { names = fs.readdirSync(root); } catch { continue; }
    for (const name of names) {
      const src = path.join(root, name);
      let st; try { st = fs.statSync(src); } catch { continue; }
      if (!st.isDirectory()) continue;
      if (prune.includes(name)) { excluded.push({ name, reason: 'pruned' }); continue; }
      if (fs.existsSync(path.join(dst, name))) continue; // ours (or an earlier copy) wins
      const plan = skillCopyPlan(src);
      if (!plan.ok) { excluded.push({ name, reason: plan.bad.length ? 'non-markdown content' : 'no SKILL.md' }); continue; }
      for (const f of plan.files) {
        const to = path.join(dst, name, path.relative(src, f));
        fs.mkdirSync(path.dirname(to), { recursive: true });
        fs.copyFileSync(f, to);
      }
      copied.push(name);
    }
  }
  return { copied, excluded };
}
