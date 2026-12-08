// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16: the Army Shieldguards, the Army Crossbowmen and the Army Phantom (TR-27, 16-4 and its six-star variant,
// CG-S-2).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { MINER_GUERRILLA } from '../shared/arkpedia/enemy-miner-guerrilla-features.js';
import { ARMY_PHANTOM, ARMY_SHIELDGUARDS, ARMY_CROSSBOWMEN, armyInfiltratorNative, armyShieldguardNative, armyCrossbowmanNative,
  minerEngageParams, orderedProtectionParams, interferedShotParams } from '../shared/arkpedia/enemy-army-features.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { ARMY_ORDER_BUFF } from '../server/sim/content/arkpedia-enemy-army.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
/** `borrow`: another available stage whose enemies are added, for a soldier this stage does not have. */
const open = async (id, borrow = null) => {
  const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id);
  const stage = await loader.load(entry);
  const lent = borrow ? (await loader.load(manifest.stages.find(s => s.id === borrow))).enemies : {};
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...lent, ...stage.enemies } },
    { operators: ['char_151_myrtle'].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  const life = b.life; b.life = 999;
  return { b, stage, life, m: b.stageMainline16 };
};
const [SHIELD, VETERAN] = ARMY_SHIELDGUARDS, [BOW, ELITE_BOW] = ARMY_CROSSBOWMEN;
const record = key => records[key].levels[0], nat = key => nativeComponents(evidence, key);
const stand = (row, col) => ({ start: [row, col], steps: [{ t: 'wait', s: 1e9 }] });
const place = (b, key, row, col, tile = [Math.round(row), Math.round(col)]) => {
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: stand(...tile) });
  e.profile.holdsBattle = false; return e;
};
const sturdy = u => { u.base.maxHp = 1e6; u.markDirty(); u.hp = u.s.maxHp; return u; };
const harmless = u => { u.base.atk = 0; u.markDirty(); return u; };
const physical = (atk, def) => Math.max(atk - def, atk * .05);
const order = (b, e) => b.addBuff(e, { key: ARMY_ORDER_BUFF, persist: true });
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };

test('the Army Phantom, both Shieldguards and both Crossbowmen are reviewed; other numbers are refused', () => {
  assert.equal(armyInfiltratorNative(record(ARMY_PHANTOM), nat(ARMY_PHANTOM)), true);
  for (const key of ARMY_SHIELDGUARDS) assert.equal(armyShieldguardNative(record(key), nat(key)), true, key);
  for (const key of ARMY_CROSSBOWMEN) assert.equal(armyCrossbowmanNative(record(key), nat(key)), true, key);
  for (const key of [ARMY_PHANTOM, ...ARMY_SHIELDGUARDS, ...ARMY_CROSSBOWMEN])
    assert.deepEqual([support.enemies[key].policy, support.enemies[key].reasons], ['stats-attacks-and-features', []], key);
  const edit = (key, fn) => { const r = clone(record(key)); fn(r); return r; };
  // A Shieldguard without its taunt, with full or no protection, or under another record; a Crossbowman whose ordered
  // circle is the wider one.
  assert.equal(armyShieldguardNative(edit(SHIELD, r => { r.stats.tauntLevel = 0; }), nat(SHIELD)), false);
  assert.equal(armyShieldguardNative(edit(SHIELD, r => { r.talents.bb['ExtraPower.damage_resistance'] = 1; }), nat(SHIELD)), false);
  assert.equal(armyShieldguardNative(edit(SHIELD, r => { r.talents.bb['BlockMcreep.block_mcreep_cnt'] = 2; }), nat(SHIELD)), false);
  assert.equal(armyShieldguardNative(record(SHIELD), nat(BOW)), false);
  assert.equal(armyCrossbowmanNative(edit(BOW, r => { r.talents.bb['ExtraPowerListener.radius_2'] = 2; }), nat(BOW)), false);
  assert.equal(armyCrossbowmanNative(edit(BOW, r => { r.applyWay = 'MELEE'; }), nat(BOW)), false);
  assert.equal(armyCrossbowmanNative(record(BOW), nat(SHIELD)), false);
  assert.deepEqual(minerEngageParams(record(SHIELD)), { mark: 'mark_neutral[effect]', neutralOnly: false, reach: 1, engage: { interval: .3, radius: .9, add: .1, count: 3 } });
  assert.deepEqual(minerEngageParams(record(ARMY_PHANTOM)).engage.count, 1);
  assert.deepEqual(orderedProtectionParams(record(VETERAN)), { order: 'enemy_uacomd_extra_power', reduction: .4 });
  assert.deepEqual(interferedShotParams(record(ELITE_BOW)), { order: 'enemy_uacomd_extra_power', interval: .1, radius: 1.5, orderedRadius: .5, shotScale: 2.5 });
});

