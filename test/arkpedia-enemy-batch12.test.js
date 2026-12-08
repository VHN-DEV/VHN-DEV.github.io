// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { makeBattle, chessRec, enemyRec } from './helpers/battleHarness.js';
import { ENEMY_RECORDS } from './helpers/enemyHarness.js';
import { installEnemyFeatures } from '../server/sim/content/arkpedia-enemy-features.js';
import { enemyRuntimeRecord } from '../shared/arkpedia/enemy-features.js';
import { withCompiledEnemyRuntime } from '../shared/arkpedia/enemy-runtime-compiler.js';
import { enemySupport, nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { skzlchNative, skzamsNative, skzirnNative, skzirnParams } from '../shared/arkpedia/enemy-skz-ro4-features.js';
import { direswineNative } from '../shared/arkpedia/enemy-direswine-features.js';
import { variationStageSource } from '../tools/arkpedia/build-stage.mjs';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import native from '../data/arkpedia-enemy-native-abilities.json' with { type: 'json' };
import clocks from '../data/arkpedia-enemy-clock-source.json' with { type: 'json' };

const SKZLCH = 'enemy_2063_skzlch';
const SKZAMS = 'enemy_2093_skzams';
const SKZIRN = 'enemy_2068_skzirn';
const WANGZ2 = 'enemy_10170_wangz_2';
const DIRESWINE = 'enemy_1309_mhboar';

const near = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);
const LOOP = { start: [10, 1], end: [10, 1], checkpoints: [[1, 1], [1, 10], [10, 10], [1, 1], [1, 10], [10, 10]] };

function batchFixture({ enemies = [], defs = {}, units = [], seed = 1 } = {}) {
  const compiled = Object.fromEntries(
    [SKZLCH, SKZAMS, SKZIRN].map(id => [id, enemyRuntimeRecord(ENEMY_RECORDS.enemies[id].levels[0])]),
  );
  const h = makeBattle({
    content: 'generic',
    autoFinish: false,
    captureNoisy: true,
    seed,
    enemies,
    defs: { enemies: { ...compiled, ...defs.enemies }, chess: defs.chess },
    kits: defs.kits,
    units,
    setup: installEnemyFeatures,
  });
  h.b.start();
  return h;
}

test('Batch 12 native support: skzlch, skzams, and skzirn are admitted cleanly while wangz_2 stays parked and Direswine Rush stays intact', () => {
  for (const id of [SKZLCH, SKZAMS, SKZIRN, DIRESWINE]) {
    assert.ok(enemySupport(ENEMY_RECORDS.enemies[id], clocks.prefabs, native).policy, `${id} supported`);
  }
  assert.equal(enemySupport(ENEMY_RECORDS.enemies[WANGZ2], clocks.prefabs, native).policy, null, 'wangz_2 remains parked');

  assert.equal(skzlchNative(ENEMY_RECORDS.enemies[SKZLCH].levels[0], nativeComponents(native, SKZLCH)), true);
  assert.equal(skzamsNative(ENEMY_RECORDS.enemies[SKZAMS].levels[0], nativeComponents(native, SKZAMS)), true);
  assert.equal(skzamsNative(ENEMY_RECORDS.enemies[SKZAMS].levels[1], nativeComponents(native, SKZAMS)), true);
  assert.equal(skzirnNative(ENEMY_RECORDS.enemies[SKZIRN].levels[0], nativeComponents(native, SKZIRN)), true);
  assert.equal(direswineNative(ENEMY_RECORDS.enemies[DIRESWINE].levels[0], nativeComponents(native, DIRESWINE)), true);

  const skzamsCompiled = withCompiledEnemyRuntime(enemyRuntimeRecord(ENEMY_RECORDS.enemies[SKZAMS].levels[0]));
  assert.equal(skzamsCompiled.runtimeFeatures.entries.some(e => e.trait?.flags?.unblockable === true), true);
  const skzirnCompiled = withCompiledEnemyRuntime(enemyRuntimeRecord(ENEMY_RECORDS.enemies[SKZIRN].levels[0]));
  assert.equal(skzirnCompiled.runtimeFeatures.entries.some(e => e.trait?.flags?.unblockable === true), true);
  assert.deepEqual(skzirnCompiled.runtimeFeatures.entries.filter(e => e.ability).map(e => e.ability.kind), ['skzirnAutomaton']);

  // Negative mutations fail strict native contracts.
  const m1 = structuredClone(native);
  m1.templates['skzlch_t[disaster]'].eventToActions.ON_OWNER_FINISH[0]._finishReason = 'KILLED';
  assert.equal(skzlchNative(ENEMY_RECORDS.enemies[SKZLCH].levels[0], nativeComponents(m1, SKZLCH)), false);

  const m2 = structuredClone(native);
  const logRow = m2.prefabs[`dyn/battle/prefabs/enemies/${SKZAMS}.prefab`].find(r => r.objectName === 'LogKilled' && !r.referenced);
  const logObj = JSON.parse(logRow.originalJson);
  logObj._buffs[2].attributes.abnormalFlags.pop();
  logRow.originalJson = JSON.stringify(logObj);
  assert.equal(skzamsNative(ENEMY_RECORDS.enemies[SKZAMS].levels[0], nativeComponents(m2, SKZAMS)), false);

  const m3 = structuredClone(native);
  m3.templates['skzirn_t[damage]'].eventToActions.ON_BUFF_START[1]._damageType = 'ARTS';
  assert.equal(skzirnNative(ENEMY_RECORDS.enemies[SKZIRN].levels[0], nativeComponents(m3, SKZIRN)), false);
});

