// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17, second pieces: the Leak Marker (shared/arkpedia/stage-mainline17-devices.js), the Leak Source and the
// Xenofungus (enemy-leak-features.js), and 17-3 with its six-star variant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { LEAK_SOURCE, XENOFUNGI, LEAK_HEALERS, leakSourceChecks, leakSourceNative, leakSourceParams, xenofungusNative } from '../shared/arkpedia/enemy-leak-features.js';
import { MAINLINE17_SYSTEM, mainline17NativeReviewed, mainline17Supported } from '../shared/arkpedia/stage-mainline17.js';
import { LEAK_MARKER, leakMarkerNativeReviewed, leakMarkerDefinition } from '../shared/arkpedia/stage-mainline17-devices.js';
import { leakPollutionAt } from '../server/sim/content/arkpedia-enemy-leak.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const environments = await read('../data/arkpedia-environment-native-source.json');
const deviceNative = await read('../data/arkpedia-device-native-source.json'), deviceTables = await read('../data/arkpedia-device-source.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const FANG = 'char_123_fang', MELANTHA = 'char_208_melan', BEAGLE = 'char_122_beagle';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
const record = (key, level = 0) => records[key].levels[level], nat = key => nativeComponents(evidence, key);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const state = (e, field) => e.mem.ab.list.find(a => field in a);
const sources = b => b.enemies.filter(e => e.alive && e.mem.leakSource);
// 17-3's tiles an operator can stand on and a walking unit can cross: its 14 road tiles.
const ROADS = [[1, 7], [2, 4], [2, 5], [2, 7], [3, 4], [3, 5], [3, 7], [4, 5], [4, 7], [5, 3], [5, 4], [5, 5], [5, 6], [5, 7]];
let placing = false;
/** 17-3 with every unit the waves send removed as it appears. `marker: false` also stops the Leak Marker. */
const field = async ({ seed = 1, marker = true } = {}) => {
  const stage = await load('17-3');
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG, MELANTHA, BEAGLE].map(k => defaultBuild(mvp.operators[k])) }, { seed });
  b.life = 999; b.autoFinish = false;
  b.on('enemySpawn', ({ enemy }) => { if (!placing && !enemy.mem.leakSource) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  if (!marker) b.stageMainline17.candidateTiles = () => [];
  b.step();
  return b;
};
const spawn = (b, key, row, col) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [Math.round(row), Math.round(col)], steps: [{ t: 'wait', s: 1e9 }] } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};
const deploy = (b, key, row, col) => {
  const u = b._deployOperator(key, row, col, 'LEFT', { fromSkill: true });
  u.base.maxHp = 1e6; u.markDirty(); void u.s; u.hp = u.s.maxHp; u.profile.noAttack = true;
  return u;
};
const trueDamage = (b, unit) => { const hits = []; b.on('damaged', c => { if (c.target === unit) hits.push({ time: b.time, amount: c.amount, type: c.type }); }); return hits; };

test('the Leak Marker is reviewed: 55 SP, spent only when a Leak Source was placed; a changed instance is refused', () => {
  assert.equal(leakMarkerNativeReviewed(), true);
  assert.deepEqual(leakMarkerDefinition({ level: 1, skillLevel: 1, initSp: 0 }), { spCost: 55, initSp: 0, spPerSecond: 1, flagSeconds: 1 });
  for (const instance of [{ level: 2, skillLevel: 1, initSp: 0 }, { level: 1, skillLevel: 2, initSp: 0 }, { level: 1, skillLevel: 1 }, null]) assert.throws(() => leakMarkerDefinition(instance), /Unsupported Leak Marker instance/);
  const run = e => e.templates.trap_rift_t.eventToActions.ON_BUFF_TRIGGER;
  for (const [name, change] of Object.entries({
    'another cost': (e, t) => { t.skills.sktok_rift.levels[0].spData.spCost = 40; }, 'a starting SP': (e, t) => { t.skills.sktok_rift.levels[0].spData.initSp = 10; },
    'a manual skill': (e, t) => { t.skills.sktok_rift.levels[0].skillType = 'MANUAL'; }, 'another system': e => { run(e)[0]._failNodes[1]._envKey = 'env_v066_mainline16_ctrl'; },
    'a longer flag': e => { run(e)[0]._failNodes[2]._buff.lifeTime = 5; }, 'no flag on the skill': e => { e.prefabs.sktok_rift.components.find(c => '_checkContainBuffs' in c.data).data._buffKeys = []; },
    'a walkable tile': e => { const rows = e.prefabs[LEAK_MARKER].components; rows.find(c => c.data._tileOptions).data._tileOptions.passableMask = 3; },
    'a player-side device': e => { e.prefabs[LEAK_MARKER].components.find(c => '_modes' in c.data).data._sideType = 1; },
    'a talent value': (e, t) => { t.devices[LEAK_MARKER].talents[1].candidates[0].blackboard[0].value = 20; },
  })) { const e = clone(deviceNative), t = clone(deviceTables); change(e, t); assert.equal(leakMarkerNativeReviewed(e, t), false, name); }
});