/** The stage with both facilities gone, so that no tile is polluted and nothing is hidden. */
const bare = async (id, borrow) => { const o = await open(id, borrow); for (const d of o.m.facilities) o.b.kill(d.unit, null); o.b.step(); assert.equal(o.m.pollutedTiles().length, 0); return o; };

test('an Army Shieldguard engages three Miner Guerrillas and strikes one of them; blocked, it strikes its blocker', async () => {
  // 16-4 has no Shieldguard of its own; TR-27's is the same record.
  const { b } = await bare('16-4', 'tr-27');
  const guard = sturdy(place(b, SHIELD, 4, 3));
  const near = [3.9, 3.6, 3.3, 2.6].map(c => harmless(sturdy(place(b, MINER_GUERRILLA, 4, c, [4, 4]))));
  const op = sturdy(b._deployOperator('char_151_myrtle', 4, 2, 'RIGHT', { fromSkill: true })); op.profile.noAttack = true;
  const hits = [];
  b.on('damaged', x => { if (x.source === guard) hits.push([x.target, x.type, x.amount]); });
  until(b, () => hits.length >= 2, 12);
  // One more Miner Guerrilla every 0.3 s, three at most.
  const held = near.filter(u => u.findBuff('ab:minerEngaged'));
  assert.deepEqual([held.length, !!guard.s.flags.noMove, held.every(u => u.s.flags.noMove), guard.s.taunt], [3, true, true, 1]);
  // 800 ATK against 150 DEF, on Miner Guerrillas only: the operator one tile away is not blocking it.
  assert.equal(guard.blockedBy ?? null, null);
  assert.ok(hits.length >= 2 && hits.every(h => near.includes(h[0]) && h[1] === 'phys' && h[2] === 650), JSON.stringify(hits.map(h => h.slice(1))));

  const other = await bare('16-4', 'tr-27');
  const blocker = sturdy(other.b._deployOperator('char_151_myrtle', 4, 3, 'RIGHT', { fromSkill: true })); blocker.profile.noAttack = true;
  const second = sturdy(place(other.b, SHIELD, 4, 3.4, [4, 3]));
  const miner = harmless(sturdy(place(other.b, MINER_GUERRILLA, 4, 4.2, [4, 4])));
  const struck = [];
  until(other.b, () => second.blockedBy === blocker, 2);
  other.b.on('damaged', x => { if (x.source === second) struck.push([x.target, x.type, x.amount]); });
  until(other.b, () => struck.length >= 2, 12);
  assert.equal(second.blockedBy, blocker);
  assert.ok(struck.length >= 2 && struck.every(h => h[0] === blocker && h[1] === 'phys' && Math.abs(h[2] - physical(800, blocker.s.def)) < 1e-6),
    JSON.stringify(struck.map(h => h.slice(1))));
  // It still holds the Miner Guerrilla beside it.
  assert.equal(!!miner.findBuff('ab:minerEngaged'), true);
});

test("under the commander's order an Army Shieldguard takes 40% less Physical and Arts damage", async () => {
  const { b } = await bare('tr-27');
  const guard = sturdy(place(b, SHIELD, 4, 4));
  const hit = type => { const before = guard.hp; b.dealDamage(null, guard, { amount: 4000, type, applyWay: 'none', tags: ['test'] }); return Math.round(before - guard.hp); };
  wait(b, .1);
  // 1,500 DEF and 60 RES.
  assert.deepEqual([hit('phys'), hit('arts'), hit('true')], [2500, 1600, 4000]);
  order(b, guard); wait(b, .1);
  assert.deepEqual([hit('phys'), hit('arts'), hit('true')], [1500, 960, 4000]);
  b.removeBuff(guard, ARMY_ORDER_BUFF); wait(b, .1);
  assert.deepEqual([hit('phys'), hit('arts')], [2500, 1600]);
});

test('an Army Mobile Crossbowman shoots at 2.5x ATK only while no player unit or Miner Guerrilla is near it', async () => {
  const { b } = await bare('16-4');
  // The operator stands 2 tiles away: inside its 2.5 range, outside its 1.5 circle.
  const op = sturdy(b._deployOperator('char_151_myrtle', 4, 1, 'RIGHT', { fromSkill: true })); op.profile.noAttack = true;
  const bow = sturdy(place(b, BOW, 4, 3));
  const shots = [];
  b.on('damaged', x => { if (x.source === bow) shots.push([x.target, x.type, x.amount, b.time]); });
  until(b, () => shots.length >= 2, 15);
  assert.ok(shots.length >= 2 && shots.every(h => h[0] === op && h[1] === 'phys' && Math.abs(h[2] - physical(380 * 2.5, op.s.def)) < 1e-6),
    JSON.stringify(shots.map(h => h.slice(1))));
  assert.ok(Math.abs(shots[1][3] - shots[0][3] - 5) < .11, 'one bolt every 5 s');
  // A Miner Guerrilla 1.2 tiles away: no more bolts, at the operator or at it.
  const miner = harmless(sturdy(place(b, MINER_GUERRILLA, 4, 4.2, [4, 4])));
  wait(b, .2); const quiet = shots.length; wait(b, 11);
  assert.equal(shots.length, quiet, 'interfered');
  // Under the order the circle is 0.5: the same Miner Guerrilla no longer interferes.
  order(b, bow);
  until(b, () => shots.length > quiet, b.time + 8);
  assert.ok(shots.length > quiet && [op, miner].includes(shots.at(-1)[0]));

  // An operator one tile away interferes as well, without blocking it.
  const other = await bare('16-4');
  const close = sturdy(other.b._deployOperator('char_151_myrtle', 4, 2, 'RIGHT', { fromSkill: true })); close.profile.noAttack = true;
  const second = sturdy(place(other.b, BOW, 4, 3));
  let count = 0; other.b.on('damaged', x => { if (x.source === second) count += 1; });
  wait(other.b, 11);
  assert.deepEqual([count, second.blockedBy ?? null], [0, null]);
});

