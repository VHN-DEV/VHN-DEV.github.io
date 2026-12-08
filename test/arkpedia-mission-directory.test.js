// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { missionDirectory } from '../public/arkpedia/mission-picker.js';

const { stages } = JSON.parse(readFileSync(new URL('../data/arkpedia-library.json', import.meta.url)));
const directory = missionDirectory(stages, false);

test('chapter navigation uses available regular missions in numerical order', () => {
  const ids = directory.list('0', '').map(stage => stage.id);
  assert.deepEqual(ids.slice(0, 3), ['0-1', '0-2', '0-3']);
  assert.ok(ids.indexOf('0-9') < ids.indexOf('0-10'));
  assert.ok(directory.story.every(stage => stage.availability === 'available'));
  assert.equal(directory.next(stages.find(s => s.id === '0-1')).id, '0-2');
  assert.ok(directory.list('8', '').some(s => s.code === 'JT8-2'));
});

test('full search preserves alternate modes, challenges, and unsupported entries', () => {
  const variants = directory.list('0', '0-1 Challenge');
  assert.ok(directory.list('0', '0-1').some(s => s.id === '0-1_challenge_mode'));
  assert.ok(directory.list('0', 'Collapse Challenge').some(s => s.id === '0-1_challenge_mode'));
  assert.ok(variants.some(s => s.id === '0-1_challenge_mode'));
  assert.ok(variants.every(s => s.id.includes('challenge')));
  assert.ok(directory.training.some(s => s.id === 'tr-15'));
  assert.ok(directory.list('all', '').some(s => s.availability === 'blocked'));
  assert.deepEqual(directory.list('0', 'qqqqqqqq'), []);
});
