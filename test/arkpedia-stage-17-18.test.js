// SPDX-License-Identifier: GPL-3.0-or-later
// 17-18, second piece: chapter 17's last boss (shared/arkpedia/enemy-last-boss-features.js), the holes of its wall and
// the one above it, and the stage itself.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { lastBossChecks, lastBossNative, lastBossParams, isLastBoss } from '../shared/arkpedia/enemy-last-boss-features.js';
import { AMA10, TWINS } from '../shared/arkpedia/enemy-firewall-features.js';
import { LAST_BOSS, firewallDefinition, wallSidesThrough, wallSideCentre, BOSS_ROOM_VIEW } from '../shared/arkpedia/stage-mainline17-boss.js';
import { RENAMED_ENEMIES } from '../shared/arkpedia/enemy-renamed.js';
import { withCompiledEnemyRuntime } from '../shared/arkpedia/enemy-runtime-compiler.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const OPS = ['char_123_fang', 'char_208_melan', 'char_122_beagle'];
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = .1) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
const record = clone(records[LAST_BOSS].levels[0]), P = lastBossParams(record);
const state = e => e.mem.ab.list.find(a => 'floods' in a);
const entry = manifest.stages.find(s => s.id === '17-18');
const battle = async () => {
  const stage = await loader.load(entry);
  return new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
};
const HOME = [14, 5];
let placing = false;
/** 17-18 with everything its waves send removed as it appears, its Leak Marker stopped, and the last boss on its tile. */
const field = async () => {
  const b = await battle();
  b.life = 999; b.autoFinish = false; b.stageMainline17.candidateTiles = () => []; b.stageBranches.start = () => false;
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  // The view is on the second area, as when the boss comes in.
  b.stageMainline17.enterBossRoom();
  placing = true;
  const e = b.spawnEnemy(LAST_BOSS, { pos: HOME, countInTotal: false, route: { start: HOME, steps: [{ t: 'wait', s: 1e9 }], end: [13, 0] } });
  placing = false;
  return { b, e, a: state(e), f: e.mem.firewall, m: b.stageMainline17, t0: b.time };
};
/** An operator that does not attack, with no DEF or RES. */
const deploy = (b, key, [row, col]) => {
  const u = b._deployOperator(key, row, col, 'LEFT', { fromSkill: true });
  u.base.maxHp = 1e7; u.base.def = 0; u.base.res = 0; u.markDirty(); void u.s; u.hp = u.s.maxHp; u.profile.noAttack = true;
  return u;
};
const strike = (b, e, source, type = 'phys', amount = 5888) => {
  const before = e.hp;
  b.dealDamage(source, e, { amount, type, applyWay: 'ranged', ...(source ? {} : { sourceless: true }) });
  return before - e.hp;
};
/** True damage from no one: a share of its max HP. */
const hurt = (b, e, share) => b.dealDamage(null, e, { amount: e.s.maxHp * share, type: 'true', sourceless: true });
const breakHole = (m, f) => { const h = f.hole; while (f.holes.includes(h)) m.strikeHole(f.id); };
const sides = f => f.holes.map(h => h.head ? 'head' : h.side);