test('a blocked Army Mobile Crossbowman strikes its blocker at its plain ATK', async () => {
  const { b } = await bare('16-4');
  const blocker = sturdy(b._deployOperator('char_151_myrtle', 4, 3, 'RIGHT', { fromSkill: true })); blocker.profile.noAttack = true;
  const bow = sturdy(place(b, BOW, 4, 3.4, [4, 3]));
  const hits = [];
  b.on('damaged', x => { if (x.source === bow) hits.push([x.target, x.type, x.amount]); });
  until(b, () => hits.length >= 2, 15);
  assert.equal(bow.blockedBy, blocker);
  assert.ok(hits.length >= 2 && hits.every(h => h[0] === blocker && h[1] === 'phys' && Math.abs(h[2] - physical(380, blocker.s.def)) < 1e-6),
    JSON.stringify(hits.map(h => h.slice(1))));
});

test('TR-27, 16-4, six-star 16-4 and CG-S-2 run to the end with their soldiers and without errors', async () => {
  const run = async (id, drive) => {
    const o = await open(id), seen = new Set();
    o.b.on('enemySpawn', ({ enemy }) => seen.add(enemy.def?.key));
    until(o.b, () => { drive?.(o); return o.b.finished; }, 900);
    assert.deepEqual([(o.b.errors ?? []).length, o.b.finished], [0, true], id);
    return { ...o, seen };
  };
  const send = ({ m }) => { for (const t of m.tunnels) if (t.state === 'standby' && !m.error(t.id) && m.waiting(t).length >= 3) m.activate(t.id); };
  const tr = await run('tr-27', send);
  assert.deepEqual([tr.seen.has(SHIELD), tr.seen.has(MINER_GUERRILLA), tr.b.total], [true, true, 13]);
  const normal = await run('16-4', send);
  assert.deepEqual([normal.seen.has(BOW), normal.b.total], [true, 17]);
  const six = await run('16-4_six_star');
  const bow = six.stage.enemies[BOW].stats;
  assert.deepEqual([six.life, six.b.total, bow.maxHp, Math.round(bow.atk)], [1, 17, 8400, 418]);
  const cg = await run('cg-s-2');
  assert.equal(cg.seen.has(SHIELD), true);
});

test("TR-27 without the tunnel's skill: its placed operators stand clear of the pollution and its handed operators can be deployed", async () => {
  const { b, m } = await open('tr-27');
  const placed = () => b.allyUnits.filter(u => u.alive && u.deployed && u.kind !== 'device').map(u => `${u.defId}@${u.tileR},${u.tileC}`).sort();
  let handed = null;
  const tryHand = () => { try { b._deployOperator('char_202_demkni', 4, 2, 'RIGHT', { fromSkill: true }); handed = b.time; } catch (e) { assert.match(e.message, /not been activated|is unavailable/); } return handed !== null; };
  until(b, tryHand, 200);
  // Frostleaf, Meteorite and Folinic are placed by the level; none of their tiles is polluted, with the facility standing.
  assert.equal(m.facilities.length === 1 && m.facilities[0].unit.alive, true);
  assert.deepEqual(placed().filter(k => !k.startsWith('char_202')), ['char_193_frostl@4,4', 'char_219_meteo@5,5', 'char_345_folnic@5,4']);
  assert.deepEqual([[4, 4], [5, 5], [5, 4]].map(([r, c]) => m.polluted(r, c)), [false, false, false]);
  // The second group of operators is handed to the player once the Shieldguards are on their way.
  assert.ok(handed > 90 && handed < 120, String(handed));
  assert.throws(() => b._deployOperator('char_002_amiya', 4, 7, 'RIGHT', { fromSkill: true }), /Toxic Pollution covers this tile|ranged tile/);
  until(b, () => b.finished, 900);
  assert.deepEqual([(b.errors ?? []).length, b.finished, b.total], [0, true, 13]);
});
