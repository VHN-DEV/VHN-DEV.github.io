// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17's boss system, second piece: the two AMa-10 copies (shared/arkpedia/enemy-firewall-features.js), whose
// fake death each one's copy ends, a boss that leaves from its route's end, and H17-4.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { AMA10, TWINS, ama10Checks, ama10Native, firewallBossParams, otherTwin } from '../shared/arkpedia/enemy-firewall-features.js';
import { withCompiledEnemyRuntime } from '../shared/arkpedia/enemy-runtime-compiler.js';
import { applyStageEnemyBlackboard } from '../shared/arkpedia/stage-enemy-talents.js';
import { inFakeDeath } from '../server/sim/content/arkpedia-enemy-firewall.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = .1) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
const record = key => clone(records[key].levels[0]);
const state = e => e.mem.ab.list.find(a => 'volleys' in a);
const entry = manifest.stages.find(s => s.id === 'h17-4');
const battle = async () => {
  const stage = await loader.load(entry);
  return new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: ['char_123_fang'].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
};
const isBoss = e => e.defId === AMA10 || TWINS.includes(e.defId);
let placing = false;
/** H17-4 with everything its waves send removed as it appears and its Leak Markers stopped. */
const field = async () => {
  const b = await battle();
  b.life = 999; b.autoFinish = false; b.stageMainline17.candidateTiles = () => [];
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  return b;
};
/** A copy that stays where it is put (no checkpoint to blink to). */
const twin = (b, key, [row, col]) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [row, col], steps: [{ t: 'wait', s: 1e9 }], end: [3, 7] } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};
const knockOut = (b, e) => b.dealDamage(null, e, { amount: 9e9, type: 'true', sourceless: true });

test('the two copies are AMa-10\'s kit under their own keys, with a fake death each one\'s copy ends', () => {
  for (const key of TWINS) {
    const r = record(key), n = nativeComponents(evidence, key);
    assert.deepEqual(ama10Checks(r, n), { record: true, body: true, sameTarget: true, wall: true, lines: true, blink: true, clocks: true, twin: true }, key);
    assert.equal(ama10Native(r, n), true);
    const p = firewallBossParams(r);
    assert.deepEqual(p.twin, { other: otherTwin(key), delay: .1, hp: .02, heal: .04, full: 1, every: 1 });
    assert.deepEqual([p.rows.stun, p.rows.value, p.columns.stun, p.blink.init, p.cut], [5, 200, 5, 20, .1]);
    assert.equal(r.stats.dmgType, 'phys');
    const row = support.enemies[key];
    assert.equal(row.policy, 'stats-attacks-and-features'); assert.deepEqual(row.reasons, []);
    assert.deepEqual([row.native[key].enemyAbilityWrappers, row.native[key].claimedWrappers, row.native[key].activeGeneralOrCommonAbilities, row.native[key].claimedActive], [3, 3, 1, 1]);
    // `talent:Reborn` is the shared rebirth key: for a copy it gives no rebirth of its own.
    assert.deepEqual(withCompiledEnemyRuntime(r).runtimeFeatures.entries.map(x => x.ability?.kind).filter(Boolean), ['firewallBoss']);
    // A record under another key, or with another copy named, is not this review's.
    assert.equal(ama10Checks({ ...r, key: 'enemy_1591_mutwin_3' }, n).record, false);
    assert.equal(ama10Checks({ ...r, talents: { ...r.talents, bb: { ...r.talents.bb, 'FakeDeath.target_hp_ratio': .5 } } }, n).twin, false);
  }
  assert.deepEqual([otherTwin(TWINS[0]), otherTwin(TWINS[1])], [TWINS[1], TWINS[0]]);
  assert.equal(firewallBossParams(record(AMA10)).twin, undefined);
});

