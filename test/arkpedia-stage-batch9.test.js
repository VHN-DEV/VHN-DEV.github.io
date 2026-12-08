// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import records from '../data/arkpedia-enemy-records.json' with { type: 'json' };
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { applyStageEnemyBlackboard } from '../shared/arkpedia/stage-enemy-talents.js';
import { stageModeOpen } from '../tools/arkpedia/build-stage.mjs';
import { loadContentContext, planStage } from '../tools/arkpedia/content-inventory.mjs';
import { makeBattle as makeUnitBattle, chessRec } from './helpers/battleHarness.js';
import { installEnemyFeatures } from '../server/sim/content/arkpedia-enemy-features.js';

const manifest = JSON.parse(await readFile(new URL('../data/arkpedia-library.json', import.meta.url)));
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const context = await loadContentContext();

const loadStage = async id => {
  const entry = manifest.stages.find(s => s.id === id);
  assert.equal(entry?.availability, 'available', `${id} must be available`);
  return loader.load(entry);
};

test('DM-MO-1 admits inert enemy_1073_dscout_2.revive.stop_duration without altering sentinel alarm behavior', async () => {
  const plan = await planStage(context, 'dm-mo-1', { waves: true });
  assert.deepEqual(plan.blockers, []);
  const stage = await loadStage('dm-mo-1');
  const sentinel = stage.enemies.enemy_1073_dscout_2;
  assert.equal(sentinel.talents.bb['revive.stop_duration'], 400);
  assert.equal(records.enemies.enemy_1073_dscout_2.levels[0].talents.bb['revive.stop_duration'], undefined);
  assert.equal(stage.enemies.enemy_1074_dbskar.talents.bb['revive.unmove_duration'], 450);
  assert.equal(stage.enemies.enemy_1075_dmgswd.talents.bb['revive.unmove_duration'], 350);
  assert.equal(stage.enemies.enemy_1075_dmgswd_2.talents.bb['revive.unmove_duration'], 0);

  // Runtime check using DM-MO-1's compiled sentinel & standby enemies: sentinel walks immediately (never sleeps 400s) and wakes standby on injury.
  const guard = chessRec({ id: 'dm-mo-1-guard', stats: { maxHp: 1e6, atk: 0, def: 0, res: 0 }, skill: null });
  const h = makeUnitBattle({
    content: 'none',
    autoFinish: false,
    timeLimit: 120,
    defs: { enemies: stage.enemies, chess: { [guard.chessId]: guard } },
    units: [{ chessId: guard.chessId, row: 9, col: 6 }],
    setup: installEnemyFeatures,
  });
  h.b.start();
  h.b.addBuff(h.b.allyUnits[0], { key: 'quiet', flags: { disarm: true, noMove: true, noBlock: true } });
  const sleeper = h.b.spawnEnemy('enemy_1074_dbskar', { pos: [9, 8] });
  const leader = h.b.spawnEnemy('enemy_1073_dscout_2', { pos: [9, 8] });
  const startX = leader.x;
  h.run(1);
  assert.ok(leader.x < startX, 'sentinel leader moves immediately rather than binding for 400s');
  assert.ok(!leader.s.flags.disarm);
  assert.equal(sleeper.s.flags.disarm, true);

  h.b.dealDamage(null, leader, { amount: 1000, type: 'true' });
  h.run(0.5);
  assert.ok(!sleeper.s.flags.disarm && !sleeper.s.flags.noMove);
  assert.ok(Math.abs(sleeper.s.atk - sleeper.base.atk * 1.5) < 1e-8);
  assert.deepEqual(h.b.errors, []);

  // Negative boundary checks on enemy_1073_dscout_2 injected / unreviewed blackboard keys.
  const base = records.enemies.enemy_1073_dscout_2.levels[0];
  assert.equal(applyStageEnemyBlackboard(base, { level: 0, blackboard: [{ key: 'revive.stop_duration', value: 0, valueStr: null }] }).talents.bb['revive.stop_duration'], 0);
  for (const bad of [
    [{ key: 'revive.stop_duration', value: -1, valueStr: null }],
    [{ key: 'revive.stop_duration', value: 0, valueStr: '400' }],
  ]) {
    assert.throws(() => applyStageEnemyBlackboard(base, { level: 0, blackboard: bad }), /Unsupported injected enemy parameter/);
  }
  for (const bad of [
    [{ key: 'revive.stop_duration', value: Infinity, valueStr: null }],
    [{ key: 'revive.unmove_duration', value: 400, valueStr: null }],
    [{ key: 'revive.hp_ratio', value: 0.5, valueStr: null }],
    [{ key: 'warn.hp_ratio', value: 0.5, valueStr: null }],
  ]) {
    assert.throws(() => applyStageEnemyBlackboard(base, { level: 0, blackboard: bad }), /Unsupported original enemy parameter/);
  }
});

