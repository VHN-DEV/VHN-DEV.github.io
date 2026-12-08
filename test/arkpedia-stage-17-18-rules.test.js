// SPDX-License-Identifier: GPL-3.0-or-later
// 17-18, first piece: the rules its level adds to chapter 17's. Its four enemies under a second id
// (shared/arkpedia/enemy-renamed.js), the two areas of its board and the branch that brings the last boss on
// (shared/arkpedia/stage-mainline17.js, stage-mainline17-boss.js). The field is 17-15 with those rules switched on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { RENAMED_ENEMIES, ownOrRenamed } from '../shared/arkpedia/enemy-renamed.js';
import { isStageEnemyAlias } from '../shared/arkpedia/enemy-aliases.js';
import { isLeakHealer, isSplitter, isTripleHitter, isXenofungus } from '../shared/arkpedia/enemy-leak-features.js';
import { MAINLINE17_SYSTEM, MAINLINE17_ENEMIES, BOSS_ROOM_BRANCH, BOSS_ROOM_OPENER, compileMainline17Areas, compileMainline17Rule, mainline17BranchBindings, mainline17Supported } from '../shared/arkpedia/stage-mainline17.js';
import { MAINLINE17_BOSS_SYSTEM, BOSS_ROOM_VIEW, compileMainline17BossRule, mainline17BossRoom } from '../shared/arkpedia/stage-mainline17-boss.js';
import { compileStageEnemyAlias } from '../tools/arkpedia/stage-enemy-aliases.mjs';
import { withCompiledEnemyRuntime } from '../shared/arkpedia/enemy-runtime-compiler.js';
import { applyStageEnemyBlackboard } from '../shared/arkpedia/stage-enemy-talents.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json');
const records = await read('../data/arkpedia-enemy-records.json'), support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const row = (key, value, valueStr = null) => ({ key, value, valueStr });
const field = v => ({ m_defined: true, m_value: v });
const AREAS = [{ minRow: 0, maxRow: 7, minCol: 0, maxCol: 10 }, { minRow: 9, maxRow: 16, minCol: 0, maxCol: 10 }];
const leakRune = (extra = AREAS.flatMap((a, i) => [row(`boundary_min_col_${i}`, a.minCol), row(`boundary_max_col_${i}`, a.maxCol), row(`boundary_min_row_${i}`, a.minRow), row(`boundary_max_row_${i}`, a.maxRow)])) =>
  ({ blackboard: [row('key', 0, MAINLINE17_SYSTEM), ...extra] });
const bossRune = (...rest) => ({ blackboard: [row('key', 0, MAINLINE17_BOSS_SYSTEM), ...rest] });
const CAMERA = row('camera_plugin_name', 0, 'mainline_17_camera_move_plugin'), UI = row('ui_plugin_name', 0, 'mainline17_battle_ui_plugin_boss'), STORY = row('story', 0, 'obt/tutorial/level/main_17_17_AVG');
/** A level's own definition of an enemy under a second id, as 17-18 writes them. */
const definition = (base, { attributes = {}, talents = null, skills = null, extra = {} } = {}) => {
  const o = records.enemies[base].levels[0], s = o.stats;
  return { useDb: false, id: RENAMED_ENEMIES[base], level: 0, overwrittenData: { name: field('renamed'), description: field('renamed'), prefabKey: field(base),
    attributes: Object.fromEntries(Object.entries({ maxHp: s.maxHp, atk: s.atk, def: s.def, magicResistance: s.res, moveSpeed: s.moveSpeed, attackSpeed: s.aspd, baseAttackTime: s.bat,
      massLevel: s.massLevel, spRecoveryPerSec: 0, silenceImmune: s.immunities.silence, ...attributes }).map(([k, v]) => [k, field(v)])),
    applyWay: field(o.applyWay), motion: field(s.motion), enemyTags: field([]), lifePointReduce: field(1), levelType: field(o.rank), rangeRadius: field(s.rawRangeRadius),
    numOfExtraDrops: field(0), viewRadius: field(0), notCountInTotal: field(true), talentBlackboard: talents, skills,
    spData: { spType: 'INCREASE_WITH_TIME', maxSp: 0, initSp: 0, increment: 1 }, ...extra } };
};