test('skzlch: ordinary ranged Arts attacker, blockable, 1 LP leak', () => {
  const tank = chessRec({ id: 'skzlch_tank', stats: { maxHp: 5000, atk: 0, def: 0, res: 50, blockCnt: 1 } });
  const h = batchFixture({
    defs: { chess: { [tank.chessId]: tank } },
    kits: { [tank.chessId]: () => ({ trait: { noAttack: true } }) },
    units: [{ chessId: tank.chessId, row: 10, col: 6, dir: 'RIGHT' }],
  });
  const op = h.allies()[0];
  const e = h.b.spawnEnemy(SKZLCH, { pos: [10, 7.2], route: { start: [10, 8], end: [10, 2], checkpoints: [] } });
  h.run(4);
  assert.equal(e.blockedBy, op, 'skzlch is blocked normally');
  assert.ok(op.stats.taken > 0, 'skzlch damages blocker');
  // 260 Arts * (1 - 0.5 RES) = 130 per hit
  assert.equal(op.stats.taken % 130, 0);

  const runner = h.b.spawnEnemy(SKZLCH, { pos: [10, 2], route: { start: [10, 3], end: [10, 2], checkpoints: [] } });
  h.run(1.5);
  assert.equal(runner.alive, false);
  assert.equal(h.b.leakedCount, 1);
  assert.deepEqual(h.b.errors, []);
});

test('skzams: unblockable (BLOCK_FREE), ranged Arts attack at radius 10, 1 LP leak', () => {
  const blocker = chessRec({ id: 'skzams_op', stats: { maxHp: 5000, atk: 0, def: 0, res: 50, blockCnt: 3 } });
  const h = batchFixture({
    defs: { chess: { [blocker.chessId]: blocker } },
    kits: { [blocker.chessId]: () => ({ trait: { noAttack: true } }) },
    units: [{ chessId: blocker.chessId, row: 10, col: 6, dir: 'RIGHT' }],
  });
  const op = h.allies()[0];
  // Spawn 9 tiles away: within rangeRadius 10
  const e = h.b.spawnEnemy(SKZAMS, { pos: [10, 15], route: { start: [10, 15], end: [10, 2], checkpoints: [] } });
  h.run(6);
  assert.ok(op.stats.taken > 0, 'skzams attacks from range 10');
  assert.equal(op.stats.taken % 125, 0, '250 Arts vs 50 RES = 125 per shot');
  // Run across blocker tile without ever being blocked until reaching exit
  h.runUntil(() => !e.alive, 25);
  assert.equal(e.removeReason, 'leak');
  assert.equal(h.b.leakedCount, 1);
  assert.deepEqual(h.b.errors, []);
});

