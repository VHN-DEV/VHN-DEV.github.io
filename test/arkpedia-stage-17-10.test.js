// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17, eighth piece: 'Rusalka', which flies to the nearest Leak Source, gains ATK on it and removes it
// (shared/arkpedia/enemy-leak-features.js); two hidden-group rule forms; 17-10, 17-12, 17-17 and their six-star variants.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { LEAK_DRINKERS, leakDrinkerNative, leakDrinkerParams, LEAK_SOURCE } from '../shared/arkpedia/enemy-leak-features.js';
import { compileStageRules } from '../shared/arkpedia/stage-rules.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const FANG = 'char_123_fang', MELANTHA = 'char_208_melan';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = .1) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
const record = (key, level = 0) => records[key].levels[level], nat = key => nativeComponents(evidence, key);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const state = e => e.mem.ab.list.find(a => 'stacks' in a);
const battle = (stage, seed = 1) => new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG, MELANTHA].map(k => defaultBuild(mvp.operators[k])) }, { seed });
let placing = false;
/** 17-10 with everything its waves send removed as it appears (its own Leak Source too) and its Leak Marker stopped. */
const field = async () => {
  const b = battle(await load('17-10'));
  b.life = 999; b.autoFinish = false; b.stageMainline17.candidateTiles = () => [];
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  return b;
};
const rusalka = (b, row, col, steps = [{ t: 'wait', s: 1e9 }]) => {
  placing = true;
  const e = b.spawnEnemy(LEAK_DRINKERS[0], { pos: [row, col], countInTotal: false, route: { motion: 'FLY', start: [row, col], end: [row, col], steps } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};
const source = (b, row, col) => { placing = true; const e = b.stageMainline17.placeLeakSource(row, col); placing = false; return e; };

test("'Rusalka' and its stronger form are reviewed; a changed aura, gain or limit is refused", () => {
  for (const key of LEAK_DRINKERS) {
    assert.deepEqual([support.enemies[key].policy, support.enemies[key].reasons], ['stats-attacks-and-features', []], key);
    assert.equal(leakDrinkerNative(record(key), nat(key)), true, key);
  }
  const key = LEAK_DRINKERS[0];
  assert.deepEqual(leakDrinkerParams(record(key)), { search: 1, reach: .25, aura: { every: 1, radius: 1.6, scale: 1 },
    drink: { cooldown: 15, init: 0, duration: 11, gain: 10.5, every: 1, atk: .07, max: 40 } });
  const edit = fn => { const r = clone(record(key)); fn(r); return r; };
  for (const [name, fn] of Object.entries({ 'no limit': r => { delete r.skills[0].bb.max_stack_cnt; }, 'half a stack': r => { r.skills[0].bb.max_stack_cnt = 2.5; }, 'no gain': r => { r.skills[0].bb.atk = 0; },
    'no radius': r => { r.talents.bb['AoeDamage.range_radius'] = 0; }, 'another talent value': r => { r.talents.bb['AoeDamage.duration'] = 3; }, 'it attacks': r => { r.applyWay = 'RANGED'; },
    'it walks': r => { r.stats.motion = 'WALK'; }, 'another line': r => { r.abilities[2].text = 'another'; } }))
    assert.equal(leakDrinkerNative(edit(fn), nat(key)), false, name);
  assert.equal(leakDrinkerNative(record(key), nat('enemy_10205_mufly')), false);
});

test('every second it deals its ATK as Arts damage to the players\' units within 1.6 of it', async () => {
  const b = await field(), e = rusalka(b, 4, 4), a = state(e);
  const roads = [];
  for (let r = 0; r < 9; r++) for (let c = 0; c < 13; c++) if (b.grid.inRect(r, c) && b.grid.tile(r, c).build !== 'NONE' && b.grid.isLow(r, c) && b.grid.groundPassable(r, c)) roads.push([r, c]);
  const byDistance = roads.map(([r, c]) => ({ r, c, d: Math.hypot(r - 4, c - 4) })).sort((x, y) => x.d - y.d);
  const inside = byDistance.find(t => t.d <= 1.6), outside = byDistance.find(t => t.d > 1.9);
  assert.ok(inside && outside, 'a ground tile inside and one outside its radius');
  const deploy = (key, t) => { const u = b._deployOperator(key, t.r, t.c, 'LEFT', { fromSkill: true }); u.base.maxHp = 1e6; u.base.res = 0; u.markDirty(); void u.s; u.hp = u.s.maxHp; u.profile.noAttack = true; return u; };
  const close = deploy(FANG, inside), far = deploy(MELANTHA, outside), hits = [], others = [];
  b.on('damaged', c => { if (c.target === close) hits.push({ time: b.time, amount: c.amount, type: c.type }); if (c.target === far) others.push(c); });
  wait(b, 3.5);
  assert.ok(hits.length === 3 || hits.length === 4, `one each second: ${hits.length}`);
  assert.ok(hits.every(h => h.type === 'arts' && Math.abs(h.amount - e.s.atk) < 1e-6));
  near(hits[1].time - hits[0].time, 1, 'its interval', .05);
  assert.deepEqual([others.length, a.auras >= 3], [0, true]);
});

test('on a Leak Source it stays 11 s: ATK +7% each second, then the Leak Source is removed at 10.5 s; the next waits out its 15 s', async () => {
  const b = await field(), e = rusalka(b, 4, 2), a = state(e), atk = e.s.atk;
  wait(b, 2);
  assert.deepEqual([a.cast, e.x], [null, 2], 'no Leak Source: it keeps to its route');
  const first = source(b, 4, 5);
  assert.ok(until(b, () => a.cast, b.time + 20), 'it flies there and starts at once');
  const start = b.time;
  assert.ok(Math.hypot(e.x - 5, e.y - 4) <= .36 && e.s.flags.noMove);
  wait(b, 3.5);
  assert.equal(a.stacks, 3);
  near(e.s.atk, atk * 1.21, 'three stacks', 1e-6);
  wait(b, 6.9);
  assert.deepEqual([a.stacks, first.alive], [10, true]);
  wait(b, .2);
  assert.deepEqual([first.alive, a.drunk, !!a.cast], [false, 1, true], 'removed at 10.5 s, the skill still running');
  wait(b, .5);
  assert.equal(a.cast, null);
  near(b.time - start, 11.1, 'the skill', .15);
  near(e.s.atk, atk * 1.7, 'ten stacks kept', 1e-6);
  // A second one right beside: it is on it at once but waits for the rest of its 15 s.
  const second = source(b, 4, 5);
  wait(b, 3);
  assert.deepEqual([a.cast, second.alive], [null, true]);
  assert.ok(until(b, () => a.cast, start + 16));
  near(b.time - start, 15, 'its cooldown from the start of the first', .15);
  assert.deepEqual(b.errors ?? [], []);
});

test('the skill is cut short when its Leak Source goes; the stacks stay and stop at 40', async () => {
  const b = await field(), e = rusalka(b, 4, 4), a = state(e), atk = e.s.atk;
  const first = source(b, 4, 4);
  assert.ok(until(b, () => a.cast, b.time + 5));
  wait(b, 3.5);
  b.kill(first, null);
  wait(b, 1);
  assert.deepEqual([a.cast, a.stacks, a.drunk], [null, 3, 0]);
  near(e.s.atk, atk * 1.21, 'kept', 1e-6);
  a.stacks = 38; a.wait = 0;
  source(b, 4, 4);
  assert.ok(until(b, () => a.cast, b.time + 5));
  wait(b, 10.7);
  assert.deepEqual([a.stacks, a.drunk], [40, 1]);
  near(e.s.atk, atk * (1 + .07 * 40), 'forty stacks', 1e-6);
});

test('the hidden groups of 17-10 and 17-17 follow their difficulty: one more \'Rusalka\' in six-star 17-10, another group in six-star 17-17', async () => {
  const rules = async id => (await load(id)).rules.hiddenGroups;
  assert.deepEqual([await rules('17-10'), await rules('17-10_six_star')], [{ hidden1: false, hidden2: true }, { hidden1: true, hidden2: false }]);
  assert.deepEqual([await rules('17-17'), await rules('17-17_six_star')], [{ group1: true, group2: false }, { group1: false, group2: true }]);
  // The switch-off rule is taken only in the six-star form reviewed here: a challenge mode that names it stays refused.
  const receipt = await read('../data/stage-rules/5-4_challenge_mode.json');
  const source = { code: '5-4', id: 'main_05-04#f#', stage_type: 'main', battle: {}, variant: { kind: 'challenge_mode', of_stage_id: 'main_05-04', shares_parent_level_file: true } };
  const changed = clone(receipt);
  changed.runes = [{ key: 'level_hidden_group_disable', difficultyMask: 'FOUR_STAR', professionMask: 1023, buildableMask: 'ALL', blackboard: [{ key: 'key', value: 0, valueStr: 'group1' }] }];
  assert.throws(() => compileStageRules(source, changed), /Invalid rune parameter: level_hidden_group_disable\.key/);
});

test('silenced it does not start its skill and a running one ends; a Stun ends it too; its aura goes on through both', async () => {
  const b = await field(), e = rusalka(b, 4, 4), a = state(e);
  b.applyStatus(e, 'silence', { duration: 3 });
  const first = source(b, 4, 4);
  wait(b, 2.5);
  assert.deepEqual([a.cast, a.auras >= 2], [null, true], 'silenced on a Leak Source: no skill, the aura goes on');
  assert.ok(until(b, () => a.cast, b.time + 2), 'it starts when the Silence ends');
  wait(b, 2.5);
  b.applyStatus(e, 'silence', { duration: 1 });
  wait(b, .2);
  assert.deepEqual([a.cast, a.stacks, first.alive], [null, 2, true]);
  a.wait = 0;
  wait(b, 1);
  assert.ok(until(b, () => a.cast, b.time + 2));
  const auras = a.auras;
  b.applyStatus(e, 'stun', { duration: 2.2 });
  wait(b, 2.1);
  assert.deepEqual([a.cast, a.auras - auras >= 2, first.alive], [null, true, true], 'stunned: the skill ends, the aura does not');
});

test('17-10, 17-12, 17-17 and their six-star variants run to the end with PRTS\'s enemies', async () => {
  for (const [id, life, total, counts] of [['17-10', 3, 29, { enemy_10201_muinf: 20, enemy_10203_mumag: 4, enemy_10208_mucow: 2, enemy_10209_mubag: 3 }],
    ['17-10_six_star', 1, 30, { enemy_10209_mubag: 4 }], ['17-12', 3, 38, { enemy_10203_mumag: 10, enemy_10205_mufly: 16, enemy_10208_mucow: 6, enemy_10209_mubag: 6 }],
    ['17-12_six_star', 1, 38, { enemy_10209_mubag: 6 }], ['17-17', 3, 60, { enemy_10201_muinf_2: 28, enemy_10203_mumag_2: 9, enemy_10205_mufly_2: 16, enemy_10207_mubrut_2: 3, enemy_10209_mubag_2: 4 }],
    ['17-17_six_star', 1, 58, { enemy_10209_mubag_2: 6 }]]) {
    const b = battle(await load(id), 2);
    assert.deepEqual([b.life, b.total], [life, total], id);
    b.life = 999;
    const seen = {};
    b.on('enemySpawn', ({ enemy }) => { seen[enemy.defId] = (seen[enemy.defId] ?? 0) + 1; });
    // The 'Rusalka' stay for as long as the Leak Markers keep making Leak Sources near them: these runs are long.
    while (!b.finished && b.time < 9000) { b.step(); }
    assert.deepEqual([b.finished, b.result().reason, (b.errors ?? []).length, b.total], [true, 'cleared', 0, total], id);
    for (const [key, n] of Object.entries(counts)) assert.equal(seen[key], n, `${id}: ${key}`);
    assert.ok(seen[LEAK_SOURCE] >= 1, id);
  }
});
