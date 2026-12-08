// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import records from '../data/arkpedia-enemy-records.json' with { type: 'json' };
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { compileStageRules } from '../shared/arkpedia/stage-rules.js';
import { applyStageEnemyBlackboard, applyStageEnemyTalentMultipliers } from '../shared/arkpedia/stage-enemy-talents.js';
import { bigUglyThingParams } from '../shared/arkpedia/enemy-big-ugly-thing-features.js';
import { bigUglyThing } from '../server/sim/content/arkpedia-enemy-big-ugly-thing.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { installEnemyFeatures } from '../server/sim/content/arkpedia-enemy-features.js';
import { enemyEnergy, changeEnemyEnergy } from '../server/sim/content/arkpedia-enemy-energy.js';
import { StageScenery } from '../server/sim/content/arkpedia-stage-scenery.js';
import { loadContentContext, planStage } from '../tools/arkpedia/content-inventory.mjs';
import { loadStageRuleReceipt } from '../tools/arkpedia/stage-rule-storage.mjs';
import { readOriginalLevel } from '../tools/arkpedia/original-level.mjs';
import { compileStageReeds } from '../tools/arkpedia/stage-reeds.mjs';
import { makeBattle as makeUnitBattle, chessRec } from './helpers/battleHarness.js';

const manifest = JSON.parse(await readFile(new URL('../data/arkpedia-library.json', import.meta.url)));
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const context = await loadContentContext();

const loadStage = async id => {
  const entry = manifest.stages.find(s => s.id === id);
  assert.equal(entry?.availability, 'available', `${id} must be available`);
  return loader.load(entry);
};

