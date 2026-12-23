import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

function lint(name, code) {
  const dir = mkdtempSync('src/.lint-probe-');
  const file = join(dir, name);
  try {
    writeFileSync(file, code + '\n');
    const result = spawnSync('node_modules/.bin/oxlint', ['--format', 'json', file], { encoding: 'utf8' });
    return JSON.parse(result.stdout).diagnostics.map((diagnostic) => diagnostic.code);
  } finally {
    rmSync(dir, { recursive: true });
  }
}

test('synchronous Figma calls fail the lint', () => {
  assert.deepEqual(lint('probe.ts', 'export const a = (n: InstanceNode) => n.mainComponent;'), [
    'figma(no-sync-getters)',
  ]);
  assert.deepEqual(lint('probe.ts', 'export const a = (p: PageNode) => { figma.currentPage = p; };'), [
    'figma(no-sync-setters)',
  ]);
  assert.deepEqual(lint('probe.ts', 'export const a = () => figma.root.findAll();'), ['figma(load-all-pages)']);
});

test('assigning mainComponent passes, because Figma allows it', () => {
  const code = 'export const a = (n: InstanceNode, c: ComponentNode) => { n.mainComponent = c; };';
  assert.deepEqual(lint('probe.ts', code), []);
});

test('reading DOM nodes and unawaited queries fail the lint in tests', () => {
  const imports = "import { screen } from '@testing-library/react';\n";
  assert.deepEqual(lint('probe.test.ts', "export const a = document.querySelector('p');"), [
    'local(no-restricted-syntax)',
  ]);
  assert.deepEqual(lint('probe.test.ts', imports + "test('x', () => { screen.findByText('x'); });"), [
    'typescript(no-floating-promises)',
  ]);
  assert.deepEqual(lint('probe.test.ts', imports + "test('x', async () => { await screen.findByText('x'); });"), []);
});
