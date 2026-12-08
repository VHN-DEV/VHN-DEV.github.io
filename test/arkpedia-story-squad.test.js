// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import index from '../data/arkpedia-operators.json' with { type: 'json' };
import { catalogueFor, defaultBuild } from '../shared/arkpedia/loadout.js';
import { fitStorySquad } from '../public/arkpedia/story-squad.js';

const catalogue = catalogueFor({ operators: index.roster });
const fang = defaultBuild(index.roster.char_123_fang);
const kroos = defaultBuild(index.roster.char_124_kroos);
const amiya = defaultBuild(index.roster.char_002_amiya);
const selection = { operators: [fang, { ...kroos, trust: 42 }], support: { id: amiya.id, skillId: amiya.skillId } };

test('carry legal builds and support, then apply the next stage’s exclusions and capacity', () => {
  assert.deepEqual(fitStorySquad(selection, catalogue, new Set(), 13), selection);
  assert.deepEqual(fitStorySquad(selection, catalogue, new Set([fang.id]), 1),
    { operators: [selection.operators[1]], support: null });
  assert.deepEqual(fitStorySquad(selection, catalogue, new Set([amiya.id]), 13),
    { operators: selection.operators, support: null });
});

test('invalid or outdated squads leave any eligible members, or use the normal starter squad', () => {
  const saved = { operators: [null, { id: 'missing' }, { ...fang, level: 99 }, kroos, kroos],
    support: { id: amiya.id, skillId: 'missing' } };
  assert.deepEqual(fitStorySquad(saved, catalogue, new Set(), 13), { operators: [kroos], support: null });
  assert.equal(fitStorySquad(saved, catalogue, new Set([kroos.id]), 13), null);
  assert.equal(fitStorySquad({}, catalogue, new Set(), 13), null);
  assert.equal(fitStorySquad({ operators: Array(13).fill(kroos) }, catalogue, new Set(), 13), null);
});