test('the last boss is reviewed from its pinned sources', () => {
  const n = nativeComponents(evidence, LAST_BOSS);
  assert.deepEqual(lastBossChecks(record, n), { record: true, body: true, wall: true, entry: true, flood: true, steps: true, end: true, timeout: true, clocks: true });
  assert.equal(lastBossNative(record, n), true);
  assert.deepEqual(P, { body: { w: 7, h: 4 }, cut: .1, entry: { delay: .5, sides: ['left', 'right', 'bottom'] },
    flood: { cooldown: 25, init: 15, stun: 10, value: 300, every: 1, speed: 10, radius: .5, life: 10, peel: 1, fire: P.flood.fire, duration: 6 },
    step: { ratio: .2, every: .1, strikes: 10, seconds: 10, heal: .2 }, injured: { seconds: 7, damage: .05 }, end: { delay: .5, strikes: 15, seconds: 999999 },
    timeout: { seconds: 999, shown: 998, life: 50 }, wall: { seconds: 5, strikes: 3 } });
  near(P.flood.fire, 2.4667, 'the shots leave at the clip\'s event', .001);
  assert.deepEqual(firewallDefinition(LAST_BOSS), { holeSeconds: 5, strikes: 3, cut: .1, width: 7, height: 4 });
  const row = support.enemies[LAST_BOSS];
  assert.equal(row.policy, 'stats-attacks-and-features'); assert.deepEqual(row.reasons, []);
  assert.deepEqual([row.native[LAST_BOSS].enemyAbilityWrappers, row.native[LAST_BOSS].claimedWrappers, row.native[LAST_BOSS].activeGeneralOrCommonAbilities, row.native[LAST_BOSS].claimedActive], [2, 2, 1, 1]);
  assert.deepEqual(withCompiledEnemyRuntime(clone(record)).runtimeFeatures.entries.map(x => x.ability?.kind).filter(Boolean), ['lastBoss']);
  // AMa-10 and its copies share the wall's key and keep their own review.
  for (const key of [AMA10, ...TWINS]) assert.deepEqual(withCompiledEnemyRuntime(clone(records[key].levels[0])).runtimeFeatures.entries.map(x => x.ability?.kind).filter(Boolean), ['firewallBoss'], key);
  // Another key, or a changed number, is not this review's.
  assert.equal(isLastBoss({ ...record, key: 'enemy_1593_musnake_2' }), false);
  assert.equal(lastBossChecks({ ...record, key: 'enemy_1593_musnake_2' }, n).record, false);
  assert.equal(lastBossChecks({ ...record, talents: { ...record.talents, bb: { ...record.talents.bb, 'TimeOut.value': 50 } } }, n).record, false);
  assert.equal(lastBossChecks({ ...record, applyWay: 'MELEE' }, n).record, false);
  assert.equal(lastBossChecks(record, n, { enemies: {} }).clocks, false);
});

test('a wall is entered through the side the line from the source crosses', () => {
  const rect = { x0: 1.5, x1: 8.5, y0: 12, y1: 16 }, from = (y, x) => wallSidesThrough(rect, 14, 5, y, x);
  assert.deepEqual(from(11, 5), ['bottom']); assert.deepEqual(from(11, 2), ['bottom']); assert.deepEqual(from(10, 8), ['bottom']);
  assert.deepEqual(from(12, 1), ['left']); assert.deepEqual(from(13, 1), ['left']); assert.deepEqual(from(13, 9), ['right']);
  // From a corner tile below it the line still comes in through the bottom.
  assert.deepEqual(from(11, 1), ['bottom']); assert.deepEqual(from(11, 9), ['bottom']);
  assert.deepEqual(from(18, 5), ['top']);
  assert.equal(from(13, 4), null, 'inside');
  // Exactly through a corner: both sides.
  assert.deepEqual(wallSidesThrough({ x0: -1.5, x1: 1.5, y0: -1.5, y1: 1.5 }, 0, 0, 3, 3), ['top', 'right']);
  assert.deepEqual([wallSideCentre(rect, 'bottom'), wallSideCentre(rect, 'left'), wallSideCentre(rect, 'right'), wallSideCentre(rect, 'top')], [[12, 5], [14, 1.5], [14, 8.5], [16, 5]]);
});

test('17-18 is published with its level\'s own enemies and rules', async () => {
  assert.equal(entry.availability, 'available'); assert.equal(entry.mode, 'main');
  const b = await battle(), stage = await loader.load(entry);
  assert.equal(b.total, 23); assert.equal(b.life, 3);
  assert.equal(stage.rules.mainline17Boss, true); assert.equal(stage.rules.mainline17BossRoom, true);
  assert.deepEqual(stage.rules.mainline17Areas, [{ minRow: 0, maxRow: 7, minCol: 0, maxCol: 10 }, { minRow: 9, maxRow: 16, minCol: 0, maxCol: 10 }]);
  assert.equal(b.stageMainline17.markers.length, 1);
  assert.deepEqual(Object.keys(b.stageBranches.branches), ['boss']);
  assert.deepEqual(b.stageBranches.branches.boss.spawns.map(s => [s.enemyKey, s.count, s.offset]), [[LAST_BOSS, 1, 3], ['enemy_10207_mubrut_2_a', 1, 6], ['enemy_10207_mubrut_2_a', 1, 9]]);
  for (const [base, id] of Object.entries(RENAMED_ENEMIES)) {
    const r = stage.enemies[id], kinds = x => x.runtimeFeatures.entries.map(y => y.ability?.kind).filter(Boolean);
    assert.equal(r.prefabKey, base); assert.equal(r.notCountInTotal, true, id);
    assert.deepEqual(kinds(r), kinds(stage.enemies[base]), id);
    assert.ok(kinds(r).length >= 1, id);
  }
  assert.deepEqual([stage.enemies.enemy_10204_mudia_2_a.stats.maxHp, stage.enemies.enemy_10204_mudia_2_a.stats.def], [6000, 1300]);
  assert.deepEqual([stage.enemies.enemy_10204_mudia_2.stats.maxHp, stage.enemies.enemy_10204_mudia_2.stats.def], [5000, 1700]);
  for (const key of TWINS) assert.equal(stage.enemies[key].talents.bbStr['DamageResistance.boss_room'], BOSS_ROOM_VIEW);
  // No level override on the last boss: the record's 15 s and 25 s stand.
  assert.deepEqual(stage.enemies[LAST_BOSS].runtimeFeatures.entries.find(x => x.ability?.kind === 'lastBoss').ability.params, P);
});

