// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import native from '../data/arkpedia-device-native-source.json' with { type: 'json' };
import tables from '../data/arkpedia-device-source.json' with { type: 'json' };
import { sceneryNativeReviewed, sceneryDefinition } from '../shared/arkpedia/stage-scenery.js';
import { burdenbeastNativeReviewed, burdenbeastDefinition } from '../shared/arkpedia/stage-burdenbeast.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { canTargetAlly } from '../server/sim/targeting.js';

const manifest = JSON.parse(await readFile(new URL('../data/arkpedia-library.json', import.meta.url)));
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const load = id => {
  const entry = manifest.stages.find(s => s.id === id);
  assert.equal(entry?.availability, 'available', id);
  return loader.load(entry);
};
const clone = v => JSON.parse(JSON.stringify(v));
const battle = (stage, ops = ['char_151_myrtle', 'char_120_hibisc']) => new StandardBattle(
  { ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
  { operators: ops.map(id => defaultBuild(mvp.operators[id])) },
  { seed: 1 },
);
const advance = (b, seconds) => {
  const steps = Math.round(seconds / b.dt);
  for (let i = 0; i < steps; i++) b.step();
};

test('Rubble native review and definition accept pinned source and refuse mutations', () => {
  assert.equal(sceneryNativeReviewed('trap_027_stone'), true);
  const d = sceneryDefinition('trap_027_stone', { level: 1, skillLevel: 1 });
  assert.deepEqual([d.name, d.hp, d.def, d.res, d.block, d.cost, d.cooldown, d.refundRatio],
    ['Rubble', 8000, 0, 0, 3, 5, 5, 0.5]);
  assert.deepEqual(d.immune, ['stun']);
  assert.equal(d.blockRadiusSquare, Math.fround(0.2));
  assert.throws(() => sceneryDefinition('trap_027_stone', { level: 1, skillLevel: 2 }));

  const n1 = clone(native);
  n1.prefabs.trap_027_stone.components.find(c => c.data._buffs?.[0]?.buffKey === 'stun_immune').data._buffs[0].attributes.abnormalImmunes = [];
  assert.equal(sceneryNativeReviewed('trap_027_stone', n1, tables), false);

  const n2 = clone(native);
  n2.prefabs.trap_027_stone.components.find(c => '_tileOptions' in c.data).data._tileOptions.overrideObstacleLikeMoveCost = 0;
  assert.equal(sceneryNativeReviewed('trap_027_stone', n2, tables), false);

  const t1 = clone(tables);
  t1.devices.trap_027_stone.phases[0].attributesKeyFrames[1].data.maxHp = 9000;
  assert.equal(sceneryNativeReviewed('trap_027_stone', native, t1), false);

  const t2 = clone(tables);
  t2.skills.sktok_stone.levels[0].skillType = 'AUTO';
  assert.equal(sceneryNativeReviewed('trap_027_stone', native, t2), false);
});

test('Rubble compiled stages enforce stun immunity, route blocking, enemy destruction, and retreat', async () => {
  for (const [id, expectedHp] of [
    ['kr-1', 4000],
    ['kr-1_challenge_mode', 4000],
    ['isw-du_level_obt_roguelike_ro2_level_rogue2_t-2', 16000],
    ['lt-7_lt_01_07', 8000],
  ]) {
    const stage = await load(id);
    const b = battle(stage);
    const rubbles = b.allyUnits.filter(u => u.def?.id === 'trap_027_stone');
    assert.ok(rubbles.length >= 1, id);
    const r = rubbles[0];
    assert.equal(r.s.maxHp, expectedHp, id);
    assert.equal(r.s.blockCnt, 3);
    assert.equal(r.deploymentSlotCost, 0);
    assert.equal(b.grid.isCrate(r.tileR, r.tileC), true);
    assert.equal(b.grid.isObstacle(r.tileR, r.tileC), true);
    assert.equal(canTargetAlly(null, r), false);
    assert.equal(r.def.immune.has('stun'), true);
    assert.equal(b.applyStatus(r, 'stun', { duration: 2 }), false);
    assert.equal(Boolean(r.s.flags.stun), false);
  }

  // Enemy walking across a sealed path gets blocked by Rubble and destroys it; retreat clears obstacle + refunds DP.
  const kr = clone(await load('kr-1'));
  kr.waves = [];
  const b = battle(kr);
  b.autoFinish = false; b.life = 1e6;
  const r = b.allyUnits.find(u => u.def?.id === 'trap_027_stone');
  assert.ok(r);
  b.getPlayer('arkpedia').dp = 10;
  b.retreatStageToken(r.mem.stageSupplyId);
  assert.equal(b.getPlayer('arkpedia').dp, 12);
  assert.equal(b.grid.isObstacle(r.tileR, r.tileC), false);

  // Separate battle where enemy is forced into Rubble and destroys it.
  const kr2 = clone(await load('kr-1'));
  kr2.waves = [];
  const b2 = battle(kr2);
  b2.autoFinish = false; b2.life = 1e6;
  const r2 = b2.allyUnits.find(u => u.def?.id === 'trap_027_stone');
  for (let row = 0; row < b2.grid.rows; row++) {
    for (let col = 0; col < b2.grid.cols; col++) {
      if (row !== r2.tileR && col === r2.tileC) b2.grid.setTile(row, col, { ...b2.grid.tile(row, col), pass: 'NONE', build: 'NONE' });
    }
  }
  b2.grid.setTile(r2.tileR, r2.tileC + 1, { ...b2.grid.tile(r2.tileR, r2.tileC + 1), pass: 'ALL', build: 'NONE' });
  b2.grid.setTile(r2.tileR, r2.tileC - 1, { ...b2.grid.tile(r2.tileR, r2.tileC - 1), pass: 'ALL', build: 'NONE' });
  const slug = b2.spawnEnemy('test-breaker', {
    pos: [r2.tileR, r2.tileC + 1],
    route: { motion: 'walk', start: { row: r2.tileR, col: r2.tileC + 1 }, end: { row: r2.tileR, col: r2.tileC - 1 }, checkpoints: [], waits: [] },
    def: { key: 'test-breaker', name: 'Breaker', applyWay: 'MELEE', dmgType: 'phys',
      stats: { maxHp: 5000, hp: 5000, atk: 2500, def: 0, res: 0, moveSpeed: 1, bat: 1, blockCnt: 1, lpr: 1 } },
  });
  let blocked = false;
  for (let i = 0; i < 300; i++) {
    b2.step();
    if (slug.blockedBy === r2) blocked = true;
    if (!r2.alive) break;
  }
  assert.equal(blocked, true, 'enemy is blocked by Rubble');
  assert.equal(r2.alive, false, 'enemy destroys Rubble');
  assert.equal(b2.grid.isObstacle(r2.tileR, r2.tileC), false, 'destroyed Rubble clears tile obstacle');
  assert.deepEqual(b2.errors, []);
});

test('Burdenbeast Traveler native review and definition accept pinned source and refuse mutations', () => {
  assert.equal(burdenbeastNativeReviewed(), true);
  const d = burdenbeastDefinition({ level: 1, skillLevel: 1, direction: 'LEFT' });
  assert.deepEqual([d.hp, d.atk, d.def, d.res, d.block, d.bat, d.aspd, d.taunt, d.interval, d.cost, d.direction],
    [10000, 500, 500, 0, 2, 2, 100, 0, 5, 2, 'LEFT']);
  assert.equal(burdenbeastDefinition({ level: 30, skillLevel: 1, direction: 'UP' }).atk, 500);
  assert.throws(() => burdenbeastDefinition({ level: 30, skillLevel: 2, direction: 'UP' }));

  const n1 = clone(native);
  n1.prefabs.trap_764_skzshp.components.find(c => '_targetMotion' in c.data).data._targetMotion = 3;
  assert.equal(burdenbeastNativeReviewed(n1, tables), false);

  const n2 = clone(native);
  n2.prefabs.trap_764_skzshp.components.find(c => c.data._buffs?.some(b => b.buffKey === 'skzshp_passive')).data._buffs[0].attributes.abnormalFlags = [];
  assert.equal(burdenbeastNativeReviewed(n2, tables), false);

  const n3 = clone(native);
  n3.prefabs.trap_764_skzshp.components.find(c => c.object === '1' && '_buffs' in c.data).data._buffs[0].isStunnable = 1;
  assert.equal(burdenbeastNativeReviewed(n3, tables), false);

  const n4 = clone(native);
  n4.templates['skzshp_t[cost_recover]'].eventToActions.ON_BUFF_TRIGGER[0]._blackboardKey = 'sp';
  assert.equal(burdenbeastNativeReviewed(n4, tables), false);

  const t1 = clone(tables);
  t1.devices.trap_764_skzshp.talents[0].candidates[0].blackboard[1].value = 3;
  assert.equal(burdenbeastNativeReviewed(native, t1), false);
});

test('Burdenbeast Traveler blocks, attacks ground targets, is unhealable, and grants DP on exact 5 s schedule', async () => {
  for (const id of [
    'isw-no_level_obt_roguelike_ro4_level_rogue4_1-2',
    'isw-no_level_obt_roguelike_ro4_level_rogue4_1-4',
    'isw-sp_level_obt_roguelike_ro4_level_rogue4_t-3',
  ]) {
    await load(id);
  }

  const stage = clone(await load('isw-no_level_obt_roguelike_ro4_level_rogue4_1-2'));
  stage.waves = [];
  stage.battle = { ...stage.battle, initial_dp: 10, max_dp: 99, dp_per_second: 0, dp_recovery_interval_seconds: 1 };
  stage.devices = [{
    key: 'trap_764_skzshp', name: 'Burdenbeast Traveler', row: 2, col: 4, hidden: false,
    instance: { level: 1, skillLevel: 1, direction: 'LEFT' },
  }];
  const b = battle(stage);
  b.setViewport('fullscreen-workspace');
  b.autoFinish = false; b.life = 1e6;
  const beasts = b.allyUnits.filter(u => u.def?.id === 'trap_764_skzshp');
  assert.equal(beasts.length, 1);
  const u = beasts[0];
  assert.deepEqual([u.side, u.s.maxHp, u.s.atk, u.s.def, u.s.res, u.s.blockCnt, u.s.interval, u.s.taunt],
    ['ally', 10000, 500, 500, 0, 2, 2, 0]);
  assert.equal(u.profile.noHeal, true);
  assert.equal(u.s.flags.healFree, true);
  assert.equal(u.profile.canHitFly, false);
  assert.equal(u.profile.characterLikeDevice, true);

  // Healability check
  u.hp = 5000;
  b.getPlayer('arkpedia').dp = 99;
  b.grid.setTile(2, 5, { ...b.grid.tile(2, 5), pass: 'NONE', build: 'RANGED' });
  const medic = b.deployOperator('char_120_hibisc', 2, 5, 'LEFT');
  assert.equal(b.heal(medic, u, 1000), 0);
  assert.equal(u.hp, 5000);
  // Confirm medic does not heal Burdenbeast passively across ticks either
  advance(b, 0.1);
  assert.equal(u.hp, 5000);
  b.retreat(medic, { permanent: true });
  b.getPlayer('arkpedia').dp = 10;

  // Exact DP recovery timing: 4.9 s -> 0, 5.0 s -> +2, 10.0 s -> +4 (counted from battle start: 0.1 s already elapsed above, so advance 4.8 s -> 4.9 s total)
  advance(b, 4.8);
  assert.equal(b.getPlayer('arkpedia').dp, 10, 'no DP before 5.0 s');
  advance(b, 0.1);
  assert.equal(b.getPlayer('arkpedia').dp, 12, '+2 DP at 5.0 s');
  advance(b, 5.0);
  assert.equal(b.getPlayer('arkpedia').dp, 14, '+4 DP total at 10.0 s');

  // Under Stun/Freeze/Silence/Sleep: DP recovery continues per prefab flags (isStunnable:0, etc.), while Stun stops attacks and drops block.
  b.applyStatus(u, 'stun', { duration: 10 });
  b.applyStatus(u, 'freeze', { duration: 10 });
  b.applyStatus(u, 'silence', { duration: 10 });
  b.applyStatus(u, 'sleep', { duration: 10 });
  assert.equal(u.s.flags.noBlock, true, 'Stun/Sleep drops block');
  assert.equal(u.canAct, false, 'Stun/Freeze/Sleep prevents attacking');
  advance(b, 5.0);
  assert.equal(b.getPlayer('arkpedia').dp, 16, 'DP recovery continues under Stun/Freeze/Silence/Sleep');
  b.removeBuff(u, 'stun');
  b.removeBuff(u, 'freeze');
  b.removeBuff(u, 'silence');
  b.removeBuff(u, 'sleep');
  assert.equal(Boolean(u.s.flags.noBlock), false);
  assert.equal(u.canAct, true);

  // Melee combat: hits blocked ground enemy every 2 s, never hits flying enemy
  b.grid.setTile(2, 4, { ...b.grid.tile(2, 4), pass: 'ALL', build: 'MELEE' });
  b.grid.setTile(2, 3, { ...b.grid.tile(2, 3), pass: 'ALL', build: 'MELEE' });
  const flyer = b.spawnEnemy('test-fly', {
    pos: [2, 4],
    route: { motion: 'fly', start: { row: 2, col: 4 }, end: { row: 2, col: 3 }, checkpoints: [], waits: [] },
    def: { key: 'test-fly', name: 'Fly', motion: 'FLY', applyWay: 'NONE', dmgType: 'none',
      stats: { maxHp: 5000, hp: 5000, atk: 0, def: 0, res: 0, moveSpeed: 0, bat: 1, blockCnt: 0, lpr: 1 } },
  });
  const ground = b.spawnEnemy('test-ground', {
    pos: [2, 4],
    route: { motion: 'walk', start: { row: 2, col: 4 }, end: { row: 2, col: 3 }, checkpoints: [], waits: [] },
    def: { key: 'test-ground', name: 'Ground', motion: 'WALK', applyWay: 'MELEE', dmgType: 'phys',
      stats: { maxHp: 5000, hp: 5000, atk: 700, def: 0, res: 0, moveSpeed: 0.5, bat: 1, blockCnt: 1, lpr: 1 } },
  });
  const hits = [];
  b.on('damaged', c => { if (c.source === u) hits.push({ target: c.target, type: c.type, amount: c.amount, t: b.time }); });
  advance(b, 4.5);
  assert.ok(hits.length >= 2, 'attacks ground enemy repeatedly');
  assert.ok(hits.every(h => h.target === ground && h.type === 'phys' && h.amount === 500));
  assert.equal(flyer.hp, 5000, 'never hits flying enemy');
  for (let i = 1; i < hits.length; i++) assert.ok(hits[i].t - hits[i - 1].t >= 2 - 1e-6);

  // DP cap clamping
  b.flags.dpMax = 25;
  b.getPlayer('arkpedia').dp = 24;
  advance(b, 5.0);
  assert.equal(b.getPlayer('arkpedia').dp, 25, 'DP clamps to dpMax');

  // Stops on death
  b.kill(u, u);
  b.getPlayer('arkpedia').dp = 10;
  advance(b, 6.0);
  assert.equal(b.getPlayer('arkpedia').dp, 10, 'dead Burdenbeast stops granting DP');
  assert.deepEqual(b.errors, []);
});

test('hidden Burdenbeast Traveler activates once via ACTIVATE_PREDEFINED', async () => {
  const stage = clone(await load('isw-no_level_obt_roguelike_ro4_level_rogue4_1-2'));
  stage.waves = [];
  stage.battle = { ...stage.battle, initial_dp: 0, max_dp: 99, dp_per_second: 0, dp_recovery_interval_seconds: 1 };
  stage.rules = {
    ...stage.rules,
    characterAttributes: [{ professionMask: 1023, buildableMask: 3, ids: ['trap_764_skzshp'], multipliers: { maxHp: 1.5, atk: 2 } }],
  };
  stage.devices = [{
    key: 'trap_764_skzshp', name: 'Burdenbeast Traveler', row: 2, col: 4, hidden: true,
    alias: 'trap_764_skzshp#test', scheduledActivation: true,
    instance: { level: 1, skillLevel: 1, direction: 'RIGHT' },
  }];
  const b = battle(stage, ['char_151_myrtle']);
  b.autoFinish = false; b.life = 1e6;
  assert.equal(b.allyUnits.filter(u => u.def?.id === 'trap_764_skzshp').length, 0);
  advance(b, 6.0);
  assert.equal(b.getPlayer('arkpedia').dp, 0, 'hidden device does not grant DP before activation');

  b.activateStagePredefined('trap_764_skzshp#test');
  b.activateStagePredefined('trap_764_skzshp#test');
  const beasts = b.allyUnits.filter(u => u.def?.id === 'trap_764_skzshp');
  assert.equal(beasts.length, 1, 'activates once only');
  assert.equal(beasts[0].s.maxHp, 15000, 'stageDeviceAttributes scales activated HP');
  assert.equal(beasts[0].s.atk, 1000, 'stageDeviceAttributes scales activated ATK');
  advance(b, 5.0);
  assert.equal(b.getPlayer('arkpedia').dp, 2, 'recovers DP 5 s after activation');
  assert.deepEqual(b.errors, []);
});