test('ISW-SP Reality (ev-1) applies enemy_1104_lfkght_2 AtkDesWeaken timing and duration overrides in combat', async () => {
  const id = 'isw-sp_level_obt_roguelike_ro2_level_rogue2_ev-1';
  const plan = await planStage(context, id, { waves: true });
  assert.deepEqual(plan.blockers, []);
  const stage = await loadStage(id);
  const knight = stage.enemies.enemy_1104_lfkght_2;
  assert.equal(knight.stats.maxHp, 24000);
  assert.equal(knight.stats.atk, 700);
  assert.equal(knight.skills[0].initCooldown, 5);
  assert.equal(knight.skills[0].cooldown, 40);
  assert.equal(knight.skills[0].bb.duration, 40);
  assert.equal(knight.skills[0].bb.atk, -0.5);

  const dbKnight = records.enemies.enemy_1104_lfkght_2.levels[0];
  assert.equal(dbKnight.stats.maxHp, 13000);
  assert.equal(dbKnight.skills[0].initCooldown, 15);
  assert.equal(dbKnight.skills[0].cooldown, 15);
  assert.equal(dbKnight.skills[0].bb.duration, 25);

  // Also test the compiled stage starts cleanly with StandardBattle.
  const sb = new StandardBattle(
    { ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
    { operators: [defaultBuild(mvp.operators.char_123_fang)] },
    { seed: 1 },
  );
  sb.step();
  assert.deepEqual(sb.errors, []);

  // Runtime check of overridden initCooldown=5s, cooldown=40s, duration=40s.
  const targetRec = chessRec({ id: 'blade-override-a', stats: { maxHp: 1e7, atk: 400, def: 100, res: 20 }, skill: null });
  const h = makeUnitBattle({
    content: 'none',
    autoFinish: false,
    timeLimit: 120,
    defs: {
      chess: { [targetRec.chessId]: targetRec },
      enemies: { enemy_1104_lfkght_2: knight },
    },
    units: [{ chessId: targetRec.chessId, row: 9, col: 3 }],
    setup: installEnemyFeatures,
  });
  h.b.start();
  const [ally] = h.b.allyUnits;
  h.b.addBuff(ally, { key: 'test:hold', flags: { disarm: true, noBlock: true } });
  const spawned = h.b.spawnEnemy('enemy_1104_lfkght_2', { pos: [9, 9] });
  h.b.addBuff(spawned, { key: 'test:stationary', flags: { noMove: true } });
  const ability = spawned.mem.ab.list.find(x => x.cancel);
  assert.equal(ability.icd, 5);
  assert.equal(ability.cd, 40);

  // Before overridden initCooldown=5s + release=0.4s, no debuff.
  h.run(4.9);
  assert.equal(ally.findBuff('lfkght_s[weaken]'), null);

  // At t=5s cast begins; at t=5.4s release lands on ally for 40s.
  h.run(0.6);
  assert.ok(ally.findBuff('lfkght_s[weaken]'), 'debuff lands around t=5.4s (not DB 15.4s)');
  assert.equal(ally.s.atk, 200);

  // Past DB cooldown (15s) and DB duration (25s), still active right up to t=45.3s (5.4s + 40s - 0.1s).
  h.run(39.8);
  assert.ok(ally.findBuff('lfkght_s[weaken]'), '40s duration still active at t=45.3s');
  assert.equal(ability.cast, null, '40s cooldown does not recast while target is still debuffed');

  // At t=45.4s the first 40s debuff expires, allowing the second cast (cooldown already elapsed at t=45.0s) to begin.
  h.run(0.2);
  assert.equal(ally.findBuff('lfkght_s[weaken]'), null, 'first 40s debuff expires around t=45.4s');
  assert.equal(ally.s.atk, 400);
  assert.ok(ability.cast, 'second cast begins once debuff clears after 40s cooldown');

  // Second cast release (0.4s) reapplies the debuff.
  h.run(0.5);
  assert.ok(ally.findBuff('lfkght_s[weaken]'), 'second cast lands after release');
  assert.equal(ally.s.atk, 200);
  assert.deepEqual(h.b.errors, []);

  // Negative boundary checks for enemy_1104_lfkght_2 skill overrides.
  const validSkill = {
    prefabKey: 'AtkDesWeaken',
    priority: 0,
    cooldown: 40,
    initCooldown: 5,
    spCost: 0,
    blackboard: [
      { key: 'atk', value: -0.5, valueStr: null },
      { key: 'duration', value: 40, valueStr: null },
    ],
  };
  for (const patch of [
    { cooldown: 0 },
    { cooldown: -5 },
    { cooldown: Infinity },
    { initCooldown: -0.1 },
    { initCooldown: NaN },
    { priority: 1 },
    { spCost: 1 },
    { prefabKey: 'default_key' },
  ]) {
    assert.throws(
      () => applyStageEnemyBlackboard(dbKnight, { level: 0, blackboard: [], skills: [{ ...validSkill, ...patch }] }),
      /Unsupported original enemy skill/,
    );
  }
  for (const bb of [
    [{ key: 'atk', value: -0.5, valueStr: null }, { key: 'duration', value: 0, valueStr: null }],
    [{ key: 'atk', value: -0.5, valueStr: null }, { key: 'duration', value: -1, valueStr: null }],
    [{ key: 'atk', value: -0.25, valueStr: null }, { key: 'duration', value: 40, valueStr: null }],
  ]) {
    assert.throws(
      () => applyStageEnemyBlackboard(dbKnight, { level: 0, blackboard: [], skills: [{ ...validSkill, blackboard: bb }] }),
      /Unsupported original enemy parameter/,
    );
  }
});

test('parked Batch 9 targets remain blocked and rejected cleanly', async () => {
  const fa7 = await planStage(context, 'fa-7', { waves: true });
  assert.equal(fa7.status, 'blocked');
  assert.deepEqual(fa7.blockers, [{
    kind: 'enemy-parameters',
    id: 'enemy_1508_faust',
    message: 'Unsupported original enemy skill/SP override: enemy_1508_faust',
  }]);

  for (const id of ['level_crisis_v2_01-01', 'level_crisis_v2_01-03', 'level_crisis_v2_01-06', 'level_crisis_v2_03-03']) {
    assert.equal(stageModeOpen({ slug: id, stage_type: 'contingency_contract' }), false);
    const plan = await planStage(context, id, { waves: true });
    assert.equal(plan.status, 'blocked');
    assert.deepEqual(plan.blockers, [{ kind: 'mode', id: 'contingency_contract' }]);
  }
});