test('the system picks a tile that can be built on and walked across; the gate takes Leak Markers and the built enemies only', () => {
  assert.equal(mainline17NativeReviewed(), true);
  for (const [name, change] of Object.entries({ 'high ground too': o => { o.passableMask = 3; }, 'ground only': o => { o.buildableType = 1; }, 'a height': o => { o.checkHeightType = 1; } })) {
    const e = clone(environments); change(e.envSystems[MAINLINE17_SYSTEM][1].data._tileOptions); assert.equal(mainline17NativeReviewed(e), false, name);
  }
  const marker = (more = {}) => ({ inst: { characterKey: LEAK_MARKER }, hidden: false, ...more });
  const level = (ids, extra = {}) => ({ enemyDbRefs: [...ids, LEAK_SOURCE].map(id => ({ id, level: 0 })), waves: [{ fragments: [{ actions: ids.map(key => ({ actionType: 'SPAWN', key })) }] }],
    predefines: { tokenInsts: [marker()], tokenCards: [] }, mapData: { tiles: [{ tileKey: 'tile_road' }, { tileKey: 'tile_fence_bound' }] }, ...extra });
  assert.equal(mainline17Supported(level(['enemy_10201_muinf', 'enemy_10203_mumag'])), true);
  assert.equal(mainline17Supported(level(['enemy_10203_mumag_2'], { predefines: { tokenInsts: [marker(), marker()] } })), true);
  assert.equal(mainline17Supported(level(['enemy_10201_muinf', 'enemy_10210_muwiz_2'])), false, 'an enemy not built');
  assert.equal(mainline17Supported(level(['enemy_10201_muinf'], { predefines: { tokenInsts: [marker({ hidden: true })] } })), false, 'a hidden Marker');
  assert.equal(mainline17Supported(level(['enemy_10201_muinf'], { predefines: { tokenInsts: [marker(), { inst: { characterKey: 'trap_001_crate' } }] } })), false, 'another device');
  const rewritten = level(['enemy_10201_muinf']); rewritten.enemyDbRefs.at(-1).overwrittenData = { attributes: {} };
  assert.equal(mainline17Supported(rewritten), false, 'a rewritten Leak Source');
  for (const id of ['17-16']) assert.equal(manifest.stages.find(s => s.id === id).availability, 'blocked', id);
});

