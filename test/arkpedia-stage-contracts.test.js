// SPDX-License-Identifier: GPL-3.0-or-later
// The contracts of Ink-Stained Archive (shared/arkpedia/stage-contracts.js; source data/arkpedia-ccb-contracts.json).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { contractRune, contractRunes, applyStageContracts, applyContractsToData, stageContractList } from '../shared/arkpedia/stage-contracts.js';
import { compileStageRules } from '../shared/arkpedia/stage-rules.js';
import { stageSquadLimit } from '../shared/arkpedia/stage-roster.js';
import { INK_KNIFE, INK_CARD_OF } from '../shared/arkpedia/stage-ink.js';
import { nativeStageRuleReviewed, withEnemyImmunities } from '../shared/arkpedia/stage-native-rules.js';
import { CCB_ARCHIVE, CCB_LEVELS } from '../tools/arkpedia/ccb-contracts.mjs';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), source = await read('../data/arkpedia-ccb-contracts.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const ARCHIVE = 'level_crisis_v2_05-01', OPS = ['char_123_fang', 'char_208_melan', 'char_122_beagle', 'char_124_kroos', 'char_120_hibisc', 'char_121_lava'];
const base = await loader.load(manifest.stages.find(s => s.id === ARCHIVE));
const withContracts = ids => applyStageContracts(base, ids, compileStageRules);
const battle = stage => { const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.filter(k => mvp.operators[k]).map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 }); b.autoFinish = false; return b; };
const battle2 = ids => { const b = battle(withContracts(ids)); b.setViewport('fullscreen-workspace'); b.step(); b.life = 99; b.getPlayer('arkpedia').dp = 99; return b; };
const still = (b, id, at = [6, 2]) => b.spawnEnemy(id, { pos: at, countInTotal: false, route: { start: at, steps: [{ t: 'wait', s: 1e9 }], end: at } });

test('the contract source is a copy of one level\'s slice, with its origin and its own digest', () => {
  assert.deepEqual(Object.keys(source.levels), Object.keys(CCB_LEVELS));
  assert.equal(source.source.repository, CCB_ARCHIVE.repository); assert.ok(source.source.commit.startsWith(CCB_ARCHIVE.commit)); assert.equal(source.source.path, CCB_ARCHIVE.path);
  assert.match(source.source.upstream, /OpenBachelorS/);
  assert.equal(source.digest, createHash('sha256').update(JSON.stringify(source.levels)).digest('hex'), 'the copy was not edited by hand');
  const level = source.levels[ARCHIVE], all = level.groups.flatMap(g => g.contracts);
  assert.deepEqual([level.map.id, level.map.name, level.groups.length, all.length], ['crisis_v2_05-01', 'Ink-Stained Archive', 9, 64]);
  assert.equal(new Set(all.map(c => c.runeId)).size, 64);
  // Of a selector, only these three fields are in this level's contracts.
  assert.deepEqual([...new Set(all.flatMap(c => c.effects.flatMap(e => Object.keys(e.selector))))].sort(), ['buildableMask', 'heightTypeMask', 'professionMask']);
});

test('a contract\'s rune becomes a level rune only with the selector its kind is known with', () => {
  const rune = (key, selector, blackboard = [{ key: 'value', value: 1 }]) => ({ key, selector, blackboard });
  assert.deepEqual(contractRune(rune('global_lifepoint', { heightTypeMask: 3 })), { difficultyMask: 'ALL', key: 'global_lifepoint', professionMask: 1023, buildableMask: 'ALL', blackboard: [{ key: 'value', value: 1, valueStr: null }] });
  assert.deepEqual(contractRune(rune('char_cost_mul', { professionMask: 17, buildableMask: 3, heightTypeMask: 3 })).professionMask, 17);
  assert.deepEqual([contractRune(rune('char_cost_add', { professionMask: 256, heightTypeMask: 3 })).professionMask, contractRune(rune('char_cost_add', { professionMask: 256, heightTypeMask: 3 })).buildableMask], ['TRAP', 'NONE']);
  assert.deepEqual(contractRune(rune('global_forbid_location', {}, [{ key: 'location', valueStr: '(1,1)' }])).blackboard, [{ key: 'location', value: 0, valueStr: '(1,1)' }]);
  for (const bad of [rune('global_lifepoint', { professionMask: 1023, buildableMask: 3, heightTypeMask: 3 }), rune('char_attribute_additive_mul', { heightTypeMask: 3 }), rune('char_cost_mul', { heightTypeMask: 3 }),
    rune('char_cost_add', { professionMask: 1023, buildableMask: 3 }), rune('global_lifepoint', { heightTypeMask: 3, enemyIdFilter: ['x'] }), rune('global_lifepoint', { heightTypeMask: 1 }), rune('some_new_rune', { heightTypeMask: 3 }),
    rune('env_gbuff_new_with_verify', { heightTypeMask: 3 })]) assert.throws(() => contractRune(bad), /Unsupported contract selector/);
});

test('the stage carries its 64 contracts, each built or with the reason it is not', () => {
  const list = stageContractList(base);
  assert.equal(list.length, 64); assert.deepEqual(list.filter(c => !c.built).map(c => `${c.id}: ${c.reason}`), [], 'all 64 are built');
  assert.ok(list.filter(c => !c.built).every(c => typeof c.reason === 'string' && c.reason && !c.runes));
  assert.ok(list.filter(c => c.built).every(c => c.runes.length >= 1));
  assert.deepEqual(base.contracts.origin, { repository: source.source.repository, commit: source.source.commit, path: source.source.path, digest: source.digest });
  assert.equal(base.contracts.tokenBase[INK_KNIFE], 20);
  // What the contracts are compiled from is exactly the stage's own rules.
  assert.deepEqual(compileStageRules(base.contracts.source, base.contracts.receipt), base.rules);
});

