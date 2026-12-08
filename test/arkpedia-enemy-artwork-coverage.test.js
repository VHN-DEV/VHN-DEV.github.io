// SPDX-License-Identifier: GPL-3.0-or-later
// An enemy without a body is a round marker on the board, which is hard to play against. Every enemy of an
// available stage therefore has a registered model, or is listed with the reason it has none.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { enemyModelKey } from '../shared/arkpedia/facing.js';

const root = new URL('../', import.meta.url);
const json = async path => JSON.parse(await readFile(new URL(path, root)));

/** Enemies of available stages with no model: id → the first stage that uses it. */
export async function enemiesWithoutModel(models) {
  const library = await json('data/arkpedia-library.json');
  const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(String(url).replace(/^\//, ''), root))));
  const missing = new Map();
  for (const entry of library.stages.filter(stage => stage.availability === 'available')) {
    const stage = await loader.load(entry);
    for (const [id, record] of Object.entries(stage.enemies ?? {})) {
      if (!models[enemyModelKey(id, record)] && !missing.has(id)) missing.set(id, entry.id);
    }
  }
  return missing;
}

/** What is wrong with the list of accepted gaps, as sentences; empty when it is exact. */
export function artworkGapProblems(missing, gaps) {
  const problems = [];
  for (const [id, stage] of missing) if (!gaps.enemies[id])
    problems.push(`${id} (stage ${stage}) has no body: register its model with tools/arkpedia/enemy-artwork.mjs, or list it in data/arkpedia-enemy-artwork-gaps.json with the reason`);
  for (const [id, reason] of Object.entries(gaps.enemies)) {
    if (!gaps.reasons[reason]) problems.push(`${id} is listed with the unknown reason "${reason}"`);
    if (!missing.has(id)) problems.push(`${id} is listed as a gap but has a model or is in no available stage: remove it from data/arkpedia-enemy-artwork-gaps.json`);
  }
  return problems;
}

test('every enemy of an available stage has a body or a listed reason for having none', async () => {
  const [mvp, gaps] = await Promise.all([json('data/arkpedia-mvp.json'), json('data/arkpedia-enemy-artwork-gaps.json')]);
  const missing = await enemiesWithoutModel(mvp.sd.models);
  assert.deepEqual(artworkGapProblems(missing, gaps), []);
});

test('the gap list is exact in both directions', () => {
  const gaps = { reasons: { 'no-client-body': 'text' }, enemies: { enemy_listed: 'no-client-body' } };
  assert.deepEqual(artworkGapProblems(new Map([['enemy_listed', '1-1']]), gaps), []);
  assert.match(artworkGapProblems(new Map([['enemy_listed', '1-1'], ['enemy_new', '1-2']]), gaps).join('\n'), /enemy_new \(stage 1-2\) has no body/);
  assert.match(artworkGapProblems(new Map(), gaps).join('\n'), /enemy_listed is listed as a gap but has a model/);
  assert.match(artworkGapProblems(new Map([['enemy_listed', '1-1']]), { ...gaps, enemies: { enemy_listed: 'because' } }).join('\n'), /unknown reason/);
});

// The artwork gallery loads a body directly; a battle loads it through the player's asset cache, which refuses
// an entry it does not recognise and leaves the marker. Every registered model must pass that same gate.
test('the player accepts every registered model', async () => {
  const [{ validSpine }, { modelEntry }, mvp] = await Promise.all([import('../public/js/assets.js'),
    import('../shared/arkpedia/model-entry.js'), json('data/arkpedia-mvp.json')]);
  const refused = Object.keys(mvp.sd.models).filter(key => !validSpine(modelEntry(mvp.sd, key)));
  assert.deepEqual(refused, []);
  assert.ok(Object.values(mvp.sd.models).some(model => model.skeleton.path.endsWith('.json')), 'a Spine JSON body is covered');
});
