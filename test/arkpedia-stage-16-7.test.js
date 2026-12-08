// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16: the Army Commanders and their order, the Army Artillery, the Fortbreaker and the Hidden Tunnel's tile
// (16-5 and 16-7 with their six-star variants, 16-6).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { MINER_GUERRILLA } from '../shared/arkpedia/enemy-miner-guerrilla-features.js';
import { ARMY_SHIELDGUARDS, ARMY_CROSSBOWMEN, ARMY_COMMANDERS, ARMY_ARTILLERY, FORTBREAKER, armyCommanderNative, armyArtilleryNative, fortbreakerNative,
  minerEngageParams, burningShellParams, missileBarrageParams } from '../shared/arkpedia/enemy-army-features.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { ARMY_ORDER_BUFF, burningAreas } from '../server/sim/content/arkpedia-enemy-army.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const FANG = 'char_123_fang', MELANTHA = 'char_208_melan', BEAGLE = 'char_122_beagle';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const open = async id => {
  const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id);
  const stage = await loader.load(entry);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
    { operators: [FANG, MELANTHA, BEAGLE].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  const life = b.life; b.life = 999;
  return { b, stage, life, m: b.stageMainline16 };
};
/** 16-7 (it has every soldier of the chapter so far) with its facilities gone, so that nothing is polluted or hidden,
 * and with every unit the stage itself sends removed as it appears: only what a test places is on the field. */
let placing = false;
const bare = async () => {
  const o = await open('16-7');
  for (const d of o.m.facilities) o.b.kill(d.unit, null);
  o.b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; o.b.kill(enemy, null); } });
  o.b.step(); assert.equal(o.m.pollutedTiles().length, 0);
  return o;
};
const [SHIELD] = ARMY_SHIELDGUARDS, [BOW] = ARMY_CROSSBOWMEN, [COMMANDER] = ARMY_COMMANDERS, [GUN, HEAVY] = ARMY_ARTILLERY;
const record = key => records[key].levels[0], nat = key => nativeComponents(evidence, key);
const place = (b, key, row, col, tile = [Math.round(row), Math.round(col)]) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: tile, steps: [{ t: 'wait', s: 1e9 }] } });
  placing = false;
  e.profile.holdsBattle = false; return e;
};
const sturdy = u => { u.base.maxHp = 1e6; u.markDirty(); u.hp = u.s.maxHp; return u; };
const harmless = u => { u.base.atk = 0; u.markDirty(); return u; };
const deploy = (b, key, row, col) => { const u = sturdy(b._deployOperator(key, row, col, 'RIGHT', { fromSkill: true })); u.profile.noAttack = true; return u; };
const physical = (atk, def) => Math.max(atk - def, atk * .05);
const arts = (amount, res) => Math.max(amount * (1 - res / 100), amount * .05);
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const ordered = u => !!u.findBuff(ARMY_ORDER_BUFF);
const near = (x, y) => Math.abs(x - y) < 1e-6;
/** Hits `source` deals, as [target, type, amount, time, tags]. */
/** `only`: the units to record. The stage's own Miner Guerrillas walk through these tests and are hit as well. */
const watch = (b, source, only = null) => { const hits = []; b.on('damaged', x => { if (x.source === source && (!only || only().includes(x.target))) hits.push([x.target, x.type, x.amount, b.time, x.dmg?.tags ?? []]); }); return hits; };

