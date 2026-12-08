// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17, ninth piece: the Crimson Stonebreaker Grass (the stronger form, whose copy is a plain one by the data), a
// hidden Leak Marker that never appears, and 17-13, its six-star variant and H17-1 to H17-3.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { SPLITTER, SPLITTERS, splitterNative, LEAK_SOURCE } from '../shared/arkpedia/enemy-leak-features.js';
import { mainline17Supported } from '../shared/arkpedia/stage-mainline17.js';
import { affectedByLeakSource } from '../server/sim/content/arkpedia-enemy-leak.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const CRIMSON = 'enemy_10204_mudia_2', FANG = 'char_123_fang';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const record = (key, level = 0) => records[key].levels[level], nat = key => nativeComponents(evidence, key);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const battle = (stage, seed = 1) => new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed });
const state = e => e.mem.ab.list.find(a => 'split' in a);

test('the Crimson Stonebreaker Grass is reviewed like the plain one; by the data its copy is a plain one', async () => {
  assert.deepEqual(SPLITTERS, [SPLITTER, CRIMSON]);
  assert.deepEqual([support.enemies[CRIMSON].policy, support.enemies[CRIMSON].reasons, support.enemies[CRIMSON].spawns], ['stats-attacks-and-features', [], [SPLITTER]]);
  assert.equal(splitterNative(record(CRIMSON), nat(CRIMSON)), true);
  const template = nat(CRIMSON).$template('enemy_mudia_summon_self').eventToActions.ON_BUFF_START[0];
  assert.equal(template._enemyKey, SPLITTER, 'the shared template names the base enemy');
  const changed = clone(record(CRIMSON)); changed.skills[0].cooldown = 10;
  assert.equal(splitterNative(changed, nat(CRIMSON)), false);
  // In a battle: a Crimson one splits off a plain, marked one, counted, on its own route.
  const b = battle(await load('17-13'));
  b.life = 999; b.autoFinish = false; b.stageMainline17.candidateTiles = () => [];
  let placing = false;
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  placing = true;
  const e = b.spawnEnemy(CRIMSON, { pos: [3, 3], countInTotal: false, route: { start: [3, 3], steps: [{ t: 'wait', s: 1e9 }] } });
  e.profile.holdsBattle = false;
  const total = b.total;
  affectedByLeakSource(b, e);
  wait(b, 1.3);
  const copies = b.enemies.filter(u => u.alive && u !== e && [SPLITTER, CRIMSON].includes(u.defId));
  assert.deepEqual([copies.map(u => u.defId), state(copies[0]).split, state(e).split, b.total], [[SPLITTER], true, true, total + 1]);
  assert.ok(copies[0].s.maxHp < e.s.maxHp, 'the plain one is the weaker');
});

test('a hidden Leak Marker no wave action names never appears; one an action switches on is refused', async () => {
  const marker = (more = {}) => ({ inst: { characterKey: 'trap_329_rift' }, hidden: false, alias: 'trap_329_rift#1', ...more });
  const level = (insts, actions = []) => ({ enemyDbRefs: [{ id: CRIMSON, level: 0 }], waves: [{ fragments: [{ actions: [{ actionType: 'SPAWN', key: CRIMSON }, ...actions] }] }],
    predefines: { tokenInsts: insts, tokenCards: [] }, mapData: { tiles: [{ tileKey: 'tile_road' }] } });
  assert.equal(mainline17Supported(level([marker(), marker({ hidden: true, alias: 'trap_329_rift#2' })])), true);
  assert.equal(mainline17Supported(level([marker({ hidden: true, alias: null })])), false, 'no name to tell it by');
  assert.equal(mainline17Supported(level([marker({ hidden: true, alias: 'trap_329_rift#2' })], [{ actionType: 'ACTIVATE_PREDEFINED', key: 'trap_329_rift#2' }])), false);
  const b = battle(await load('17-13'));
  assert.deepEqual(b.stageMainline17.markers.map(d => [d.row, d.col]), [[6, 6]], 'only the one that is not hidden');
});

test('17-13, its six-star variant and H17-1 to H17-3 run to the end with PRTS\'s enemies', async () => {
  for (const [id, life, total, counts, markers] of [['17-13', 3, 72, { [CRIMSON]: 66, enemy_10201_muinf_2: 3, enemy_10207_mubrut_2: 3 }, [0]], ['17-13_six_star', 1, 72, { [CRIMSON]: 66 }, [0]],
    ['h17-1', 3, 102, { enemy_10201_muinf_2: 56, enemy_10203_mumag_2: 3, [CRIMSON]: 32, enemy_10206_muveg_2: 3, enemy_10207_mubrut_2: 8 }, [0, 0]],
    // PRTS: H17-2's Marker is given -15 SP, which changes nothing; H17-3's five start at 5 / 15 / 25 / 15 / 5.
    ['h17-2', 3, 59, { enemy_10201_muinf_2: 6, enemy_10203_mumag_2: 15, [CRIMSON]: 26, enemy_10207_mubrut_2: 8, enemy_10208_mucow_2: 4 }, [0]],
    ['h17-3', 3, 50, { enemy_10201_muinf_2: 14, enemy_10202_mubow_2: 8, [CRIMSON]: 17, enemy_10206_muveg_2: 7, enemy_10207_mubrut_2: 4 }, [5, 15, 25, 15, 5]]]) {
    const b = battle(await load(id), 2);
    assert.deepEqual([b.life, b.total, b.stageMainline17.markers.map(d => d.sp)], [life, total, markers], id);
    b.life = 999;
    const seen = {};
    b.on('enemySpawn', ({ enemy }) => { seen[enemy.defId] = (seen[enemy.defId] ?? 0) + 1; });
    while (!b.finished && b.time < 3000) b.step();
    assert.deepEqual([b.finished, b.result().reason, (b.errors ?? []).length], [true, 'cleared', 0], id);
    for (const [key, n] of Object.entries(counts)) assert.equal(seen[key], n, `${id}: ${key}`);
    // Each split adds a plain Stonebreaker Grass to the field and one to the total.
    assert.equal(b.total, total + (seen[SPLITTER] ?? 0), id);
    assert.ok((seen[SPLITTER] ?? 0) >= 1 && seen[SPLITTER] <= counts[CRIMSON] && seen[LEAK_SOURCE] >= 1, id);
  }
});
