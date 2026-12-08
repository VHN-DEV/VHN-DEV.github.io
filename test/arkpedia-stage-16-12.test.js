// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16: the Rampaging Abnormal Manglerbeast (16-12 and its six-star variant, H16-2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { RAMPAGING_BEAST, rampagingBeastNative, rampagingBeastParams, rampagingBeastBranchBindings } from '../shared/arkpedia/enemy-mirbst-features.js';
import { FORTBREAKER_MK2 } from '../shared/arkpedia/enemy-army-features.js';
import { mainline16Supported } from '../shared/arkpedia/stage-mainline16.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const FANG = 'char_123_fang', MELANTHA = 'char_208_melan', BEAGLE = 'char_122_beagle', CAPTAIN = 'enemy_1107_uoffcr';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const open = async id => {
  const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id);
  const stage = await loader.load(entry);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
    { operators: [FANG, MELANTHA, BEAGLE].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  const life = b.life; b.life = 999;
  return { b, stage, life };
};
/** 16-12 with every unit the stage itself sends removed as it appears, but for those `keep` names. */
let placing = false;
const bare = async (keep = () => false) => {
  const o = await open('16-12');
  o.b.on('enemySpawn', ({ enemy }) => { if (!placing && !keep(enemy)) { enemy.profile.holdsBattle = false; o.b.kill(enemy, null); } });
  return o;
};
const place = (b, key, row, col, steps = [{ t: 'wait', s: 1e9 }]) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { motion: 'WALK', start: [Math.round(row), Math.round(col)], steps } });
  placing = false;
  e.profile.holdsBattle = false; return e;
};
const state = e => e.mem.ab.list.find(a => 'form' in a);
const deploy = (b, key, row, col) => { const u = b._deployOperator(key, row, col, 'LEFT', { fromSkill: true }); u.base.maxHp = 1e6; u.markDirty(); u.hp = u.s.maxHp; u.profile.noAttack = true; return u; };
const hit = (b, source, target, amount, type = 'phys') => { const before = target.hp; b.dealDamage(source, target, { amount, type, applyWay: 'none', tags: ['test'] }); return Math.round(before - target.hp); };
const physical = (atk, def) => Math.max(atk - def, atk * .05);
const record = level => records[RAMPAGING_BEAST].levels[level], nat = () => nativeComponents(evidence, RAMPAGING_BEAST);
/** Hits `source` deals, as [target, amount, time, tags]. */
const watch = (b, source) => { const hits = []; b.on('damaged', x => { if (x.source === source) hits.push([x.target, x.amount, b.time, x.dmg?.tags ?? []]); }); return hits; };

test('the Rampaging Abnormal Manglerbeast is reviewed at both levels; other numbers are refused', async () => {
  for (const level of [0, 1]) assert.equal(rampagingBeastNative(record(level), nat()), true, String(level));
  const s = support.enemies[RAMPAGING_BEAST], n = Object.values(s.native)[0];
  assert.deepEqual([s.policy, s.reasons, n.enemyAbilityWrappers - n.claimedWrappers, n.activeGeneralOrCommonAbilities - n.claimedActive], ['stats-attacks-and-features', [], 0, 0]);
  // The key it shares with the Fortbreaker Mk-II still clears that one.
  assert.equal(support.enemies[FORTBREAKER_MK2].policy, 'stats-attacks-and-features');
  const edit = fn => { const r = clone(record(0)); fn(r); return r; };
  assert.equal(rampagingBeastNative(edit(r => { r.talents.bb['HpRatioCtrl.min_hp_ratio'] = 1; }), nat()), false);
  assert.equal(rampagingBeastNative(edit(r => { r.skills[1].cooldown = 0; }), nat()), false);
  assert.equal(rampagingBeastNative(edit(r => { r.talents.bbStr['RunToNearestHole.map_position_list'] = '4,0'; }), nat()), false);
  assert.equal(rampagingBeastNative(edit(r => { delete r.talents.bbStr['RunToNearestHole.branch_id']; }), nat()), false);
  assert.equal(rampagingBeastNative(edit(r => { r.talents.bb['Other.value'] = 1; }), nat()), false);
  assert.equal(rampagingBeastNative(record(0), nativeComponents(evidence, 'enemy_10127_rkmbst')), false);
  // 16-12 gives it its own three tiles: the entry on the left and the two stairs at the top.
  const { stage } = await open('16-12');
  assert.deepEqual(rampagingBeastParams(stage.enemies[RAMPAGING_BEAST]), { reach: 1, swing: 1, rage: { aspd: 200, move: 2, reduction: .5 }, enemyScale: 2,
    mark: { scale: 2, duration: 20 }, lock: .2, flee: { hpRatio: .5, after: 120, holes: [[4, 0], [7, 4], [7, 8]], branchId: 'mirbst_m2_route' },
    second: { atk: 1, reduction: .6, duration: 60, targets: 3 }, stone: { cooldown: 20, init: 10, scale: 1.5, stun: 10 } });
  const named = { enemyDbRefs: [{ id: RAMPAGING_BEAST, overwrittenData: { talentBlackboard: [{ key: 'RunToNearestHole.branch_id', value: 0, valueStr: 'mirbst_m2_route' }] } }] };
  assert.deepEqual([rampagingBeastBranchBindings(named), rampagingBeastBranchBindings({ enemyDbRefs: [{ id: RAMPAGING_BEAST }] })], [['mirbst_m2_route'], []]);
  // The stairs tile and the boss are accepted by the chapter's gate; an unknown tile still is not.
  const level = tile => ({ enemyDbRefs: [{ id: RAMPAGING_BEAST }], waves: [], predefines: {}, mapData: { tiles: [{ tileKey: tile }] } });
  assert.deepEqual([mainline16Supported(level('tile_pollution_roadf')), mainline16Supported(level('tile_unknown'))], [true, false]);
});