test('both Commanders, both Artillery pieces and the Fortbreaker are reviewed; other numbers are refused', () => {
  for (const key of ARMY_COMMANDERS) assert.equal(armyCommanderNative(record(key), nat(key)), true, key);
  for (const key of ARMY_ARTILLERY) assert.equal(armyArtilleryNative(record(key), nat(key)), true, key);
  assert.equal(fortbreakerNative(record(FORTBREAKER), nat(FORTBREAKER)), true);
  for (const key of [...ARMY_COMMANDERS, ...ARMY_ARTILLERY, FORTBREAKER])
    assert.deepEqual([support.enemies[key].policy, support.enemies[key].reasons], ['stats-attacks-and-features', []], key);
  const edit = (key, fn) => { const r = clone(record(key)); fn(r); return r; };
  assert.equal(armyCommanderNative(edit(COMMANDER, r => { r.applyWay = 'RANGED'; }), nat(COMMANDER)), false);
  assert.equal(armyCommanderNative(record(COMMANDER), nat(SHIELD)), false);
  assert.equal(armyArtilleryNative(edit(GUN, r => { r.talents.bb['ProjectileBoomRange.attack@value'] = 0; }), nat(GUN)), false);
  assert.equal(armyArtilleryNative(edit(GUN, r => { r.skills.push({}); }), nat(GUN)), false);
  assert.equal(fortbreakerNative(edit(FORTBREAKER, r => { r.skills[0].cooldown = 0; }), nat(FORTBREAKER)), false);
  assert.equal(fortbreakerNative(edit(FORTBREAKER, r => { r.skills[0].bb.extra = 1; }), nat(FORTBREAKER)), false);
  assert.equal(fortbreakerNative(record(FORTBREAKER), nat(GUN)), false);
  assert.deepEqual(minerEngageParams(record(COMMANDER)), { mark: 'mark_neutral[effect]', neutralOnly: false, reach: 1, soldier: false, engage: { interval: .3, radius: .9, add: .1, count: 1 } });
  assert.deepEqual(minerEngageParams(record(FORTBREAKER)), { mark: 'mark_neutral[effect]', neutralOnly: false, engage: { interval: .3, radius: .9, add: .1, count: 3 } });
  assert.deepEqual(burningShellParams(record(GUN)), { order: 'enemy_uacomd_extra_power', splash: 1, zone: { radius: 1.5, duration: 3, interval: 1, damage: 100 } });
  assert.equal(burningShellParams(record(HEAVY)).zone.damage, 150);
  assert.deepEqual(missileBarrageParams(record(FORTBREAKER)),
    { order: 'enemy_uacomd_extra_power', blockWeight: 3, cooldown: 10, init: 5, scale: .7, radius: 1.1, count: 3, orderedCount: 6, delta: .2 });
});

test('while a Commander is alive every army soldier holds its order; it engages one Miner Guerrilla and strikes only it', async () => {
  const { b } = await bare();
  const guard = sturdy(place(b, SHIELD, 2, 3)), bow = sturdy(place(b, BOW, 2, 9));
  wait(b, .2);
  assert.deepEqual([ordered(guard), ordered(bow)], [false, false]);
  const first = sturdy(place(b, COMMANDER, 2, 6)), second = sturdy(place(b, COMMANDER, 1, 6));
  const miners = [6.8, 6.9].map(c => harmless(sturdy(place(b, MINER_GUERRILLA, 2, c, [2, 7]))));
  const op = deploy(b, FANG, 2, 5), hits = watch(b, first);
  wait(b, .2);
  // The order reaches the soldiers and not the Commanders themselves.
  assert.deepEqual([ordered(guard), ordered(bow), ordered(first), ordered(second)], [true, true, false, false]);
  // The Shieldguard's protection now holds: 4,000 Physical against 1,500 DEF, 40% less.
  const before = guard.hp; b.dealDamage(null, guard, { amount: 4000, type: 'phys', applyWay: 'none', tags: ['test'] });
  assert.equal(Math.round(before - guard.hp), 1500);
  until(b, () => hits.length >= 2, 8);
  // 1,000 ATK against 150 DEF, on the one Miner Guerrilla it holds; the operator one tile away is not struck.
  assert.equal(miners.filter(u => u.findBuff('ab:minerEngaged') && u.mem.minerEngagedBy === first).length, 1);
  assert.ok(hits.length >= 2 && hits.every(h => miners.includes(h[0]) && h[1] === 'phys' && h[2] === 850), JSON.stringify(hits.map(h => h.slice(1, 3))));
  assert.equal(op.hp, op.s.maxHp);
  // One Commander gone: the other still commands. Both gone: the order ends.
  b.kill(first, null); wait(b, .2);
  assert.deepEqual([ordered(guard), ordered(bow)], [true, true]);
  b.kill(second, null); wait(b, .2);
  assert.deepEqual([ordered(guard), ordered(bow)], [false, false]);
});

