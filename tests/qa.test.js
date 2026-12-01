import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gearConfigFor, gearRoleForPath } from '../src/lib/permissions.js';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
const read = (path) => readFileSync(path, 'utf8');
const rel = (path) => path.slice(ROOT.length);
const srcFiles = walk(join(ROOT, 'src')).filter((p) => /\.(js|jsx|css|json)$/.test(p));

test('no TEMP marker is left in the source, the tests or the page', () => {
  const files = [...srcFiles, ...walk(join(ROOT, 'tests')).filter((p) => p.endsWith('.js') && !p.endsWith('qa.test.js')), join(ROOT, 'index.html')];
  const found = files.filter((p) => /\/\/\s*TEMP\b|\/\*\s*TEMP\b|<!--\s*TEMP\b/.test(read(p))).map(rel);
  assert.deepEqual(found, []);
});

// The words CLAUDE.md Section 5 bans from anything a person can see or hear.
const BANNED = /\b(demo|sample|simulated|fake|mock|dummy|placeholder|test data|lorem ipsum|coming soon|tbd)\b/i;

test('no banned wording in the seed data, the Hele answers, the scenario texts, the page and the manifest', () => {
  const files = ['src/sim/seedData.js', 'src/sim/heleKb.js', 'src/sim/scenarios.js', 'index.html', 'vite.config.js'];
  const found = [];
  for (const file of files) {
    // Only string literals and markup text matter: comments and identifiers are not shown to anyone.
    const text = read(join(ROOT, file)).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`])\/\/.*$/gm, '$1');
    const literals = [...text.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    const visible = file === 'index.html' ? [text] : literals.filter((s) => /\s/.test(s) || /^[A-Z]/.test(s));
    for (const s of visible) if (BANNED.test(s)) found.push(`${file}: ${s.slice(0, 80)}`);
  }
  assert.deepEqual(found, []);
});

test('the gear panel follows the signed-in role on the role screens and on the screens all roles share', () => {
  for (const role of ['patient', 'barangay', 'super']) {
    assert.equal(gearRoleForPath(`/${role}/home`, role), role);
    assert.equal(gearRoleForPath('/notifications', role), role, `notifications as ${role}`);
    assert.equal(gearRoleForPath('/alerts/abc', role), role, `alert screen as ${role}`);
    assert.ok(gearConfigFor(gearRoleForPath('/notifications', role)).sections.includes('switch'), 'Switch account stays reachable');
  }
  // The splash, sign-in and the gates stay on the signed-out panel, whatever was saved.
  for (const path of ['/', '/sign-in', '/sign-up', '/forgot-password', '/consent']) assert.equal(gearRoleForPath(path, 'patient'), null, path);
  assert.equal(gearRoleForPath('/notifications', null), null);
});

test('every transition and animation is switched off for people who ask for reduced motion', () => {
  const css = walk(join(ROOT, 'src/styles')).filter((p) => p.endsWith('.css')).map((p) => [p, read(p)]);
  // Text of every reduced-motion block (these blocks are flat: one level of braces inside the media query).
  const reduced = css.flatMap(([, text]) => [...text.matchAll(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/g)].map((m) => m[1])).join('\n');
  // The splash progress bar is the one animation that shows progress rather than decoration, so it keeps running.
  const KEEP = new Set(['.splash__fill']);
  const missing = [];
  for (const [path, text] of css) {
    // Motion declared inside a no-preference block only runs for people who did not ask for less of it.
    const outside = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@media \(prefers-reduced-motion: (reduce|no-preference)\) \{[\s\S]*?\n\}/g, '');
    for (const m of outside.matchAll(/(^|\n)([^{}@\n][^{}]*)\{([^{}]*)\}/g)) {
      if (!/(^|\s|;)(transition|animation)\s*:/.test(m[3]) || /(transition|animation)\s*:\s*none/.test(m[3])) continue;
      for (const selector of m[2].split(',').map((s) => s.trim())) {
        const cls = selector.match(/\.[a-zA-Z0-9_-]+/g)?.at(-1);
        if (cls && !KEEP.has(cls) && !new RegExp(`${cls.replace('.', '\\.')}(?![\\w-])`).test(reduced)) missing.push(`${rel(path)}: ${selector}`);
      }
    }
  }
  assert.deepEqual([...new Set(missing)], []);
});
