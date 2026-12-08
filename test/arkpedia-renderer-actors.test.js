// SPDX-License-Identifier: GPL-3.0-or-later
// Every stand-in actor the battle view can draw (a marker for a unit without art, a device drawn by effects only, the
// Heart Candle) answers every call the renderer makes on a unit's actor. A missing one stopped the whole view when a
// marker-drawn soldier attacked (chapter 16's Army Infiltrator).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const text = path => readFile(new URL(`../public/arkpedia/${path}`, import.meta.url), 'utf8');

test('the stand-in actors define every method the renderer calls without a guard', async () => {
  const renderer = await text('renderer.js');
  const calls = [...new Set([...renderer.matchAll(/actor\.([A-Za-z]+)\(/g)].map(m => m[1]))].sort();
  assert.ok(calls.includes('update') && calls.includes('destroy'), calls.join());
  // The attack call is guarded as well, for actors added later.
  assert.match(renderer, /actor\.attack\?\.\(/);
  for (const file of ['fallback-actor.js', 'effect-only-actor.js', 'heart-candle.js']) {
    const source = await text(file);
    const missing = calls.filter(name => !new RegExp(`^\\s+${name}\\(`, 'm').test(source));
    assert.deepEqual(missing, [], `${file} lacks ${missing.join(', ')}`);
  }
  assert.match(await text('fallback-actor.js'), /^\s+attack\(\) \{\}/m);
});