test("an Army Light Artillery's shell hits everything within 1 tile and leaves a burning area for 3 s that outlives the gun", async () => {
  const { b } = await bare();
  const a = deploy(b, FANG, 2, 3), c = deploy(b, MELANTHA, 2, 4);
  const gun = sturdy(place(b, GUN, 2, 9)), hits = watch(b, gun, () => [a, c]);
  until(b, () => hits.length >= 2, 12);
  const landed = b.time;
  // Both operators stand within 1 tile of each other: 350 ATK on each, whichever was aimed at.
  assert.deepEqual(hits.map(h => h[1]), ['phys', 'phys']);
  assert.deepEqual(new Set(hits.map(h => h[0])), new Set([a, c]));
  for (const h of hits) assert.ok(near(h[2], physical(350, h[0].s.def)), String(h[2]));
  assert.equal(burningAreas(b).length, 1);
  assert.deepEqual([burningAreas(b)[0].radius, Math.abs(burningAreas(b)[0].until - landed - 3) < .05], [1.5, true]);
  // The gun is destroyed; its area still burns both for 100 Arts at 1, 2 and 3 s.
  b.kill(gun, null);
  wait(b, 3.2);
  const burns = hits.slice(2);
  assert.equal(burns.length, 6, JSON.stringify(burns.map(h => [h[1], h[2], +(h[3] - landed).toFixed(2)])));
  for (const h of burns) assert.ok(h[1] === 'arts' && h[4].includes('burningArea') && near(h[2], arts(100, h[0].s.res)), JSON.stringify(h.slice(1, 3)));
  for (const u of [a, c]) assert.deepEqual(burns.filter(h => h[0] === u).map(h => Math.round(h[3] - landed)), [1, 2, 3]);
  assert.equal(burningAreas(b).length, 0);
});

test('a unit that walks into a burning area burns from then on, and one that leaves stops; the order turns the gun on Miner Guerrillas', async () => {
  const { b } = await bare();
  const far = deploy(b, FANG, 2, 2);
  const mine = [];
  const gun = sturdy(place(b, GUN, 2, 10)), hits = watch(b, gun, () => mine);
  const miner = harmless(sturdy(place(b, MINER_GUERRILLA, 2, 6))); mine.push(far, miner);
  b.addBuff(gun, { key: ARMY_ORDER_BUFF, persist: true });
  until(b, () => hits.length >= 1, 12);
  // Ordered, with a Miner Guerrilla in range: the shell goes to it, 4 tiles from the operator.
  assert.deepEqual([hits[0][0], hits[0][1], hits[0][2]], [miner, 'phys', physical(350, miner.s.def)]);
  const landed = b.time;
  // The Miner Guerrilla is moved out after the first burn; a second one is put in at 1.5 s.
  until(b, () => hits.length >= 2, landed + 1.2);
  miner.x = 2; miner.y = 5;
  const late = harmless(sturdy(place(b, MINER_GUERRILLA, 5, 5))); late.x = 20; mine.push(late);
  until(b, () => b.time >= landed + 1.5, landed + 2); late.x = 6; late.y = 2;
  until(b, () => b.time >= landed + 3.3, landed + 4);
  const burns = hits.filter(h => h[4].includes('burningArea'));
  assert.deepEqual(burns.filter(h => h[0] === miner).map(h => Math.round(h[3] - landed)), [1]);
  // In at 1.5 s: one full second inside before the area ends at 3 s.
  assert.deepEqual(burns.filter(h => h[0] === late).map(h => +(h[3] - landed).toFixed(1)), [2.5]);
  assert.equal(far.hp, far.s.maxHp);
});