test('a selection is refused unless every contract is known, built, and compatible with the others', () => {
  assert.equal(withContracts([]), base);
  assert.throws(() => withContracts(['no_such_contract']), /Unknown contract: no_such_contract/);
  assert.throws(() => withContracts(['char_hp_1', 'char_hp_1']), /chosen twice/);
  assert.throws(() => withContracts(['char_hp_1', 'char_hp_2']), /Contracts of one group: char_hp_1, char_hp_2/);
  assert.throws(() => withContracts(['global_squadnum_2', 'global_pcharnum_2']), /exclude each other/);
  // A contract that is not built is refused, alone or among built ones (while any is left unbuilt).
  const unbuilt = stageContractList(base).find(c => !c.built);
  if (unbuilt) { assert.throws(() => withContracts([unbuilt.id]), new RegExp(`Contract not built: ${unbuilt.id}`)); assert.throws(() => withContracts(['char_hp_1', unbuilt.id]), /Contract not built/); }
  assert.throws(() => applyStageContracts({ ...base, contracts: { ...base.contracts, groups: base.contracts.groups.map(g => ({ ...g, contracts: g.contracts.map(c => c.id === 'char_hp_1' ? { ...c, built: false, reason: 'test' } : c) })) } }, ['char_hp_1'], compileStageRules), /Contract not built: char_hp_1/);
  assert.throws(() => applyStageContracts(base, 'char_hp_1', compileStageRules), /Invalid contract selection/);
  assert.throws(() => applyStageContracts(base, ['char_hp_1']), /need the rule compiler/);
  assert.throws(() => applyStageContracts({ ...base, contracts: undefined }, ['char_hp_1'], compileStageRules), /no contracts/);
  // A stage whose rules were changed by something else is not recompiled over.
  assert.throws(() => applyStageContracts({ ...base, rules: { ...base.rules, enemyAdd: { def: 1 } } }, ['char_hp_1'], compileStageRules), /not its level's own/);
  const applied = withContracts(['char_hp_1', 'global_lifepoint_1']);
  assert.deepEqual(applied.contractsChosen, { ids: ['char_hp_1', 'global_lifepoint_1'], score: 20 + 30 });
  assert.notEqual(applied, base); assert.equal(base.battle.max_life, 3, 'the base stage is left as it was');
});

test('each battle-rule contract does what its text says', () => {
  const plain = battle(base);
  assert.deepEqual([plain.life, plain.unitLimit, stageSquadLimit(base)], [3, 9, 13]);
  // Life Points, deployment limit, squad limit.
  assert.equal(battle(withContracts(['global_lifepoint_1'])).life, 1);
  assert.deepEqual([battle(withContracts(['global_pcharnum_1'])).unitLimit, battle(withContracts(['global_pcharnum_2'])).unitLimit], [7, 5]);
  assert.deepEqual([stageSquadLimit(withContracts(['global_squadnum_1'])), stageSquadLimit(withContracts(['global_squadnum_2']))], [10, 7]);
  // Natural DP: the interval is multiplied, so the rate is divided.
  const gain = ids => { const b = battle(withContracts(ids)), p = b.getPlayer('arkpedia'), d0 = p.dp; while (b.time < 8) b.step(); return p.dp - d0; };
  const g0 = gain([]);
  for (const [id, scale] of [['global_costrecovery_1', 1.333], ['global_costrecovery_2', 2], ['global_costrecovery_3', 4]]) assert.ok(Math.abs(gain([id]) - g0 / scale) < .2, `${id}: ${gain([id])} vs ${g0 / scale}`);
  // Costs: Guards and Supporters (mask 17), Casters and Specialists (mask 96) twice as dear; the Knife +10; the Mountain card +20.
  const cost = (ids, id) => battle(withContracts(ids)).cost(id);
  assert.equal(cost(['char_cost_guard_1'], 'char_208_melan'), 2 * cost([], 'char_208_melan')); assert.equal(cost(['char_cost_guard_1'], 'char_123_fang'), cost([], 'char_123_fang'), 'a Vanguard is not a Guard');
  assert.equal(cost(['char_cost_guard_1'], 'char_124_kroos'), cost([], 'char_124_kroos'));
  assert.equal(cost(['char_cost_mage_1'], 'char_121_lava'), 2 * cost([], 'char_121_lava')); assert.equal(cost(['char_cost_mage_1'], 'char_208_melan'), cost([], 'char_208_melan'));
  const token = (stage, id) => stage.tokens.find(t => t.unitId === id).cost;
  assert.deepEqual([token(base, INK_KNIFE), token(withContracts(['tjgsd_cost_1']), INK_KNIFE)], [10, 20]);
  assert.deepEqual([token(base, INK_CARD_OF.Highland), token(withContracts(['highland_losthp_1']), INK_CARD_OF.Highland), token(withContracts(['highland_losthp_1']), INK_KNIFE)], [0, 20, 10]);
  // Redeployment time x1.75.
  assert.deepEqual(withContracts(['char_respawntime_p2']).rules.allyCards, [{ attribute: 'respawnTime', professionMask: 1023, buildableMask: 3, scale: 1.75 }]);
  // Tiles that take nothing.
  const closed = ids => [...battle(withContracts(ids)).stageForbiddenTiles].sort();
  assert.deepEqual(closed([]), []); assert.deepEqual(closed(['forbid_location_1']), ['4,10', '5,9', '6,5']); assert.deepEqual(closed(['forbid_location_2']), ['3,6', '4,10', '5,10', '5,6', '5,9', '6,5']);
  // (4,10) is an empty character tile: open in the level, closed by the contract to an operator and to the Knife.
  { const open = battle(base), shut = battle(withContracts(['forbid_location_1'])); open.step(); shut.step(); open.getPlayer('arkpedia').dp = shut.getPlayer('arkpedia').dp = 99;
    assert.equal(open._placementError('char_208_melan', 4, 10, { fromSkill: true }), null); assert.notEqual(shut._placementError('char_208_melan', 4, 10, { fromSkill: true }), null);
    assert.equal(open.tokenPlacementError(INK_KNIFE, 4, 10), ''); assert.match(shut.tokenPlacementError(INK_KNIFE, 4, 10), /unavailable/); }
  // Operators' HP and ATK, scaled as they are deployed.
  const stats = ids => { const b = battle(withContracts(ids)); b.step(); const row = [...b.stageInk.tiles.values()].find(t => t.character === 'Empty' && !t.special); const u = b._deployOperator('char_208_melan', row.row, row.col, 'RIGHT', { fromSkill: true }); return [u.s.maxHp, u.s.atk]; };
  const [hp, atk] = stats([]);
  assert.deepEqual(stats(['char_hp_1']).map(Math.round), [Math.round(hp * .8), Math.round(atk)]); assert.deepEqual(stats(['char_hp_2', 'char_atk_2']).map(Math.round), [Math.round(hp * .7), Math.round(atk * .7)]);
  assert.deepEqual(stats(['char_atk_1']).map(Math.round), [Math.round(hp), Math.round(atk * .8)]);
});

test('the enemy-number contracts scale and add onto the level\'s own records; scales of one kind add up', () => {
  const stat = (ids, id, key) => withContracts(ids).enemies[id].stats[key], S = (id, key) => base.enemies[id].stats[key];
  const DLB = 'enemy_10166_tjgdlb', XB = 'enemy_10164_tjgxb', TSZ = 'enemy_10169_tjgtsz_2', LY = 'enemy_10168_tjgly', SFJ = 'enemy_10167_tjgsfj_2', CB = 'enemy_3012_tjgcb';
  const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-6, `${text}: ${a} vs ${b}`);
  // Every enemy.
  for (const id of Object.keys(base.enemies)) { near(stat(['enemy_atk_1'], id, 'atk'), S(id, 'atk') * 1.4, id); near(stat(['enemy_atk_2'], id, 'atk'), S(id, 'atk') * 1.6, id);
    near(stat(['enemy_hp_1'], id, 'maxHp'), S(id, 'maxHp') * 1.6, id); near(stat(['enemy_def_1'], id, 'def'), S(id, 'def') + 200, id); near(stat(['enemy_hp_1'], id, 'atk'), S(id, 'atk'), id); }
  // The named ones, and nobody else.
  near(stat(['tjgdlb_atkhp_1'], DLB, 'atk'), S(DLB, 'atk') * 1.9, '拔山 ATK'); near(stat(['tjgdlb_atkhp_1'], DLB, 'maxHp'), S(DLB, 'maxHp') * 1.7, '拔山 HP'); near(stat(['tjgdlb_atkhp_1'], XB, 'atk'), S(XB, 'atk'), 'others');
  near(stat(['tjgxb_atkdef_1'], XB, 'atk'), S(XB, 'atk') * 2, '操戈 ATK'); near(stat(['tjgxb_atkdef_1'], XB, 'def'), S(XB, 'def') * 2, '操戈 DEF'); near(stat(['tjgxb_hp_1'], XB, 'maxHp'), S(XB, 'maxHp') * 2.2, '操戈 HP');
  near(stat(['tsz_atk_1'], TSZ, 'atk'), S(TSZ, 'atk') * 2, '云中墨贼 ATK'); near(stat(['tsz_hp_1'], TSZ, 'maxHp'), S(TSZ, 'maxHp') * 2, '云中墨贼 HP');
  near(stat(['tsz_defres_1'], TSZ, 'def'), S(TSZ, 'def') * 1.7, '云中墨贼 DEF'); near(stat(['tsz_defres_1'], TSZ, 'res'), S(TSZ, 'res') + 50, '云中墨贼 RES');
  near(stat(['tjgsfj_hpatk_1'], SFJ, 'maxHp'), S(SFJ, 'maxHp') * 2, '挟潮 HP'); near(stat(['tjgsfj_hpatk_1'], SFJ, 'atk'), S(SFJ, 'atk') * 2, '挟潮 ATK');
  near(stat(['lyfrog_atk_1'], LY, 'atk'), S(LY, 'atk') * 2, '浪里玄条 ATK'); near(stat(['ly_defres_1'], LY, 'def'), S(LY, 'def') + 200, '浪里玄条 DEF'); near(stat(['ly_defres_1'], LY, 'res'), S(LY, 'res') + 30, '浪里玄条 RES');
  near(stat(['ly_weight_1'], LY, 'massLevel'), S(LY, 'massLevel') + 3, '浪里玄条 weight'); near(stat(['lyfrog_defweight_1'], LY, 'def'), S(LY, 'def') + 300, 'DEF'); near(stat(['lyfrog_defweight_1'], LY, 'massLevel'), S(LY, 'massLevel') + 2, 'weight');
  // Same-kind scales add, then the additions: +60% and +100% is x2.6, not x3.2; DEF x1.7 then +200.
  near(stat(['enemy_atk_2', 'tsz_atk_1'], TSZ, 'atk'), S(TSZ, 'atk') * 2.6, 'sum of scales'); near(stat(['enemy_atk_2', 'tsz_atk_1'], XB, 'atk'), S(XB, 'atk') * 1.6, 'the global one alone');
  near(stat(['tsz_defres_1', 'enemy_def_1'], TSZ, 'def'), S(TSZ, 'def') * 1.7 + 200, 'scale, then add');
  // In a battle: the spawned unit has the numbers. A 饷事 is an enemy record like any other: with +60% HP it has 4,800
  // and the stamps' 3,000 no longer remove it. [inference: "all enemies" is every enemy record of the level]
  const b = battle(withContracts(['enemy_hp_1', 'tjgxb_atkdef_1'])); b.life = 99;
  const e = b.spawnEnemy(XB, { pos: [6, 2], countInTotal: false, route: { start: [6, 2], steps: [{ t: 'wait', s: 1e9 }], end: [6, 2] } });
  near(e.s.maxHp, 3500 * 1.6, 'spawned HP'); near(e.s.atk, 300 * 2, 'spawned ATK'); near(e.s.def, 180 * 2, 'spawned DEF');
  assert.equal(withContracts(['enemy_hp_1']).enemies[CB].stats.maxHp, 4800);
  assert.equal(base.enemies[XB].stats.atk, 300, 'the base stage is left as it was');
});