test('it is a giant behind a wall the size of its body: damage from behind a standing side is cut to 10%', async () => {
  const { b, e, a, f, m } = await field();
  assert.deepEqual(e.hitArea, { w: 7, h: 4, dx: 0, dy: 0 }); assert.equal(e.profile.noAttack, true);
  assert.ok(e.s.flags.noMove && e.s.flags.noDisplace);
  assert.deepEqual(f.rect, { x0: 1.5, x1: 8.5, y0: 12, y1: 16 });
  assert.equal(f.spec.kind, 'firewall'); assert.equal(m.entries.get(e.mem.stageDeviceId), f);
  // Every tile of its body is closed to deployment (none of them could be deployed on anyway).
  for (const [r, c] of [[12, 2], [15, 8], [14, 5], [16, 5]]) assert.ok(b.noDeployTiles.has(`${r},${c}`), `${r},${c}`);
  for (const [r, c] of [[11, 5], [12, 1], [13, 9]]) assert.equal(b.noDeployTiles.has(`${r},${c}`), false, `${r},${c}`);
  const below = deploy(b, OPS[0], [11, 5]), left = deploy(b, OPS[1], [12, 1]), corner = deploy(b, OPS[2], [11, 9]);
  // 888 DEF: 5,888 Physical is 5,000 before the wall.
  near(strike(b, e, below), 500, 'from below', 1); near(strike(b, e, left), 500, 'from the left', 1); near(strike(b, e, corner), 500, 'from the corner tile', 1);
  near(strike(b, e, below, 'arts', 5000), 5000 * .92 * .1, 'Arts too', 1);
  near(strike(b, e, below, 'true', 5000), 5000, 'True damage is not cut', 1);
  near(strike(b, e, null), 5000, 'damage with no source is not cut', 1);
  assert.equal(a.cutHits, 4);
  // (Whole again before each part: these hits are not about the fifths of its HP.)
  const whole = () => { e.hp = e.s.maxHp; a.mark = 1; };
  whole();
  // The three holes of its entrance: 0.5 s after it comes in, for 5 s, three strikes each.
  assert.deepEqual(sides(f), []);
  wait(b, .5);
  assert.deepEqual(sides(f), ['left', 'right', 'bottom']);
  assert.ok(f.holes.every(h => h.strikes === 3 && Math.abs(h.left - 5) < .1));
  assert.match(f.spec.statusLabel, /^Hole on the left side · \d\.\d s · 3 more · 2 more holes · 4 of 4 sides standing · Leaves in 16:3\d$/);
  assert.equal(f.spec.actionLabel, 'Strike the hole on the left side · 3');
  // A strike lands on the oldest hole; the third breaks that side and the next strike is on the next hole.
  assert.equal(m.activate(f.id), false); assert.equal(m.activate(f.id), false); assert.equal(m.activate(f.id), true);
  assert.deepEqual([...f.broken], ['left']); assert.deepEqual(sides(f), ['right', 'bottom']);
  near(strike(b, e, left), 5000, 'the left side is open', 1); near(strike(b, e, below), 500, 'the bottom still stands', 1);
  whole();
  // The corner tile's line comes in through the bottom.
  breakHole(m, f);
  assert.deepEqual([...f.broken], ['left', 'right']); near(strike(b, e, corner), 500, 'the corner is behind the bottom side', 1);
  whole();
  // The last hole runs out: that side stands.
  wait(b, 5.1);
  assert.deepEqual(sides(f), []); assert.equal(m.error(f.id), 'No hole is open.'); assert.throws(() => m.strikeHole(f.id), /No hole is open/);
  // A Leak Source held by the players opens a hole on the nearest side that still stands.
  b.emit('leakSourceCountered', { source: { x: 1, y: 13 }, by: null });
  assert.deepEqual(sides(f), ['bottom'], 'the left is broken: the bottom is the nearest standing side');
  breakHole(m, f);
  near(strike(b, e, below), 5000, 'the bottom is open', 1); near(strike(b, e, corner), 5000, 'and so is the corner tile\'s line', 1);
  whole();
  b.emit('leakSourceCountered', { source: { x: 5, y: 11 }, by: null });
  assert.deepEqual(sides(f), ['top']);
  assert.deepEqual(b.errors, []);
});

