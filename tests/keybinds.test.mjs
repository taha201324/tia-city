import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../src/features');

test('enabled features do not register conflicting keyboard shortcuts', async () => {
  const enabledSource = await readFile(resolve(root, 'enabled.js'), 'utf8');
  const names = [...enabledSource.matchAll(/^\s*'([a-z0-9-]+)',?\s*$/gm)].map((match) => match[1]);
  const bindings = new Map();

  for (const name of names) {
    const source = await readFile(resolve(root, name + '.js'), 'utf8');
    const keys = [...source.matchAll(/\b(?:game\.)?onKey\(\s*(['"])([^'"]+)\1/g)].map((match) => match[2]);

    // The quiz registers Digit1-3 in a loop; the crouch explorer uses its KEY constant.
    if (name === 'quiz-kiosk' && /onKey\('Digit'\s*\+\s*\(i\s*\+\s*1\)/.test(source)) keys.push('Digit1', 'Digit2', 'Digit3');
    if (name === 'crouch-explorer' && /onKey\(KEY\s*,/.test(source)) {
      const key = source.match(/export const KEY\s*=\s*['"]([^'"]+)['"]/);
      if (key) keys.push(key[1]);
    }

    for (const key of keys) {
      const owners = bindings.get(key) || [];
      owners.push(name);
      bindings.set(key, owners);
    }
  }

  const conflicts = [...bindings.entries()]
    .filter(([, owners]) => owners.length > 1)
    .map(([key, owners]) => ({ key, owners }));
  assert.deepEqual(conflicts, [], 'duplicate shortcuts silently overwrite handlers in the feature loader');
});