test('the five hidden-group contracts send what the level file holds for them, compiled by the wave compiler itself', () => {
  assert.deepEqual(base.contracts.hiddenGroups, ['bashan', 'thief2', 'thief1', 'frog', 'fish']);
  assert.equal(Object.keys(base.contracts.groupWaves).length, 31, 'every set of the five but the empty one');
  const run = ids => { const stage = withContracts(ids), b = battle(stage); b.autoFinish = true; b.life = 9999; const seen = {};
    b.on('enemySpawn', ({ enemy }) => { if (!/^stage-ink:/.test(enemy.tag ?? '')) seen[enemy.defId] = (seen[enemy.defId] ?? 0) + 1; });
    while (!b.finished && b.time < 1500) b.step();
    assert.equal(b.finished, true, ids.join()); assert.deepEqual(b.errors, []);
    return { total: b.total, seen, stage }; };
  const plain = run([]);
  assert.deepEqual([plain.total, plain.seen.enemy_10166_tjgdlb, plain.seen.enemy_10169_tjgtsz_2, plain.seen.enemy_10168_tjgly, plain.seen.enemy_10058_cjfrog], [39, 10, 4, 4, undefined]);
  for (const [id, key, more] of [['tjgdlb_hidden_1', 'enemy_10166_tjgdlb', 2], ['tsz_hidden_1', 'enemy_10169_tjgtsz_2', 3], ['tsz_hidden_2', 'enemy_10169_tjgtsz_2', 2], ['ly_hidden_1', 'enemy_10168_tjgly', 6], ['frog_hidden_1', 'enemy_10058_cjfrog', 5]]) {
    const r = run([id]);
    assert.equal(r.total, 39 + more, id); assert.equal(r.seen[key], (plain.seen[key] ?? 0) + more, id);
    assert.deepEqual(Object.fromEntries(Object.entries(r.seen).filter(([k]) => k !== key)), Object.fromEntries(Object.entries(plain.seen).filter(([k]) => k !== key)), `${id}: nothing else changes`);
  }
  const all = run(['tjgdlb_hidden_1', 'tsz_hidden_1', 'tsz_hidden_2', 'ly_hidden_1', 'frog_hidden_1']);
  assert.equal(all.total, 57); assert.deepEqual(all.stage.rules.hiddenGroups, { bashan: true, thief2: true, thief1: true, frog: true, fish: true });
  // thief1's three are on the field from the start.
  const early = battle(withContracts(['tsz_hidden_1'])); while (early.time < 1) early.step();
  assert.equal(early.enemies.filter(e => e.alive && e.defId === 'enemy_10169_tjgtsz_2').length, 3);
  // The base stage's own waves are untouched, and 旺财's record is in the stage for the contract that sends it:
  // the level's rewriting gives it range 3.75 (2.5 x 1.5, as that contract's text says) and a shot of x1.5.
  assert.equal(base.geometry.waves[0].spawns.length, 23);
  const frog = base.enemies.enemy_10058_cjfrog.runtimeFeatures.entries.find(x => x.id === 'skill:Prey').ability.params;
  assert.deepEqual([frog.range, frog.scale], [3.75, 1.5]);
  // Enemy numbers reach it too.
  assert.equal(withContracts(['frog_hidden_1', 'lyfrog_atk_1']).enemies.enemy_10058_cjfrog.stats.atk, 2400);
});