test('the four second ids are the reviewed pairs, and each keeps its prefab\'s kit', () => {
  assert.deepEqual(RENAMED_ENEMIES, { enemy_10201_muinf_2: 'enemy_10201_muinf_2_a', enemy_10203_mumag_2: 'enemy_10203_mumag_2_a',
    enemy_10204_mudia_2: 'enemy_10204_mudia_2_a', enemy_10207_mubrut_2: 'enemy_10207_mubrut_2_a' });
  for (const id of Object.values(RENAMED_ENEMIES)) assert.ok(MAINLINE17_ENEMIES.includes(id), id);
  const matchers = { enemy_10201_muinf_2: isLeakHealer, enemy_10203_mumag_2: isXenofungus, enemy_10204_mudia_2: isSplitter, enemy_10207_mubrut_2: isTripleHitter };
  for (const [base, id] of Object.entries(RENAMED_ENEMIES)) {
    const original = records.enemies[base].levels[0];
    const { record, decision, base: named } = compileStageEnemyAlias(definition(base), records, support);
    assert.equal(named, base); assert.equal(record.key, id); assert.equal(record.prefabKey, base); assert.equal(record.assetPrefabKey, base);
    assert.equal(record.notCountInTotal, true, 'kept off the defeated count');
    assert.deepEqual(record.skills, original.skills); assert.deepEqual(record.talents, original.talents); assert.deepEqual(record.abilities, original.abilities);
    assert.equal(decision.policy, 'stats-attacks-and-features'); assert.deepEqual(decision.reasons, []);
    assert.deepEqual(decision.features, support.enemies[base].features, 'the same features as its prefab');
    assert.equal(matchers[base](record), true); assert.equal(ownOrRenamed(record), true);
    assert.equal(isStageEnemyAlias(record, base, 'stats-attacks-and-features'), true);
    assert.equal(isStageEnemyAlias(record, base, 'basic-stats-and-attacks'), false);
    // The compiled kit is the prefab's own.
    const kinds = r => withCompiledEnemyRuntime(r).runtimeFeatures.entries.map(e => e.kind).sort();
    assert.deepEqual(kinds(clone(record)), kinds(clone(original)));
    // An id that is not the reviewed one gets nothing.
    assert.equal(matchers[base]({ ...record, key: `${base}_b` }), false);
  }
});

test('a second id takes the level\'s stats and nothing else', () => {
  const base = 'enemy_10204_mudia_2', original = records.enemies[base].levels[0];
  // 17-18: 6,000 HP and 1,300 DEF where the database has 5,000 and 1,700.
  const { record } = compileStageEnemyAlias(definition(base, { attributes: { maxHp: 6000, def: 1300 } }), records, support);
  assert.equal(record.stats.maxHp, 6000); assert.equal(record.stats.def, 1300); assert.equal(record.stats.atk, original.stats.atk);
  assert.equal(record.stats.dmgType, original.stats.dmgType);
  // Restating the prefab's talents and skills is accepted; changing one is not.
  const healer = 'enemy_10201_muinf_2', fungus = 'enemy_10203_mumag_2', skill = records.enemies[fungus].levels[0].skills[0];
  const restated = { prefabKey: skill.prefabKey, priority: skill.priority, cooldown: skill.cooldown, initCooldown: skill.initCooldown, spCost: skill.spCost,
    blackboard: Object.entries(skill.bb).map(([k, v]) => row(k, v)) };
  assert.doesNotThrow(() => compileStageEnemyAlias(definition(healer, { talents: [row('MuradPollut.hp_ratio', .2)] }), records, support));
  assert.doesNotThrow(() => compileStageEnemyAlias(definition(fungus, { skills: [restated] }), records, support));
  assert.throws(() => compileStageEnemyAlias(definition(healer, { talents: [row('MuradPollut.hp_ratio', .5)] }), records, support), /unimplemented skills or talents/);
  assert.throws(() => compileStageEnemyAlias(definition(healer, { talents: [] }), records, support), /unimplemented skills or talents/);
  assert.throws(() => compileStageEnemyAlias(definition(fungus, { skills: [{ ...restated, cooldown: 5 }] }), records, support), /unimplemented skills or talents/);
  assert.throws(() => compileStageEnemyAlias(definition(fungus, { skills: [{ ...restated, blackboard: restated.blackboard.slice(1) }] }), records, support), /unimplemented skills or talents/);
  assert.throws(() => compileStageEnemyAlias(definition(fungus, { skills: [] }), records, support), /unimplemented skills or talents/);
  // How it attacks, moves and what it resists stay the prefab's.
  assert.throws(() => compileStageEnemyAlias(definition(healer, { extra: { applyWay: field('RANGED') } }), records, support), /Unsupported stage-local enemy behavior/);
  assert.throws(() => compileStageEnemyAlias(definition(healer, { extra: { motion: field('FLY') } }), records, support), /Unsupported stage-local enemy behavior/);
  assert.throws(() => compileStageEnemyAlias(definition(healer, { attributes: { stunImmune: true } }), records, support), /Unsupported stage-local enemy behavior/);
  assert.throws(() => compileStageEnemyAlias(definition(healer, { extra: { levelType: field('ELITE') } }), records, support), /Unsupported stage-local enemy behavior/);
  // Another id of the same prefab is not reviewed: the ordinary rule refuses a prefab with features.
  const other = definition(healer); other.id = 'enemy_10201_muinf_2_b';
  assert.throws(() => compileStageEnemyAlias(other, records, support), /reviewed prefab alias contract/);
});

