// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17, fourth piece: Experimental Sample A-000, which flies to Leak Sources, grows twice and bursts when killed
// (shared/arkpedia/enemy-leak-features.js); a Leak Marker's starting SP and Leak Sources sent by a wave; 17-5, 17-6,
// and their six-star variants. TR-28 is skipped by the owner's decision.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { SEEKERS, seekerNative, seekerParams } from '../shared/arkpedia/enemy-leak-features.js';
import { leakMarkerDefinition } from '../shared/arkpedia/stage-mainline17-devices.js';
import { mainline17Supported, LEAK_SOURCE } from '../shared/arkpedia/stage-mainline17.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const clocks = await read('../data/arkpedia-leak-animations.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const FANG = 'char_123_fang', MELANTHA = 'char_208_melan';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
const record = (key, level = 0) => records[key].levels[level], nat = key => nativeComponents(evidence, key);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const state = e => e.mem.ab.list.find(a => 'reached' in a);
const battle = (stage, seed = 1) => new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG, MELANTHA].map(k => defaultBuild(mvp.operators[k])) }, { seed });
let placing = false;
/** 17-5 with everything its waves send removed as it appears (its own Leak Source too) and its Leak Markers stopped. */
const field = async () => {
  const b = battle(await load('17-5'));
  b.life = 999; b.autoFinish = false; b.stageMainline17.candidateTiles = () => [];
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  return b;
};
/** A Sample flying along `steps` from a point. */
const fly = (b, row, col, steps = [{ t: 'wait', s: 1e9 }], key = SEEKERS[0]) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { motion: 'FLY', start: [row, col], end: [3, 10], steps } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};
const source = (b, row, col) => { placing = true; const e = b.stageMainline17.placeLeakSource(row, col); placing = false; return e; };
const deploy = (b, key, row, col) => {
  const u = b._deployOperator(key, row, col, 'LEFT', { fromSkill: true });
  u.base.maxHp = 1e6; u.base.def = 0; u.markDirty(); void u.s; u.hp = u.s.maxHp; u.profile.noAttack = true;
  return u;
};
const hitsOn = (b, unit) => { const hits = []; b.on('damaged', c => { if (c.target === unit && (c.tags ?? c.dmg?.tags ?? []).includes?.('leakSeeker')) hits.push({ time: b.time, amount: c.amount, type: c.type }); }); return hits; };

test('Experimental Sample A-000 and its stronger form are reviewed; a changed burst, growth or clock is refused', () => {
  for (const key of SEEKERS) {
    assert.deepEqual([support.enemies[key].policy, support.enemies[key].reasons], ['stats-attacks-and-features', []], key);
    assert.equal(seekerNative(record(key), nat(key)), true, key);
  }
  assert.deepEqual(seekerParams(record(SEEKERS[0])), { search: 1, reach: .25, growths: [{ clip: 'Change_1', duration: 1, windup: Math.fround(2 / 3) }, { clip: 'Change_2', duration: 1, windup: Math.fround(2 / 3) }],
    blast: { radius: 1.25, delay: 1, scales: [1, 2, 3] } });
  const key = SEEKERS[0], edit = fn => { const r = clone(record(key)); fn(r); return r; };
  for (const [name, fn] of Object.entries({ 'no third burst': r => { delete r.talents.bb['S2Boom.atk_scale']; }, 'a third growth': r => { r.skills.push(clone(r.skills[0])); },
    'it attacks': r => { r.applyWay = 'RANGED'; }, 'it walks': r => { r.stats.motion = 'WALK'; }, 'the burst cannot be silenced': r => { r.abilities[1].format = 'NORMAL'; }, 'another line': r => { r.abilities[2].text = 'another'; } }))
    assert.equal(seekerNative(edit(fn), nat(key)), false, name);
  const late = clone(clocks); late.enemies[key].events.Change_2[0].time = 2;
  assert.equal(seekerNative(record(key), nat(key), late), false, 'an event after the clip');
  assert.equal(seekerNative(record(key), nat('enemy_10204_mudia')), false);
  // The skill key is shared with the R-series engineers, who keep their own review.
  for (const other of ['enemy_1250_lyengs', 'enemy_1250_lyengs_2', 'enemy_1368_spilot']) assert.deepEqual([support.enemies[other].policy, support.enemies[other].features.includes('skill:Charge')], ['stats-attacks-and-features', true], other);
});