test('旺财 in the Archive shoots at 3.75, and never at a Ridge', () => {
  const b = battle(withContracts(['frog_hidden_1'])); b.life = 9999; b.stageInk.sp = -1e6;
  b.on('enemySpawn', ({ enemy }) => { if (!enemy.mem.testKeep) b.after(0, () => enemy.alive && !enemy.mem.testKeep && !/^stage-ink:/.test(enemy.tag ?? '') && b._remove(enemy, 'withdraw', null, true)); });
  b.step();
  // The level's Mountain tile is (2,1): a Ridge on it, and 旺财 two tiles away with nobody else in reach.
  const hill = [...b.stageInk.tiles.values()].find(t => t.character === 'Highland'); assert.deepEqual([hill.row, hill.col], [2, 1]);
  const ridge = b.stageInk.ridge(hill); assert.ok(ridge?.alive);
  const frog = b.spawnEnemy('enemy_10058_cjfrog', { pos: [4, 1], countInTotal: false, route: { start: [4, 1], steps: [{ t: 'wait', s: 1e9 }], end: [4, 1] } }); frog.mem.testKeep = true;
  const hp = ridge.hp; while (b.time < 8) b.step();
  assert.equal(frog.mem.wealthCoin, true, 'it keeps its coin: a Ridge is no target of a ranged attack'); assert.equal(ridge.hp, hp);
  // An operator 3.6 tiles away is in reach (2.5 would not be), and takes ATK x1.5.
  const op = b._deployOperator('char_122_beagle', 1, 3, 'LEFT', { fromSkill: true }); op.profile.noAttack = true;
  assert.ok(Math.hypot(op.y - frog.y, op.x - frog.x) > 2.5 && Math.hypot(op.y - frog.y, op.x - frog.x) <= 3.75);
  const hits = []; b.on('damaged', c => { if (c.target === op && c.dmg?.tags?.includes('wealthCoin')) hits.push(c.amount); });
  const t = b.time; while (b.time < t + 3) b.step();
  assert.equal(hits.length, 1); assert.ok(Math.abs(hits[0] - Math.max(1200 * 1.5 - op.s.def, 1200 * 1.5 * .05)) < 1, `hit ${hits[0]}`);
  assert.equal(frog.mem.wealthCoin, false); assert.deepEqual(b.errors, []);
});