test('a Fortbreaker takes three block; every 10 s it fires 3 missiles at the units in range, 6 under the order', async () => {
  const { b } = await bare();
  const a = deploy(b, FANG, 2, 4), c = deploy(b, MELANTHA, 2, 6);
  const fort = sturdy(place(b, FORTBREAKER, 2, 5)), hits = watch(b, fort, () => [a, c]);
  assert.equal(fort.blockWeight, 3);
  until(b, () => b.time >= 14.5, 15);
  const missiles = hits.filter(h => h[4].includes('missileBarrage')), bolts = hits.filter(h => !h[4].includes('missileBarrage'));
  // One volley so far, first launched at 5 s: three missiles 0.2 s apart, the second at the other operator.
  assert.equal(missiles.length, 3, JSON.stringify(missiles.map(h => [h[2], +h[3].toFixed(2)])));
  assert.deepEqual([...new Set(missiles.map(h => h[0]))].length, 2);
  for (const h of missiles) assert.ok(h[1] === 'phys' && near(h[2], physical(800 * .7, h[0].s.def)), String(h[2]));
  // Launched at 5.0, 5.2 and 5.4 s; each lands a tick or two later.
  assert.ok(missiles[0][3] >= 5 && missiles[0][3] < 5.3 && Math.abs(missiles[2][3] - missiles[0][3] - .4) < .08, JSON.stringify(missiles.map(h => +h[3].toFixed(2))));
  // Its ordinary bolt, in between: 800 ATK on one operator, every 3.5 s. Neither operator (1 block) blocks it.
  assert.ok(bolts.length >= 3 && bolts.every(h => h[1] === 'phys' && near(h[2], physical(800, h[0].s.def))), JSON.stringify(bolts.map(h => h[2])));
  assert.equal(fort.blockedBy ?? null, null);
  // The second volley, at 15 s, under the order: six.
  b.addBuff(fort, { key: ARMY_ORDER_BUFF, persist: true });
  until(b, () => b.time >= 17, 18);
  const later = hits.filter(h => h[4].includes('missileBarrage') && h[3] >= 15);
  assert.equal(later.length, 6, JSON.stringify(later.map(h => +h[3].toFixed(2))));
  assert.deepEqual([later.filter(h => h[0] === a).length, later.filter(h => h[0] === c).length], [3, 3]);
});

test('a missile hits every unit within 1.1 of where it lands; with nothing in range the Fortbreaker holds its fire; a 3-block operator blocks it', async () => {
  const { b } = await bare();
  const pair = [];
  const fort = sturdy(place(b, FORTBREAKER, 2, 5)), hits = watch(b, fort, () => pair);
  until(b, () => b.time >= 8, 9);
  // Two Miner Guerrillas half a tile apart, 1.5 from it: each of the 3 missiles hits both.
  pair.push(...[6.4, 6.9].map(col => harmless(sturdy(place(b, MINER_GUERRILLA, 2, col, [2, 7])))));
  const from = b.time; until(b, () => b.time >= from + 1.5, from + 2);
  const missiles = hits.filter(h => h[4].includes('missileBarrage'));
  assert.equal(missiles.length, 6, JSON.stringify(missiles.map(h => +h[3].toFixed(2))));
  assert.ok(missiles.every(h => pair.includes(h[0]) && near(h[2], physical(560, 150))));
  assert.ok(missiles[0][3] - from < .5, 'ready as soon as something is in range');

  const other = await bare();
  const wall = deploy(other.b, BEAGLE, 2, 5);
  const second = sturdy(place(other.b, FORTBREAKER, 2, 5.4, [2, 5]));
  until(other.b, () => second.blockedBy === wall, 3);
  assert.equal(second.blockedBy, wall);
  const struck = watch(other.b, second, () => [wall]);
  until(other.b, () => struck.filter(h => !h[4].includes('missileBarrage')).length >= 2, 12);
  assert.ok(struck.filter(h => !h[4].includes('missileBarrage')).every(h => h[0] === wall && near(h[2], physical(800, wall.s.def))), JSON.stringify(struck.map(h => h[2])));

  // A 1-block operator on the same tile does not block it: it walks on to its next stop.
  const third = await bare();
  const thin = deploy(third.b, FANG, 2, 5);
  placing = true;
  const walker = sturdy(third.b.spawnEnemy(FORTBREAKER, { pos: [2, 3], countInTotal: false, route: { motion: 'WALK', start: [2, 3], steps: [{ t: 'move', p: [2, 8] }, { t: 'wait', s: 1e9 }] } }));
  placing = false; walker.profile.holdsBattle = false;
  let held = false;
  until(third.b, () => { held ||= !!walker.blockedBy; return walker.x >= 7.9; }, 40);
  assert.deepEqual([held, walker.x >= 7.9, thin.alive], [false, true, true]);
});