test('a Leak Marker starts with its level\'s SP, never below 0; a wave may send a Leak Source', async () => {
  assert.equal(leakMarkerDefinition({ level: 1, skillLevel: 1, initSp: 15 }).initSp, 15);
  for (const initSp of [-15, 1.5, undefined]) assert.throws(() => leakMarkerDefinition({ level: 1, skillLevel: 1, initSp }), /Unsupported Leak Marker instance/);
  const level = { enemyDbRefs: [{ id: LEAK_SOURCE, level: 0 }, { id: SEEKERS[0], level: 0 }], waves: [{ fragments: [{ actions: [{ actionType: 'SPAWN', key: LEAK_SOURCE }, { actionType: 'SPAWN', key: SEEKERS[0] }] }] }],
    predefines: { tokenInsts: [], tokenCards: [] }, mapData: { tiles: [{ tileKey: 'tile_road' }, { tileKey: 'tile_flystart' }] } };
  assert.equal(mainline17Supported(level), true);
  const b = battle(await load('17-5'));
  assert.equal(b.total, 18, 'PRTS: 18, the Leak Source not among them');
  b.life = 999;
  // PRTS: the right Marker starts at 15 SP; the left one's -15 changes nothing.
  assert.deepEqual(b.stageMainline17.markers.map(d => [d.row, d.col, d.sp]), [[3, 3, 0], [3, 7, 15]]);
  const made = [];
  b.on('enemySpawn', ({ enemy }) => { if (enemy.mem.leakSource) made.push([Math.round(b.time), Math.round(enemy.y), Math.round(enemy.x)]); });
  until(b, () => made.length === 3, 60);
  assert.deepEqual(made[0], [0, 3, 5], 'the wave\'s own, where its route starts');
  assert.deepEqual(made.slice(1).map(m => m[0]), [40, 55]);
  const [sent] = b.enemies.filter(e => e.mem.leakSource);
  assert.deepEqual([sent.profile.holdsBattle, sent.s.flags.untargetable], [false, true]);
  wait(b, 71 - b.time);
  assert.equal(sent.alive, false, 'shown at 50 s, gone at 70 s like any other');
});

test('it flies to the nearest Leak Source it has not reached, grows there, and after the second keeps to its route', async () => {
  const b = await field();
  const e = fly(b, 3, 1, [{ t: 'wait', s: 30 }, { t: 'move', p: [3, 9] }]), a = state(e);
  wait(b, 2);
  assert.deepEqual([a.mode, e.x], [0, 1], 'nothing to seek: it waits where its route has it');
  const far = source(b, 4, 6), nearOne = source(b, 4, 4);
  assert.ok(until(b, () => a.cast, b.time + 15), 'it left its wait and reached one');
  assert.deepEqual([a.reached.has(nearOne), a.reached.has(far), a.mode, !!e.s.flags.noMove], [true, false, 0, true]);
  assert.ok(Math.hypot(e.x - 4, e.y - 4) <= .36, `within 0.25 of it (and its own 0.1): ${e.y},${e.x}`);
  const cast = b.time;
  wait(b, .6);
  assert.equal(a.mode, 0);
  wait(b, .1);
  assert.equal(a.mode, 1, 'at the clip\'s event');
  assert.ok(until(b, () => !a.cast, cast + 1.2));
  near(b.time - cast, 1, 'the clip', .05);
  assert.ok(until(b, () => a.mode === 2, b.time + 15));
  assert.deepEqual([a.reached.has(far), a.used], [true, [true, true]]);
  // A third one is nothing to it now: it goes back to its route (what was left of its wait, then the way out).
  wait(b, 1.1);
  const third = source(b, 2, 5), at = [e.x, e.y];
  wait(b, 3);
  assert.deepEqual([a.reached.has(third), a.target, e.x, e.y], [false, null, ...at], 'it waits out its route\'s wait');
  assert.ok(until(b, () => e.x > 8.5, b.time + 60), 'then flies on along its route');
  assert.deepEqual(b.errors ?? [], []);
});

test('killed, it bursts 1 s later for 100% / 200% / 300% of ATK by its form; not when silenced, and not when it only leaves', async () => {
  const b = await field();
  const inside = deploy(b, FANG, 4, 5), outside = deploy(b, MELANTHA, 2, 4), hits = hitsOn(b, inside), far = hitsOn(b, outside);
  const kill = (mode, { silenced = false, leave = false } = {}) => {
    const e = fly(b, 4, 6), a = state(e); a.mode = mode;
    if (silenced) b.applyStatus(e, 'silence', { duration: 10 });
    wait(b, .1);
    const at = b.time;
    if (leave) b._remove(e, 'withdraw', null, true); else b.kill(e, null);
    return { e, at };
  };
  for (const [mode, amount] of [[0, 350], [1, 700], [2, 1050]]) {
    hits.length = 0;
    const { at } = kill(mode);
    wait(b, .9);
    assert.equal(hits.length, 0, 'not before its second');
    wait(b, .2);
    assert.deepEqual(hits.map(h => [h.type, h.amount]), [['phys', amount]], `form ${mode + 1}`);
    near(hits[0].time - at, 1, 'the delay', .05);
  }
  hits.length = 0;
  kill(2, { silenced: true }); wait(b, 1.5);
  kill(2, { leave: true }); wait(b, 1.5);
  assert.deepEqual([hits.length, far.length], [0, 0], 'the one further off is outside 1.25 + 0.25');
  assert.deepEqual(b.errors ?? [], []);
});