test('skzirn Rush: holds base speed during 3s predelay, ramps 21 stacks, resets on Stun/Bind (not Freeze, Levitate, or Sleep), and reaches 28 stacks after reset', () => {
  const p = skzirnParams(ENEMY_RECORDS.enemies[SKZIRN].levels[0]);
  const h = batchFixture();
  const e = h.b.spawnEnemy(SKZIRN, { pos: LOOP.start, route: LOOP });
  const base = e.base.moveSpeed; // 0.2
  assert.equal(p.predelay, 3);
  assert.equal(p.interval, 0.5);
  assert.equal(p.increase, 0.5);
  assert.equal(p.limit, 28);

  // During 3s predelay, speed stays at base 0.2 while triggers at 0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0 use 7 of 28 attempts.
  h.run(2.8);
  near(e.s.moveSpeed, base);

  // Freeze, Levitate, and Sleep (including stun+sleep control flags) do NOT clear Rush triggers/stacks
  h.run(1.5); // past predelay, has stacks now
  const preFreezeSpeed = e.s.moveSpeed;
  assert.ok(preFreezeSpeed > base);
  h.b.applyStatus(e, 'freeze', { duration: 0.4 });
  h.run(0.2);
  assert.ok(e.s.moveSpeed >= preFreezeSpeed, 'Freeze does not clear Rush speed stacks');
  assert.ok(e.findBuff('ab:skzirnRush'), 'Freeze preserves Rush buff');
  h.run(0.4);
  assert.ok(e.s.moveSpeed >= preFreezeSpeed);

  const preLevitateSpeed = e.s.moveSpeed;
  h.b.applyStatus(e, 'levitate', { duration: 0.4 });
  h.run(0.2);
  assert.ok(e.s.moveSpeed >= preLevitateSpeed, 'Levitate does not clear Rush speed stacks');
  assert.ok(e.findBuff('ab:skzirnRush'), 'Levitate preserves Rush buff');
  h.run(0.4);

  const preSleepSpeed = e.s.moveSpeed;
  h.b.applyStatus(e, 'sleep', { duration: 0.3 });
  h.b.addBuff(e, { key: 'test_sleep_with_stun', duration: 0.3, flags: { sleep: true, stun: true } });
  h.run(0.2);
  assert.ok(e.s.moveSpeed >= preSleepSpeed, 'Sleep does not clear Rush speed stacks');
  assert.ok(e.findBuff('ab:skzirnRush'), 'Sleep preserves Rush buff');
  h.run(0.3);

  // Wait out full initial 28-trigger cap: 7 consumed in predelay -> 21 stacks -> 0.2 * (1 + 0.5 * 21) = 2.3
  h.run(12);
  near(e.s.moveSpeed, base * (1 + p.increase * 21), 1e-3);

  // Stun removes Rush and resets speed; after Stun ends, fresh trigger has no predelay and reaches all 28 stacks -> 0.2 * 15 = 3.0
  h.b.applyStatus(e, 'stun', { duration: 0.5 });
  h.run(0.2);
  assert.equal(e.findBuff('ab:skzirnRush'), null);
  h.run(0.4); // stunned ends at 0.5s, fresh trigger starts immediately at 0 stacks (since initial trigger at 0 stack? wait stepTrigger at t=0.6 > predelay => 1 stack)
  h.run(15); // exhaust all 28 fresh triggers
  near(e.s.moveSpeed, base * (1 + p.increase * 28), 1e-3);

  // Bind (noMove) also clears Rush
  h.b.applyStatus(e, 'bind', { duration: 0.5 });
  h.run(0.2);
  assert.equal(e.findBuff('ab:skzirnRush'), null);
  assert.deepEqual(h.b.errors, []);
});

