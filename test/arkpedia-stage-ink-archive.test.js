// SPDX-License-Identifier: GPL-3.0-or-later
// Ink-Stained Archive (`level_crisis_v2_05-01`): the Contingency Contract level of the ink event, as its base level
// (no contract chosen), and 旺财 ('Wealth'), which only its contracts send.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { INK_SYSTEM, INK_KNIFE, INK_FRIEND, compileInkRule, inkSupported, inkContractBranch } from '../shared/arkpedia/stage-ink.js';
import { WEALTH, WEALTH_PREY, wealthNative, wealthParams } from '../shared/arkpedia/enemy-wealth-features.js';
import { withCompiledEnemyRuntime } from '../shared/arkpedia/enemy-runtime-compiler.js';
import { applyStageEnemyBlackboard } from '../shared/arkpedia/stage-enemy-talents.js';
import { compileStageRules } from '../shared/arkpedia/stage-rules.js';
import { CONTRACT_BASE_LEVELS, stageModeOpen, contractStageSource } from '../tools/arkpedia/build-stage.mjs';
import { loadStageRuleReceipt } from '../tools/arkpedia/stage-rule-storage.mjs';
import { fileURLToPath } from 'node:url';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), records = (await read('../data/arkpedia-enemy-records.json')).enemies, native = await read('../data/arkpedia-enemy-native-abilities.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const ARCHIVE = 'level_crisis_v2_05-01', OPS = ['char_123_fang', 'char_208_melan', 'char_122_beagle', 'char_124_kroos'];
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = .06) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
let placing = false;
/** The Archive with everything its waves send removed as it appears. `change` may add enemy records. */
const field = async (change = null) => {
  const stage = clone(await loader.load(manifest.stages.find(s => s.id === ARCHIVE))); change?.(stage);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  b.life = 999; b.autoFinish = false;
  b.on('enemySpawn', ({ enemy }) => { if (!placing && !/^stage-ink:/.test(enemy.tag ?? '')) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && !enemy.mem.inkSummon && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  return { b, ink: b.stageInk, stage };
};
const place = (b, key, [row, col]) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [row, col], steps: [{ t: 'wait', s: 1e9 }], end: [row, col] } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};
const bb = (extra = []) => [{ key: 'key', value: 0, valueStr: INK_SYSTEM }, { key: 'ui_plugin_name', value: 0, valueStr: 'act49side_battle_ui_plugin' }, { key: 'print_initial_sp', value: 18 }, { key: 'print_sp', value: 38 },
  { key: 'print_dmg_to_enemy', value: 3000 }, { key: 'print_dmg_to_ally', value: 1000 }, { key: 'camp_tile_summon_enemy_id', value: 0, valueStr: 'enemy_10164_tjgxb' }, { key: 'char_yin_initial_sp', value: 5 }, { key: 'char_yin_sp', value: 10 }, ...extra]
  .map(x => ({ valueStr: null, ...x }));
const EXTRA = [{ key: 'rune_alias', value: 0, valueStr: 'env_rune' }, { key: 'camp_tile_summon_cnt', value: 1 }, { key: 'crisis_v2_comment', value: 1 }];

test('the Archive\'s rune: three more keys, and the Soldier tiles\' count read from it', () => {
  const rule = compileInkRule({ blackboard: bb(EXTRA) });
  assert.deepEqual([rule.initialSp, rule.sp, rule.campCount, rule.campEnemy], [18, 38, 1, 'enemy_10164_tjgxb']);
  assert.equal(compileInkRule({ blackboard: bb() }).campCount, 2);
  // All three, in their order, with their values: anything else is not this review's.
  assert.throws(() => compileInkRule({ blackboard: bb(EXTRA.slice(0, 2)) }), /Unsupported ink printing rule/);
  assert.throws(() => compileInkRule({ blackboard: bb([EXTRA[1], EXTRA[0], EXTRA[2]]) }), /Unsupported ink printing rule/);
  assert.throws(() => compileInkRule({ blackboard: bb([{ ...EXTRA[0], valueStr: 'other' }, EXTRA[1], EXTRA[2]]) }), /Unsupported ink printing rule/);
  assert.throws(() => compileInkRule({ blackboard: bb([EXTRA[0], { key: 'camp_tile_summon_cnt', value: 0 }, EXTRA[2]]) }), /Unsupported ink printing rule/);
  assert.throws(() => compileInkRule({ blackboard: bb([EXTRA[0], EXTRA[1], { key: 'crisis_v2_comment', value: 2 }]) }), /Unsupported ink printing rule/);
  assert.throws(() => compileInkRule({ blackboard: bb([...EXTRA, { key: 'more', value: 1 }]) }), /Unsupported ink printing rule/);
});