test('a growth cut short is lost: frozen during the cast it stays as it is at the next Leak Source; a Stun does not cut it', async () => {
  const b = await field();
  const e = fly(b, 4, 3), a = state(e);
  const first = source(b, 4, 4);
  assert.ok(until(b, () => a.cast, b.time + 10));
  b.applyStatus(e, 'stun', { duration: .2 });
  wait(b, .3);
  assert.ok(a.cast, 'stunned, the cast goes on');
  assert.ok(until(b, () => a.mode === 1 && !a.cast, b.time + 2));
  const second = source(b, 4, 6);
  assert.ok(until(b, () => a.cast, b.time + 15));
  b.applyStatus(e, 'freeze', { duration: 1, force: true });
  wait(b, 2);
  assert.deepEqual([a.cast, a.mode, a.used, a.reached.has(first), a.reached.has(second)], [null, 1, [true, true], true, true]);
  const third = source(b, 2, 5);
  assert.ok(until(b, () => a.reached.has(third), b.time + 15), 'it still seeks and marks');
  wait(b, 1.5);
  assert.equal(a.mode, 1, 'but never grows again');
});

test('17-5, 17-6 and their six-star variants run to the end with PRTS\'s enemies', async () => {
  for (const [id, life, total, counts] of [['17-5', 3, 18, { enemy_10201_muinf: 14, enemy_10205_mufly: 2 }], ['17-5_six_star', 1, 20, { enemy_10201_muinf: 14, enemy_10205_mufly: 3 }],
    ['17-6', 3, 30, { enemy_10201_muinf: 13, enemy_10203_mumag: 4, enemy_10205_mufly: 5 }], ['17-6_six_star', 1, 30, { enemy_10201_muinf: 13, enemy_10203_mumag: 4, enemy_10205_mufly: 5 }],
  ]) {
    const b = battle(await load(id), 2);
    assert.deepEqual([b.life, b.total], [life, total], id);
    b.life = 999;
    const seen = {}; let grown = 0;
    b.on('enemySpawn', ({ enemy }) => { seen[enemy.defId] = (seen[enemy.defId] ?? 0) + 1; });
    while (!b.finished && b.time < 900) { b.step(); for (const e of b.enemies) if (SEEKERS.includes(e.defId)) grown = Math.max(grown, state(e).mode); }
    assert.deepEqual([b.finished, (b.errors ?? []).length], [true, 0], id);
    for (const [key, n] of Object.entries(counts)) assert.equal(seen[key], n, `${id}: ${key}`);
    // Nobody is deployed: nothing is killed, and a Leak Source that leaves is not a kill.
    assert.equal(b.result().perPlayer.arkpedia.killed, 0, `${id}: kills`);
    if (counts.enemy_10205_mufly) assert.equal(grown, 2, `${id}: a Sample grew twice`);
    assert.ok(seen[LEAK_SOURCE] >= 1, id);
  }
});

test('two Samples on one route each keep their own way: one seeking does not move the other', async () => {
  const b = await field();
  const steps = () => [{ t: 'wait', s: 20 }, { t: 'move', p: [3, 9] }];
  const first = fly(b, 3, 1, steps()), a = state(first);
  source(b, 4, 4);
  assert.ok(until(b, () => a.mode === 1 && !a.cast, b.time + 15));
  // The second comes when the only Leak Source is one it has not reached either; the first has nothing left to seek.
  const second = fly(b, 3, 1, steps()), c = state(second);
  wait(b, 1.5);
  assert.deepEqual([a.target, !!c.target, first.route.legs === second.route.legs, first.route.legs.some(l => second.route.legs.includes(l))], [null, true, false, false]);
  assert.ok(until(b, () => c.mode === 1 && !c.cast, b.time + 15));
  assert.ok(until(b, () => first.x > 8.5 && second.x > 8.5, b.time + 90), 'both go on along their own route');
  assert.deepEqual(b.errors ?? [], []);
});

test('TR-28, the scripted lesson whose waves place its own operators, is skipped by the owner\'s decision', () => {
  assert.equal(manifest.stages.find(s => s.id === 'tr-28').availability, 'blocked');
  const level = { enemyDbRefs: [{ id: SEEKERS[0], level: 0 }], waves: [{ fragments: [{ actions: [{ actionType: 'SPAWN', key: SEEKERS[0] }, { actionType: 'ACTIVATE_PREDEFINED', key: 'fang' }] }] }],
    predefines: { tokenInsts: [], tokenCards: [] }, mapData: { tiles: [{ tileKey: 'tile_road' }] } };
  assert.equal(mainline17Supported(level), false);
  level.waves[0].fragments[0].actions.pop();
  assert.equal(mainline17Supported(level), true);
});