test('the printing\'s own contracts: two 操戈 a tile, two tiles that start as Soldier tiles, 浪里玄条 kept from the Knife', () => {
  const run = (ids, until) => { const b = battle(withContracts(ids)); b.life = 9999;
    b.on('enemySpawn', ({ enemy }) => { if (!enemy.mem.testKeep && !/^stage-ink:/.test(enemy.tag ?? '')) b.after(0, () => enemy.alive && !enemy.mem.testKeep && b._remove(enemy, 'withdraw', null, true)); });
    b.step(); until?.(b); return b; };
  const soldiers = b => { const seen = []; b.on('enemySpawn', ({ enemy }) => { if (/^stage-ink:/.test(enemy.tag ?? '') && enemy.defId === 'enemy_10164_tjgxb') seen.push([Math.round(enemy.y), Math.round(enemy.x)]); }); return seen; };
  // Soldier count: one a tile in the level, two with the contract (it sets the printing rune's own number).
  assert.deepEqual([base.rules.inkPrint.campCount, withContracts(['tjgxb_cnt_1']).rules.inkPrint.campCount], [1, 2]);
  // Tiles (3,6) and (4,10) are empty character tiles in the level; the contract writes Soldier on both.
  const plain = run([]); assert.deepEqual([plain.stageInk.character(3, 6), plain.stageInk.character(4, 10)], ['Empty', 'Empty']);
  const b = run(['char_tile_bing_1', 'tjgxb_cnt_1']); assert.deepEqual([b.stageInk.character(3, 6), b.stageInk.character(4, 10)], ['Camp', 'Camp']);
  const seen = soldiers(b); while (b.stageInk.prints < 1 && b.time < 60) b.step(); const t = b.time; while (b.time < t + 2) b.step();
  assert.deepEqual(seen, [[3, 6], [3, 6], [4, 10], [4, 10]], 'bottom row first, two each');
  const one = run(['char_tile_bing_1']), seenOne = soldiers(one); while (one.stageInk.prints < 1 && one.time < 60) one.step(); const t1 = one.time; while (one.time < t1 + 2) one.step();
  assert.deepEqual(seenOne, [[3, 6], [4, 10]]);
  // 浪里玄条 under ly_bookimmune_1: ATK x2, and the Knife on its tile cuts nothing.
  const kept = withContracts(['ly_bookimmune_1']); assert.equal(kept.rules.inkPrint.carpKept, true); assert.equal(kept.enemies.enemy_10168_tjgly.stats.atk, 1100);
  for (const [ids, dies] of [[[], true], [['ly_bookimmune_1'], false]]) {
    const k = run(ids); k.stageInk.sp = -1e6; k.getPlayer('arkpedia').dp = 99;
    const row = [...k.stageInk.tiles.values()].find(x => x.character === 'Empty' && !x.special && k.stageInk.tiles.get(`${x.row},${x.col + 1}`)?.character === 'Empty');
    const fish = k.spawnEnemy('enemy_10168_tjgly', { pos: [row.row, row.col], countInTotal: false, route: { start: [row.row, row.col], steps: [{ t: 'move', p: [row.row, row.col + 1] }, { t: 'wait', s: 1e9 }], end: [row.row, row.col + 1] } }); fish.mem.testKeep = true;
    while (k.stageInk.fish.size < 1 && k.time < 10) k.step();
    const [key] = k.stageInk.fish.keys(), [r, c] = key.split(',').map(Number);
    k.deployToken(INK_KNIFE, r, c); const t2 = k.time; while (k.time < t2 + 1.2) k.step();
    assert.equal(fish.alive, !dies, ids.join() || 'base'); assert.equal(k.stageInk.character(r, c), dies ? 'Empty' : 'Carp'); assert.equal(k.stageInk.held, null); assert.equal(k.mvpStageTokens.get(INK_KNIFE), 1);
    assert.deepEqual(k.errors, []);
  }
  // Elemental resistances +30 for every enemy.
  for (const id of Object.keys(base.enemies)) for (const key of ['elementRes', 'elementDmgRes']) assert.equal(withContracts(['enemy_element_res_1']).enemies[id].stats[key], base.enemies[id].stats[key] + 30, `${id}.${key}`);
});