test('the Knife\'s cost rune, the contract branch and the level-by-level opening of the mode', async () => {
  const { receipt: level } = await loadStageRuleReceipt(fileURLToPath(new URL('..', import.meta.url)), ARCHIVE);
  const cost = level.runes.find(r => r.key === 'char_cost_add');
  assert.deepEqual([cost.professionMask, cost.buildableMask, cost.blackboard.map(x => x.valueStr ?? x.value)], ['TRAP', 'NONE', [INK_KNIFE, -10]]);
  const source = { slug: ARCHIVE, id: 'obt/crisis/v2/level_crisis_v2_05-01', stage_type: 'contingency_contract', variant: null };
  const rune = o => ({ ...level, runes: [level.runes[0], { ...cost, ...o }] });
  assert.deepEqual(compileStageRules(source, level).tokenCostAdd, { [INK_KNIFE]: -10 });
  assert.throws(() => compileStageRules(source, rune({ professionMask: 1023 })), /Invalid stage token cost rune/);
  assert.throws(() => compileStageRules(source, rune({ blackboard: [cost.blackboard[0]] })), /Invalid stage token cost rune/);
  assert.throws(() => compileStageRules(source, rune({ blackboard: [{ ...cost.blackboard[0], valueStr: 'char_123_fang' }, cost.blackboard[1]] })), /Invalid stage token cost rune/);
  // The branch: one 浪里玄条, the level's only branch, in a level of the printing.
  const act = { actionType: 'SPAWN', key: 'enemy_10168_tjgly', count: 1, managedByScheduler: false, routeIndex: 0, hiddenGroup: null, randomSpawnGroupKey: null };
  const lv = (o = {}, a = {}) => ({ runes: [{ key: 'env_system_new', blackboard: [{ key: 'key', valueStr: INK_SYSTEM }] }], extraRoutes: [{}], branches: { cai_fish: { phases: [{ actions: [{ ...act, ...a }] }] } }, ...o });
  assert.equal(inkContractBranch(lv()), true);
  for (const bad of [lv({ runes: [] }), lv({}, { count: 2 }), lv({}, { key: 'enemy_1007_slime' }), lv({}, { managedByScheduler: true }), lv({ extraRoutes: [] }), lv({ branches: { other: lv().branches.cai_fish } }), { ...lv(), branches: { ...lv().branches, more: {} } }])
    assert.equal(inkContractBranch(bad), false);
  // inkSupported takes that branch and no other, and no longer refuses a rewritten record (the general check has it).
  const tile = { tileKey: 'tile_character', heightType: 'LOWLAND', buildableType: 'MELEE', passableMask: 'ALL', effects: [], blackboard: [{ key: 'zi_tile_type', value: 0, valueStr: 'Empty' }] };
  const whole = o => ({ ...lv(), mapData: { tiles: [tile] }, predefines: { tokenCards: [], tokenInsts: [] }, enemyDbRefs: [{ id: 'enemy_10168_tjgly', overwrittenData: { attributes: { maxHp: { m_defined: true, m_value: 29000 } } } }], ...o });
  assert.equal(inkSupported(whole()), true); assert.equal(inkSupported(whole({ branches: { other: lv().branches.cai_fish } })), false);
  // The mode stays closed; this level alone is open, with its code from the mode's table.
  assert.deepEqual([...CONTRACT_BASE_LEVELS.keys()], [ARCHIVE]);
  assert.equal(stageModeOpen({ slug: ARCHIVE, stage_type: 'contingency_contract' }), true); assert.equal(stageModeOpen({ slug: 'level_crisis_v2_01-01', stage_type: 'contingency_contract' }), false);
  assert.deepEqual(contractStageSource({ slug: ARCHIVE, stage_type: 'contingency_contract', code: null, name: null }, { code: 'CCB#5-1' }), { slug: ARCHIVE, stage_type: 'contingency_contract', code: 'CCB#5-1', name: 'Ink-Stained Archive' });
  assert.equal(contractStageSource({ slug: ARCHIVE, stage_type: 'contingency_contract', code: null, name: null }, { code: 'CCB#5-1', name: 'From the table' }).name, 'From the table');
  assert.throws(() => contractStageSource({ slug: ARCHIVE, stage_type: 'contingency_contract', code: null, name: null }, {}), /Missing Contingency Contract stage code/);
  const open = manifest.stages.filter(s => s.mode === 'contingency_contract' && s.availability === 'available').map(s => [s.id, s.code, s.name]);
  assert.deepEqual(open, [[ARCHIVE, 'CCB#5-1', 'Ink-Stained Archive']]);
});

