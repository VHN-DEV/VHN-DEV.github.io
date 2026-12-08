// SPDX-License-Identifier: GPL-3.0-or-later
// Waste Heat Vent (shared/arkpedia/stage-heat-vent.js; runtime server/sim/content/arkpedia-stage-heat-vents.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { HEAT_VENT, heatVentChecks, heatVentNativeReviewed, heatVentDefinition } from '../shared/arkpedia/stage-heat-vent.js';
import { STAGE_DEVICES } from '../shared/arkpedia/stage-devices.js';
import { enemyEnergy } from '../server/sim/content/arkpedia-enemy-energy.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), native = await read('../data/arkpedia-device-native-source.json'), tables = await read('../data/arkpedia-device-source.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const OPS = ['char_123_fang', 'char_208_melan', 'char_122_beagle'];
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = .1) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
const entryOf = id => manifest.stages.find(s => s.id === id);
let placing = false;
/** A vent stage with everything its waves send removed as it appears. CV-2: one vent on (5, 1) blowing right. */
const field = async (id = 'cv-2', edit = null, start = true) => {
  const stage = clone(await loader.load(entryOf(id)));
  edit?.(stage);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  b.life = 999; b.autoFinish = false;
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  if (start) b.step();
  return { b, vents: b.stageHeatVents, v: b.stageHeatVents.vents[0] };
};
const deploy = (b, key, [row, col]) => {
  const u = b._deployOperator(key, row, col, 'LEFT', { fromSkill: true });
  u.base.maxHp = 1e6; u.base.def = 0; u.base.res = 0; u.markDirty(); void u.s; u.hp = u.s.maxHp; u.profile.noAttack = true;
  return u;
};
const enemy = (b, key, [row, col]) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [row, col], steps: [{ t: 'wait', s: 1e9 }], end: [row, col] } });
  placing = false; e.profile.holdsBattle = false; e.profile.noAttack = true;
  return e;
};
const hitsOn = (b, unit) => { const hits = []; b.on('damaged', c => { if (c.target === unit) hits.push({ time: b.time, amount: c.amount, type: c.type }); }); return hits; };

test('the vent is reviewed from its pinned prefab, templates and records', () => {
  assert.deepEqual(heatVentChecks(), { body: true, trait: true, charge: true, blast: true, record: true });
  assert.equal(heatVentNativeReviewed(), true);
  const d = heatVentDefinition({ level: 1, skillLevel: 1, direction: 'RIGHT' });
  assert.deepEqual(d, { kind: 'heat-vent', hp: 4000, def: 3000, res: 0, taunt: -1, direction: 'RIGHT', spCost: 50, initSp: 25, spPerSecond: 1, spPerHit: 2,
    seconds: 10, every: 1, damage: 200, energy: 1, speed: .3, slowSeconds: 1, range: [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5]] });
  // Its four skill levels are its starting states.
  assert.deepEqual([1, 2, 3, 4].map(skillLevel => { const x = heatVentDefinition({ level: 1, skillLevel, direction: 'UP' }); return [x.initSp, x.spPerHit]; }), [[25, 2], [0, 2], [50, 2], [0, 1]]);
  // Its own tile and the five ahead, whichever way it faces. Rows grow upward.
  const far = dir => heatVentDefinition({ level: 3, skillLevel: 1, direction: dir }).range.at(-1);
  assert.deepEqual([far('UP'), far('RIGHT'), far('DOWN'), far('LEFT')], [[5, 0], [0, 5], [-5, 0], [0, -5]]);
  for (const bad of [{ level: 1, skillLevel: 5, direction: 'UP' }, { level: 1, skillLevel: 1, direction: 'NORTH' }, { level: 0, skillLevel: 1, direction: 'UP' }, { level: 1, skillLevel: 1 }])
    assert.throws(() => heatVentDefinition(bad), /Unsupported Waste Heat Vent instance/);
  // A changed source is not this review's.
  const n = clone(native); n.templates.trap_eradio_damage_with_energy.eventToActions.ON_BUFF_START[0]._damageType = 'PHYSICAL';
  assert.equal(heatVentChecks(n).blast, false);
  const t = clone(tables); t.skills.sktok_eradio.levels[0].spData.spCost = 40;
  assert.equal(heatVentChecks(native, t).record, false);
  const spec = STAGE_DEVICES['Waste Heat Vent'];
  assert.deepEqual([spec.keys, spec.heatVent, spec.activatable, spec.skillLevels], [[HEAT_VENT], true, true, [1, 2, 3, 4]]);
});