test('H17-4 is published with its level\'s own numbers', async () => {
  assert.equal(entry.availability, 'available'); assert.equal(entry.mode, 'sub');
  const b = await battle();
  assert.equal(b.total, 44); assert.equal(b.life, 3);
  assert.equal(b.stageMainline17.rules.mainline17Boss, true); assert.equal(b.stageMainline17.markers.length, 2);
  const stage = await loader.load(entry), params = key => stage.enemies[key].runtimeFeatures.entries.find(x => x.ability?.kind === 'firewallBoss').ability.params;
  // 100000 / 60000 HP and 700 ATK from the level, then the level's 130%.
  assert.deepEqual([stage.enemies[AMA10].stats.maxHp, stage.enemies[AMA10].stats.atk], [130000, 910]);
  for (const key of TWINS) assert.deepEqual([stage.enemies[key].stats.maxHp, stage.enemies[key].stats.atk], [78000, 910]);
  for (const key of [AMA10, ...TWINS]) {
    const p = params(key);
    assert.deepEqual([p.rows.cooldown, p.rows.init, p.columns.cooldown, p.columns.init, p.blink.cooldown, p.blink.init], [35, 35, 35, 35, 40, 40], key);
  }
  // The level writes the Blink skill, which has no blackboard, with none. A skill that has one must still carry it.
  const r = record(AMA10), skills = r.skills.map(s => ({ prefabKey: s.prefabKey, priority: s.priority, spCost: s.spCost, initCooldown: s.initCooldown, cooldown: s.cooldown, blackboard: [] }));
  assert.doesNotThrow(() => applyStageEnemyBlackboard(r, { level: r.level, blackboard: [], skills: skills.map(s => s.prefabKey === 'Blink' ? { ...s, blackboard: null } : s) }));
  assert.throws(() => applyStageEnemyBlackboard(r, { level: r.level, blackboard: [], skills: skills.map(s => s.prefabKey === 'VerticalLine' ? { ...s, blackboard: null } : s) }), /Malformed original enemy blackboard/);
});

test('knocked out with its copy standing, it lies in a fake death, heals 4% a second and rises at full HP', async () => {
  const b = await field(), one = twin(b, TWINS[0], [6, 7]), two = twin(b, TWINS[1], [5, 3]), max = one.s.maxHp;
  assert.ok(b.noDeployTiles.has('6,6') && b.noDeployTiles.has('5,2'));
  knockOut(b, one);
  assert.ok(one.alive && inFakeDeath(one) && !inFakeDeath(two)); assert.equal(state(one).falls, 1);
  assert.ok(one.s.flags.invulnerable && one.s.flags.unblockable && one.profile.noAttack && one.mem.regularHideHp);
  wait(b, .15);
  near(one.hp, max * .02, '2% of its HP', 1);
  // Nothing hurts it there; its wall stands.
  knockOut(b, one); b.dealDamage(two, one, { amount: 5000, type: 'phys' });
  near(one.hp, max * .02, 'untouched', 1); assert.ok(b.noDeployTiles.has('6,6'));
  wait(b, 10);
  near(one.hp, max * (.02 + .04 * 10), 'ten seconds of healing', 1);
  // 2% + 25 x 4% reaches 100%: it rises 25 s after it lay down.
  until(b, () => !inFakeDeath(one), 40);
  near(b.time, .1 + 25, 'it rises', .25);
  near(one.hp, max, 'at full HP', 1);
  assert.ok(one.alive && !one.s.flags.invulnerable && !one.profile.noAttack && !one.mem.regularHideHp); assert.equal(state(one).rises, 1);
  // And it can fall again: the rebirth has no limit.
  knockOut(b, one);
  assert.ok(one.alive && inFakeDeath(one)); assert.equal(state(one).falls, 2);
  assert.deepEqual(b.errors, []);
});