test('the Leak Source and the Xenofungus are reviewed clause by clause; a changed number or reaction is refused', () => {
  for (const key of [LEAK_SOURCE, ...XENOFUNGI]) assert.deepEqual([support.enemies[key].policy, support.enemies[key].reasons], ['stats-attacks-and-features', []], key);
  const checks = leakSourceChecks(record(LEAK_SOURCE), nat(LEAK_SOURCE));
  assert.deepEqual(Object.entries(checks).filter(([, ok]) => ok !== true), []);
  assert.deepEqual(Object.keys(checks), ['record', 'modes', 'unseenRays', 'shownRays', 'pollution', 'burst', 'reveal', 'counter']);
  const edit = (key, fn) => { const r = clone(record(key)); fn(r); return r; };
  const skill = (r, k) => r.skills.find(s => s.prefabKey === k);
  for (const [name, fn] of Object.entries({ 'six rays': r => { skill(r, 'HideRoundLaser').bb.projectileNum = 6; }, 'a gap in the circle': r => { skill(r, 'RoundLaser').bb.endAngle = 270; },
    'it moves': r => { r.stats.moveSpeed = .5; }, 'it is counted': r => { r.notCountInTotal = false; }, 'another SP bar': r => { r.sp.maxSp = 30; },
    'no hold time': r => { r.talents.bb['CheckAppear.enemy_murad_check_appear.interval'] = 0; }, 'another line': r => { r.abilities[2].text = 'another'; },
    'a fourth skill': r => { r.skills.push(clone(r.skills[0])); } }))
    assert.equal(leakSourceNative(edit(LEAK_SOURCE, fn), nat(LEAK_SOURCE)), false, name);
  assert.equal(leakSourceNative(record(LEAK_SOURCE), nat(XENOFUNGI[0])), false);
  assert.deepEqual(leakSourceParams(record(LEAK_SOURCE)), { ray: { speed: 6, radius: .6, count: 8 },
    unseen: { cooldown: 6, init: 6, life: 1.3, duration: 5, minDistance: 1, maxDistance: 5, scale: 1, maxScale: 2, interval: 1.5, maxInterval: 1.5 },
    shown: { cooldown: 4, init: 4, life: 1.1, scale: 8 }, reveal: { sp: 50, atk: .5, duration: 20 },
    counter: { tiles: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]], check: .1, hold: 4, sp: 8, scale: 8, damageEvery: 1 } });
  for (const key of XENOFUNGI) assert.equal(xenofungusNative(record(key), nat(key)), true, key);
  const fungus = XENOFUNGI[0];
  assert.equal(xenofungusNative(edit(fungus, r => { r.skills[0].bb.sp = 0; }), nat(fungus)), false);
  assert.equal(xenofungusNative(edit(fungus, r => { r.skills[0].bb.hit_duration = 5; }), nat(fungus)), false);
  assert.equal(xenofungusNative(edit(fungus, r => { r.applyWay = 'MELEE'; }), nat(fungus)), false);
  assert.equal(xenofungusNative(edit(fungus, r => { r.abilities[0].text = 'another'; }), nat(fungus)), false);
  assert.equal(xenofungusNative(record(fungus), nat(LEAK_SOURCE)), false);
});

test('Leak Pollution by Manhattan distance: PRTS\'s five cases', () => {
  const p = leakSourceParams(record(LEAK_SOURCE)).unseen;
  for (const [d, every, scale] of [[0, 1.5, 2], [1, 1.5, 2], [2, .375, 1.5], [3, .75, 1], [4, 1.125, .5], [5, 1.5, 1], [9, 1.5, 1]]) {
    const at = leakPollutionAt(p, d); near(at.every, every, `every at ${d}`); near(at.scale, scale, `scale at ${d}`);
  }
});

test('a Leak Marker: 55 s to its first Leak Source, on one of the free road tiles; with none free it stays full and tries again', async () => {
  const b = await field(), m = b.stageMainline17, [marker] = m.markers;
  assert.deepEqual([m.markers.length, marker.row, marker.col, marker.unit.side, marker.unit.s.flags.invulnerable, marker.unit.s.flags.untargetable], [1, 2, 3, 'enemy', true, true]);
  assert.equal(b.grid.groundPassable(2, 3), false, 'no walking unit crosses its tile');
  assert.match(String(b.deployError?.(FANG, 2, 3, 'LEFT') ?? 'refused'), /./);
  assert.deepEqual(m.candidateTiles(), ROADS);
  const fang = deploy(b, FANG, 5, 5);
  assert.deepEqual(m.candidateTiles(), ROADS.filter(([r, c]) => !(r === 5 && c === 5)), 'a tile with an operator on it is left out');
  b._remove(fang, 'withdraw', null, true);
  wait(b, 54.5 - b.time);
  assert.deepEqual([sources(b).length, m.full(marker)], [0, false]);
  assert.ok(until(b, () => sources(b).length === 1, 56));
  near(b.time, 55, 'at 55 SP', .1);
  const [first] = sources(b), at = [Math.round(first.y), Math.round(first.x)];
  assert.ok(ROADS.some(([r, c]) => r === at[0] && c === at[1]), `on a road tile: ${at}`);
  assert.ok(marker.sp < 1 && marker.summoned === 1, 'the SP is spent');
  assert.deepEqual([b.total, first.profile.holdsBattle, first.s.flags.untargetable, first.s.flags.invulnerable, first.s.flags.unblockable], [24, false, true, true, true]);
  assert.equal(m.candidateTiles().some(([r, c]) => r === at[0] && c === at[1]), false, 'no second Leak Source on its tile');
  // With no tile to pick the Marker keeps its SP; the first tile that frees gets the Leak Source.
  const real = m.candidateTiles; m.candidateTiles = () => [];
  wait(b, 60);
  assert.deepEqual([m.full(marker), marker.summoned], [true, 1]);
  m.candidateTiles = real;
  assert.ok(until(b, () => marker.summoned === 2, b.time + 1));
  assert.ok(marker.sp < 1);
  // The pick is the battle's own seeded draw: another seed, another tile; always a road tile.
  const picks = new Set();
  for (const seed of [2, 3, 4, 5, 6, 7]) {
    const other = await field({ seed }); until(other, () => sources(other).length === 1, 56);
    const [e] = sources(other); assert.ok(ROADS.some(([r, c]) => r === Math.round(e.y) && c === Math.round(e.x))); picks.add(`${e.y},${e.x}`);
  }
  assert.ok(picks.size > 1);
  assert.deepEqual(b.errors ?? [], []);
});