test('skzirn Boom on REACH_EXIT: deals 1.0 * ATK Physical damage to selectable allies and ground/flying enemies without feeding SP or costing LP', () => {
  const guard = chessRec({ id: 'boom_guard', stats: { maxHp: 5000, atk: 0, def: 300, res: 0, blockCnt: 1 }, skill: { spType: 'INCREASE_WHEN_TAKE_DAMAGE', spCost: 10, initSp: 0 } });
  const stealthOp = chessRec({ id: 'boom_stealth', stats: { maxHp: 5000, atk: 0, def: 0, res: 0, blockCnt: 1 } });
  const flyer = enemyRec({ key: 'boom_flyer', hp: 5000, def: 100, speed: 0, motion: 'FLY', lpr: 1 });
  const groundFoe = enemyRec({ key: 'boom_ground', hp: 5000, def: 200, speed: 0, motion: 'WALK', lpr: 1 });
  const stealthFoe = enemyRec({ key: 'boom_stealth_foe', hp: 5000, def: 0, speed: 0, motion: 'WALK', lpr: 1 });
  const hits = [];

  const h = batchFixture({
    defs: {
      chess: { [guard.chessId]: guard, [stealthOp.chessId]: stealthOp },
      enemies: { [flyer.key]: flyer, [groundFoe.key]: groundFoe, [stealthFoe.key]: stealthFoe },
    },
    kits: {
      [guard.chessId]: () => ({
        trait: { noAttack: true },
        skill: { id: 'sk_def_sp', spCost: 10, initSp: 0, spType: 'hurt', duration: 5 },
      }),
      [stealthOp.chessId]: () => ({ trait: { noAttack: true, flags: { stealth: true } } }),
    },
    units: [
      { chessId: guard.chessId, row: 10, col: 6, dir: 'RIGHT' },
      { chessId: stealthOp.chessId, row: 10, col: 8, dir: 'RIGHT' },
    ],
  });
  h.b.on('hit', c => { if (c.dmg?.tags?.includes('skzirnBoom')) hits.push({ target: c.target, spBefore: c.target.sp }); });

  const [op1, op2] = h.allies();
  h.b.addBuff(op2, { key: 'test_stealth_ally', flags: { stealth: true } });
  const eFly = h.b.spawnEnemy('boom_flyer', { pos: [3, 10] });
  const eGround = h.b.spawnEnemy('boom_ground', { pos: [10, 12] });
  const eStealth = h.b.spawnEnemy('boom_stealth_foe', { pos: [10, 14] });
  h.b.addBuff(eStealth, { key: 'test_stealth', flags: { stealth: true } });

  // Override ATK via stage mods to verify boom scales with e.s.atk (1000 instead of 800).
  const sk = h.b.spawnEnemy(SKZIRN, {
    pos: [10, 2.02],
    route: { start: [10, 3], end: [10, 2], checkpoints: [] },
    mods: { atkMul: 1000 / 800 },
  });
  // Unblockable: must NOT be blocked if placed on op1's tile; also verify lpr: 0 on exit.
  h.run(1);

  assert.equal(sk.alive, false);
  assert.equal(sk.removeReason, 'leak');
  assert.equal(sk.lpr, 0, 'skzirn has lpr: 0');
  assert.equal(h.b.players?.[0]?.leaked?.[0]?.lpr ?? 0, 0, 'leak record carries lpr 0');
  assert.equal(op1.stats.taken, 1000 - 300, 'ally takes 1.0 * ATK Physical mitigated by DEF');
  assert.equal(op1.sp, 0, '_ignoreForSp: true gives zero defensive-recovery SP');
  assert.equal(op2.stats.taken, 0, 'stealthed ally skipped by JustSelector');
  assert.equal(eFly.hp, 5000 - (1000 - 100), 'flying enemy hit (_targetMotion: 3)');
  assert.equal(eGround.hp, 5000 - (1000 - 200), 'ground enemy hit (_targetSide: 3)');
  assert.equal(eStealth.hp, 5000, 'stealthed enemy skipped');
  assert.deepEqual(h.b.errors, []);
});

test('IS4 variation stage name inheritance and compiled Batch 12 + levelreplacers stages load and run cleanly', async () => {
  const resolved = variationStageSource(
    { slug: 'isw-no_rogue4_2-1_r1', code: 'ISW-NO', name: null, description: null, stage_type: 'integrated_strategies', variant: { kind: 'variation', of_stage_id: 'obt/roguelike/ro4/level_rogue4_2-1' } },
    { id: 'obt/roguelike/ro4/level_rogue4_2-1', name: 'Dissuasion Seminar' },
  );
  assert.equal(resolved.name, 'Dissuasion Seminar');
  assert.equal(resolved.description, '');

  const mvp = JSON.parse(await readFile(new URL('../data/arkpedia-mvp.json', import.meta.url)));
  const manifest = JSON.parse(await readFile(new URL('../data/arkpedia-library.json', import.meta.url)));
  const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));

  const sampleIds = [
    'isw-no_level_obt_roguelike_ro4_level_rogue4_2-1',
    'isw-no_level_obt_roguelike_ro4_level_rogue4_2-2',
    'isw-no_level_obt_roguelike_ro4_level_rogue4_1-5',
    'isw-no_level_obt_roguelike_ro4_level_rogue4_6-1',
    'isw-no_level_obt_roguelike_ro4_levelreplacers_level_rogue4_2-1_r1',
    'isw-no_level_obt_roguelike_ro4_levelreplacers_level_rogue4_2-1_r2',
    'isw-no_level_obt_roguelike_ro4_levelreplacers_level_rogue4_6-1_r1',
    'isw-no_level_obt_roguelike_ro4_levelreplacers_level_rogue4_6-1_r2',
    'isw-no_level_obt_roguelike_ro4_levelreplacers_level_rogue4_1-1_r1',
  ];

  for (const id of sampleIds) {
    const entry = manifest.stages.find(s => s.id === id);
    assert.ok(entry && entry.availability === 'available', `${id} available`);
    assert.ok(entry.name && entry.name !== 'Unnamed stage', `${id} has resolved name`);
    const stage = await loader.load(entry);
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
      { operators: [{ ...defaultBuild(mvp.operators.char_151_myrtle) }] }, { seed: 1 });
    for (let i = 0; i < 150 && !b.finished; i++) b.step();
    assert.deepEqual(b.errors, [], `${id} stepped cleanly`);
  }
});
