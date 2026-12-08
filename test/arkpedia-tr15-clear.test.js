// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadOperatorData } from '../shared/arkpedia/operator-library.js';
import { applyStage, loadStageCatalogue } from '../shared/arkpedia/stages.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { prepareRegularOperatorRuntime } from '../server/sim/content/arkpedia-operator-runtime.js';
import { prepareRegularEnemyRuntime } from '../server/sim/content/arkpedia-enemy-runtime.js';
import { prepareRegularDeviceRuntime } from '../server/sim/content/arkpedia-device-runtime.js';

const localAsset = async url => new Response(await readFile(new URL('..' + url, import.meta.url)));
const [library, catalogue] = await Promise.all([loadOperatorData(localAsset), loadStageCatalogue(localAsset)]);
const { data } = library;
const { entry } = await applyStage(data, catalogue, 'tr-15', localAsset);
const selection = { operators: [] }; // TR-15 supplies the entire squad.
const ids = await library.prepareBattle(selection);
const [operatorRuntime, enemies, deviceRuntime] = await Promise.all([
  prepareRegularOperatorRuntime(ids), prepareRegularEnemyRuntime(data.enemies), prepareRegularDeviceRuntime(data.stage),
]);
data.enemies = enemies.records;

const plume = 'char_192_falco', jessica = 'char_235_jesica', beagle = 'char_122_beagle';
const fang = 'char_123_fang', amiya = 'char_002_amiya';

function start() {
  assert.equal(entry.availability, 'available');
  const battle = new StandardBattle(data, selection, { seed: 1, operatorRuntime, enemyRuntime: enemies.runtime, deviceRuntime });
  battle.setViewport('fullscreen-workspace');
  return battle;
}

function advanceTo(battle, seconds) {
  const tick = Math.round(seconds / battle.dt);
  while (!battle.finished && battle.tickCount < tick) battle.step();
}

test('TR-15 with no deployments loses its only life to the first Soldier', () => {
  const battle = start();
  advanceTo(battle, 90);
  assert.deepEqual([battle.reason, battle.killed, battle.leakedCount, battle.life], ['defeated', 0, 1, 0]);
  assert.deepEqual(battle.errors, []);
});

test('TR-15 clears with seven player actions and the supplied squad', t => {
  const battle = start();
  assert.equal(battle.dp, 5);
  assert.deepEqual(Object.keys(battle.bench).sort(), [...ids].sort());
  // Coordinates here are zero-based from the lower left, as in deployOperator.
  advanceTo(battle, 3.1);
  battle.deployOperator(plume, 4, 5, 'LEFT');
  advanceTo(battle, 13.1);
  battle.deployOperator(jessica, 4, 7, 'LEFT');
  advanceTo(battle, 19);
  battle.retreatOperator(plume);
  advanceTo(battle, 20.1);
  battle.deployOperator(beagle, 4, 6, 'LEFT');
  advanceTo(battle, 29.1);
  battle.deployOperator(fang, 1, 7, 'LEFT');
  advanceTo(battle, 37);
  assert.equal(battle.killed, 3, 'the upper lane must be clear before withdrawing Beagle');
  battle.retreatOperator(beagle);
  advanceTo(battle, 39.1);
  battle.deployOperator(amiya, 2, 7, 'DOWN');
  advanceTo(battle, 90);

  assert.deepEqual(battle.errors, []);
  assert.deepEqual([battle.reason, battle.killed, battle.total, battle.leakedCount, battle.life], ['cleared', 7, 7, 0, 1]);
  t.diagnostic(`TR-15 cleared at tick ${battle.tickCount} (${battle.time.toFixed(2)} s), 7/7 defeated, 0 escapes, 1 life.`);
});