test('an unseen Leak Source: eight rays every 6 s; each stops at the first ground unit and pollutes an operator by its distance', async () => {
  const b = await field({ marker: false }), m = b.stageMainline17;
  const e = m.placeLeakSource(5, 6), a = state(e, 'volleys');
  assert.deepEqual([a.mode, e.s.flags.stealth, e.s.atk, e.mem.regularFormVisual.clip, e.mem.regularHideHp], ['unseen', true, 15, 'Hide', true]);
  // Two in a row to its left (distances 2 and 3): only the nearer is hit. One a knight's move away (two up, one left):
  // the diagonal ray passes 0.707 from it, inside 0.6 + its own 0.25.
  const first = deploy(b, FANG, 5, 4), behind = deploy(b, MELANTHA, 5, 3), knight = deploy(b, BEAGLE, 3, 5);
  const hits = { first: trueDamage(b, first), behind: trueDamage(b, behind), knight: trueDamage(b, knight) };
  wait(b, 5.9 - b.time);
  assert.equal(a.volleys, 0);
  wait(b, 5.5);
  assert.equal(a.volleys, 1);
  // Distance 2: 150% of 15 every 0.375 s for 5 s (13 times). Distance 3 (1 + 2): 100% every 0.75 s (6 times).
  assert.deepEqual([hits.first.length, hits.behind.length, hits.knight.length], [13, 0, 6]);
  assert.ok(hits.first.every(h => h.type === 'true' && Math.abs(h.amount - 22.5) < 1e-6) && hits.knight.every(h => Math.abs(h.amount - 15) < 1e-6));
  near(hits.first[1].time - hits.first[0].time, .375, 'the nearer interval', .05);
  near(hits.knight[1].time - hits.knight[0].time, .75, 'the knight interval', .05);
  wait(b, 12.5 - b.time);
  assert.equal(a.volleys, 2);
  assert.deepEqual(b.errors ?? [], []);
});

test('a ray affects the first enemy in its way once; an operator in front shields it; flying and other Leak Sources are passed', async () => {
  const b = await field({ marker: false }), m = b.stageMainline17;
  const e = m.placeLeakSource(5, 5), a = state(e, 'volleys');
  // Straight right at distance 1 (the diagonals pass 0.707 away, outside 0.6 + 0.1) and straight up at distance 2.
  const beside = spawn(b, LEAK_HEALERS[0], 5, 6), above = spawn(b, LEAK_HEALERS[0], 3, 5);
  // Behind an operator on the left ray.
  const shield = deploy(b, FANG, 5, 3), shielded = spawn(b, LEAK_HEALERS[0], 5, 2);
  for (const u of [beside, above, shielded]) u.hp = 1000;
  // Another Leak Source between it and the one above, placed later so that its own first rays come later.
  wait(b, 3 - b.time);
  const other = m.placeLeakSource(4, 5);
  wait(b, 6.6 - b.time);
  assert.equal(a.volleys, 1);
  assert.deepEqual([beside, above, shielded].map(u => state(u, 'leaks').leaks), [1, 1, 0]);
  near(beside.hp, 1000 + beside.s.maxHp * .2);
  assert.ok(shield.findBuff('leakSource:pollution'), 'the operator took the ray');
  assert.equal(other.alive, true);
  assert.equal(a.rayHits, 3, 'beside, above (past the other Leak Source) and the operator');
});