test('the base level: what the original level sends without a contract, with its rewritten records', async () => {
  const { stage } = await field();
  assert.deepEqual([stage.rules.inkPrint.initialSp, stage.rules.inkPrint.sp, stage.rules.inkPrint.campCount], [18, 38, 1]);
  assert.deepEqual(stage.tokens.find(t => t.unitId === INK_KNIFE).cost, 10);
  const s = k => { const e = stage.enemies[k]; return [e.stats.maxHp, e.stats.atk, e.stats.def, e.stats.res, e.stats.moveSpeed]; };
  assert.deepEqual(s('enemy_10164_tjgxb'), [3500, 300, 180, 5, 1]); assert.deepEqual(s('enemy_10167_tjgsfj_2').slice(0, 1).concat(s('enemy_10167_tjgsfj_2')[3]), [10000, 50]);
  assert.equal(stage.enemies.enemy_10168_tjgly.stats.maxHp, 29000); assert.deepEqual(s('enemy_1123_spsbr_2').filter((_, i) => [0, 1, 4].includes(i)), [3500, 330, 1.2]);
  assert.equal(stage.enemies.enemy_1123_spsbr_2.talents.bb['yinyang.dynamic'], -1); assert.equal(stage.enemies[INK_FRIEND].talents.bb['1.cost'], 5);
  // Serious 'Bitey' starts with neither attribute (-1), and this field gives none: its hit is its plain ATK.
  {
    const { b } = await field(), bitey = place(b, 'enemy_1123_spsbr_2', [6, 2]);
    const { huiMingOf } = await import('../server/sim/content/arkpedia-hui-ming.js');
    wait(b, .2); assert.equal(huiMingOf(bitey), null); assert.equal(bitey.s.atk, 330);
  }
  // Nothing of the five hidden groups, and no 旺财: 25 + 10 + 4.
  // (旺财's record is in the stage for the contract that sends it; the base waves never do.)
  assert.ok(stage.enemies[WEALTH[0]]);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  b.life = 9999; const seen = {};
  b.on('enemySpawn', ({ enemy }) => { if (!/^stage-ink:/.test(enemy.tag ?? '')) seen[enemy.defId] = (seen[enemy.defId] ?? 0) + 1; });
  until(b, () => false, 1200);
  assert.equal(b.finished, true); assert.equal(b.total, 39); assert.deepEqual(b.errors, []);
  assert.deepEqual(seen, { enemy_1123_spsbr_2: 12, enemy_10166_tjgdlb: 10, enemy_10167_tjgsfj_2: 9, enemy_10169_tjgtsz_2: 4, enemy_10168_tjgly: 4 });
});

test('in the Archive a Soldier tile summons one 操戈, and a carrier gives 5 DP', async () => {
  const { b, ink } = await field();
  const empty = [...ink.tiles.values()].find(t => t.character === 'Empty' && !t.special);
  assert.equal(ink.write(empty.row, empty.col, 'Camp'), true);
  const soldiers = []; b.on('enemySpawn', ({ enemy }) => { if (/^stage-ink:/.test(enemy.tag ?? '') && enemy.defId === 'enemy_10164_tjgxb') soldiers.push(b.time); });
  until(b, () => ink.prints >= 1, 60); near(b.time, 20, '18 of 38'); wait(b, 1.5);
  assert.equal(soldiers.length, 1);
  const p = b.getPlayer('arkpedia'); let last = p.dp, gain = [];
  const carriers = [...b.neutralUnits].filter(e => e.defId === INK_FRIEND && e.alive); assert.ok(carriers.length >= 1);
  while (carriers.some(e => e.alive) && b.time < 90) { b.step(); if (p.dp - last > 3) gain.push(Math.round(p.dp - last)); last = p.dp; }
  assert.ok(gain.length >= 1 && gain.every(g => g === 5), `DP gains ${gain}`);
});

