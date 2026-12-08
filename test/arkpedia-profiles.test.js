// SPDX-License-Identifier: GPL-3.0-or-later
// data/arkpedia-profiles.json, built by tools/arkpedia/build-profiles.mjs, feeds the operator page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => JSON.parse(readFileSync(new URL(`../data/${file}`, import.meta.url), 'utf8'));
const profiles = read('arkpedia-profiles.json'), roster = read('arkpedia-operators.json').roster;

test('Every roster operator has an archetype name and a handbook profile', () => {
  assert.equal(profiles.schemaVersion, 1);
  for (const source of [...profiles.gamedata, profiles.dorm]) assert.match(source.commit, /^[a-f0-9]{40}$/);
  for (const [id, op] of Object.entries(roster)) {
    assert.ok(profiles.archetypes[op.subProfessionId], `${id} archetype ${op.subProfessionId}`);
    const { info, exam, language } = profiles.operators[id] ?? {};
    assert.ok(info?.length, `${id} profile`);
    for (const [label, value] of [...info, ...exam]) assert.ok(typeof label === 'string' && label && typeof value === 'string', id);
    // CN-only operators keep Chinese free text but show their roster name as the code name.
    const code = info.find(([label]) => label === 'Code Name');
    if (language && code) assert.equal(code[1], op.name);
  }
});

test('Dorm chibis point into Ark-Models folders without leaving them', () => {
  const paths = Object.values(profiles.operators).flatMap(entry => entry.dorm ? [entry.dorm.default, ...Object.values(entry.dorm.outfits)] : []);
  assert.ok(paths.length > 900);
  for (const path of paths) assert.match(path, /^models\/[^/]+\/[^/]+$/);
  for (const entry of Object.values(profiles.operators)) for (const key of Object.keys(entry.dorm?.outfits ?? {}))
    assert.equal(key, key.toLowerCase());
});
