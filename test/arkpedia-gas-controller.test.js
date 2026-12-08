// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import native from '../data/arkpedia-device-native-source.json' with { type: 'json' };
import tables from '../data/arkpedia-device-source.json' with { type: 'json' };
import { gasControllerNativeReviewed, gasControllerDefinition, gasControllerDamage } from '../shared/arkpedia/stage-gas-controller.js';
import { compileGasControllerInstance } from '../tools/arkpedia/stage-device-instances.mjs';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { canTargetAlly } from '../server/sim/targeting.js';
import { installStageDanger } from '../server/sim/content/arkpedia-stage-danger.js';
import { compileStageDanger } from '../shared/arkpedia/stage-danger.js';

const manifest = JSON.parse(await readFile(new URL('../data/arkpedia-library.json', import.meta.url)));
const inventory = JSON.parse(await readFile(new URL('../data/arkpedia-content-inventory.json', import.meta.url)));
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const load = id => {
  const entry = manifest.stages.find(s => s.id === id);
  assert.equal(entry?.availability, 'available', id);
  return loader.load(entry);
};
const clone = v => JSON.parse(JSON.stringify(v));
const battle = (stage, ops = ['char_151_myrtle']) => new StandardBattle(
  { ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
  { operators: ops.map(id => defaultBuild(mvp.operators[id])) },
  { seed: 1 },
);
const advance = (b, seconds) => {
  const steps = Math.round(seconds / b.dt);
  for (let i = 0; i < steps; i++) b.step();
};

test('Gas Controller native review and definition accept pinned source and reject mutations', () => {
  assert.equal(gasControllerNativeReviewed(), true);
  const def = gasControllerDefinition({
    level: 1, skillLevel: 1, skillIndex: 0, direction: 'UP', interval: 0.5, levelAdd: 1, damage: 7,
  });
  assert.deepEqual([def.kind, def.name, def.hp, def.atk, def.def, def.res, def.block, def.taunt, def.interval, def.levelAdd, def.damage],
    ['gas-controller', 'Gas Controller', 100, 0, 0, 0, 0, 0, 0.5, 1, 7]);
  assert.equal(gasControllerDefinition({
    level: 30, skillLevel: 1, skillIndex: 0, direction: 'RIGHT', interval: 0.5, levelAdd: 1, damage: 10,
  }).damage, 10);

  for (const bad of [
    { level: 0, skillLevel: 1, skillIndex: 0, direction: 'UP', interval: 0.5, levelAdd: 1, damage: 7 },
    { level: 1, skillLevel: 2, skillIndex: 0, direction: 'UP', interval: 0.5, levelAdd: 1, damage: 7 },
    { level: 1, skillLevel: 1, skillIndex: 1, direction: 'UP', interval: 0.5, levelAdd: 1, damage: 7 },
    { level: 1, skillLevel: 1, skillIndex: 0, direction: 'NONE', interval: 0.5, levelAdd: 1, damage: 7 },
    { level: 1, skillLevel: 1, skillIndex: 0, direction: 'UP', interval: 0, levelAdd: 1, damage: 7 },
    { level: 1, skillLevel: 1, skillIndex: 0, direction: 'UP', interval: 0.5, levelAdd: -1, damage: 7 },
    { level: 1, skillLevel: 1, skillIndex: 0, direction: 'UP', interval: 0.5, levelAdd: 1, damage: 0 },
  ]) {
    assert.throws(() => gasControllerDefinition(bad));
  }

  for (const mutate of [
    n => { n.prefabs.trap_115_gasctrl.components.find(c => '_modes' in c.data).data._category = 1; },
    n => { n.prefabs.trap_115_gasctrl.components.find(c => '_modes' in c.data).data._occupiedRemainingCharacterCnt = 1; },
    n => { n.prefabs.trap_115_gasctrl.components.find(c => c.object === 'Passive').data._buffs[0].attributes.abnormalFlags = []; },
    n => { n.prefabs.sktok_gasctrl.components.find(c => '_targetOptions' in c.data).data._targetOptions.targetMotion = 1; },
    n => { n.prefabs.sktok_gasctrl.components.find(c => '_targetOptions' in c.data).data._targetOptions.ignoreTargetFree = 1; },
    n => { n.prefabs.sktok_gasctrl.components.find(c => '_selfOption' in c.data).data._buffs[0].triggerInterval = 0.5; },
    n => { n.templates.legion_gas_periodic_damage.eventToActions.ON_BUFF_TRIGGER[5]._damageType = 'MAGICAL'; },
    n => { n.templates.legion_gas_periodic_damage.eventToActions.ON_BUFF_TRIGGER[5]._ignoreForSp = false; },
    n => { n.templates.legion_gas_periodic_damage.eventToActions.ON_BUFF_TRIGGER[5]._isEnvDamage = false; },
    n => { n.templates.legion_gas_periodic_damage.eventToActions.ON_BUFF_TRIGGER[4]._finalAbs = false; },
    n => { n.statusDefinitions.INVINCIBLE = 9; },
  ]) {
    const n = clone(native);
    mutate(n);
    assert.equal(gasControllerNativeReviewed(n, tables), false);
  }

  for (const mutate of [
    t => { t.devices.trap_115_gasctrl.phases[0].attributesKeyFrames[1].data.maxHp = 200; },
    t => { t.skills.sktok_gasctrl.levels[0].blackboard[2].value = 7; },
    t => { t.skills.sktok_gasctrl.levels[0].skillType = 'PASSIVE'; },
  ]) {
    const t = clone(tables);
    mutate(t);
    assert.equal(gasControllerNativeReviewed(native, t), false);
  }
});

test('Gas Controller damage formula and overrideSkillBlackboard compiler handle valid and rejected inputs', () => {
  assert.equal(gasControllerDamage({ dangerLevel: 0, bossAdd: 0, levelAdd: 1, damage: 7 }), 7);
  assert.equal(gasControllerDamage({ dangerLevel: 1, bossAdd: 0, levelAdd: 1, damage: 7 }), 14);
  assert.equal(gasControllerDamage({ dangerLevel: 2, bossAdd: 0, levelAdd: 1, damage: 7 }), 21);
  assert.equal(gasControllerDamage({ dangerLevel: 4, bossAdd: 0, levelAdd: 1, damage: 7 }), 35);
  assert.equal(gasControllerDamage({ dangerLevel: 2, bossAdd: 2, levelAdd: 1, damage: 7 }), 35);

  const baseLevel = { globalBuffs: [{ prefabKey: 'legion_mode_enemy_boost', blackboard: [] }], waves: [] };
  const basePredefined = {
    position: { row: 0, col: 0 }, direction: 'UP', hidden: false, alias: 'trap_115_gasctrl#1',
    inst: { characterKey: 'trap_115_gasctrl', level: 1, phase: 'PHASE_0', favorPoint: 0, potentialRank: 0 },
    skillIndex: 0, mainSkillLvl: 1,
    overrideSkillBlackboard: [
      { key: 'interval', value: 0.5, valueStr: null },
      { key: 'level_add', value: 1, valueStr: null },
      { key: 'damage', value: 7, valueStr: null },
    ],
  };

  assert.deepEqual(compileGasControllerInstance(basePredefined, baseLevel), {
    level: 1, skillLevel: 1, skillIndex: 0, direction: 'UP', interval: 0.5, levelAdd: 1, damage: 7,
  });

  // DB defaults when overrideSkillBlackboard is omitted
  const noOverride = clone(basePredefined);
  delete noOverride.overrideSkillBlackboard;
  assert.equal(compileGasControllerInstance(noOverride, baseLevel).damage, 10);

  // lt-3_lt_08_03 reviewed typo "intervel": 0.5 matching DB default 0.5
  const lt3 = clone(basePredefined);
  lt3.overrideSkillBlackboard[0].key = 'intervel';
  assert.deepEqual(compileGasControllerInstance(lt3, baseLevel), {
    level: 1, skillLevel: 1, skillIndex: 0, direction: 'UP', interval: 0.5, levelAdd: 1, damage: 7,
  });

  // Negative cases
  const badTypoVal = clone(lt3);
  badTypoVal.overrideSkillBlackboard[0].value = 0.25;
  assert.throws(() => compileGasControllerInstance(badTypoVal, baseLevel), /intervel/);

  const conflictTypo = clone(lt3);
  conflictTypo.overrideSkillBlackboard.push({ key: 'interval', value: 0.5, valueStr: null });
  assert.throws(() => compileGasControllerInstance(conflictTypo, baseLevel), /intervel/);

  const unknownKey = clone(basePredefined);
  unknownKey.overrideSkillBlackboard.push({ key: 'extra', value: 1, valueStr: null });
  assert.throws(() => compileGasControllerInstance(unknownKey, baseLevel), /Unsupported Gas Controller blackboard/);

  const hiddenCtrl = clone(basePredefined);
  hiddenCtrl.hidden = true;
  assert.throws(() => compileGasControllerInstance(hiddenCtrl, baseLevel));

  const badSkillIndex = clone(basePredefined);
  badSkillIndex.skillIndex = 1;
  assert.throws(() => compileGasControllerInstance(badSkillIndex, baseLevel));

  assert.throws(() => compileGasControllerInstance(basePredefined, {
    ...baseLevel, enemyDbRefs: [{ id: 'enemy_6014_crzgas', buff: 'legion_gas_boss_level' }],
  }), /boss level/);

  assert.throws(() => compileGasControllerInstance(basePredefined, { globalBuffs: [], waves: [] }), /legion_mode_enemy_boost/);
});

test('StageGasControllers applies 0.5s periodic True env damage, scales with StageDanger, and filters targets', async () => {
  const stage = clone(await load('lt-1_lt_08_01'));
  stage.waves = [];
  stage.geometry.waves = [];
  stage.waveProgram = null;
  stage.environment = [compileStageDanger([{ key: 'init_stack_cnt', value: 0, valueStr: null }])];
  stage.battle = { ...stage.battle, initial_dp: 99, max_dp: 99 };

  const b = battle(stage, ['char_151_myrtle', 'char_120_hibisc']);
  b.setViewport('fullscreen-workspace');
  b.autoFinish = false;
  b.life = 1e6;

  const ctrls = b.allyUnits.filter(u => u.def?.id === 'trap_115_gasctrl');
  assert.equal(ctrls.length, 1);
  const ctrl = ctrls[0];
  assert.equal(ctrl.deploymentSlotCost, 0);
  assert.equal(b.deployedSlots(), 0);
  assert.equal(ctrl.s.flags.invulnerable, true);
  assert.equal(canTargetAlly(null, ctrl), false);

  // Put melee & ranged deployable tiles and deploy an operator + a summon + an untargetable ally + an isolated ally
  b.grid.setTile(2, 2, { ...b.grid.tile(2, 2), pass: 'ALL', build: 'ALL' });
  b.grid.setTile(2, 3, { ...b.grid.tile(2, 3), pass: 'ALL', build: 'ALL' });
  b.grid.setTile(2, 4, { ...b.grid.tile(2, 4), pass: 'ALL', build: 'ALL' });
  b.grid.setTile(2, 5, { ...b.grid.tile(2, 5), pass: 'ALL', build: 'ALL' });

  const op = b.deployOperator('char_151_myrtle', 2, 2, 'RIGHT');
  const flyer = b.deployOperator('char_120_hibisc', 2, 3, 'RIGHT');
  flyer.motion = 'FLY';
  b.addBuff(flyer, { key: 'test:liftoff', persist: true, flags: { liftoff: true } });
  assert.equal(flyer.isFlying, true);
  assert.equal(flyer.s.flags.liftoff, true);

  const token = b.spawnToken(op, 'test_token', 2, 4, {
    def: { name: 'Test Summon', stats: { maxHp: 1000, hp: 1000, atk: 0, def: 0, res: 0, blockCnt: 1 } },
    kit: { skill: null, trait: { noAttack: true } },
  });
  assert.ok(token);
  const device = b.spawnDevice('test_roadblock', 2, 5, { hp: 1000, obstacle: false });
  b.grid.setTile(2, 6, { ...b.grid.tile(2, 6), pass: 'ALL', build: 'NONE' });
  const enemy = b.spawnEnemy('test-enemy', {
    pos: [2, 6],
    route: { motion: 'walk', start: { row: 2, col: 6 }, end: { row: 2, col: 6 }, checkpoints: [], waits: [] },
    def: { key: 'test-enemy', name: 'Test Enemy', applyWay: 'MELEE', dmgType: 'phys',
      stats: { maxHp: 5000, hp: 5000, atk: 0, def: 0, res: 0, moveSpeed: 0, bat: 1, blockCnt: 1, lpr: 1 } },
  });
  assert.ok(enemy);

  const hits = new Map();
  b.on('damaged', c => {
    if (!hits.has(c.target)) hits.set(c.target, []);
    hits.get(c.target).push({ amount: c.amount, type: c.type, isEnvironment: c.dmg?.isEnvironment, noSp: c.dmg?.noSp, sourceless: c.dmg?.sourceless, t: b.time });
  });

  // 0.45 s: waitFirstTriggerInterval = 1 means no hit before 0.5 s
  advance(b, 0.45);
  assert.equal(hits.get(op)?.length ?? 0, 0);

  // 0.50 s: first tick of 7 True env damage (Danger Level 0 -> (0 + 1) * 7 = 7)
  advance(b, 0.05);
  assert.equal(hits.get(op)?.length, 1);
  assert.deepEqual({ ...hits.get(op)[0], t: undefined }, {
    amount: 7, type: 'true', isEnvironment: true, noSp: true, sourceless: true, t: undefined,
  });
  assert.equal(hits.get(flyer)?.[0]?.amount, 7, 'targets flying/liftoff allies (targetMotion: 3)');
  assert.equal(hits.get(token)?.[0]?.amount, 7, 'targets allied summon tokens (targetCategory: 1)');
  assert.equal(hits.get(device)?.length ?? 0, 0, 'skips non-character devices');
  assert.equal(device.findBuff('legion_poison[g]'), null, 'non-character device has no gas aura buff');
  assert.equal(hits.get(enemy)?.length ?? 0, 0, 'skips enemies (targetSide: 1)');
  assert.equal(hits.get(ctrl)?.length ?? 0, 0, 'skips self');
  assert.equal(b.dealDamage(enemy, ctrl, { amount: 500, type: 'true', ignoreSelect: true }), 0, 'invulnerable Gas Controller takes 0 damage');
  assert.equal(ctrl.hp, ctrl.s.maxHp);

  // Untargetable & isolated exclusions
  b.addBuff(flyer, { key: 'test:untargetable', flags: { untargetable: true }, duration: 1.0 });
  b.addBuff(token, { key: 'test:isolated', flags: { isolated: true }, duration: 1.0 });
  advance(b, 0.5);
  assert.equal(hits.get(op)?.length, 2);
  assert.equal(hits.get(flyer)?.length, 1, 'skips untargetable ally');
  assert.equal(hits.get(token)?.length, 1, 'skips isolated ally');

  // Recover from untargetable/isolated and verify resumed ticks + Danger Level scaling at 50 s
  advance(b, 1.0);
  assert.ok((hits.get(flyer)?.length ?? 0) >= 2, 'resumes hitting after untargetable ends');
  assert.ok((hits.get(token)?.length ?? 0) >= 2, 'resumes hitting after isolated ends');

  // Keep Myrtle healed so she stays alive across 50 s
  b.addBuff(op, { key: 'test:regen', persist: true, mods: { hpRegen: 200 } });
  advance(b, 48.0); // total 50.0 s -> stageDanger rises to 1
  assert.equal(b.stageDanger.level, 1);
  const beforeCount = hits.get(op).length;
  advance(b, 0.5);
  assert.equal(hits.get(op).length, beforeCount + 1);
  assert.equal(hits.get(op).at(-1).amount, 14, 'Danger Level 1 deals (1 + 1) * 7 = 14 damage');
  assert.deepEqual(b.errors, []);
});

test('All five lt-1..lt-5 stages load cleanly and lt-6 / _ex stages keep their remaining blockers', async () => {
  const expected = [
    ['lt-1_lt_08_01', 0, 7],
    ['lt-2_lt_08_02', 1, 14],
    ['lt-3_lt_08_03', 2, 21],
    ['lt-4_lt_08_04', 3, 28],
    ['lt-5_lt_08_05', 4, 35],
  ];
  for (const [id, initDanger, firstDmg] of expected) {
    const stage = clone(await load(id));
    stage.waves = [];
    stage.battle = { ...stage.battle, initial_dp: 99, max_dp: 99 };
    const b = battle(stage, ['char_151_myrtle']);
    b.setViewport('fullscreen-workspace');
    b.autoFinish = false;
    b.life = 1e6;
    assert.equal(b.stageDanger?.level, initDanger, id);
    const ctrls = b.allyUnits.filter(u => u.def?.id === 'trap_115_gasctrl');
    assert.equal(ctrls.length, 1, id);
    assert.equal(ctrls[0].s.flags.invulnerable, true, id);

    // Find a deployable melee tile and deploy Myrtle
    let pos = null;
    for (let r = 0; r < b.grid.rows && !pos; r++) {
      for (let c = 0; c < b.grid.cols && !pos; c++) {
        if (['MELEE', 'ALL'].includes(b.grid.tile(r, c)?.build) && !b.allyUnits.some(u => u.tileR === r && u.tileC === c)) {
          pos = [r, c];
        }
      }
    }
    assert.ok(pos, `${id} has deployable tile`);
    const op = b.deployOperator('char_151_myrtle', pos[0], pos[1], 'RIGHT');
    const hits = [];
    b.on('damaged', c => { if (c.target === op && c.dmg?.isEnvironment) hits.push(c.amount); });
    advance(b, 0.5);
    assert.deepEqual(hits, [firstDmg], `${id} first tick damage`);
    assert.deepEqual(b.errors, []);
  }

  for (const ex of ['lt-1_lt_08_01_ex', 'lt-2_lt_08_02_ex', 'lt-3_lt_08_03_ex', 'lt-4_lt_08_04_ex', 'lt-5_lt_08_05_ex']) {
    const row = inventory.stages.find(s => s.id === ex);
    assert.equal(row?.status, 'blocked', ex);
    assert.ok(!row.blockers.some(b => b.kind === 'device' && b.id === 'Gas Controller'), ex);
  }
  const lt6 = inventory.stages.find(s => s.id === 'lt-6_lt_08_06');
  assert.equal(lt6?.status, 'blocked');
  assert.ok(lt6.blockers.some(b => b.id === 'trap_114_smkbmb'));
  assert.ok(lt6.blockers.some(b => b.id === 'enemy_6014_crzgas'));
});