test('with its copy knocked out or gone, a copy in its fake death is killed for good', async () => {
  // The second falls while the first lies: the first dies at once, the second a second after it lay down.
  let b = await field(), one = twin(b, TWINS[0], [6, 7]), two = twin(b, TWINS[1], [5, 3]);
  knockOut(b, one); wait(b, 5);
  assert.ok(one.alive && inFakeDeath(one));
  const t = b.time; knockOut(b, two);
  assert.ok(two.alive && inFakeDeath(two));
  wait(b, .1);
  assert.ok(!one.alive, 'the first is gone'); assert.ok(two.alive);
  until(b, () => !two.alive, t + 3);
  near(b.time, t + .1 + 1, 'the second follows', .15);
  assert.deepEqual(b.noDeployTiles.has('6,6') || b.noDeployTiles.has('5,2'), false, 'their walls are gone');
  assert.deepEqual(b.errors, []);
  // Both in the same step: neither finds the other standing.
  b = await field(); one = twin(b, TWINS[0], [6, 7]); two = twin(b, TWINS[1], [5, 3]);
  const t2 = b.time; knockOut(b, one); knockOut(b, two);
  wait(b, .9); assert.ok(one.alive && two.alive);
  wait(b, .4); assert.ok(!one.alive && !two.alive);
  near(b.time, t2 + 1.3, '', .2);
  // Alone: the same.
  b = await field(); one = twin(b, TWINS[0], [6, 7]);
  knockOut(b, one); assert.ok(one.alive);
  wait(b, 1.3); assert.ok(!one.alive);
  // Its copy leaves while it lies.
  b = await field(); one = twin(b, TWINS[0], [6, 7]); two = twin(b, TWINS[1], [5, 3]);
  knockOut(b, one); wait(b, 3); assert.ok(one.alive);
  b._remove(two, 'withdraw', null, true); wait(b, .1);
  assert.ok(!one.alive);
  assert.deepEqual(b.errors, []);
});

test('a boss whose last checkpoint is its route\'s end leaves from there', async () => {
  const b = await battle();
  b.on('enemySpawn', ({ enemy }) => { if (!isBoss(enemy) && !enemy.mem.leakSource) b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); });
  b.stageMainline17.candidateTiles = () => [];
  const leaks = []; b.on('enemyLeak', ({ enemy }) => leaks.push([enemy.defId, b.time]));
  const at = []; let boss = null;
  until(b, () => { boss ??= b.enemies.find(e => e.defId === AMA10); if (boss?.alive) { const k = `${boss.y},${boss.x}`; if (at.at(-1) !== k) at.push(k); } return leaks.length > 0; }, 400);
  // Eight blinks, the first at 40 s and one every 40 s; the last one lands on (3,7), the route's end.
  assert.deepEqual(at, ['7,7', '5,7', '6,6', '5,4', '6,2', '4,1', '3,2', '3,4', '3,7']);
  assert.equal(leaks[0][0], AMA10); near(leaks[0][1], 40 * 8 + 2 + 1.5, 'when its last blink is over', .2);
  assert.equal(b.life, 1, 'a boss costs 2 of the 3 Life Points');
  assert.deepEqual(b.errors, []);
});

test('H17-4 runs to its end: AMa-10, then both copies', async () => {
  const b = await battle();
  b.life = 999; b.stageMainline17.candidateTiles = () => [];
  b.on('enemySpawn', ({ enemy }) => { if (!isBoss(enemy) && !enemy.mem.leakSource) b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); });
  const seen = [];
  b.on('enemySpawn', ({ enemy }) => { if (isBoss(enemy)) seen.push(enemy.defId); });
  // AMa-10 at 10 s; then one copy as soon as both stand, and the other while the first still lies.
  let first = null;
  while (!b.finished && b.time < 900) {
    b.step();
    const ama = b.enemies.find(e => e.alive && e.defId === AMA10), twins = b.enemies.filter(e => e.alive && TWINS.includes(e.defId));
    if (ama && b.time >= 10) knockOut(b, ama);
    if (twins.length === 2 && first == null) { first = b.time; knockOut(b, twins[0]); }
    else if (twins.length === 2 && first != null && b.time >= first + 1 && !inFakeDeath(twins[1])) knockOut(b, twins[1]);
  }
  assert.deepEqual(seen, [AMA10, ...TWINS]);
  assert.ok(b.finished); assert.equal(b.result().reason, 'cleared'); assert.equal(b.life, 999);
  // PRTS gives this level a shortest time of 6:39: its last enemies come at 399 s.
  near(b.time, 399, 'the level\'s own clock', 1.5);
  assert.deepEqual(b.errors, []);
});