const frogRecord = (key, override = null) => withCompiledEnemyRuntime(applyStageEnemyBlackboard(clone(records[key].levels[0]), override));
test('旺财 and 招财 are reviewed from their pinned prefabs, and a level may rewrite their shot', () => {
  for (const key of WEALTH) assert.equal(wealthNative(records[key].levels[0], nativeComponents(native, key)), true, key);
  const p = wealthParams(records[WEALTH[0]].levels[0]);
  assert.deepEqual([p.range, p.scale, p.prey.radius, p.prey.cooldown, p.prey.initial, p.prey.ids], [2.5, 2, 1.5, 4, 2, [...WEALTH_PREY]]);
  near(p.shot.duration, 1.6333, 'shot clip', 1e-3); near(p.shot.at, .5667, 'shot event', 1e-3); near(p.preyClip.duration, 2, 'prey clip', 1e-3); near(p.preyClip.at, .7, 'prey event', 1e-3);
  // The Archive's rewriting: the scale and the one target.
  const archive = { level: 0, blackboard: [{ key: 'Attack.attack@max_target', value: 1, valueStr: null }, { key: 'Attack.attack@atk_scale', value: 1.5, valueStr: null }] };
  const r = frogRecord(WEALTH[0], archive);
  assert.equal(r.runtimeFeatures.entries.find(x => x.id === 'skill:Prey').ability.params.scale, 1.5);
  assert.throws(() => frogRecord(WEALTH[0], { level: 0, blackboard: [{ key: 'Attack.attack@max_target', value: 2, valueStr: null }] }), /Unsupported injected enemy parameter/);
  const changed = clone(native), text = JSON.stringify(changed).replaceAll('enemy_cjfrog_hit[end]', 'enemy_cjfrog_hit[none]');
  assert.equal(wealthNative(records[WEALTH[0]].levels[0], nativeComponents(JSON.parse(text), WEALTH[0])), false);
});

test('旺财 shoots its one coin at range, then only fights what blocks it; Prey gives the coin back', async () => {
  // 无谓 and 饮啄 are not built: a 饷事 stands in for the prey in this test (the frog's list is set to it here only).
  const { b } = await field(stage => { const r = frogRecord(WEALTH[0]); r.runtimeFeatures.entries.find(x => x.id === 'skill:Prey').ability.params.prey.ids = [INK_FRIEND]; stage.enemies[WEALTH[0]] = r; });
  // A road tile and an operator two tiles away (inside 2.5), another out of reach.
  const spot = [...b.stageInk.tiles.values()].find(t => t.character === 'Empty' && !t.special && b.stageInk.tiles.get(`${t.row},${t.col + 1}`)?.character === 'Empty' && !b.stageInk.tiles.get(`${t.row},${t.col + 1}`).special);
  assert.ok(spot, 'two empty tiles side by side');
  const op = b._deployOperator('char_123_fang', spot.row, spot.col + 1, 'LEFT', { fromSkill: true }); op.profile.noAttack = true;
  const hits = []; b.on('damaged', c => { if (c.target.kind === 'op') hits.push({ t: b.time, amount: c.amount, tags: c.dmg?.tags ?? [] }); });
  b.stageInk.sp = -1e6;
  const frog = place(b, WEALTH[0], [spot.row, spot.col - 1 >= 0 ? spot.col - 1 : spot.col]); const t0 = b.time;
  assert.equal(frog.mem.wealthCoin, true);
  until(b, () => hits.length >= 1, t0 + 5);
  near(hits[0].t, t0 + .5667, 'the shot lands at the clip\'s event', .08); assert.ok(hits[0].tags.includes('wealthCoin'));
  const expected = Math.max(frog.s.atk * 2 - op.s.def, frog.s.atk * 2 * .05); near(hits[0].amount, expected, 'ATK x2 Physical', 1);
  until(b, () => frog.mem.wealthCoin === false, t0 + 5); near(b.time, t0 + 1.6333, 'no coin once the attack ends', .08);
  // No second shot: it has no coin and nothing blocks it.
  const n = hits.length; wait(b, 8); assert.equal(hits.filter(h => h.tags.includes('wealthCoin')).length, 1); assert.equal(hits.length, n);
  if (!op.alive) { const next = b._deployOperator('char_208_melan', spot.row, spot.col + 1, 'LEFT', { fromSkill: true }); next.profile.noAttack = true; wait(b, 8); assert.equal(hits.length, n, 'no coin: a new target in range is left alone'); b._remove(next, 'withdraw', null, true); }
  // Prey: a 无谓 within 1.5 is taken, and the coin is back when the cast ends.
  // (The shot may have felled the first operator: another stands in its place for the second coin.)
  if (!op.alive) { const next = b._deployOperator('char_122_beagle', spot.row, spot.col + 1, 'LEFT', { fromSkill: true }); next.profile.noAttack = true; }
  const food = place(b, INK_FRIEND, [frog.y, frog.x]); b.addBuff(food, { key: 'test:hold', persist: true, flags: { noMove: true } }); const t1 = b.time;
  until(b, () => !food.alive, t1 + 6); near(b.time, t1 + .7, 'taken at the Skill clip\'s event (the 4 s clock had run out)', .1);
  until(b, () => frog.mem.wealthCoin === true, t1 + 6); near(b.time, t1 + 2, 'coin back at the cast\'s end', .1);
  until(b, () => hits.filter(h => h.tags.includes('wealthCoin')).length === 2, b.time + 6);
  assert.equal(hits.filter(h => h.tags.includes('wealthCoin')).length, 2);
  assert.deepEqual(b.errors, []);
});