test('past a fifth of its HP lost, a hole opens above it: broken in time it is injured, otherwise it heals', async () => {
  const { b, e, a, f, m } = await field(), max = e.s.maxHp;
  wait(b, 6);   // the entrance's holes are gone
  // Exactly 20% lost is not "more than".
  hurt(b, e, .2); wait(b, .3);
  assert.equal(a.steps, 0); assert.deepEqual(sides(f), []);
  hurt(b, e, .01); wait(b, .15);
  assert.equal(a.steps, 1); assert.deepEqual(sides(f), ['head']);
  assert.deepEqual([f.hole.strikes, Math.round(f.hole.left)], [10, 10]);
  assert.match(f.spec.statusLabel, /^Hole above it · \d+\.\d s · 10 more · /); assert.equal(f.spec.actionLabel, 'Strike the hole above it · 10');
  // Invincible while it is open.
  assert.ok(e.s.flags.invulnerable); hurt(b, e, .5); near(e.hp / max, .79, 'untouched', .001);
  // Not broken: after 10 s it heals 20% of its max HP.
  for (let i = 0; i < 9; i++) m.strikeHole(f.id);
  assert.equal(f.hole.strikes, 1);
  wait(b, 10);
  assert.deepEqual(sides(f), []); assert.equal(a.heals, 1); assert.equal(a.injuries, 0); assert.ok(!e.s.flags.invulnerable);
  near(e.hp / max, .99, 'healed', .001);
  // The mark is where the check passed (79%): the next hole needs more than 20% below that.
  hurt(b, e, .39); wait(b, .15);
  assert.equal(a.steps, 1, '60% is 19% below the mark');
  hurt(b, e, .02); wait(b, .15);
  assert.equal(a.steps, 2); assert.deepEqual(sides(f), ['head']);
  // Broken: 5% of its max HP as True damage, and it does nothing for 7 s.
  breakHole(m, f);
  assert.equal(a.injuries, 1); assert.ok(!e.s.flags.invulnerable); near(e.hp / max, .58 - .05, 'injured', .001);
  near(a.injuredLeft, 7, 'seconds', .05);
  assert.deepEqual(b.errors, []);
});

test('its flood runs down every column but the outermost and holds the first ground unit it meets', async () => {
  const { b, e, a, t0 } = await field();
  // Two in one column, one in another.
  const front = deploy(b, OPS[0], [11, 3]), behind = deploy(b, OPS[1], [10, 3]), other = deploy(b, OPS[2], [11, 8]);
  const shots = [], add = b.addProjectile.bind(b);
  b.addProjectile = spec => { if (spec.data?.lastBossShot) shots.push({ time: b.time, x: spec.from.x, y: spec.from.y }); return add(spec); };
  const hits = []; b.on('damaged', c => { if ([front, behind, other].includes(c.target)) hits.push({ who: c.target, time: b.time, amount: c.amount, type: c.type }); });
  until(b, () => a.floods === 1, t0 + 20);
  near(b.time - t0, 15 + P.flood.fire, 'the first flood', .1);
  assert.deepEqual(shots.map(s => s.x), [1, 2, 3, 4, 5, 6, 7, 8, 9]); assert.ok(shots.every(s => s.y === 16));
  // It cannot be stunned while it casts.
  b.applyStatus(e, 'stun', { duration: 5, source: null }); assert.ok(e.canAct);
  wait(b, 1.5);
  assert.ok(front.s.flags.stun, 'the first in its column'); assert.ok(!behind.s.flags.stun, 'the shot stopped at the first');
  assert.ok(other.s.flags.stun, 'one shot for each column');
  assert.equal(a.shotHits, 2);
  // No damage on the hit; then 300 True damage a second for 10 s, and the Stun as long.
  wait(b, 10.5);
  const taken = hits.filter(h => h.who === front);
  assert.equal(taken.length, 10); assert.ok(taken.every(h => h.type === 'true' && Math.abs(h.amount - 300) < 1e-6));
  assert.ok(!front.s.flags.stun);
  // Every 25 s; Silence does not stop it.
  b.applyStatus(e, 'silence', { duration: 60, source: null });
  until(b, () => a.floods === 2, t0 + 60);
  near(b.time - t0, 15 + 25 + P.flood.fire, 'the second flood', .1);
  assert.deepEqual(b.errors, []);
});