test('the leak rule reads the two areas of 17-18 and refuses anything else', () => {
  assert.equal(compileMainline17Areas(leakRune([])), null);
  assert.equal(compileMainline17Rule(leakRune([])), true);
  assert.deepEqual(compileMainline17Areas(leakRune()), AREAS);
  assert.equal(compileMainline17Rule(leakRune()), true);
  const rows = leakRune().blackboard.slice(1);
  assert.throws(() => compileMainline17Rule(leakRune(rows.slice(0, 7))), /leak rule/);
  assert.throws(() => compileMainline17Rule(leakRune([...rows, row('boundary_min_col_2', 0)])), /leak rule/);
  assert.throws(() => compileMainline17Rule(leakRune(rows.map(x => x.key === 'boundary_min_row_1' ? row(x.key, 7) : x))), /leak rule/, 'the areas share a row');
  assert.throws(() => compileMainline17Rule(leakRune(rows.map(x => x.key === 'boundary_max_row_0' ? row(x.key, -1) : x))), /leak rule/);
  assert.throws(() => compileMainline17Rule(leakRune(rows.map(x => x.key === 'boundary_max_col_0' ? row(x.key, 10, 'x') : x))), /leak rule/);
  assert.throws(() => compileMainline17Rule(leakRune([row('value', 1)])), /leak rule/);
});

test('the boss rule has two forms: the interface alone, or with the second area', () => {
  assert.equal(compileMainline17BossRule(bossRune(UI)), true); assert.equal(mainline17BossRoom(bossRune(UI)), false);
  assert.equal(compileMainline17BossRule(bossRune(CAMERA, UI, STORY)), true); assert.equal(mainline17BossRoom(bossRune(CAMERA, UI, STORY)), true);
  assert.throws(() => compileMainline17BossRule(bossRune(CAMERA, UI)), /boss rule/);
  assert.throws(() => compileMainline17BossRule(bossRune(CAMERA, UI, row('story', 0, 'obt/tutorial/level/other'))), /boss rule/);
  assert.throws(() => compileMainline17BossRule(bossRune(row('camera_plugin_name', 0, 'other'), UI, STORY)), /boss rule/);
  assert.throws(() => compileMainline17BossRule(bossRune(UI, CAMERA, STORY)), /boss rule/);
  assert.throws(() => compileMainline17BossRule(bossRune()), /boss rule/);
  assert.equal(BOSS_ROOM_VIEW, '(0,10,0)');
});

test('a level may have the boss branch only with both rules, and must send the Isomer that opens it', () => {
  const spawn = key => ({ actionType: 'SPAWN', key });
  const level = (branches, sent = [BOSS_ROOM_OPENER, 'enemy_1591_mutwin_2', ...Object.values(RENAMED_ENEMIES)]) => ({ mapData: { map: Array.from({ length: 17 }, () => Array(11).fill(0)), tiles: [{ tileKey: 'tile_road' }] },
    enemyDbRefs: sent.map(id => ({ id, level: 0 })), waves: [{ fragments: [{ actions: sent.map(spawn) }] }], branches, predefines: { tokenInsts: [], tokenCards: [] } });
  const boss = { [BOSS_ROOM_BRANCH]: { phases: [{ actions: [] }] } }, both = { mainline17: true, mainline17Boss: true, mainline17BossRoom: true, mainline17Areas: AREAS };
  assert.equal(mainline17Supported(level(boss), both), true);
  assert.deepEqual(mainline17BranchBindings(level(boss), both), [BOSS_ROOM_BRANCH]);
  assert.deepEqual(mainline17BranchBindings(level(boss), { mainline17: true, mainline17Boss: true }), []);
  assert.deepEqual(mainline17BranchBindings(level({}), both), []);
  assert.equal(mainline17Supported(level(boss), { mainline17: true, mainline17Boss: true }), false, 'a branch without the second area');
  assert.equal(mainline17Supported(level({}), both), false, 'the second area without its branch');
  assert.equal(mainline17Supported(level({ ...boss, other: { phases: [{ actions: [] }] } }), both), false);
  assert.equal(mainline17Supported(level({ other: { phases: [{ actions: [] }] } }), both), false);
  assert.equal(mainline17Supported(level({ [BOSS_ROOM_BRANCH]: { phases: [{ actions: [] }, { actions: [] }] } }), both), false);
  assert.equal(mainline17Supported(level(boss, ['enemy_1591_mutwin_2']), both), false, 'nothing opens the branch');
  assert.equal(mainline17Supported(level(boss, [BOSS_ROOM_OPENER, BOSS_ROOM_OPENER]), both), false);
  assert.equal(mainline17Supported(level(boss), { ...both, mainline17Areas: [AREAS[0], { ...AREAS[1], maxRow: 17 }] }), false, 'an area off the board');
  assert.equal(mainline17Supported(level({}), { mainline17: true }), true);
  assert.equal(mainline17Supported(level(boss, [BOSS_ROOM_OPENER, 'enemy_10201_muinf_2_b']), both), false, 'an id that is not reviewed');
});