test('form 1: double attack speed and move speed, half damage taken, two hits, and units it has hit take double from it', async () => {
  const { b } = await bare();
  const boss = place(b, RAMPAGING_BEAST, 4, 5), a = state(boss);
  b.step();
  assert.deepEqual([a.form, boss.s.aspd, boss.s.moveSpeed, boss.blockWeight ?? 1], [1, 300, 1, 1]);
  // 300 DEF and 40 RES, then half.
  assert.deepEqual([hit(b, null, boss, 4000), hit(b, null, boss, 4000, 'arts'), hit(b, null, boss, 4000, 'true')], [1850, 1200, 4000]);
  assert.equal(a.hunt, null, 'damage with no source starts no hunt');
  const op = deploy(b, FANG, 4, 4), hits = watch(b, boss);
  until(b, () => hits.length >= 4, 10);
  const once = physical(1000, op.s.def);
  // Not blocked by the operator one tile away. First swing: its ATK, then double; the mark lasts 20 s, so the next swing is double twice.
  assert.equal(boss.blockedBy ?? null, null);
  assert.deepEqual(hits.slice(0, 4).map(h => [h[0] === op, Math.round(h[1])]), [[true, Math.round(once)], [true, Math.round(once * 2)], [true, Math.round(once * 2)], [true, Math.round(once * 2)]]);
  assert.ok(Math.abs(hits[0][2] - hits[1][2]) < 1e-9 && Math.abs(hits[2][2] - hits[0][2] - 3.5 / 3) < .05, 'two hits a swing, a swing every 3.5 s / 3');

  // An enemy unit beside it, and no player unit: 2x ATK against 150 DEF, then double again.
  const other = await bare();
  const second = place(other.b, RAMPAGING_BEAST, 4, 5), struck = watch(other.b, second);
  const captain = place(other.b, CAPTAIN, 4, 5.8); captain.base.maxHp = 1e6; captain.markDirty(); captain.hp = captain.s.maxHp;
  const twin = place(other.b, RAMPAGING_BEAST, 4, 4.4);
  until(other.b, () => struck.length >= 2, 10);
  assert.deepEqual(struck.slice(0, 2).map(h => [h[0] === captain, Math.round(h[1])]), [[true, 1850], [true, 3700]]);
  // Never another of its own kind.
  until(other.b, () => struck.length >= 6, 10);
  assert.ok(struck.every(h => h[0] !== twin));
});