test('the hole above it holds its flood back, and breaking it cuts a cast short', async () => {
  const { b, e, a, f, m, t0 } = await field();
  until(b, () => !!a.casting, t0 + 16);
  near(b.time - t0, 15, 'the cast starts', .1);
  // Injured in the middle of the cast: no shot leaves.
  hurt(b, e, .21); wait(b, .15); assert.deepEqual(sides(f), ['head']);
  assert.ok(a.casting, 'a cast under way goes on when the hole opens');
  breakHole(m, f);
  assert.equal(a.casting, null); wait(b, 5); assert.equal(a.floods, 0);
  // Its clock ran on (the next cast is due 25 s after the first one started), but a hole open above it holds it back,
  // and so does the injury that follows.
  until(b, () => b.time - t0 >= 38, t0 + 39);
  hurt(b, e, .21); wait(b, .15); assert.deepEqual(sides(f), ['head']);
  until(b, () => b.time - t0 >= 41, t0 + 42);
  assert.equal(a.casting, null, 'due at 40 s, held back');
  breakHole(m, f);
  until(b, () => !!a.casting, t0 + 60);
  near(b.time - t0, 41 + 7, 'once the injury is over', .2);
  assert.deepEqual(b.errors, []);
});

test('a fatal hit does not kill it: fifteen strikes on the hole above it do, and the battle is over', async () => {
  const b = await battle(); b.life = 999;
  // (Its two escorts and the last wave's enemies are left on the field.)
  const kept = enemy => [LAST_BOSS, AMA10, ...TWINS, 'enemy_10207_mubrut_2_a'].includes(enemy.defId) || b.stageWaveScheduler.wave === 2;
  b.on('enemySpawn', ({ enemy }) => { if (!kept(enemy) && !enemy.mem.leakSource) b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); });
  const boss = () => b.enemies.find(x => x.alive && x.defId === LAST_BOSS), kill = id => { for (const x of b.enemies) if (x.alive && x.defId === id && !x.mem.fakeDeath) b.dealDamage(null, x, { amount: 9e9, type: 'true', sourceless: true }); };
  until(b, () => b.enemies.some(x => x.alive && x.defId === AMA10), 10); kill(AMA10);
  until(b, () => TWINS.every(id => b.enemies.some(x => x.alive && x.defId === id)), 120);
  near(b.time, 95, 'the second wave comes when the first is through', .5);
  for (const id of TWINS) kill(id);
  assert.ok(until(b, () => !!boss(), b.time + 10));
  near(b.time, 95 + 1.1 + 3, 'three seconds after the first copy is gone', .3);
  const e = boss(), a = state(e), f = e.mem.firewall, m = b.stageMainline17;
  assert.equal(m.area, 1); assert.equal(e.counted, false);
  // Left alone until the last wave is on.
  until(b, () => b.stageWaveScheduler.wave === 2, 200);
  near(b.time, 95 + 59, 'the last wave', 1);
  b.dealDamage(null, e, { amount: 9e9, type: 'true', sourceless: true });
  assert.ok(e.alive && a.dying && e.s.flags.invulnerable); assert.equal(e.hp, 1);
  assert.deepEqual(sides(f), []);
  wait(b, .55);
  assert.deepEqual(sides(f), ['head']); assert.equal(f.hole.strikes, 15); assert.match(f.spec.statusLabel, /^Hole above it · stays · 15 more · 4 of 4 sides standing · Leaves in \d+:\d\d$/);
  // It waits there for as long as it takes.
  wait(b, 20); assert.ok(e.alive && f.hole.strikes === 15);
  for (let i = 0; i < 14; i++) m.strikeHole(f.id);
  assert.ok(e.alive);
  m.strikeHole(f.id);
  assert.ok(!e.alive); assert.equal(m.firewalls.length, 0);
  // The wave is skipped and nothing left holds the battle: enemies are still on the field, and more were to come.
  const others = b.enemies.filter(x => x.alive && !x.mem.leakSource);
  assert.ok(others.length >= 2, `${others.length} left`); assert.ok(b.time < 154 + 55 - 10, 'the last wave was not through');
  until(b, () => b.finished, b.time + 2);
  assert.ok(b.finished); assert.equal(b.result().reason, 'cleared');
  assert.deepEqual(b.errors, []);
});

