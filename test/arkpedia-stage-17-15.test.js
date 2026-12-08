// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17, tenth piece: the Ursus War Sorcerer (shared/arkpedia/enemy-leak-features.js): a shield that cancels every
// hit below 1200, a splash attack, a lock that steals ATK; 17-15 and its six-star variant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { WAR_SORCERER, warSorcererNative, warSorcererParams } from '../shared/arkpedia/enemy-leak-features.js';
import { affectedByLeakSource } from '../server/sim/content/arkpedia-enemy-leak.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const clocks = await read('../data/arkpedia-leak-animations.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const OPS = ['char_123_fang', 'char_208_melan', 'char_122_beagle'];
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = .1) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
const record = (key, level = 0) => records[key].levels[level], nat = key => nativeComponents(evidence, key);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const state = e => e.mem.ab.list.find(a => 'stolen' in a);
const battle = (stage, seed = 1) => new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed });
let placing = false;
/** 17-15 with everything its waves send removed as it appears and its Leak Marker stopped. Returns the battle and its
 * ground tiles an operator can stand on, nearest first from a point. */
const field = async () => {
  const b = battle(await load('17-15'));
  b.life = 999; b.autoFinish = false; b.stageMainline17.candidateTiles = () => [];
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  const roads = [];
  for (let r = 0; r < b.grid.rows; r++) for (let c = 0; c < b.grid.cols; c++) if (b.grid.inRect(r, c) && b.grid.tile(r, c).build !== 'NONE' && b.grid.isLow(r, c) && b.grid.groundPassable(r, c)) roads.push([r, c]);
  return { b, roads };
};
const sorcerer = (b, row, col) => {
  placing = true;
  const e = b.spawnEnemy(WAR_SORCERER, { pos: [row, col], countInTotal: false, route: { start: [row, col], steps: [{ t: 'wait', s: 1e9 }] } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};
/** An operator that does not attack, with no DEF or RES, so a hit shows its full amount. */
const deploy = (b, key, [row, col]) => {
  const u = b._deployOperator(key, row, col, 'LEFT', { fromSkill: true });
  u.base.maxHp = 1e7; u.base.def = 0; u.base.res = 0; u.markDirty(); void u.s; u.hp = u.s.maxHp; u.profile.noAttack = true;
  return u;
};
const hitsOn = (b, unit) => { const hits = []; b.on('damaged', c => { if (c.target === unit) hits.push({ time: b.time, amount: c.amount, type: c.type }); }); return hits; };
/** Two road tiles next to each other and one more than 1 tile from the first. */
const spots = roads => {
  for (const a of roads) { const beside = roads.find(t => Math.hypot(t[0] - a[0], t[1] - a[1]) === 1), far = roads.find(t => { const d = Math.hypot(t[0] - a[0], t[1] - a[1]); return d > 1.5 && d <= 2.3; });
    if (beside && far) return { a, beside, far }; }
  throw Error('no such tiles');
};

test('the Ursus War Sorcerer is reviewed; its scripted stronger record is not; a changed number or reaction is refused', () => {
  assert.deepEqual([support.enemies[WAR_SORCERER].policy, support.enemies[WAR_SORCERER].reasons], ['stats-attacks-and-features', []]);
  assert.equal(warSorcererNative(record(WAR_SORCERER), nat(WAR_SORCERER)), true);
  assert.deepEqual(warSorcererParams(record(WAR_SORCERER)), { attack: { speed: 8, radius: 1 }, shield: { threshold: 1200, def: .2, res: -20 },
    renew: { duration: Math.fround(26 / 15), windup: Math.fround(8 / 15) }, lock: { cooldown: 15, init: 15, duration: 7, every: 1, scale: .4, range: 2.8, steal: 50, max: 2050 } });
  const edit = fn => { const r = clone(record(WAR_SORCERER)); fn(r); return r; };
  for (const [name, fn] of Object.entries({ 'no threshold': r => { r.talents.bb['Shiled.max_damage'] = 0; }, 'a limit below one theft': r => { r.talents.bb['StealAtk.steal_atk_max'] = 10; },
    'a third skill': r => { r.skills.push(clone(r.skills[0])); }, 'another lock time': r => { r.skills[1].bb.projectile_life_time = 3; }, 'melee': r => { r.applyWay = 'MELEE'; },
    'another line': r => { r.abilities[1].text = 'another'; } }))
    assert.equal(warSorcererNative(edit(fn), nat(WAR_SORCERER)), false, name);
  const late = clone(clocks); late.enemies[WAR_SORCERER].events.Skill[0].time = 5;
  assert.equal(warSorcererNative(record(WAR_SORCERER), nat(WAR_SORCERER), late), false);
  assert.equal(support.enemies.enemy_10210_muwiz_2.policy, null);
  assert.equal(manifest.stages.find(s => s.id === '17-16').availability, 'blocked');
});

test('the War Shield cancels every Physical or Arts hit below 1200; one of 1200 or more goes through and switches it off', async () => {
  const { b } = await field(), e = sorcerer(b, 3, 3), a = state(e), plain = record(WAR_SORCERER).stats;
  e.profile.noAttack = true; a.clocks = a.clocks.map(() => 1e9);
  near(e.s.def, plain.def * 1.2, 'DEF +20% while it is on', 1e-6);
  near(e.s.res, plain.res - 20, 'RES -20 while it is on', 1e-6);
  const hp = e.hp;
  // The amount that counts is the damage as it would land, after DEF and RES.
  b.dealDamage(null, e, { amount: 1199 + e.s.def, type: 'phys', sourceless: true });
  b.dealDamage(null, e, { amount: 1000, type: 'arts', sourceless: true });
  assert.deepEqual([e.hp, a.shield, a.cancelled], [hp, true, 2]);
  b.dealDamage(null, e, { amount: 500, type: 'true', sourceless: true });
  assert.deepEqual([hp - e.hp, a.shield], [500, true], 'True damage is not its business');
  b.dealDamage(null, e, { amount: 1200 + e.s.def, type: 'phys', sourceless: true });
  near(hp - e.hp, 1700, 'the breaking hit lands', 1e-6);
  assert.deepEqual([a.shield, a.broken], [false, 1]);
  near(e.s.def, plain.def, 'DEF as its record has it', 1e-6); near(e.s.res, plain.res, 'RES too', 1e-6);
  b.dealDamage(null, e, { amount: 100 + e.s.def, type: 'phys', sourceless: true });
  near(hp - e.hp, 1800, 'small hits land now', 1e-6);
});

test('a Leak Source renews a shield that is off (at the cast\'s event); one that is on is left alone', async () => {
  const { b } = await field(), e = sorcerer(b, 3, 3), a = state(e);
  e.profile.noAttack = true; a.clocks = a.clocks.map(() => 1e9);
  assert.equal(affectedByLeakSource(b, e), 1);
  assert.deepEqual([a.renew, a.renews], [null, 0]);
  b.dealDamage(null, e, { amount: 5000, type: 'phys', sourceless: true });
  assert.equal(a.shield, false);
  affectedByLeakSource(b, e);
  assert.ok(a.renew && e.s.flags.noMove);
  wait(b, .45);
  assert.equal(a.shield, false);
  wait(b, .15);
  assert.equal(a.shield, true, 'at 0.53 s');
  wait(b, 1.3);
  assert.deepEqual([a.renew, a.renews, a.leaks], [null, 1, 2]);
  // Stunned, it does not start.
  b.dealDamage(null, e, { amount: 5000, type: 'phys', sourceless: true });
  b.applyStatus(e, 'stun', { duration: 1 });
  affectedByLeakSource(b, e);
  assert.deepEqual([a.renew, a.shield], [null, false]);
});

test('its attack hits its target and everyone within 1.0 of it; its lock deals 40% of ATK a second for 7 s and steals 50 ATK each time', async () => {
  const { b, roads } = await field(), { a: at, beside, far } = spots(roads);
  // Enemies take the last deployed first: the target is deployed last.
  const apart = deploy(b, OPS[2], far), next = deploy(b, OPS[1], beside), target = deploy(b, OPS[0], at);
  const e = sorcerer(b, at[0], at[1] + .4), a = state(e);
  const hits = [target, next, apart].map(u => hitsOn(b, u)), atk0 = target.s.atk, own = e.s.atk;
  assert.ok(until(b, () => a.splashes === 1, 12), 'its first shot lands');
  assert.deepEqual([hits[0].map(h => [h.type, h.amount]), hits[1].map(h => h.amount), hits[2].length], [[['arts', 750]], [750], 0]);
  assert.ok(until(b, () => a.cast, 16.5), 'the lock after 15 s');
  near(b.time, 15, 'its first cooldown', .2);
  const start = b.time, before = hits[0].length;
  e.profile.noAttack = true;
  wait(b, 3.5);
  const ticks = hits[0].slice(before).filter(h => Math.abs(h.amount % 1) < 1e-6 || true);
  assert.equal(a.stolen, 150, 'three thefts in 3.5 s');
  near(target.s.atk, atk0 - 150, 'the target lost them', 1e-6);
  near(e.s.atk, own + 150, 'and it has them', 1e-6);
  assert.ok(ticks.some(h => Math.abs(h.amount - 300) < 1e-6), 'the first second: 40% of 750');
  assert.ok(ticks.some(h => Math.abs(h.amount - (750 + 50) * .4) < 1e-6), 'the next uses the ATK it stole');
  assert.ok(until(b, () => !a.cast, start + 8));
  near(b.time - start, 7, 'the lock', .15);
  // Seven thefts of 50, or all the target had but 1.
  near(a.stolen, Math.min(350, atk0 - 1), 'over the whole lock', 1e-6);
  // Fallen, what it took goes back.
  b.kill(e, null); b.step();
  near(target.s.atk, atk0, 'given back', 1e-6);
  assert.deepEqual(b.errors ?? [], []);
});

test('it leaves its target 1 ATK and stops stealing at its limit; with the limit reached it does not lock again', async () => {
  const { b, roads } = await field(), { a: at } = spots(roads);
  const target = deploy(b, OPS[0], at), e = sorcerer(b, at[0], at[1] + .4), a = state(e);
  e.profile.noAttack = true;
  target.base.atk = 60; target.markDirty(); void target.s;
  a.clocks = a.clocks.map(() => 0);
  assert.ok(until(b, () => a.cast, 2));
  wait(b, 2.5);
  assert.deepEqual([a.stolen, Math.round(target.s.atk)], [59, 1], '50, then the 9 that leave it 1');
  wait(b, 6);
  assert.equal(a.cast ?? null, null);
  a.stolen = 2040; target.base.atk = 5000; target.markDirty(); void target.s;
  a.clocks = a.clocks.map(() => 0);
  assert.ok(until(b, () => a.cast, b.time + 2));
  wait(b, 2.5);
  assert.equal(a.stolen, 2050, 'only the 10 left under its limit');
  wait(b, 6);
  a.clocks = a.clocks.map(() => 0);
  wait(b, 2);
  assert.equal(a.cast ?? null, null, 'at its limit it no longer locks');
});

test('17-15 and its six-star variant run to the end with PRTS\'s 38 enemies', async () => {
  for (const [id, life] of [['17-15', 3], ['17-15_six_star', 1]]) {
    const b = battle(await load(id), 2);
    assert.deepEqual([b.life, b.total], [life, 38], id);
    b.life = 999;
    const seen = {};
    b.on('enemySpawn', ({ enemy }) => { seen[enemy.defId] = (seen[enemy.defId] ?? 0) + 1; });
    while (!b.finished && b.time < 3000) b.step();
    assert.deepEqual([b.finished, b.result().reason, (b.errors ?? []).length], [true, 'cleared', 0], id);
    // PRTS: 18 of F-009, 9 Crimson Stonebreaker Grass, 2 of A-000, 5 'Xixiga', 3 'Lihuo', 1 War Sorcerer.
    assert.deepEqual([seen.enemy_10201_muinf_2, seen.enemy_10204_mudia_2, seen.enemy_10205_mufly_2, seen.enemy_10207_mubrut_2, seen.enemy_10208_mucow_2, seen[WAR_SORCERER]], [18, 9, 2, 5, 3, 1], id);
    assert.equal(b.total, 38 + (seen.enemy_10204_mudia ?? 0), id);
  }
});