test('17-18 gives the Isomers the place the view moves to, and no other value is accepted', () => {
  const twin = records.enemies[BOSS_ROOM_OPENER].levels[0];
  const bb = (view = BOSS_ROOM_VIEW) => [...Object.entries(twin.talents.bb).map(([k, v]) => row(k, v)), row('DamageResistance.boss_room', 0, view)];
  const out = applyStageEnemyBlackboard(clone(twin), { level: 0, blackboard: bb(), skills: null });
  assert.equal(out.talents.bbStr['DamageResistance.boss_room'], BOSS_ROOM_VIEW);
  assert.deepEqual(out.talents.bb, twin.talents.bb);
  assert.throws(() => applyStageEnemyBlackboard(clone(twin), { level: 0, blackboard: bb('(0,5,0)'), skills: null }), /injected enemy parameter/);
});

/** 17-15 with both rules of 17-18; what its waves send is removed as it appears. */
const arena = async () => {
  const entry = manifest.stages.find(s => s.id === '17-15'); assert.equal(entry.availability, 'available');
  const stage = clone(await loader.load(entry));
  const rows = stage.geometry.rows, cols = stage.geometry.cols, split = Math.floor(rows / 2);
  const areas = [{ minRow: 0, maxRow: split - 1, minCol: 0, maxCol: cols - 1 }, { minRow: split, maxRow: rows - 1, minCol: 0, maxCol: cols - 1 }];
  Object.assign(stage.rules, { mainline17Boss: true, mainline17BossRoom: true, mainline17Areas: areas });
  for (const id of [BOSS_ROOM_OPENER, 'enemy_1591_mutwin_2']) stage.enemies[id] = withCompiledEnemyRuntime(clone(records.enemies[id].levels[0]));
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: ['char_123_fang'].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  b.life = 999; b.autoFinish = false;
  const started = []; b.stageBranches = { branches: {}, start: (key, options) => started.push({ key, options, time: b.time }) };
  let placing = false;
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  const spawn = (id, [r, c]) => { placing = true; const e = b.spawnEnemy(id, { pos: [r, c], countInTotal: false, route: { start: [r, c], steps: [{ t: 'wait', s: 1e9 }], end: [r, c] } }); placing = false; e.profile.holdsBattle = false; return e; };
  const free = () => b.stageMainline17.candidateTiles();
  const tile = area => free().find(([r]) => r >= areas[area].minRow + 1 && r <= areas[area].maxRow - 1);
  return { b, areas, started, spawn, free, tile };
};