test('the hunt: hurt by a unit, it walks to it, stands in reach, and gives up when the unit leaves the field', async () => {
  const { b } = await bare();
  const boss = place(b, RAMPAGING_BEAST, 4, 2), a = state(boss), op = deploy(b, FANG, 4, 8);
  wait(b, .5);
  assert.deepEqual([a.hunt, Math.round(boss.x)], [null, 2]);
  hit(b, op, boss, 100, 'true');
  assert.equal(a.hunt, op);
  // A second unit hurting it does not change its mind.
  const later = deploy(b, MELANTHA, 2, 3); hit(b, later, boss, 100, 'true');
  assert.equal(a.hunt, op);
  until(b, () => !!boss.findBuff('ab:beastHunting'), 12);
  // It stands within its reach of the operator (1 tile to the operator's body).
  assert.ok(Math.hypot(op.x - boss.x, op.y - boss.y) <= 1.25 + 1e-6 && boss.s.flags.noMove, `${boss.x},${boss.y}`);
  b.retreat(op); wait(b, .2);
  assert.deepEqual([a.hunt, !!boss.findBuff('ab:beastHunting'), boss.route.legs.some(l => l.hunt)], [null, false, false]);
});

test('the HP lock, the flight to the nearest of its tiles, and form 2 with the HP it left with', async () => {
  const { b } = await bare(e => e.def?.key === RAMPAGING_BEAST);
  let boss = null; b.on('enemySpawn', ({ enemy }) => { if (enemy.def?.key === RAMPAGING_BEAST) boss = enemy; });
  until(b, () => b.time >= 8, 9);
  const a = state(boss), fang = deploy(b, FANG, 2, 2), beagle = deploy(b, BEAGLE, 2, 3);
  // Fang has dealt it more than Beagle.
  hit(b, beagle, boss, 100, 'true'); hit(b, fang, boss, 300, 'true');
  // 150,000 HP: no damage takes it below 30,000, and holding it there makes it invulnerable.
  assert.deepEqual([hit(b, null, boss, 1e6, 'true'), Math.round(boss.hp), a.locked, !!boss.s.flags.invulnerable], [150000 - 400 - 30000, 30000, true, true]);
  assert.equal(hit(b, null, boss, 5000, 'true'), 0);
  b.step();
  // Below half: the rage is over and it leaves by the entry, the nearest of the three.
  assert.deepEqual([a.form, a.hunt, boss.s.aspd, boss.s.moveSpeed, !!boss.s.flags.unblockable, boss.route.legs.map(l => l.t).join()], ['flee', null, 100, .5, true, 'move,disappear,wait,appear,move,move']);
  assert.deepEqual([boss.route.legs[0].r, boss.route.legs[0].c], [4, 0]);
  const lives = b.life, defeated = b.killed;
  until(b, () => boss.hidden, 20);
  const gone = b.time;
  wait(b, 5);
  // Gone into the hole: it costs no life, is not defeated, and the battle waits for it.
  assert.deepEqual([boss.hidden, boss.alive, b.finished, a.form, b.life, b.killed], [true, true, false, 'flee', lives, defeated]);
  until(b, () => !boss.hidden, gone + 12);
  // 10 s later, at the entry, in form 2: +100% ATK and 60% less damage for 60 s; the lock and the invulnerability are gone.
  assert.ok(Math.abs(b.time - gone - 10) < .1, String(b.time - gone));
  assert.deepEqual([a.form, Math.round(boss.hp), boss.s.atk, !!boss.s.flags.invulnerable, !!boss.s.flags.unblockable, Math.round(boss.x), Math.round(boss.y)], [2, 30000, 2000, false, false, 0, 4]);
  assert.equal(hit(b, null, boss, 4000), 1480);
  // Rockfall 10 s after it appears: on Fang, for 1.5x its doubled ATK, with a 10 s Stun.
  const hits = watch(b, boss), appeared = b.time;
  until(b, () => hits.length >= 1, appeared + 12);
  assert.deepEqual([hits[0][0] === fang, hits[0][3].includes('rampagingBeast:rockfall'), Math.round(hits[0][1]), !!fang.s.flags.stun],
    [true, true, Math.round(physical(3000, fang.s.def)), true]);
  assert.ok(hits[0][2] - appeared >= 10 && hits[0][2] - appeared < 10.6, String(hits[0][2] - appeared));
  assert.equal(a.stones, 1);
});