test("a Hidden Tunnel's tile is closed", async () => {
  const { b, m } = await open('16-3');
  const tunnel = m.tunnels[0];
  assert.equal(b.grid.isBlocked(tunnel.row, tunnel.col), true);
  // An enemy walking past it still arrives, and is never on that tile. (Its route does not need the tile either way.)
  const e = b.spawnEnemy('enemy_1107_uoffcr', { pos: [5, 2], countInTotal: false, route: { motion: 'WALK', start: [5, 2], steps: [{ t: 'move', p: [3, 1] }, { t: 'wait', s: 1e9 }] } });
  e.profile.holdsBattle = false;
  let crossed = false;
  until(b, () => { if (Math.round(e.y) === tunnel.row && Math.round(e.x) === tunnel.col) crossed = true; return Math.hypot(e.x - 1, e.y - 3) < .1; }, 30);
  assert.deepEqual([crossed, Math.hypot(e.x - 1, e.y - 3) < .1], [false, true]);
});

test('16-5, 16-6 and 16-7 and the six-star variants run to the end with their soldiers and without errors', async () => {
  const run = async (id, drive) => {
    const o = await open(id), seen = new Set();
    o.b.on('enemySpawn', ({ enemy }) => seen.add(enemy.def?.key));
    until(o.b, () => { drive?.(o); return o.b.finished; }, 900);
    assert.deepEqual([(o.b.errors ?? []).length, o.b.finished], [0, true], id);
    return { ...o, seen };
  };
  const send = ({ m }) => { for (const t of m.tunnels) if (t.state === 'standby' && !m.error(t.id) && m.waiting(t).length >= 3) m.activate(t.id); };
  // In the stages themselves, with their pollution: a gun leaves burning areas, the Fortbreaker fires, and soldiers
  // hold the Commander's order.
  let areas = 0, volleys = 0, orders = 0;
  const five = await run('16-5', o => { send(o); areas = Math.max(areas, burningAreas(o.b).length); });
  assert.deepEqual([five.b.total, five.m.tunnels.length, five.seen.has(GUN), five.seen.has(SHIELD), areas > 0], [26, 2, true, true, true]);
  const six = await run('16-6', o => { send(o); for (const e of o.b.enemies) if (e.def?.key === FORTBREAKER) volleys = Math.max(volleys, e.mem.ab?.list.find(a => 'volleys' in a)?.volleys ?? 0); });
  assert.deepEqual([six.b.total, six.seen.has(FORTBREAKER), volleys > 0], [21, true, true]);
  const seven = await run('16-7', o => { orders = Math.max(orders, o.b.enemies.filter(e => e.alive && e.findBuff(ARMY_ORDER_BUFF)).length); });
  assert.deepEqual([seven.b.total, [COMMANDER, GUN, FORTBREAKER, SHIELD, BOW].every(k => seven.seen.has(k)), orders > 0], [26, true, true]);
  const sent = await run('16-7', send);
  assert.equal(sent.b.total, 26);
  for (const id of ['16-5_six_star', '16-7_six_star']) { const o = await run(id, send); assert.deepEqual([o.life, o.b.total], [1, 26], id); }
});