test('nineteen stages open with it; the scripted lesson stays closed', () => {
  const open = ['cg-4', 'cg-4_challenge_mode', 'columbia_camp_r_25', 'cv-2', 'cv-3', 'cv-4', 'cv-5', 'cv-7', 'cv-ex-1', 'cv-ex-1_challenge_mode', 'cv-ex-2', 'cv-ex-3',
    'cv-ex-3_challenge_mode', 'cv-ex-4', 'cv-ex-4_challenge_mode', 'cv-ex-5', 'cv-ex-5_challenge_mode', 'cv-ex-7', 'cv-ex-7_challenge_mode'];
  for (const id of open) assert.equal(entryOf(id).availability, 'available', id);
  assert.equal(entryOf('cv-tr-1').availability, 'blocked');
  assert.match(manifest.capabilities[entryOf('cv-tr-1').missing[0]].message, /Scripted Waste Heat Vent lesson/);
});

test('it stands on the enemies\' side, cannot be hurt, and charges by a second and by a hit', async () => {
  const { b, v } = await field(), u = v.unit;
  assert.equal(u.side, 'enemy'); assert.equal(u.kind, 'device'); assert.equal(u.s.taunt, -1); assert.equal(u.s.maxHp, 4000); assert.equal(u.s.def, 3000);
  assert.ok(b.enemies.includes(u)); assert.equal(u.profile.holdsBattle, false);
  assert.ok(b.noDeployTiles.has('5,1')); assert.equal(b.grid.groundPassable(5, 1), false);
  assert.deepEqual(v.tiles, [[5, 1], [5, 2], [5, 3], [5, 4], [5, 5], [5, 6]]);
  near(v.sp, 25, 'its first skill level starts at 25 SP', .1);
  wait(b, 5); near(v.sp, 30, 'one SP a second', .1);
  // Any damage is cancelled, and still counts.
  const fang = deploy(b, OPS[0], [5, 7]);
  for (const type of ['phys', 'arts', 'true']) b.dealDamage(fang, u, { amount: 5000, type });
  b.dealDamage(null, u, { amount: 5000, type: 'true', sourceless: true });
  assert.equal(u.hp, 4000); assert.equal(v.hits, 4); near(v.sp, 30 + 8, 'two SP a hit', .1);
  assert.match(v.spec.statusLabel, /^38 \/ 50 SP$/);
  // Operators can pick it: it is an ordinary target of the enemies' side.
  assert.ok(!u.s.flags.untargetable && !u.s.flags.invulnerable);
  assert.deepEqual(b.errors, []);
});

test('full, it blows for 10 s: ten blasts a second apart, then it charges again from nothing', async () => {
  const { b, v } = await field();
  const times = [], blast = b.stageHeatVents.blast.bind(b.stageHeatVents); b.stageHeatVents.blast = e => { times.push(b.time); return blast(e); };
  until(b, () => v.casts === 1, 30);
  near(b.time, 25, 'the first blow', .1); near(v.sp, 0, 'its SP is spent', 1e-6);
  // No SP while it blows, by time or by a hit.
  b.dealDamage(null, v.unit, { amount: 100, type: 'true', sourceless: true });
  wait(b, 5); assert.equal(v.sp, 0); assert.match(v.spec.statusLabel, /^Blowing · \d\.\d s$/);
  until(b, () => v.left === 0, 40);
  near(b.time, 35, 'ten seconds', .1);
  assert.equal(times.length, 10); near(times[0], 25, 'the first at once', .05); near(times[9], 34, 'the last', .05);
  for (let i = 1; i < 10; i++) near(times[i] - times[i - 1], 1, 'a second apart', .05);
  until(b, () => v.casts === 2, 90);
  near(b.time, 85, 'fifty seconds later', .1);
  assert.deepEqual(b.errors, []);
});