test('form 2 hits up to three units at once, blocked or not; after 60 s its second rage is over', async () => {
  const { b } = await bare(e => e.def?.key === RAMPAGING_BEAST);
  let boss = null; b.on('enemySpawn', ({ enemy }) => { if (enemy.def?.key === RAMPAGING_BEAST) boss = enemy; });
  until(b, () => b.time >= 6, 7);
  const a = state(boss);
  hit(b, null, boss, 80000, 'true'); b.step();
  assert.equal(a.form, 'flee');
  // Three operators around the tile next to the entry.
  const ops = [deploy(b, BEAGLE, 4, 1), deploy(b, FANG, 3, 1), deploy(b, MELANTHA, 5, 1)];
  until(b, () => a.form === 2, 30);
  const begun = b.time, hits = watch(b, boss);
  until(b, () => hits.filter(h => h[3].includes('rampagingBeast:attack')).length >= 3, begun + 9);
  const swing = hits.filter(h => h[3].includes('rampagingBeast:attack')).slice(0, 3);
  assert.deepEqual([new Set(swing.map(h => h[0])).size, swing.every(h => ops.includes(h[0])), new Set(swing.map(h => h[2])).size], [3, true, 1]);
  assert.equal(boss.blockedBy, ops[0]);
  // Kept on the field for the rest of its 60 s (its Rockfall stuns its blocker and it would walk out).
  b.addBuff(boss, { key: 'test:still', persist: true, flags: { noMove: true } });
  until(b, () => b.time >= begun + 59.5, begun + 60);
  assert.deepEqual([boss.s.atk, hit(b, null, boss, 4000)], [2000, 1480]);
  until(b, () => b.time >= begun + 60.1, begun + 61);
  assert.deepEqual([boss.s.atk, hit(b, null, boss, 4000)], [1000, 3700]);
});

test('with nothing done to it the first rage lasts 120 s', async () => {
  const { b } = await bare();
  const boss = place(b, RAMPAGING_BEAST, 4, 5), a = state(boss), born = b.time;
  boss.profile.holdsBattle = true;
  until(b, () => a.form !== 1, 125);
  assert.ok(a.form === 'flee' && Math.abs(b.time - born - 120) < .1, `${a.form} ${b.time - born}`);
});

test('16-12, its six-star variant and H16-2 run to the end; driven below half in 16-12 the boss comes back and throws', async () => {
  const plain = await open('16-12'), seen = {}, sides = new Set();
  plain.b.on('enemySpawn', ({ enemy }) => { seen[enemy.def?.key] = (seen[enemy.def?.key] ?? 0) + 1; });
  plain.b.on('damaged', x => { if (x.source?.def?.key === RAMPAGING_BEAST) sides.add(x.target.side); });
  until(plain.b, () => plain.b.finished, 600);
  // PRTS: 2 Patrol Captains, 1 Senior Patrol Captain, the boss; 3 Miner Guerrillas.
  assert.deepEqual([plain.life, plain.b.total, (plain.b.errors ?? []).length, seen[RAMPAGING_BEAST], seen.enemy_3010_mcreep], [3, 4, 0, 1, 3]);
  // With no squad on the field its rage falls on what is in its way: the stage's own Patrol Captains and Miner Guerrillas.
  assert.ok(sides.size >= 1 && [...sides].every(x => ['enemy', 'neutral'].includes(x)), [...sides].join());
  for (const [id, life] of [['16-12_six_star', 1], ['h16-2', 3]]) {
    const o = await open(id); until(o.b, () => o.b.finished, 900);
    assert.deepEqual([o.life, (o.b.errors ?? []).length, o.b.finished], [life, 0, true], id);
  }
  const hard = await open('h16-2');
  assert.deepEqual([hard.stage.enemies[RAMPAGING_BEAST].stats.maxHp, Math.round(hard.stage.enemies[RAMPAGING_BEAST].stats.atk)], [234000, 1950]);
  assert.deepEqual(rampagingBeastParams(hard.stage.enemies[RAMPAGING_BEAST]).flee.holes, [[5, 1], [5, 10]]);

  const driven = await open('16-12');
  let boss = null; driven.b.on('enemySpawn', ({ enemy }) => { if (enemy.def?.key === RAMPAGING_BEAST) boss = enemy; });
  const op = deploy(driven.b, BEAGLE, 4, 6);
  let struck = false, forms = new Set();
  until(driven.b, () => {
    if (boss) { forms.add(state(boss).form); if (!struck && driven.b.time > 8) { struck = true; hit(driven.b, op, boss, 200000, 'true'); } }
    return driven.b.finished;
  }, 600);
  assert.deepEqual([[...forms].join(), state(boss).stones >= 1, (driven.b.errors ?? []).length, driven.b.total, driven.b.finished], ['1,flee,2', true, 0, 4, true]);
});