test('the client\'s path: the battle data, not only the stage, carries a chosen set', () => {
  // As the client holds it after loading a stage: the stage, and its enemy records beside the embedded ones.
  const data = { ...mvp, stage: base, enemies: { ...mvp.enemies, ...base.enemies } };
  applyContractsToData(data, ['enemy_hp_1', 'frog_hidden_1', 'tjgsd_cost_1'], compileStageRules);
  assert.deepEqual(data.stage.contractsChosen, { ids: ['enemy_hp_1', 'frog_hidden_1', 'tjgsd_cost_1'], score: 20 + 20 + 10 });
  const b = new StandardBattle(data, { operators: OPS.filter(k => mvp.operators[k]).map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  assert.equal(b.total, 44); assert.equal(data.stage.tokens.find(x => x.unitId === INK_KNIFE).cost, 20);
  let first = null; b.on('enemySpawn', ({ enemy }) => { first ??= enemy; });
  while (!first && b.time < 30) b.step();
  assert.equal(first.s.maxHp, base.enemies[first.defId].stats.maxHp * 1.6, 'the spawned enemy has the contract\'s HP');
  // No contract: the same object, nothing replaced.
  const plain = { ...mvp, stage: base, enemies: { ...mvp.enemies, ...base.enemies } }, kept = plain.enemies;
  applyContractsToData(plain, [], compileStageRules); assert.equal(plain.stage, base); assert.equal(plain.enemies, kept);
});

test('enemy buffs: damage taken less, 操戈 that cannot be blocked, and immunities written onto the records', async () => {
  for (const key of ['stunimmue', 'frozenimmue', 'attractedimmune', 'enemy_block_free', 'enemy_damage_scale[phy][additive]', 'enemy_damage_scale[mag][additive]']) assert.equal(nativeStageRuleReviewed(key), true, key);
  const evidence = await read('../data/arkpedia-native-stage-rules.json'), changed = structuredClone(evidence);
  changed.prefabs.enemy_block_free.components[0].data._options.targetSide = 1; assert.equal(nativeStageRuleReviewed('enemy_block_free', changed), false);
  const scaled = structuredClone(evidence); scaled.templates['[g]damage_scale[phy][additive]'].eventToActions.ON_BUFF_START[1]._addParamKey = 'two'; assert.equal(nativeStageRuleReviewed('enemy_damage_scale[phy][additive]', scaled), false);
  // Damage taken: Physical -25% / -35%, Arts likewise; the other kind and a friendly walker are untouched.
  const hit = (ids, id, type) => { const b = battle(withContracts(ids)); b.life = 99; b.step();
    const e = b.spawnEnemy(id, { pos: [6, 2], countInTotal: false, route: { start: [6, 2], steps: [{ t: 'wait', s: 1e9 }], end: [6, 2] } }); const hp = e.hp;
    b.dealDamage(null, e, { amount: 1000, type, sourceless: true }); return hp - e.hp; };
  const TSZ = 'enemy_10169_tjgtsz_2', CB = 'enemy_3012_tjgcb';
  const p0 = hit([], TSZ, 'phys'), a0 = hit([], TSZ, 'arts');
  for (const [id, type, scale] of [['enemy_physical_reduction_1', 'phys', .75], ['enemy_physical_reduction_2', 'phys', .65], ['enemy_magical_reduction_1', 'arts', .75], ['enemy_magical_reduction_2', 'arts', .65]]) {
    const base0 = type === 'phys' ? p0 : a0; assert.ok(Math.abs(hit([id], TSZ, type) - base0 * scale) < .5, `${id}: ${hit([id], TSZ, type)} vs ${base0 * scale}`);
    assert.ok(Math.abs(hit([id], TSZ, type === 'phys' ? 'arts' : 'phys') - (type === 'phys' ? a0 : p0)) < .5, `${id}: the other kind`);
  }
  assert.equal(hit(['enemy_physical_reduction_2'], CB, 'phys'), hit([], CB, 'phys'), 'a 饷事 is no enemy to this buff');
  // 操戈 cannot be blocked; the others can.
  const b = battle(withContracts(['tjgxb_immune_1'])); b.life = 99; b.step();
  const at = id => b.spawnEnemy(id, { pos: [6, 2], countInTotal: false, route: { start: [6, 2], steps: [{ t: 'wait', s: 1e9 }], end: [6, 2] } });
  assert.equal(!!at('enemy_10164_tjgxb').s.flags.unblockable, true); assert.equal(!!at('enemy_10166_tjgdlb').s.flags.unblockable, false);
  assert.deepEqual(withContracts(['tjgxb_immune_1']).rules.enemyUnblockable, ['enemy_10164_tjgxb']);
  // 拔山: Stun, Freeze, Sleep and attraction immunity, weight +2. 云中墨贼·蚀: the same immunities and HP +150%.
  const DLB = 'enemy_10166_tjgdlb', dlb = withContracts(['tjgdlb_immune_1']).enemies[DLB].stats, plain = base.enemies[DLB].stats;
  assert.deepEqual([plain.immunities.stun, plain.immunities.frozen, plain.immunities.sleep], [false, false, false]);
  assert.deepEqual([dlb.immunities.stun, dlb.immunities.frozen, dlb.immunities.sleep, dlb.immunities.silence, dlb.otherImmunities, dlb.massLevel], [true, true, true, plain.immunities.silence, ['attract'], plain.massLevel + 2]);
  const tsz = withContracts(['tsz_hp_immune_1']).enemies[TSZ].stats;
  assert.deepEqual([tsz.immunities.stun, tsz.immunities.frozen, tsz.immunities.sleep, tsz.maxHp], [true, true, true, base.enemies[TSZ].stats.maxHp * 2.5]);
  assert.equal(withContracts(['tjgdlb_immune_1']).enemies[TSZ].stats.immunities.stun, false, 'only the named enemy');
  // In a battle the immunity holds.
  const c = battle(withContracts(['tjgdlb_immune_1'])); c.life = 99; c.step();
  const e = c.spawnEnemy(DLB, { pos: [6, 2], countInTotal: false, route: { start: [6, 2], steps: [{ t: 'wait', s: 1e9 }], end: [6, 2] } });
  c.applyStatus(e, 'stun', { duration: 5, source: null }); c.step(); assert.ok(!e.s.flags.stun, 'not stunned');
  assert.equal(withEnemyImmunities(base.enemies[DLB], undefined), base.enemies[DLB]);
});

test('the players\' side: extra cost, bleeding and stunned at deployment, slower SP on character tiles, the stamps\' stun, the Knife\'s withdrawal', async () => {
  const KEYS = ['common_apply_deploy_cost_post_delta', 'character_deploy_bleed', 'character_deploy_stun', 'crisisv2_05_sp_recovery_down', 'crisisv2_05_stun_on_hit_by_print', 'crisisv2_05_withdraw_surrounded_character'];
  for (const key of KEYS) assert.equal(nativeStageRuleReviewed(key), true, key);
  const evidence = await read('../data/arkpedia-native-stage-rules.json');
  for (const [key, edit] of [['character_deploy_bleed', e => { e.templates['[g]character_deploy_bleed'].eventToActions.ON_BUFF_TRIGGER[0]._damageType = 'PHYSICAL'; }],
    ['crisisv2_05_withdraw_surrounded_character', e => { e.templates.crisisv2_05_withdraw_surrounded_character.eventToActions.ON_OWNER_BEFORE_DEAD[0]._filterSide = 'ENEMY'; }],
    ['crisisv2_05_sp_recovery_down', e => { e.prefabs.crisisv2_05_sp_recovery_down.components[0].data._options.targetSide = 2; }]]) { const changed = structuredClone(evidence); edit(changed); assert.equal(nativeStageRuleReviewed(key, changed), false, key); }
  assert.deepEqual([withContracts(['extra_cost_1']).rules.deployCostExtra, withContracts(['extra_cost_2']).rules.deployCostExtra], [5, 10]);
  const rules = withContracts(['char_deploy_bleed_1', 'char_deploy_stun_1', 'char_sp_reduce_1', 'tjgsd_retreat_1']).rules;
  assert.deepEqual([rules.deployBleed, rules.deployStun, rules.inkSpDown, rules.inkKnifeWithdraw], [{ professionMask: 512, damage: 100, duration: 10, interval: 1 }, { professionMask: 4, duration: 10 }, { professionMask: 639, ratio: -.5 }, true]);
  assert.deepEqual(withContracts(['daily_stun_1']).rules.inkStampStun, { professionMask: 639, duration: 10 });
  // The extra cost comes after the card's own; with less left, all that is left. The Knife pays it too.
  { const b = battle2(['extra_cost_2']), p = b.getPlayer('arkpedia'), cost = b.cost('char_123_fang');
    b.deployOperator('char_123_fang', 3, 5, 'RIGHT'); assert.equal(p.dp, 99 - cost - 10);
    p.dp = b.cost('char_208_melan') + 4; b.deployOperator('char_208_melan', 3, 6, 'RIGHT'); assert.equal(p.dp, 0, 'what is left, not below zero');
    p.dp = 60; const knife = base.tokens.find(t => t.unitId === INK_KNIFE).cost; b.deployToken(INK_KNIFE, 4, 4); assert.equal(p.dp, 60 - knife - 10); }
  // A Vanguard bleeds 100 True damage a second for 10 s; a Defender is stunned 10 s; nobody else gets either.
  { const b = battle2(['char_deploy_bleed_1', 'char_deploy_stun_1', 'char_sp_reduce_1']), bled = [];
    b.on('damaged', ({ target, amount, dmg }) => { if (dmg?.tags?.includes('stage:deployBleed')) bled.push([target.defId, amount]); });
    const fang = b.deployOperator('char_123_fang', 3, 5, 'RIGHT'), beagle = b.deployOperator('char_122_beagle', 3, 6, 'RIGHT'), kroos = b.deployOperator('char_208_melan', 6, 3, 'RIGHT');
    assert.deepEqual([beagle.s.flags.stun, fang.s.flags.stun, kroos.s.flags.stun].map(Boolean), [true, false, false]);
    assert.ok(Math.abs(beagle.buffs.find(x => x.key === 'stun').timeLeft - 10) < 1e-9);
    // On a character tile SP comes at half the rate, whatever class; a tile off the printing is not one.
    assert.deepEqual([fang.s.spRecovery, beagle.s.spRecovery, kroos.s.spRecovery], [.5, .5, .5]);
    assert.deepEqual(fang.buffs.find(x => x.key === 'stage:inkSpDown').mods, { spRecoveryMul: .5 }, 'a share of the rate');
    const t = b.time; while (b.time < t + 12) b.step();
    assert.deepEqual(bled, Array.from({ length: 10 }, () => ['char_123_fang', 100]));
    const off = [...Array(b.grid.rows * b.grid.cols).keys()].map(i => [Math.floor(i / b.grid.cols), i % b.grid.cols]).find(([r, c]) => !b.stageInk.tiles.has(`${r},${c}`) && !b._placementError('char_124_kroos', r, c));
    assert.equal(b.deployOperator('char_124_kroos', off[0], off[1], 'RIGHT').s.spRecovery, 1); }
  // The stamps stun whoever of the players' operators they hit.
  { const b = battle2(['daily_stun_1']), on = b.deployOperator('char_208_melan', 3, 5, 'RIGHT'), hp = on.hp; b.stageInk.stamp();
    assert.equal(on.hp, hp - 1000); assert.ok(Math.abs(on.buffs.find(x => x.key === 'stun').timeLeft - 10) < 1e-9);
    const plain = battle2([]), other = plain.deployOperator('char_208_melan', 3, 5, 'RIGHT'); plain.stageInk.stamp(); assert.equal(!!other.s.flags.stun, false); }
  // The Knife, leaving, removes the operators on the four tiles around it, and no other.
  { const b = battle2(['tjgsd_retreat_1']), near = b.deployOperator('char_123_fang', 3, 5, 'RIGHT'), far = b.deployOperator('char_208_melan', 3, 6, 'RIGHT');
    b.deployToken(INK_KNIFE, 4, 5); const t = b.time; while (b.time < t + 1.5) b.step();
    assert.deepEqual([near.alive, near.hp, near.removeReason, far.alive], [false, 0, 'killed', true]);
    assert.match(b._placementError('char_123_fang', 3, 5), /redeploying/, 'it comes back after its redeployment time');
    const plain = battle2([]), kept = plain.deployOperator('char_123_fang', 3, 5, 'RIGHT'); plain.deployToken(INK_KNIFE, 4, 5); while (plain.time < 3) plain.step(); assert.equal(kept.alive, true); }
});

test('the last enemy contracts: Block needed, Resist, Life Points, the thief after a theft, 旺财\'s coins and second target, 拔山 under the stamps, a 浪里玄条 for each 饷事 home', async () => {
  const KEYS = ['enemy_add_block_volume', 'enemy_status_resistance', 'crisisv2_05_trigger_branch_on_reach_exit', 'crisisv2_05_tjgtsz_check_erase_mode', 'crisisv2_05_cjfrog_switch_mode_multiple_times'];
  for (const key of KEYS) assert.equal(nativeStageRuleReviewed(key), true, key);
  const evidence = await read('../data/arkpedia-native-stage-rules.json');
  for (const [key, edit] of [['enemy_add_block_volume', e => { e.templates.enemy_add_block_volume.eventToActions.ON_BUFF_START[0]._isMinus = true; }],
    ['crisisv2_05_tjgtsz_check_erase_mode', e => { e.templates.crisisv2_05_tjgtsz_check_erase_mode.eventToActions.ON_BUFF_TRIGGER[0]._checkCurModeIndex = 0; }],
    ['crisisv2_05_cjfrog_switch_mode_multiple_times', e => { e.templates.crisisv2_05_cjfrog_switch_mode_multiple_times.eventToActions.ON_UNIT_SWITCH_MODE[0]._succeedNodes[1]._conditionNode._condType = 'GT'; }],
    ['enemy_status_resistance', e => { e.prefabs.enemy_status_resistance.components[0].data._buffs[0].blackboard[0].value = -.3; }]]) { const changed = structuredClone(evidence); edit(changed); assert.equal(nativeStageRuleReviewed(key, changed), false, key); }
  const FROG = 'enemy_10058_cjfrog', FISH = 'enemy_10168_tjgly', TSZ = 'enemy_10169_tjgtsz_2', DLB = 'enemy_10166_tjgdlb';
  // 旺财 and 浪里玄条: HP +150%, one more Life Point, one more Block to hold, Resist.
  { const stage = withContracts(['lyfrog_hplife_1']);
    for (const id of [FROG, FISH]) assert.deepEqual([stage.enemies[id].stats.maxHp, stage.enemies[id].stats.lpr], [base.enemies[id].stats.maxHp * 2.5, base.enemies[id].stats.lpr + 1], id);
    assert.deepEqual([stage.rules.enemyBlockVolume, stage.rules.enemyStatusResistance], [{ [FROG]: 1, [FISH]: 1 }, { [FROG]: true, [FISH]: true }]);
    const b = battle2(['lyfrog_hplife_1']), fish = still(b, FISH), other = still(b, DLB);
    assert.deepEqual([fish.blockWeight, b.resistOf(fish), other.blockWeight, b.resistOf(other)], [2, .5, 1, 0]); }
  // 拔山: the stamps' damage down to 20%, DEF +50%, RES +25.
  { const r = withContracts(['tjgdlb_tankreduce_1']).enemies[DLB], plain = base.enemies[DLB];
    assert.deepEqual([plain.talents.bb['1.damage_scale'], r.talents.bb['1.damage_scale'], r.runtimeFeatures.entries[0].ability.params.scale, r.stats.def, r.stats.res], [.4, .2, .2, plain.stats.def * 1.5, plain.stats.res + 25]);
    assert.equal(base.enemies[DLB].runtimeFeatures.entries[0].ability.params.scale, .4, 'the stage\'s own record is not written to');
    assert.equal(still(battle2(['tjgdlb_tankreduce_1']), DLB).mem.inkStampScale, .2); }
  // 云中墨贼·蚀 after a theft: ATK +150% and its reach 2 longer (or +120% and no more reach); before it, nothing.
  for (const [id, atk, range] of [['tsz_aftersteal_1', 1.5, 2], ['tsz_aftersteal_2', 1.2, 0]]) {
    const b = battle2([id]), tile = [...b.stageInk.tiles.values()].find(t => t.character === 'Fortune'), e = still(b, TSZ, [tile.row, tile.col]), a0 = e.s.atk, r0 = e.base.rangeRadius;
    assert.deepEqual(b.stageCardRules.inkThiefAfterSteal, { [TSZ]: { atk, range } });
    b.step(); assert.equal(e.s.atk, a0); const t = b.time; while (b.time < t + 8) b.step();
    assert.equal(b.stageInk.tiles.get(`${tile.row},${tile.col}`).character, 'Empty');
    assert.ok(Math.abs(e.s.atk - a0 * (1 + atk)) < 1e-6, `${e.s.atk}`); assert.ok(Math.abs(e.base.rangeRadius - r0 - range) < 1e-9);
  }
  // 旺财: two coins to begin with, each shot at two targets; HP +100%, DEF +80%.
  { const stage = withContracts(['frog_hp_1', 'frog_coin_1']), r = stage.enemies[FROG], plain = base.enemies[FROG];
    assert.deepEqual([r.stats.maxHp, r.stats.def, r.talents.bb['Attack.attack@max_target'], r.runtimeFeatures.entries[0].ability.params.targets, stage.rules.wealthCoins], [plain.stats.maxHp * 2, plain.stats.def * 1.8, 2, 2, { [FROG]: 2 }]);
    const shots = ids => { const b = battle2(ids), e = still(b, FROG, [1, 6]), hits = []; b.on('damaged', ({ source, target }) => { if (source === e) hits.push([Math.round(b.time * 10) / 10, target.defId]); });
      const one = b.deployOperator('char_122_beagle', 3, 6, 'RIGHT'), two = b.deployOperator('char_208_melan', 3, 5, 'RIGHT'); one.hp = one.s.maxHp = 1e6; two.hp = two.s.maxHp = 1e6;
      const t = b.time; while (b.time < t + 12) b.step(); return [hits, e.mem.wealthCoin]; };
    const [plainHits, plainCoin] = shots([]), [both, coin] = shots(['frog_hp_1', 'frog_coin_1']), [twice] = shots(['frog_coin_1']), [pair] = shots(['frog_hp_1']);
    assert.deepEqual([plainHits.length, plainCoin, coin], [1, false, false]);
    assert.deepEqual([twice.length, new Set(twice.map(h => h[0])).size, new Set(twice.map(h => h[1])).size], [2, 2, 1], 'two shots at one target');
    assert.deepEqual([pair.length, new Set(pair.map(h => h[0])).size, new Set(pair.map(h => h[1])).size], [2, 1, 2], 'one shot at two targets');
    assert.deepEqual([both.length, new Set(both.map(h => h[0])).size], [4, 2], 'two shots, each at two targets'); }
  // A 饷事 that reaches the exit calls the level's branch: one 浪里玄条 on the branch's own route, uncounted.
  { assert.deepEqual(base.waveProgram.branches, { cai_fish: { spawns: [{ enemyKey: FISH, routeIndex: 0, count: 1, offset: 0, interval: 1, order: 0 }], unmanaged: true } });
    const run = ids => { const b = battle2(ids), seen = []; b.on('enemySpawn', ({ enemy }) => { if (enemy.defId === FISH) seen.push([enemy.x, enemy.y, enemy.counted, enemy.profile.holdsBattle]); });
      b.stageInk.summon([...b.stageInk.tiles.values()].find(t => t.character === 'Fortune'), 'enemy_3012_tjgcb'); const total = b.total; while (b.time < 20) b.step(); return [seen, b.total - total]; };
    assert.deepEqual(run(['char_tile_summon_1']), [[[6, 1, false, true]], 0]); assert.deepEqual(run([]), [[], 0]);
    assert.throws(() => battle2([]).stageBranches.advanceUnmanaged('nope'), /Unknown unmanaged branch/); }
  // The companions come only together.
  const C = source.levels[ARCHIVE].groups.flatMap(g => g.contracts), runes = id => contractRunes(C.find(c => c.runeId === id)), K = base.contracts;
  const compile = list => compileStageRules(K.source, { ...K.receipt, runes: [...K.receipt.runes, ...list] });
  assert.throws(() => compile(runes('tsz_aftersteal_1').slice(0, 1)), /Unsupported range rune/); assert.throws(() => compile(runes('tsz_aftersteal_1').slice(1)), /Unsupported range rune/);
  assert.throws(() => compile(runes('frog_hp_1').filter(r => r.key !== 'enemy_reuse_existent_selector')), /Unsupported selector rune/);
  assert.throws(() => compile(runes('frog_hp_1').filter(r => r.key !== 'enemy_talent_blackb_add')), /Unsupported selector rune/);
  assert.throws(() => compile(runes('extra_cost_1').slice(0, 1)), /Unsupported deployment cost rune/); assert.throws(() => compile(runes('extra_cost_1').slice(1)), /Unsupported deployment cost rune/);
  assert.throws(() => compile([...runes('frog_coin_1'), ...runes('frog_coin_1')]), /Unsupported enemy buff rune/);
});

test('the heaviest set of built contracts runs the level to its end', () => {
  // The highest score of each group, then dropping what an earlier pick excludes.
  const picked = [];
  for (const c of stageContractList(base).filter(c => c.built).sort((m, n) => n.score - m.score || m.id.localeCompare(n.id)))
    if (!picked.some(p => p.group === c.group || p.exclusion && p.exclusion === c.exclusion)) picked.push(c);
  const stage = withContracts(picked.map(c => c.id));
  assert.ok(picked.length >= 9, `${picked.length} contracts`); assert.equal(stage.contractsChosen.score, picked.reduce((n, c) => n + c.score, 0));
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.filter(k => mvp.operators[k]).slice(0, stageSquadLimit(stage)).map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  assert.equal(b.life, 1);
  // With one Life Point and nobody deployed it is lost at the first enemy through: a real end, and a short one.
  while (!b.finished && b.time < 1500) b.step();
  assert.equal(b.finished, true); assert.deepEqual(b.errors, []);
  // The same set with Life Points to spare runs all 39 enemies out.
  const long = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.filter(k => mvp.operators[k]).slice(0, stageSquadLimit(stage)).map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  long.life = 9999; const t = b.time;
  while (!long.finished && long.time < 1500) long.step();
  assert.equal(long.finished, true); assert.ok(long.time > t + 100); assert.deepEqual(long.errors, []);
  assert.equal(long.total, 39 + (ids => ['tjgdlb_hidden_1', 'tsz_hidden_1', 'tsz_hidden_2', 'ly_hidden_1', 'frog_hidden_1'].reduce((n, id, i) => n + (ids.includes(id) ? [2, 3, 2, 6, 5][i] : 0), 0))(picked.map(c => c.id)));
});