test('an enemy standing on a Leak Source is inside all eight rays: it is affected eight times by one round', async () => {
  const b = await field({ marker: false }), m = b.stageMainline17;
  const e = m.placeLeakSource(5, 5), a = state(e, 'volleys');
  const on = spawn(b, LEAK_HEALERS[0], 5, 5);
  on.hp = 1;
  wait(b, 6.6 - b.time);
  assert.deepEqual([a.volleys, a.rayHits, state(on, 'leaks').leaks, on.hp], [1, 8, 8, on.s.maxHp]);
});

test('at 50 SP a Leak Source shows itself for good: ATK +50%, rays every 4 s dealing 800% True damage, gone after 20 s', async () => {
  const b = await field({ marker: false }), m = b.stageMainline17;
  const e = m.placeLeakSource(5, 5), a = state(e, 'volleys');
  wait(b, 49.5 - b.time);
  assert.deepEqual([a.revealed, a.mode, a.volleys], [false, 'unseen', 8]);
  const fang = deploy(b, FANG, 5, 3), hits = trueDamage(b, fang);
  wait(b, 1);
  assert.deepEqual([a.revealed, a.mode, e.s.flags.stealth ?? false, e.mem.regularFormVisual], [true, 'shown', false, null]);
  near(e.s.atk, 22.5);
  wait(b, 54.6 - b.time);
  assert.equal(a.volleys, 9, 'its first ray 4 s after it shows');
  assert.deepEqual(hits.map(h => [h.type, h.amount]), [['true', 180]]);
  assert.equal(fang.findBuff('leakSource:pollution') ?? null, null);
  wait(b, 69.5 - b.time);
  assert.deepEqual([e.alive, a.volleys], [true, 12]);
  wait(b, 1);
  assert.equal(e.alive, false);
  assert.equal(sources(b).length, 0);
  assert.deepEqual(b.errors ?? [], []);
});

test('an operator beside a Leak Source holds it: stunned, 800% True damage a second; after 4 s every operator gains 8 SP and it is gone', async () => {
  const b = await field({ marker: false }), m = b.stageMainline17;
  const e = m.placeLeakSource(5, 5), a = state(e, 'volleys');
  wait(b, 2 - b.time);
  const far = deploy(b, BEAGLE, 1, 7);
  const gains = []; b.on('spGain', c => { if (c.reason === 'external') gains.push([c.unit.defId ?? c.unit.def.id, c.amount]); });
  const second = deploy(b, MELANTHA, 5, 4); second.deploySeq = 1e9; // deployed later than the one that comes next
  const fang = deploy(b, FANG, 4, 5), hits = trueDamage(b, fang), others = trueDamage(b, second);
  const from = b.time;
  wait(b, .2);
  assert.deepEqual([a.counter?.unit === fang, a.mode, fang.s.flags.stun, !!second.s.flags.stun], [true, 'shown', true, false], 'the earliest deployed one only');
  assert.ok(until(b, () => !e.alive, from + 5));
  near(b.time - from, 4.1, 'held 4 s after the 0.1 s check', .1);
  assert.deepEqual([hits.map(h => h.amount), others.length, a.volleys, a.countered], [[120, 120, 120], 0, 0, true]);
  assert.equal(!!fang.s.flags.stun, false);
  assert.deepEqual(gains.map(g => g[1]), [8, 8, 8]);
  assert.equal(far.alive, true);
  assert.deepEqual(b.errors ?? [], []);
});

test('leaving before the 4 s frees the operator and hides the Leak Source again; its own tile counts too', async () => {
  const b = await field({ marker: false }), m = b.stageMainline17;
  const e = m.placeLeakSource(5, 5), a = state(e, 'volleys');
  const fang = deploy(b, FANG, 5, 5);
  wait(b, 2);
  assert.deepEqual([a.counter?.unit === fang, a.mode], [true, 'shown']);
  b._remove(fang, 'withdraw', null, true);
  const left = b.time;
  wait(b, .2);
  assert.deepEqual([a.counter, a.mode, e.alive, e.s.flags.stealth], [null, 'unseen', true, true]);
  assert.ok(until(b, () => a.volleys === 1, left + 7));
  near(b.time - left, 6, 'its rays wait their first cooldown again', .15);
  // Once shown for good it stays shown when the operator leaves.
  wait(b, 50.5 - b.time);
  const again = deploy(b, MELANTHA, 5, 6);
  wait(b, 1);
  b._remove(again, 'withdraw', null, true);
  wait(b, .2);
  assert.deepEqual([a.revealed, a.mode, a.counter], [true, 'shown', null]);
});