test('999 s after it comes in it leaves and takes 50 Life Points, whatever it is doing', async () => {
  const { b, e, a, f, t0 } = await field();
  b.life = 60;
  wait(b, 900);
  assert.match(f.spec.statusLabel, /Leaves in 1:3\d$/);
  // Even while it waits for its last hole.
  b.dealDamage(null, e, { amount: 9e9, type: 'true', sourceless: true }); wait(b, 1);
  assert.ok(e.alive && a.dying && f.hole.head);
  until(b, () => !e.alive, t0 + 1001);
  near(b.time - t0, 999, 'it leaves', .1);
  assert.equal(b.life, 10); assert.equal(b.stageMainline17.firewalls.length, 0);
  assert.deepEqual(b.errors, []);
});

test('left alone, 17-18 is lost when the bosses leave; Leak Sources follow the view', async () => {
  const b = await battle(), at = [];
  // (The ordinary enemies are taken off as they come: three of them through the exit would end it long before.)
  b.on('enemySpawn', ({ enemy }) => {
    if (enemy.mem.leakSource) at.push({ time: b.time, row: Math.round(enemy.y), area: b.stageMainline17.area });
    else if (![LAST_BOSS, AMA10, ...TWINS].includes(enemy.defId)) b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true));
  });
  const leaks = []; b.on('enemyLeak', ({ enemy }) => leaks.push([enemy.defId, Math.round(b.time * 2) / 2, b.life]));
  until(b, () => b.finished, 1000);
  // AMa-10 takes eight blinks to its exit (30 s, then every 60 s, 3.5 s each; it came in at 3 s) and costs 2 of the 3
  // Life Points; the first copy to leave ends it.
  assert.deepEqual(leaks.slice(0, 2), [[AMA10, 456.5, 1], [TWINS[0], 660, 0]]);
  assert.equal(b.result().reason, 'defeated');
  assert.ok(at.length > 3); assert.ok(at.filter(x => x.area === 0).every(x => x.row <= 7), 'on the first area');
  assert.deepEqual(b.errors, []);
});

test('with the first three bosses killed at once, the waves run 95 s, 59 s and 55 s, and the last boss holds the battle', async () => {
  const b = await battle(); b.life = 999;
  const sources = []; b.on('enemySpawn', ({ enemy }) => { if (enemy.mem.leakSource) sources.push([Math.round(enemy.y), b.stageMainline17.area]); else if (![LAST_BOSS, AMA10, ...TWINS].includes(enemy.defId)) b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); });
  const waves = []; let w = -1;
  while (!b.finished && b.time < 300) {
    b.step();
    if (b.stageWaveScheduler.wave !== w) { w = b.stageWaveScheduler.wave; waves.push(Math.round(b.time)); }
    for (const x of b.enemies) if (x.alive && [AMA10, ...TWINS].includes(x.defId) && !x.mem.fakeDeath) b.dealDamage(null, x, { amount: 9e9, type: 'true', sourceless: true });
  }
  // PRTS's shortest time for the level is 3:29: 209 s.
  assert.deepEqual(waves, [0, 95, 154, 209]);
  assert.equal(b.finished, false, 'the last boss is still there');
  assert.ok(b.enemies.some(x => x.alive && x.defId === LAST_BOSS));
  assert.ok(sources.some(s => s[1] === 1)); assert.ok(sources.filter(s => s[1] === 1).every(s => s[0] >= 9), 'on the second area once the view has moved');
  assert.ok(sources.filter(s => s[1] === 0).every(s => s[0] <= 7));
  assert.deepEqual(b.errors, []);
});
