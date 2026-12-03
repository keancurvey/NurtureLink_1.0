import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BREAKPOINTS, layoutFor } from '../src/lib/layout.js';
import { NAV } from '../src/components/layout/navItems.js';
import { TABS } from '../src/lib/permissions.js';

const STYLES = new URL('../src/styles/', import.meta.url).pathname;
const cssFiles = readdirSync(STYLES).filter((name) => name.endsWith('.css'));
const read = (name) => readFileSync(join(STYLES, name), 'utf8');

test('layoutFor gives phone under 640 px, tablet from 640 to 1023 px and laptop from 1024 px', () => {
  assert.equal(BREAKPOINTS.tablet, 640);
  assert.equal(BREAKPOINTS.laptop, 1024);
  assert.equal(layoutFor(0), 'phone');
  assert.equal(layoutFor(360), 'phone');
  assert.equal(layoutFor(639), 'phone');
  assert.equal(layoutFor(640), 'tablet');
  assert.equal(layoutFor(744), 'tablet');
  assert.equal(layoutFor(1023), 'tablet');
  assert.equal(layoutFor(1024), 'laptop');
  assert.equal(layoutFor(1920), 'laptop');
});

test('every width media query in src/styles is 640 px or 1024 px (the prefers-* queries aside)', () => {
  const found = [];
  for (const name of cssFiles) {
    for (const match of read(name).matchAll(/@media\s*([^{]+)\{/g)) {
      const query = match[1].trim();
      if (/prefers-/.test(query)) continue;
      const widths = [...query.matchAll(/(min|max)-width\s*:\s*([\d.]+)(px|rem|em)/g)];
      assert.ok(widths.length > 0, `${name}: "${query}" is not a width query`);
      for (const [, , value, unit] of widths) {
        assert.equal(unit, 'px', `${name}: "${query}" must be written in px`);
        found.push(Number(value));
        assert.ok([BREAKPOINTS.tablet, BREAKPOINTS.laptop].includes(Number(value)), `${name}: ${query}`);
      }
      assert.ok(!/(max|height)/.test(query), `${name}: "${query}" must be a min-width query`);
    }
  }
  assert.ok(found.includes(640) && found.includes(1024));
});

test('all three roles list the same tabs in the side navigation as in the tab bar', () => {
  for (const role of ['patient', 'barangay', 'super']) {
    assert.deepEqual(NAV[role].map((item) => item.path), TABS[role], role);
  }
  assert.deepEqual(TABS.patient, ['home', 'schedule', 'consult', 'hele', 'profile']);
  assert.deepEqual(TABS.barangay, ['monitor', 'chat', 'calendar', 'profile']);
  assert.deepEqual(TABS.super, ['tracker', 'consult', 'schedule', 'profile']);
  const shell = readFileSync(new URL('../src/components/layout/AppShell.jsx', import.meta.url), 'utf8');
  assert.match(shell, /<SideNav role=\{role\} items=\{items\} \/>/, 'the side navigation is rendered for every role');
  assert.match(shell, /<BottomTabs ref=\{tabsRef\} role=\{role\} items=\{items\} \/>/, 'the tab bar is rendered for every role');
  assert.doesNotMatch(shell, /isSuper|shell--super|shell--phone/);
});

test('.shell__column no longer carries the old fixed column width and the shell has one rule for all roles', () => {
  const css = read('layout.css');
  const column = css.match(/\.shell__column\s*\{[^}]*\}/g) ?? [];
  assert.ok(column.length > 0);
  for (const rule of column) assert.doesNotMatch(rule, /column-width|max-width|margin-inline/);
  assert.doesNotMatch(css, /shell--phone|shell--super/);
  // The tab bar goes and the side navigation shows from 1024 px, for every role.
  const laptop = css.slice(css.indexOf('@media (min-width: 1024px)'));
  assert.match(laptop, /\.tabbar\s*\{\s*display:\s*none/);
  assert.match(laptop, /\.sidenav\s*\{[^}]*display:\s*flex/);
});

test('column rules measure the room in rem on the page area, so larger text stacks the columns again', () => {
  const layout = read('layout.css');
  assert.match(layout, /\.shell__main\s*\{[^}]*container:\s*main\s*\/\s*inline-size/);
  for (const name of cssFiles) {
    for (const match of read(name).matchAll(/@container\s+([^{]+)\{/g)) {
      assert.match(match[1], /^main\s+\(min-width:\s*[\d.]+rem\)\s*$/, `${name}: ${match[1]}`);
    }
  }
});

test('the gear sits at the foot of the side navigation from 1024 px on every role, and at the right edge under it', () => {
  const css = read('presenter.css');
  assert.doesNotMatch(css, /data-shell='super'|column-width/);
  assert.match(css, /@media \(min-width: 1024px\)\s*\{\s*[^@]*html\[data-shell\]\s*\{[^}]*--gear-left:\s*var\(--space-4\)/);
  assert.match(css, /:root\s*\{[^}]*--gear-left:\s*calc\(100% - var\(--gear-size\)/);
});

test('the layout stays free of device sniffing and the Tracker takes its width from layoutFor', () => {
  const tracker = readFileSync(new URL('../src/features/tracker/Tracker.jsx', import.meta.url), 'utf8');
  assert.match(tracker, /useLayout/);
  assert.doesNotMatch(tracker, /min-width|matchMedia/);
  const hook = readFileSync(new URL('../src/components/layout/useLayout.js', import.meta.url), 'utf8');
  assert.match(hook, /layoutFor/);
  for (const file of ['AppShell.jsx', 'useLayout.js']) {
    const text = readFileSync(new URL(`../src/components/layout/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /userAgent|navigator\.platform|maxTouchPoints/);
  }
});