test('an operator who retreats or falls while holding a Leak Source comes back free of its Stun', async () => {
  const b = await field({ marker: false }), m = b.stageMainline17;
  const e = m.placeLeakSource(5, 5), a = state(e, 'volleys');
  const held = 'leakSource:counter';
  const fang = deploy(b, FANG, 5, 4);
  wait(b, 1);
  assert.deepEqual([a.counter?.unit === fang, !!fang.findBuff(held), fang.s.flags.stun], [true, true, true]);
  b.retreat(fang);
  wait(b, .2);
  assert.deepEqual([a.counter, a.mode, !!fang.findBuff(held)], [null, 'unseen', false]);
  const melantha = deploy(b, MELANTHA, 5, 6);
  wait(b, 1);
  assert.equal(a.counter?.unit, melantha);
  b.kill(melantha, null);
  wait(b, .2);
  assert.deepEqual([a.counter, !!melantha.findBuff(held)], [null, false]);
  // Back on the field, away from it: neither is stunned.
  for (const [key, row, col] of [[FANG, 1, 7], [MELANTHA, 2, 7]]) {
    b.bench[key].readyAt = 0;
    const u = deploy(b, key, row, col);
    wait(b, .2);
    assert.deepEqual([u.alive && u.deployed, !!u.findBuff(held), !!u.s.flags.stun], [true, false, false], key);
  }
  assert.deepEqual(b.errors ?? [], []);
});

test('a Xenofungus charges a Leak Marker in range: 1 SP a second for 15 s with DEF +200%, again 10 s after the link ends', async () => {
  const b = await field({ marker: false }), m = b.stageMainline17, [marker] = m.markers;
  const fungus = spawn(b, XENOFUNGI[0], 2, 2), far = spawn(b, XENOFUNGI[0], 5, 7), a = state(fungus, 'clocks');
  const def = fungus.s.def, start = b.time;
  wait(b, 4.8);
  assert.deepEqual([a.cast ?? null, Math.round(marker.sp)], [null, 5]);
  wait(b, .4);
  assert.ok(a.cast, 'first after 5 s');
  near(fungus.s.def, def * 3);
  wait(b, start + 19.8 - b.time);
  near(marker.sp, 19.8 + 14, 'its own SP and 14 of the link', .2);
  wait(b, .5);
  assert.deepEqual([a.cast, a.given], [null, 15]);
  near(fungus.s.def, def);
  wait(b, start + 29.8 - b.time);
  assert.equal(a.cast, null);
  wait(b, .5);
  assert.ok(a.cast, 'again 10 s after the link ended');
  // 30 s of its own and 15 + 5 of the links: full at 35 s. With no tile to pick the Marker stays full and the link ends.
  assert.ok(until(b, () => m.full(marker), start + 36));
  near(b.time - start, 35, 'full', .2);
  wait(b, .2);
  assert.equal(a.cast, null);
  assert.equal(state(far, 'clocks').casts ?? 0, 0, 'out of range it never links');
  assert.deepEqual(b.errors ?? [], []);
});

test('17-3 and its six-star variant run to the end: PRTS\'s 24 enemies, the first Leak Source at 35 s, none of them counted', async () => {
  for (const [id, life, atk] of [['17-3', 3, 15], ['17-3_six_star', 1, 16.5]]) {
    const stage = await load(id);
    assert.equal(stage.rules.mainline17, true, id);
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed: 3 });
    assert.equal(b.life, life, id);
    b.life = 999;
    const seen = new Map(), made = [];
    b.on('enemySpawn', ({ enemy }) => { seen.set(enemy.defId, (seen.get(enemy.defId) ?? 0) + 1); if (enemy.mem.leakSource) made.push([b.time, enemy.s.atk]); });
    while (!b.finished && b.time < 900) b.step();
    assert.deepEqual([b.finished, (b.errors ?? []).length, b.total], [true, 0, 24], id);
    // PRTS: 17 of F-009, 2 of R-044, 5 Xenofungi.
    assert.deepEqual([seen.get('enemy_10201_muinf'), seen.get('enemy_10202_mubow'), seen.get('enemy_10203_mumag')], [17, 2, 5], id);
    assert.ok(made.length >= 5, id);
    near(made[0][0], 35, `${id}: 5 s, a 15 s link, 10 s, then full 5 s into the second link`, .2);
    near(made[0][1], atk, id);
  }
});