test('Leak Sources are put on the first area until the opener is gone, then on the second, and the branch starts once', async () => {
  const { b, areas, started, spawn, free, tile } = await arena(), s = b.stageMainline17;
  assert.equal(s.area, 0);
  assert.ok(free().length > 0); assert.ok(free().every(([r]) => r <= areas[0].maxRow), 'only the first area');
  const first = spawn(BOSS_ROOM_OPENER, tile(0)), second = spawn('enemy_1591_mutwin_2', [tile(0)[0], tile(0)[1] === first.x ? first.x + 3 : tile(0)[1]]);
  // Knocked out with its copy standing, it only lies down: the view stays.
  b.dealDamage(null, first, { amount: 1e9, type: 'true', sourceless: true });
  until(b, () => false, b.time + 2);
  assert.equal(first.alive, true); assert.equal(s.area, 0); assert.deepEqual(started, []);
  // The second copy gone changes nothing for the view; the opener then dies for good.
  b.dealDamage(null, second, { amount: 1e9, type: 'true', sourceless: true });
  assert.ok(until(b, () => !first.alive, b.time + 5), 'with its copy knocked out the opener is killed');
  assert.equal(s.area, 1);
  assert.deepEqual(started.map(x => [x.key, x.options]), [[BOSS_ROOM_BRANCH, { blockGameFinish: true }]]);
  assert.ok(free().length > 0); assert.ok(free().every(([r]) => r >= areas[1].minRow), 'only the second area');
  until(b, () => !second.alive, b.time + 5);
  assert.equal(started.length, 1, 'the second copy opens nothing');
  assert.equal(s.firewalls.length, 0, 'their walls are gone');
});

test('the opener leaving through the exit moves the view too, and takes its wall', async () => {
  const { b, started, spawn, tile } = await arena(), s = b.stageMainline17;
  const at = tile(0), first = spawn(BOSS_ROOM_OPENER, at);
  assert.equal(s.firewalls.length, 1); assert.ok(b.noDeployTiles.has(`${at[0]},${at[1]}`));
  b.leak(first);
  assert.equal(s.area, 1); assert.equal(started.length, 1);
  assert.equal(s.firewalls.length, 0); assert.equal(s.walled.size, 0, 'its wall holds no tile any more');
});

test('when the view moves the players\' units are withdrawn, and only the area in view can be deployed on', async () => {
  const { b, areas, spawn, tile } = await arena(), s = b.stageMainline17, g = b.grid;
  const inArea = (i, r, c) => r >= areas[i].minRow && r <= areas[i].maxRow && c >= areas[i].minCol && c <= areas[i].maxCol;
  const melee = i => { for (let r = g.rect.r0; r <= g.rect.r1; r++) for (let c = g.rect.c0; c <= g.rect.c1; c++) {
    const t = g.tile(r, c); if (inArea(i, r, c) && t.build !== 'NONE' && t.height !== 'HIGH' && g.groundPassable(r, c) && !s.markers.some(d => d.row === r && d.col === c)) return [r, c]; } };
  const here = melee(0), there = melee(1), at = tile(0);
  assert.ok(here && there);
  // The first area is in view: nothing can be deployed on the second.
  assert.equal(b.noDeployTiles.has(`${here[0]},${here[1]}`), false); assert.ok(b.noDeployTiles.has(`${there[0]},${there[1]}`));
  assert.throws(() => b._deployOperator('char_123_fang', there[0], there[1], 'LEFT', { fromSkill: true }));
  const fang = b._deployOperator('char_123_fang', here[0], here[1], 'LEFT', { fromSkill: true }), dp = b.getPlayer('arkpedia').dp;
  assert.ok(Number.isFinite(dp));
  assert.ok(fang.alive && fang.deployed);
  const opener = spawn(BOSS_ROOM_OPENER, at);
  b.leak(opener);
  assert.equal(s.area, 1);
  // Withdrawn, not knocked out, and with no DP back; it can come again after its redeployment time.
  assert.ok(!fang.alive && fang.deployed === false); assert.equal(fang.removeReason, 'withdraw');
  assert.equal(b.getPlayer('arkpedia').dp, dp);
  assert.ok(b.bench.char_123_fang.readyAt > b.time && Number.isFinite(b.bench.char_123_fang.readyAt));
  // Now the second area is in view.
  assert.ok(b.noDeployTiles.has(`${here[0]},${here[1]}`)); assert.equal(b.noDeployTiles.has(`${there[0]},${there[1]}`), false);
  assert.throws(() => b._deployOperator('char_123_fang', here[0], here[1], 'LEFT', { fromSkill: true }));
  for (let r = g.rect.r0; r <= g.rect.r1; r++) for (let c = g.rect.c0; c <= g.rect.c1; c++)
    if (inArea(0, r, c)) assert.ok(b.noDeployTiles.has(`${r},${c}`), `${r},${c}`);
  assert.deepEqual(b.errors, []);
});

test('without the second area nothing moves when an Isomer is gone', async () => {
  const { b, started, spawn, tile } = await arena(), s = b.stageMainline17;
  delete s.rules.mainline17BossRoom;
  b.leak(spawn(BOSS_ROOM_OPENER, tile(0)));
  assert.equal(s.area, 0); assert.deepEqual(started, []);
});
