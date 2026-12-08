// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17, first pieces: the system that places Leak Sources (shared/arkpedia/stage-mainline17.js), the two
// Experimental Samples that only react to one (enemy-leak-features.js), and 17-2 with its six-star variant, where no
// Leak Source can appear. The Leak Source, the Leak Marker and 17-3 are in arkpedia-stage-17-3.test.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { LEAK_HEALERS, LEAK_SHOOTERS, leakHealerNative, leakShooterNative } from '../shared/arkpedia/enemy-leak-features.js';
import { MAINLINE17_SYSTEM, LEAK_SOURCE, MAINLINE17_ENEMIES, mainline17NativeReviewed, compileMainline17Rule, mainline17Supported } from '../shared/arkpedia/stage-mainline17.js';
import { affectedByLeakSource } from '../server/sim/content/arkpedia-enemy-leak.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const environments = await read('../data/arkpedia-environment-native-source.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const FANG = 'char_123_fang';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text) => assert.ok(Math.abs(a - b) < 1e-6, `${text ?? ''} ${a} vs ${b}`);
const record = (key, level = 0) => records[key].levels[level], nat = key => nativeComponents(evidence, key);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const state = e => e.mem.ab.list.find(a => 'leaks' in a);
let placing = false;
/** 17-2 with every unit the stage sends removed as it appears. */
const field = async (id = '17-2') => {
  const stage = await load(id);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  b.life = 999; b.autoFinish = false;
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  return b;
};
const spawn = (b, key, row, col) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [Math.round(row), Math.round(col)], steps: [{ t: 'wait', s: 1e9 }] } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};

test("chapter 17's system is reviewed: it only says how a Leak Source is put on a tile; its rule carries nothing else", () => {
  assert.equal(mainline17NativeReviewed(), true);
  const row = e => e.envSystems[MAINLINE17_SYSTEM][1].data;
  for (const [name, change] of Object.entries({
    'another enemy': e => { row(e)._enemyKey = 'enemy_10201_muinf'; }, 'two tiles': e => { row(e)._maxTileNum = 2; },
    'a harmful one': e => { row(e)._unharmful = 0; }, 'one counted as defeated': e => { row(e)._alwaysCountAsKilled = 1; },
    'a buff on it': e => { row(e)._buffsToEnemy = [{ buffKey: 'x' }]; }, 'a third part': e => { e.envSystems[MAINLINE17_SYSTEM].push(clone(e.envSystems[MAINLINE17_SYSTEM][1])); },
    'no system': e => { delete e.envSystems[MAINLINE17_SYSTEM]; },
  })) { const e = clone(environments); change(e); assert.equal(mainline17NativeReviewed(e), false, name); }
  const rune = (...more) => ({ blackboard: [{ key: 'key', value: 0, valueStr: MAINLINE17_SYSTEM }, ...more] });
  assert.equal(compileMainline17Rule(rune()), true);
  for (const r of [rune({ key: 'value', value: 1, valueStr: null }), { blackboard: [{ key: 'key', value: 0, valueStr: 'env_v066_mainline16_ctrl' }] }, { blackboard: [] }])
    assert.throws(() => compileMainline17Rule(r), /Unsupported chapter 17 leak rule/);
});

test('a level is accepted only with the enemies built so far', () => {
  const level = (ids, extra = {}) => ({ enemyDbRefs: ids.map(id => ({ id })), waves: [{ fragments: [{ actions: ids.map(key => ({ actionType: 'SPAWN', key })) }] }],
    predefines: { tokenInsts: [], tokenCards: [] }, mapData: { tiles: [{ tileKey: 'tile_road' }, { tileKey: 'tile_hole' }] }, ...extra });
  assert.equal(mainline17Supported(level(['enemy_10201_muinf', 'enemy_10202_mubow'])), true);
  assert.equal(mainline17Supported(level(MAINLINE17_ENEMIES.filter(id => id !== LEAK_SOURCE))), true);
  assert.equal(mainline17Supported(level(['enemy_10201_muinf', LEAK_SOURCE])), true, 'a wave may send a Leak Source');
  assert.equal(mainline17Supported(level(['enemy_10201_muinf', 'enemy_10210_muwiz_2'])), false);
  assert.equal(mainline17Supported(level(['enemy_10201_muinf', 'enemy_1007_slime'])), false);
  assert.equal(mainline17Supported(level(['enemy_10201_muinf'], { predefines: { tokenInsts: [{ inst: { characterKey: 'trap_273_murift' } }] } })), false);
  assert.equal(mainline17Supported(level(['enemy_10201_muinf'], { predefines: { tokenCards: [{ inst: { characterKey: 'trap_002_emp' } }] } })), false);
  assert.equal(mainline17Supported(level(['enemy_10201_muinf'], { branches: { any: { phases: [] } } })), false);
  assert.equal(mainline17Supported(level(['enemy_10201_muinf'], { mapData: { tiles: [{ tileKey: 'tile_another' }] } })), false);
  // The stages still waiting keep their reason.
  for (const id of ['17-16']) assert.equal(manifest.stages.find(s => s.id === id).availability, 'blocked', id);
});