test('a blast hits every ground unit on its line, yours too; an enemy is slowed and gains Energy', async () => {
  const { b, v } = await field();
  // (CV-2 has no tile on its line an operator can stand on: for this test the line reaches one tile further.)
  v.tiles.push([5, 7]);
  const on = deploy(b, OPS[0], [5, 7]), off = deploy(b, OPS[1], [4, 7]);
  const walker = enemy(b, 'enemy_1353_esabr', [5, 3]), aside = enemy(b, 'enemy_1353_esabr', [4, 2]), plain = enemy(b, 'enemy_1352_eslime', [5, 4]);
  for (const e of [walker, aside, plain]) { e.base.maxHp = 1e6; e.base.res = 0; e.markDirty(); void e.s; e.hp = e.s.maxHp; }
  const taken = { on: hitsOn(b, on), off: hitsOn(b, off), walker: hitsOn(b, walker), aside: hitsOn(b, aside), plain: hitsOn(b, plain) };
  const speed = walker.s.moveSpeed;
  assert.equal(enemyEnergy(b, walker).count, 0); assert.equal(enemyEnergy(b, plain), null, 'no Energy meter');
  until(b, () => v.blasts === 1, 30);
  for (const k of ['on', 'walker', 'plain']) { assert.equal(taken[k].length, 1, k); assert.equal(taken[k][0].type, 'arts'); near(taken[k][0].amount, 200, k, 1e-6); }
  assert.equal(taken.off.length, 0); assert.equal(taken.aside.length, 0);
  // 70% slower for a second, refreshed by each blast, never stacked.
  near(walker.s.moveSpeed, speed * .3, 'slowed', 1e-6); near(aside.s.moveSpeed, speed, 'not the one beside the line', 1e-6);
  assert.equal(enemyEnergy(b, walker).count, 1); assert.equal(enemyEnergy(b, aside).count, 0);
  until(b, () => v.blasts === 4, 40);
  near(walker.s.moveSpeed, speed * .3, 'still one slow', 1e-6); assert.equal(enemyEnergy(b, walker).count, 4);
  // Its capacity is 10: the tenth blast overloads it.
  until(b, () => v.left === 0, 40);
  assert.equal(taken.walker.length, 10); assert.equal(taken.on.length, 10);
  assert.equal(enemyEnergy(b, walker).overloaded, true);
  wait(b, 1.2); near(walker.s.moveSpeed / speed, 1, 'the slow is over', .01);
  // RES applies: it is Arts damage of a fixed amount.
  plain.base.res = 50; plain.markDirty(); void plain.s; const n = taken.plain.length;
  until(b, () => v.blasts === 11, 90);
  near(taken.plain[n].amount, 100, 'against 50 RES', 1e-6);
  // It never reaches a device, its own body included.
  assert.equal(v.unit.hp, 4000);
  assert.deepEqual(b.errors, []);
});

test('a flier over its line is not reached', async () => {
  const { b, vents, v } = await field();
  const ground = enemy(b, 'enemy_1353_esabr', [5, 2]), flier = enemy(b, 'enemy_1353_esabr', [5, 3]);
  flier.flying = true;
  assert.deepEqual(vents.reached(v), [ground]);
});

test('the fourth skill level gains one SP a hit; a hidden vent waits for its wave action', async () => {
  // CV-EX-3's Challenge: its second vent is hidden until a wave action names it.
  const { b, vents } = await field('cv-ex-3_challenge_mode', stage => { stage.devices.find(d => d.alias === 'trap_124_eradio#2').instance.skillLevel = 4; }, false);
  assert.equal(vents.vents.length, 1); assert.deepEqual([...vents.hidden.keys()], ['trap_124_eradio#2']);
  const hidden = vents.hidden.get('trap_124_eradio#2');
  assert.equal(hidden.unit, null); assert.equal(b.noDeployTiles.has(`${hidden.row},${hidden.col}`), false);
  assert.equal(vents.activate('unknown'), false);
  assert.equal(b.activateStagePredefined('trap_124_eradio#2'), undefined);
  assert.ok(hidden.unit?.alive); assert.equal(vents.vents.length, 2); assert.equal(hidden.spec.direction, 'LEFT');
  assert.equal(hidden.sp, 0);
  b.dealDamage(null, hidden.unit, { amount: 100, type: 'true', sourceless: true });
  assert.equal(hidden.sp, 1);
  // A second action on the same alias places nothing more.
  b.activateStagePredefined('trap_124_eradio#2'); assert.equal(vents.vents.length, 2);
  assert.deepEqual(b.errors, []);
});

test('the opened stages run to the end with no error', async () => {
  for (const id of ['cv-2', 'cv-7', 'cg-4', 'cv-ex-1', 'cv-ex-5', 'cv-ex-3_challenge_mode']) {
    const stage = await loader.load(entryOf(id));
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
    b.life = 9999;
    until(b, () => b.finished, 1500);
    assert.ok(b.finished, `${id} ends`); assert.deepEqual(b.errors, [], id);
    assert.ok(b.stageHeatVents.vents.length >= 1, id); assert.ok(b.stageHeatVents.vents.some(v => v.casts >= 1), `${id}: a vent blew`);
  }
});