test('reedless climb_tower maps admit Reeds tile-parameter runes as no-ops while rejecting reedless ignitions', async () => {
  const reedlessIds = ['lt-2_lt_10_02', 'lt-4_lt_13_04', 'lt-4_lt_14_04'];
  for (const id of reedlessIds) {
    const plan = await planStage(context, id, { waves: true });
    assert.deepEqual(plan.blockers, [], `${id} must have no blockers`);
    const stage = await loadStage(id);
    assert.equal(stage.reeds, undefined, `${id} has no compiled reeds terrain`);

    const sb = new StandardBattle(
      { ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
      { operators: [defaultBuild(mvp.operators.char_123_fang)] },
      { seed: 1 },
    );
    sb.step();
    assert.deepEqual(sb.errors, []);

    const source = JSON.parse(await readFile(join(context.source, 'stages', `${id}.json`), 'utf8'));
    const { receipt } = await loadStageRuleReceipt(context.root, id);
    const { level } = await readOriginalLevel(context.root, receipt);
    const compiledRules = compileStageRules(source, receipt);
    assert.equal(compileStageReeds(level, stage.geometry, compiledRules), null);

    // Negative/boundary checks: ignitions on reedless terrain, hidden reed tiles in original mapData, or invalid params still reject.
    assert.throws(
      () => compileStageReeds(level, stage.geometry, { ...compiledRules, reedIgnitions: [{ row: 0, col: 0, mode: 1 }] }),
      /Reeds rules have no matching terrain/,
    );
    const withReedTile = structuredClone(level);
    withReedTile.mapData.tiles[0].tileKey = 'tile_reed';
    assert.throws(
      () => compileStageReeds(withReedTile, stage.geometry, compiledRules),
      /Reeds tile export differs/,
    );
    assert.throws(
      () => compileStageReeds(level, stage.geometry, { reedTileParameters: { tile_road: compiledRules.reedTileParameters.tile_reed } }),
      /Unsupported Reeds tile selector/,
    );
    assert.throws(
      () => compileStageReeds(level, stage.geometry, { reedTileParameters: { tile_reed: { ...compiledRules.reedTileParameters.tile_reed, damage: -1 } } }),
      /Unsupported Reeds parameters/,
    );
  }
});

test('CV-EX-6 Challenge adds +3 to enemy_1352_eslime_2.Boom.add_count and grants +4 energy at runtime', async () => {
  const normalStage = await loadStage('cv-ex-6');
  const cmPlan = await planStage(context, 'cv-ex-6_challenge_mode', { waves: true });
  assert.deepEqual(cmPlan.blockers, []);
  const cmStage = await loadStage('cv-ex-6_challenge_mode');

  const id = 'enemy_1352_eslime_2', donorId = 'enemy_1353_esabr';
  const dbSlug = records.enemies[id].levels[0];
  assert.equal(dbSlug.talents.bb['Boom.add_count'], 1);
  assert.equal(normalStage.enemies[id].talents.bb['Boom.add_count'], 1);
  assert.equal(cmStage.enemies[id].talents.bb['Boom.add_count'], 4);

  const sb = new StandardBattle(
    { ...mvp, stage: cmStage, enemies: { ...mvp.enemies, ...cmStage.enemies } },
    { operators: [defaultBuild(mvp.operators.char_123_fang)] },
    { seed: 1 },
  );
  sb.step();
  assert.deepEqual(sb.errors, []);

  // Runtime proof: killing normal vs challenge enemy_1352_eslime_2 grants +1 vs +4 energy to an eligible recipient.
  const runSlugDeath = stage => {
    const h = makeUnitBattle({
      content: 'none',
      autoFinish: false,
      defs: { enemies: { [id]: stage.enemies[id], [donorId]: records.enemies[donorId].levels[0] } },
      units: [],
      setup: installEnemyFeatures,
    });
    h.b.start();
    const slug = h.b.spawnEnemy(id, { pos: [9, 6] });
    const donor = h.b.spawnEnemy(donorId, { pos: [9, 10] });
    h.b.addBuff(slug, { key: 'hold', flags: { noMove: true } });
    h.b.addBuff(donor, { key: 'hold', flags: { noMove: true } });
    changeEnemyEnergy(h.b, donor, 0);
    assert.equal(enemyEnergy(h.b, donor).count, 0);
    h.b.kill(slug);
    h.run(0.6);
    assert.deepEqual(h.b.errors, []);
    return enemyEnergy(h.b, donor).count;
  };
  assert.equal(runSlugDeath(normalStage), 1);
  assert.equal(runSlugDeath(cmStage), 4);

  // Negative/boundary checks on Boom.add_count.
  for (const delta of [-1, -2, 0.5, 1024, Infinity]) {
    assert.throws(
      () => applyStageEnemyTalentMultipliers(dbSlug, {}, { 'Boom.add_count': delta }),
      /Unsupported enemy talent addition/,
    );
  }
  assert.throws(
    () => applyStageEnemyTalentMultipliers(dbSlug, { 'Boom.add_count': 2 }),
    /Unsupported enemy talent multiplier/,
  );
  assert.throws(
    () => applyStageEnemyTalentMultipliers(dbSlug, { 'Boom.add_count': 2 }, { 'Boom.add_count': 3 }),
    /Unsupported enemy talent multiplier/,
  );
  assert.throws(
    () => applyStageEnemyTalentMultipliers(records.enemies.enemy_1294_duchns.levels[0], {}, { 'Boom.add_count': 3 }),
    /Unsupported enemy talent addition/,
  );
});

test('IC-EX-7 Challenge scales enemy_1264_durgrd_2.Rage.duration x1.5 (30s -> 45s) and changes combat duration', async () => {
  const normalStage = await loadStage('ic-ex-7');
  const cmPlan = await planStage(context, 'ic-ex-7_challenge_mode', { waves: true });
  assert.deepEqual(cmPlan.blockers, []);
  const cmStage = await loadStage('ic-ex-7_challenge_mode');

  const id = 'enemy_1264_durgrd_2';
  const dbRecord = records.enemies[id].levels[0];
  assert.equal(dbRecord.talents.bb['Rage.duration'], 30);
  assert.equal(normalStage.enemies[id].talents.bb['Rage.duration'], 30);
  assert.equal(cmStage.enemies[id].talents.bb['Rage.duration'], 45);
  assert.deepEqual(cmStage.rules.enemyExcluding, [{ exclude: ['enemy_1265_durcar'], values: { atk: 1.2, def: 1.2, maxHp: 1.2 } }]);
  assert.equal(cmStage.enemies[id].stats.maxHp, dbRecord.stats.maxHp * 1.2);

  const sb = new StandardBattle(
    { ...mvp, stage: cmStage, enemies: { ...mvp.enemies, ...cmStage.enemies } },
    { operators: [defaultBuild(mvp.operators.char_123_fang)] },
    { seed: 1 },
  );
  sb.step();
  assert.deepEqual(sb.errors, []);

  const spawnRage = stage => {
    const h = makeUnitBattle({
      content: 'none',
      autoFinish: false,
      timeLimit: 120,
      defs: { enemies: { [id]: stage.enemies[id] } },
      units: [],
      setup: installEnemyFeatures,
    });
    h.b.start();
    const e = h.b.spawnEnemy(id, { pos: [9, 6] });
    h.b.addBuff(e, { key: 'hold', flags: { disarm: true, noMove: true } });
    h.b.dealDamage(null, e, { amount: 1, type: 'true', sourceless: true });
    h.step();
    assert.ok(e.findBuff('ab:oneShotHpBuff'));
    assert.equal(e.s.aspd, 250);
    return { h, e };
  };
  const norm = spawnRage(normalStage);
  const cm = spawnRage(cmStage);

  norm.h.run(31);
  cm.h.run(31);
  assert.equal(norm.e.findBuff('ab:oneShotHpBuff'), null, 'normal 30s Rage expires before t=31s');
  assert.equal(norm.e.s.aspd, 100);
  assert.ok(cm.e.findBuff('ab:oneShotHpBuff'), 'challenge 45s Rage stays active past t=31s');
  assert.equal(cm.e.s.aspd, 250);

  cm.h.run(15);
  assert.equal(cm.e.findBuff('ab:oneShotHpBuff'), null, 'challenge 45s Rage expires by t=46s');
  assert.equal(cm.e.s.aspd, 100);
  assert.deepEqual(norm.h.b.errors, []);
  assert.deepEqual(cm.h.b.errors, []);

  // Negative/boundary checks on Rage.duration.
  for (const mul of [0, -1, Infinity, 200]) {
    assert.throws(
      () => applyStageEnemyTalentMultipliers(dbRecord, { 'Rage.duration': mul }),
      /Unsupported enemy talent multiplier/,
    );
  }
  assert.throws(
    () => applyStageEnemyTalentMultipliers(records.enemies.enemy_1274_stmram.levels[0], { 'Rage.duration': 1.5 }),
    /Unsupported enemy talent multiplier/,
  );
});

test('IC-S-1 Challenge scales enemy_1258_durman_2.Evade.duration x3 (30s -> 90s) with fstar hidden group and changes combat dodge', async () => {
  const normalStage = await loadStage('ic-s-1');
  const cmPlan = await planStage(context, 'ic-s-1_challenge_mode', { waves: true });
  assert.deepEqual(cmPlan.blockers, []);
  const cmStage = await loadStage('ic-s-1_challenge_mode');

  const id = 'enemy_1258_durman_2';
  const dbRecord = records.enemies[id].levels[0];
  assert.equal(dbRecord.talents.bb['Evade.duration'], 30);
  assert.equal(normalStage.enemies[id].talents.bb['Evade.duration'], 30);
  assert.equal(cmStage.enemies[id].talents.bb['Evade.duration'], 90);
  assert.deepEqual(cmStage.rules.hiddenGroups, { fstar: true });
  assert.ok(cmStage.geometry.hiddenGroupsMerged > 0);
  assert.equal(cmStage.rules.enemyExcluding.length, 2);

  const sb = new StandardBattle(
    { ...mvp, stage: cmStage, enemies: { ...mvp.enemies, ...cmStage.enemies } },
    { operators: [defaultBuild(mvp.operators.char_123_fang)] },
    { seed: 1 },
  );
  sb.step();
  assert.deepEqual(sb.errors, []);

  const spawnEvade = stage => {
    const h = makeUnitBattle({
      content: 'none',
      autoFinish: false,
      timeLimit: 180,
      defs: { enemies: { [id]: stage.enemies[id] } },
      units: [],
      setup: installEnemyFeatures,
    });
    h.b.start();
    const e = h.b.spawnEnemy(id, { pos: [9, 6] });
    h.b.addBuff(e, { key: 'hold', flags: { disarm: true, noMove: true } });
    h.step();
    assert.equal(e.s.dodgePhys, 1);
    const hp0 = e.hp;
    h.b.dealDamage(null, e, { amount: 1000, type: 'phys', isAttack: true });
    assert.equal(e.hp, hp0, '100% physical dodge cancels physical attack initially');
    return { h, e };
  };
  const norm = spawnEvade(normalStage);
  const cm = spawnEvade(cmStage);

  norm.h.run(31);
  cm.h.run(31);
  assert.equal(norm.e.s.dodgePhys, 0, 'normal 30s Evade expires before t=31s');
  const normHp = norm.e.hp;
  norm.h.b.dealDamage(null, norm.e, { amount: 1000, type: 'phys', isAttack: true });
  assert.ok(norm.e.hp < normHp, 'normal target takes physical damage after 30s');

  assert.equal(cm.e.s.dodgePhys, 1, 'challenge 90s Evade stays active past t=31s');
  const cmHp = cm.e.hp;
  cm.h.b.dealDamage(null, cm.e, { amount: 1000, type: 'phys', isAttack: true });
  assert.equal(cm.e.hp, cmHp, 'challenge target still dodges physical attack at t=31s');

  cm.h.run(60);
  assert.equal(cm.e.s.dodgePhys, 0, 'challenge 90s Evade expires by t=91s');
  cm.h.b.dealDamage(null, cm.e, { amount: 1000, type: 'phys', isAttack: true });
  assert.ok(cm.e.hp < cmHp, 'challenge target takes physical damage after 90s');
  assert.deepEqual(norm.h.b.errors, []);
  assert.deepEqual(cm.h.b.errors, []);

  // Negative/boundary checks on Evade.duration.
  for (const mul of [0, -1, Infinity, 200]) {
    assert.throws(
      () => applyStageEnemyTalentMultipliers(dbRecord, { 'Evade.duration': mul }),
      /Unsupported enemy talent multiplier/,
    );
  }
  assert.throws(
    () => applyStageEnemyTalentMultipliers(records.enemies.enemy_1159_swfmob.levels[0], { 'Evade.duration': 3 }),
    /Unsupported enemy talent multiplier/,
  );
});

test('VI-7 and VI-7 Challenge override enemy_1512_mcmstr.cuttree timing (25s/25s) while keeping bomb[reborning]', async () => {
  const id = 'enemy_1512_mcmstr';
  const dbRecord = records.enemies[id].levels[0];
  assert.equal(dbRecord.skills[0].cooldown, 30);
  assert.equal(dbRecord.skills[0].initCooldown, 30);

  for (const stageId of ['vi-7', 'vi-7_challenge_mode']) {
    const plan = await planStage(context, stageId, { waves: true });
    assert.deepEqual(plan.blockers, [], `${stageId} must have no blockers`);
    const stage = await loadStage(stageId);
    const mcmstr = stage.enemies[id];
    assert.deepEqual(mcmstr.skills.map(s => s.prefabKey), ['cuttree', 'bomb[reborning]']);
    assert.equal(mcmstr.skills[0].cooldown, 25);
    assert.equal(mcmstr.skills[0].initCooldown, 25);
    assert.equal(mcmstr.skills[0].bb.max_cnt, 1);

    const sb = new StandardBattle(
      { ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
      { operators: [defaultBuild(mvp.operators.char_123_fang)] },
      { seed: 1 },
    );
    sb.step();
    assert.deepEqual(sb.errors, []);
  }

  // Runtime proof: VI-7 Big Ugly Thing cuts at t=25s and again at t=50s, vs DB 30s/30s, and still self-destructs + revives.
  const vi7 = await loadStage('vi-7');
  const spawnCut = record => {
    const h = makeUnitBattle({
      content: 'generic',
      autoFinish: false,
      timeLimit: 120,
      defs: { enemies: { [id]: record } },
      units: [],
      setup: installEnemyFeatures,
    });
    const scenery = h.b.stageScenery = new StageScenery(h.b, []);
    for (const [r, c] of [[9, 6], [10, 5]]) {
      scenery.stumps.set(`${r},${c}`, { row: r, col: c });
      h.b.grid.setTile(r, c, { ...h.b.grid.tile(r, c), build: 'MELEE', pass: 'ALL' });
    }
    h.b.start();
    const e = h.b.spawnEnemy(id, { pos: [9, 5], route: 0 });
    h.b.addBuff(e, { key: 'hold', persist: true, flags: { noMove: true, disarm: true } });
    const ab = e.mem.ab.list.find(a => 'cutLeft' in a);
    return { h, e, ab, scenery };
  };

  const baseRun = spawnCut(dbRecord);
  const vi7Run = spawnCut(vi7.enemies[id]);

  baseRun.h.run(25.2);
  vi7Run.h.run(25.2);
  assert.equal(baseRun.ab.cast, null, 'DB 30s initCooldown has not started cutting at t=25.2s');
  assert.ok(vi7Run.ab.cast, 'VI-7 25s initCooldown starts cutting at t=25s');

  vi7Run.h.run(2.5);
  assert.equal(vi7Run.scenery.brokenStumps.size, 1, 'first stump felled after Skill clip');

  // Cast started at t=25.0s with cooldown 25.0s -> second cast starts at t=50.0s (before DB 60s).
  vi7Run.h.run(23.0);
  assert.ok(vi7Run.ab.cast, 'VI-7 25s cooldown starts second cut by t=50.7s');
  vi7Run.h.run(2.5);
  assert.equal(vi7Run.scenery.brokenStumps.size, 2, 'second stump felled');

  // First KO still triggers bomb[reborning] + High Priest form.
  vi7Run.h.b.kill(vi7Run.e);
  assert.equal(vi7Run.e.alive, true, 'first KO revives into High Priest');
  vi7Run.h.run(10.2);
  assert.ok(vi7Run.e.s.flags.unblockable);
  assert.deepEqual(baseRun.h.b.errors, []);
  assert.deepEqual(vi7Run.h.b.errors, []);

  // Negative/boundary checks on enemy_1512_mcmstr.cuttree override & runtime validation.
  const validCut = {
    prefabKey: 'cuttree',
    priority: 0,
    cooldown: 25,
    initCooldown: 25,
    spCost: 0,
    blackboard: [{ key: 'max_cnt', value: 1, valueStr: null }],
  };
  for (const patch of [
    { cooldown: 0 },
    { cooldown: -5 },
    { cooldown: Infinity },
    { initCooldown: -0.1 },
    { initCooldown: NaN },
    { priority: 1 },
    { spCost: 1 },
    { prefabKey: 'cut_tree' },
    { prefabKey: 'default_key' },
  ]) {
    assert.throws(
      () => applyStageEnemyBlackboard(dbRecord, { level: 0, blackboard: [], skills: [{ ...validCut, ...patch }] }),
      /Unsupported original enemy skill/,
    );
  }
  for (const skills of [
    [],
    [{ prefabKey: 'bomb[reborning]', priority: 0, cooldown: 9999, initCooldown: 9999, spCost: 0, blackboard: [{ key: 'stun', value: 16, valueStr: null }, { key: 'atk_scale', value: 1.5, valueStr: null }] }],
    [{ prefabKey: 'bomb[reborning]', priority: 0, cooldown: 9999, initCooldown: 9999, spCost: 0, blackboard: [{ key: 'stun', value: 16, valueStr: null }, { key: 'atk_scale', value: 1.5, valueStr: null }] }, validCut],
  ]) {
    assert.throws(
      () => applyStageEnemyBlackboard(dbRecord, { level: 0, blackboard: [], skills }),
      /Unsupported original enemy skill/,
    );
  }
  for (const bb of [
    [{ key: 'max_cnt', value: 2, valueStr: null }],
    [{ key: 'max_cnt', value: 0, valueStr: null }],
    [{ key: 'max_cnt', value: 1, valueStr: '1' }],
    [{ key: 'unexpected', value: 1, valueStr: null }],
  ]) {
    assert.throws(
      () => applyStageEnemyBlackboard(dbRecord, { level: 0, blackboard: [], skills: [{ ...validCut, blackboard: bb }] }),
      /Unsupported original enemy parameter/,
    );
  }
  const badParams = bigUglyThingParams(dbRecord);
  badParams.cut.maxCount = 2;
  assert.throws(() => bigUglyThing(badParams), /Invalid 'The Big Ugly Thing'/);
});
