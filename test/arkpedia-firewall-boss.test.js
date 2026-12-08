// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17's boss system, first piece: the firewall (shared/arkpedia/stage-mainline17-boss.js) and AMa-10
// (shared/arkpedia/enemy-firewall-features.js). No stage sends it yet: the field is 17-15 with the boss rule switched on.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { AMA10, ama10Checks, ama10Native, firewallBossParams } from '../shared/arkpedia/enemy-firewall-features.js';
import { MAINLINE17_BOSS_SYSTEM, compileMainline17BossRule, firewallDefinition, firewallSidesFrom, firewallSideTiles, mainline17BossNativeReviewed } from '../shared/arkpedia/stage-mainline17-boss.js';
import { withCompiledEnemyRuntime } from '../shared/arkpedia/enemy-runtime-compiler.js';
import { applyStageEnemyBlackboard } from '../shared/arkpedia/stage-enemy-talents.js';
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
const record = clone(records[AMA10].levels[0]), P = firewallBossParams(record);
const state = e => e.mem.ab.list.find(a => 'volleys' in a);
let placing = false;
/** 17-15 under the boss rule, with everything its waves send removed as it appears and its Leak Marker stopped. */
const field = async ({ rule = true } = {}) => {
  const entry = manifest.stages.find(s => s.id === '17-15'); assert.equal(entry.availability, 'available');
  const stage = clone(await loader.load(entry));
  if (rule) stage.rules.mainline17Boss = true;
  stage.enemies[AMA10] = withCompiledEnemyRuntime(record);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  b.life = 999; b.autoFinish = false; b.stageMainline17.candidateTiles = () => [];
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  return b;
};
/** The boss on a tile; `to` are the checkpoints its blink takes it to, in order. */
const boss = (b, [row, col], to = []) => {
  placing = true;
  const e = b.spawnEnemy(AMA10, { pos: [row, col], countInTotal: false, route: { start: [row, col], steps: [{ t: 'wait', s: 1e9 }, ...to.flatMap(p => [{ t: 'move', p }, { t: 'wait', s: 1e9 }])], end: [row, col] } });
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
/** One hit on the boss from a unit (or from no one), and what it took. */
const strike = (b, e, source, type = 'phys', amount = 5000) => {
  const before = e.hp;
  b.dealDamage(source, e, { amount, type, applyWay: 'ranged', ...(source ? {} : { sourceless: true }) });
  return before - e.hp;
};
const ring = (row, col) => [-1, 0, 1].flatMap(r => [-1, 0, 1].filter(c => r || c).map(c => `${row + r},${col + c}`)).sort();
const banned = (b, row, col) => ring(row, col).filter(k => b.noDeployTiles.has(k));
const counter = (b, y, x) => b.emit('leakSourceCountered', { source: { x, y }, by: null });

test('AMa-10 and the boss system are reviewed from their pinned sources', () => {
  assert.deepEqual(ama10Checks(record, nativeComponents(evidence, AMA10)), { record: true, body: true, sameTarget: true, wall: true, lines: true, blink: true, clocks: true });
  assert.equal(ama10Native(record, nativeComponents(evidence, AMA10)), true);
  assert.equal(mainline17BossNativeReviewed(), true);
  assert.deepEqual(P, { sameTarget: { atk: 100, max: 4 }, cut: .1, shot: { speed: 10, radius: .25, life: 10, every: 1, fire: P.shot.fire, duration: 4.5 },
    rows: { cooldown: 40, init: 40, stun: 8, value: 120 }, columns: { cooldown: 40, init: 20, stun: 10, value: 120 },
    blink: { cooldown: 60, init: 30, before: 2, after: 1.5, reset: .1 } });
  near(P.shot.fire, 3.1333, 'the shots leave at the end clip\'s event', .001);
  assert.deepEqual(firewallDefinition(AMA10), { holeSeconds: 5, strikes: 3, cut: .1 });
  const row = support.enemies[AMA10];
  assert.equal(row.policy, 'stats-attacks-and-features'); assert.deepEqual(row.reasons, []);
  assert.deepEqual([row.native[AMA10].enemyAbilityWrappers, row.native[AMA10].claimedWrappers], [3, 3]);
  // 'Awaken' shares the key `skill:Blink`: it keeps its own review and its own ability.
  assert.equal(support.enemies.enemy_1531_bbrain.policy, 'stats-attacks-and-features');
  assert.deepEqual(withCompiledEnemyRuntime(record).runtimeFeatures.entries.map(x => [x.id, x.ability.kind]), [['talent:DamageResistance', 'firewallBoss']]);
  assert.ok(withCompiledEnemyRuntime(clone(records.enemy_1531_bbrain.levels[0])).runtimeFeatures.entries.some(x => x.id === 'skill:Blink' && x.ability.kind === 'awaken'));
  // A level may set when each skill comes (H17-4: 35 s).
  const over = { level: record.level, blackboard: [], skills: record.skills.map((s, i) => ({ prefabKey: s.prefabKey, priority: s.priority, spCost: s.spCost, initCooldown: s.initCooldown, cooldown: [35, 35, 40][i], blackboard: [] })) };
  const hard = firewallBossParams(applyStageEnemyBlackboard(record, over));
  assert.deepEqual([hard.rows.cooldown, hard.columns.cooldown, hard.blink.cooldown, hard.rows.stun, hard.blink.init], [35, 35, 40, 8, 30]);
  assert.throws(() => applyStageEnemyBlackboard(record, { ...over, skills: over.skills.map(s => ({ ...s, cooldown: 0 })) }), /Unsupported original enemy skill/);
});

test('the boss rule is read in the one form reviewed; a wall has four sides of three tiles', () => {
  const rune = { key: 'env_system_new', blackboard: [{ key: 'key', value: 0, valueStr: MAINLINE17_BOSS_SYSTEM }, { key: 'ui_plugin_name', value: 0, valueStr: 'mainline17_battle_ui_plugin_boss' }] };
  assert.equal(compileMainline17BossRule(rune), true);
  assert.throws(() => compileMainline17BossRule({ ...rune, blackboard: [...rune.blackboard, { key: 'boundary', value: 0, valueStr: '0,0|1,1' }] }), /Unsupported/);
  assert.throws(() => compileMainline17BossRule({ ...rune, blackboard: rune.blackboard.slice(0, 1) }), /Unsupported/);
  // (row, col) of the boss, then (y, x) of the one who strikes.
  assert.equal(firewallSidesFrom(5, 5, 5, 5), null, 'its own tile');
  assert.equal(firewallSidesFrom(5, 5, 4, 6), null, 'a tile of the ring');
  assert.equal(firewallSidesFrom(5, 5, 5, 7).length, 1);
  assert.equal(firewallSidesFrom(5, 5, 3, 7).length, 2, 'on the diagonal a strike crosses two sides');
  const all = new Set();
  for (const [y, x] of [[5, 8], [5, 2], [2, 5], [8, 5]]) { const [side] = firewallSidesFrom(5, 5, y, x); all.add(side); assert.equal(firewallSideTiles(5, 5, side).length, 3); }
  assert.equal(all.size, 4);
  assert.deepEqual([...new Set([...all].flatMap(s => firewallSideTiles(5, 5, s).map(t => t.join())))].sort(), ring(5, 5));
});

test('the wall: no operator on its eight tiles, and Physical or Arts damage from beyond it is cut to a tenth', async () => {
  const b = await field(), e = boss(b, [3, 3]);
  assert.deepEqual(banned(b, 3, 3), ring(3, 3).filter(k => { const [r, c] = k.split(',').map(Number); return b.grid.inRect(r, c); }));
  assert.ok(b.noDeployTiles.has('3,3'), 'nor on its own tile');
  assert.ok(e.s.flags.noMove); assert.equal(e.mem.stageDeviceId, `firewall:${e.id}`);
  const outside = deploy(b, 'char_123_fang', [3, 5]);
  e.base.def = 0; e.base.res = 0; e.markDirty(); void e.s;
  near(strike(b, e, outside, 'phys'), 500, 'Physical through the wall');
  near(strike(b, e, outside, 'arts'), 500, 'Arts through the wall');
  near(strike(b, e, outside, 'true'), 5000, 'True damage is not cut');
  near(strike(b, e, null, 'phys'), 5000, 'damage no one deals is not cut');
  assert.equal(state(e).cutHits, 2);
  // A unit already standing on a tile of the ring is inside the wall.
  b.noDeployTiles.delete('4,2'); const inside = deploy(b, 'char_208_melan', [4, 2]); b.noDeployTiles.add('4,2');
  near(strike(b, e, inside, 'phys'), 5000, 'from inside the wall');
  assert.deepEqual(b.errors, []);
});

test('a countered Leak Source opens a hole for 5 seconds; three strikes break that side', async () => {
  const b = await field(), e = boss(b, [3, 3]), m = b.stageMainline17, id = e.mem.stageDeviceId, f = e.mem.firewall;
  e.base.def = 0; e.base.res = 0; e.markDirty(); void e.s;
  const right = deploy(b, 'char_123_fang', [3, 5]), left = deploy(b, 'char_208_melan', [3, 1]);
  assert.equal(m.error(id), 'No hole is open.'); assert.throws(() => m.activate(id), /No hole/);
  // A Leak Source that leaves any other way opens none.
  const source = m.placeLeakSource(6, 7); assert.ok(source);
  b._remove(source, 'withdraw', null, true); b.step();
  assert.equal(f.hole, null); assert.equal(f.opened, 0);
  // Countered to its right: the hole is on its right side.
  counter(b, 3, 7);
  assert.equal(f.hole.side, firewallSidesFrom(3, 3, 3, 7)[0]); assert.equal(f.hole.strikes, 3); near(f.hole.left, 5, 'seconds');
  assert.equal(m.error(id), null); assert.match(f.spec.actionLabel, /3/);
  assert.equal(m.activate(id), false); assert.equal(m.activate(id), false);
  // Left alone, it closes: the two strikes are lost.
  wait(b, 5.1);
  assert.equal(f.hole, null); assert.equal(f.broken.size, 0); assert.equal(m.error(id), 'No hole is open.');
  counter(b, 3, 7);
  assert.equal(f.hole.strikes, 3);
  assert.equal(m.activate(id), false); assert.equal(m.activate(id), false); assert.equal(m.activate(id), true);
  assert.equal(f.hole, null); assert.equal(f.broken.size, 1); assert.equal(f.brokenCount, 1);
  // That side's three tiles take operators again; the other five do not.
  assert.deepEqual(banned(b, 3, 3), ring(3, 3).filter(k => !['2,4', '3,4', '4,4'].includes(k)));
  near(strike(b, e, right, 'phys'), 5000, 'through the broken side');
  near(strike(b, e, left, 'phys'), 500, 'through a standing side');
  // The next hole is on a side that still stands, nearest first.
  counter(b, 3, 7);
  assert.notEqual(f.hole.side, firewallSidesFrom(3, 3, 3, 7)[0]);
  // The switch that breaks a hole as it opens.
  m.autoBreak = true; counter(b, 3, 0);
  assert.equal(f.hole, null); assert.ok(f.broken.has(firewallSidesFrom(3, 3, 3, 0)[0]));
  near(strike(b, e, left, 'phys'), 5000, 'the left side is down');
  assert.ok(b.noDeployTiles.has('3,3'), 'its own tile is never freed');
  // With the boss gone, so are its wall and its button.
  b.kill(e, null); b.step();
  assert.deepEqual(banned(b, 3, 3), []); assert.equal(m.entries.has(id), false);
  assert.deepEqual(b.errors, []);
});

test('each attack on the same target adds 100 ATK, four times at most; another target loses them', async () => {
  const b = await field(), e = boss(b, [3, 3]);
  const first = deploy(b, 'char_123_fang', [3, 5]), hits = hitsOn(b, first);
  until(b, () => hits.length >= 6, 45);
  assert.deepEqual(hits.slice(0, 6).map(h => Math.round(h.amount)), [600, 700, 800, 900, 1000, 1000]);
  assert.ok(hits.every(h => h.type === 'arts'));
  // Enemies take the operator deployed last first.
  const second = deploy(b, 'char_208_melan', [3, 1]), later = hitsOn(b, second);
  const arts = () => later.filter(h => h.type === 'arts');
  until(b, () => arts().length >= 2, b.time + 30);
  assert.deepEqual(arts().slice(0, 2).map(h => Math.round(h.amount)), [600, 700]);
  assert.deepEqual(b.errors, []);
});

test('the shots along its rows: the first ground unit on each, its ATK, then 8 seconds of Stun and True damage', async () => {
  const b = await field(), e = boss(b, [3, 1]);
  // (3,5) and (3,7) on its own row, the nearer one in front; (4,5) on the row below; (6,5) outside its three rows.
  const front = deploy(b, 'char_123_fang', [3, 5]), behind = deploy(b, 'char_208_melan', [3, 7]), below = deploy(b, 'char_122_beagle', [4, 5]);
  const hf = hitsOn(b, front), hb = hitsOn(b, behind), hl = hitsOn(b, below);
  until(b, () => state(e).volleys >= 1, 60);
  near(b.time, P.rows.init + P.shot.fire, 'the shots leave');
  wait(b, 1);
  const shot = h => h.filter(x => x.type === 'phys'), flood = h => h.filter(x => x.type === 'true');
  assert.equal(shot(hf).length, 1); assert.equal(shot(hl).length, 1); assert.equal(shot(hb).length, 0, 'the shot stops at the first unit');
  near(shot(hf)[0].amount, e.s.atk, 'its ATK', 1); near(shot(hf)[0].time, P.rows.init + P.shot.fire + (4 - .5) / P.shot.speed, 'travel at 10 tiles a second', .08);
  assert.ok(front.s.flags.stun && below.s.flags.stun && !behind.s.flags.stun);
  wait(b, P.rows.stun);
  assert.equal(flood(hf).length, 8); assert.ok(flood(hf).every(h => Math.round(h.amount) === 120)); assert.equal(flood(hb).length, 0);
  assert.ok(!front.s.flags.stun);
  assert.equal(state(e).shotHits, 2);
  assert.deepEqual(b.errors, []);
});

test('the shots along its columns come first, at 20 seconds, and stun for 10; a unit that leaves takes nothing with it', async () => {
  const b = await field(), e = boss(b, [5, 7]);
  // (3,7) above it on its column; no unit on its rows.
  const above = deploy(b, 'char_123_fang', [3, 7]), ha = hitsOn(b, above);
  until(b, () => state(e).volleys >= 1, 30);
  near(b.time, P.columns.init + P.shot.fire, 'the shots leave');
  wait(b, 2.5);
  assert.ok(above.s.flags.stun); assert.equal(ha.filter(h => h.type === 'true').length, 2);
  // Retreated in the middle of it and deployed again: no Stun, no more damage.
  b.retreat(above, { reason: 'withdraw' });
  assert.ok(!above.s.flags.stun);
  const again = deploy(b, 'char_123_fang', [3, 7]), hn = hitsOn(b, again);
  wait(b, 3);
  assert.ok(!again.s.flags.stun); assert.equal(hn.filter(h => h.type === 'true').length, 0);
  if (again !== above) assert.equal(ha.filter(h => h.type === 'true').length, 2);
  // The rows' skill finds no one on its rows at 40 seconds and waits.
  until(b, () => b.time >= 45, 46);
  assert.equal(state(e).volleys, 1);
  assert.deepEqual(b.errors, []);
});

test('its blink takes it to its next checkpoint, and its wall is whole again around it', async () => {
  const b = await field(), e = boss(b, [3, 1], [[3, 5]]), m = b.stageMainline17, f = e.mem.firewall;
  e.base.def = 0; e.base.res = 0; e.markDirty(); void e.s;
  // An operator on a tile the wall will come to stand on stays there.
  const stays = deploy(b, 'char_123_fang', [4, 6]), far = deploy(b, 'char_208_melan', [3, 9]);
  counter(b, 3, 7); m.activate(e.mem.stageDeviceId); m.activate(e.mem.stageDeviceId); m.activate(e.mem.stageDeviceId);
  assert.equal(f.broken.size, 1);
  // Silence stops its line attacks, never its blink.
  b.addBuff(e, { key: 'test:silence', flags: { silence: true } }); assert.ok(e.s.flags.silence);
  until(b, () => state(e).blinks >= 1, 35);
  near(b.time, P.blink.init, 'it begins');
  assert.ok(e.s.flags.invulnerable && e.s.flags.unblockable && !e.s.flags.untargetable, 'the blink protects it');
  assert.deepEqual([e.x, e.y], [1, 3]);
  wait(b, P.blink.before + .05);
  assert.deepEqual([e.x, e.y], [5, 3]);
  wait(b, P.blink.reset + .1);
  assert.equal(f.resets, 1); assert.deepEqual([f.row, f.col], [3, 5]); assert.equal(f.broken.size, 0);
  assert.deepEqual(banned(b, 3, 5), ring(3, 5).filter(k => { const [r, c] = k.split(',').map(Number); return b.grid.inRect(r, c); }));
  assert.deepEqual(banned(b, 3, 1).filter(k => !ring(3, 5).includes(k)), [], 'the old tiles are free');
  wait(b, P.blink.after + .1);
  assert.ok(e.s.flags.noMove && !e.s.flags.invulnerable);
  // The operator the wall came to stand on stays, inside it: its hits are whole. One beyond the wall is cut again.
  assert.ok(stays.alive && stays.deployed !== false && b.noDeployTiles.has('4,6'));
  near(strike(b, e, stays, 'phys'), 5000, 'from a tile of the ring');
  near(strike(b, e, far, 'phys'), 500, 'the wall stands whole again');
  // With no checkpoint left it stays where it is.
  until(b, () => b.time >= P.blink.init + P.blink.cooldown + 5, 100);
  assert.equal(state(e).blinks, 1); assert.deepEqual([e.x, e.y], [5, 3]);
  assert.deepEqual(b.errors, []);
});

test('outside the boss system it is a boss without a wall', async () => {
  const b = await field({ rule: false }), e = boss(b, [3, 3]);
  e.base.def = 0; e.base.res = 0; e.markDirty(); void e.s;
  assert.equal(e.mem.firewall, undefined); assert.deepEqual(banned(b, 3, 3), []);
  near(strike(b, e, deploy(b, 'char_123_fang', [3, 5]), 'phys'), 5000, 'no wall, no cut');
  assert.throws(() => b.stageMainline17.registerFirewall(e), /requires the chapter 17 boss system/);
  assert.deepEqual(b.errors, []);
});