test('both Experimental Samples and their stronger forms are reviewed; a changed number, attack or reaction is refused', () => {
  for (const key of [...LEAK_HEALERS, ...LEAK_SHOOTERS]) assert.deepEqual([support.enemies[key].policy, support.enemies[key].reasons], ['stats-attacks-and-features', []], key);
  for (const key of LEAK_HEALERS) assert.equal(leakHealerNative(record(key), nat(key)), true, key);
  for (const key of LEAK_SHOOTERS) assert.equal(leakShooterNative(record(key), nat(key)), true, key);
  const [healer, shooter] = [LEAK_HEALERS[0], LEAK_SHOOTERS[0]];
  const edit = (key, fn) => { const r = clone(record(key)); fn(r); return r; };
  assert.equal(leakHealerNative(edit(healer, r => { r.talents.bb['MuradPollut.hp_ratio'] = 0; }), nat(healer)), false);
  assert.equal(leakHealerNative(edit(healer, r => { r.talents.bb['MuradPollut.hp_ratio'] = 2; }), nat(healer)), false);
  assert.equal(leakHealerNative(edit(healer, r => { r.talents.bb['MuradPollut.duration'] = 5; }), nat(healer)), false);
  assert.equal(leakHealerNative(edit(healer, r => { r.abilities[0].text = 'another'; }), nat(healer)), false);
  assert.equal(leakHealerNative(record(healer), nat(shooter)), false);
  assert.equal(leakShooterNative(edit(shooter, r => { r.stats.dmgTypes = ['phys']; }), nat(shooter)), false);
  assert.equal(leakShooterNative(edit(shooter, r => { r.talents.bb['MuradPollut.hp_ratio'] = .2; }), nat(shooter)), false);
  assert.equal(leakShooterNative(edit(shooter, r => { r.applyWay = 'MELEE'; }), nat(shooter)), false);
  assert.equal(leakShooterNative(record(shooter), nat(healer)), false);
});

test('affected by a Leak Source: F-009 heals 20% of its max HP each time; a unit with no such ability does nothing', async () => {
  const b = await field();
  const e = spawn(b, LEAK_HEALERS[0], 3, 3), a = state(e);
  e.hp = 1000;
  assert.equal(affectedByLeakSource(b, e), 1);
  near(e.hp, 1000 + e.s.maxHp * .2);
  affectedByLeakSource(b, e); affectedByLeakSource(b, e); affectedByLeakSource(b, e); affectedByLeakSource(b, e);
  assert.deepEqual([e.hp, a.leaks], [e.s.maxHp, 5]);
  const fang = b._deployOperator(FANG, 3, 5, 'LEFT', { fromSkill: true });
  assert.equal(affectedByLeakSource(b, fang), 0);
  b.kill(e, null);
  assert.equal(affectedByLeakSource(b, e), 0);
});

test('affected by a Leak Source: R-044 deals Arts damage with its next shot only, then starts its attack interval over', async () => {
  const b = await field();
  const e = spawn(b, LEAK_SHOOTERS[0], 3, 2), a = state(e);
  const fang = b._deployOperator(FANG, 3, 4, 'LEFT', { fromSkill: true });
  fang.base.maxHp = 1e9; fang.markDirty(); void fang.s; fang.hp = fang.s.maxHp; fang.profile.noAttack = true;
  const hits = [];
  b.on('damaged', ({ source, target, type }) => { if (source === e && target === fang) hits.push({ type, time: b.time }); });
  assert.ok(until(b, () => hits.length === 2, 20));
  assert.deepEqual(hits.map(h => h.type), ['phys', 'phys']);
  assert.equal(affectedByLeakSource(b, e), 1);
  assert.equal(affectedByLeakSource(b, e), 1, 'a second one before the shot changes nothing more');
  assert.ok(until(b, () => hits.length === 5, b.time + 20));
  assert.deepEqual([hits.slice(2).map(h => h.type), a.artsShots, a.leaks, e.profile.dmgType], [['arts', 'phys', 'phys'], 1, 2, undefined]);
  assert.ok(Math.abs(hits[4].time - hits[3].time - 3) < .05, 'its interval');
  assert.deepEqual(b.errors ?? [], []);
});

test('17-2 and its six-star variant run to the end; nothing in them is ever affected by a Leak Source', async () => {
  for (const [id, life] of [['17-2', 3], ['17-2_six_star', 1]]) {
    const stage = await load(id);
    assert.equal(stage.rules.mainline17, true, id);
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed: 2 });
    assert.equal(b.life, life, id);
    b.life = 999;
    const seen = new Set(); let leaks = 0;
    b.on('enemySpawn', ({ enemy }) => seen.add(enemy.defId));
    while (!b.finished && b.time < 900) { b.step(); for (const u of b.enemies) leaks += state(u)?.leaks ?? 0; }
    assert.deepEqual([b.finished, (b.errors ?? []).length, [...seen].sort(), leaks], [true, 0, ['enemy_10201_muinf', 'enemy_10202_mubow'], 0], id);
    // PRTS: 21 of F-009 and 7 of R-044.
    assert.equal(b.total, 28, id);
  }
});
