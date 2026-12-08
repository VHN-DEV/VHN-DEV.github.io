// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17, seventh piece: 'Lihuo', which leaves a Leak Source on a tile around it when it is killed
// (shared/arkpedia/enemy-leak-features.js); 17-9 and its six-star variant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { LEAK_MAKERS, leakMakerNative, leakMakerParams, LEAK_SOURCE } from '../shared/arkpedia/enemy-leak-features.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const FANG = 'char_123_fang';
const record = (key, level = 0) => records[key].levels[level], nat = key => nativeComponents(evidence, key);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const battle = (stage, seed = 1) => new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed });
const sources = b => b.enemies.filter(e => e.alive && e.mem.leakSource);
let placing = false;
/** 17-9 with everything its waves send removed as it appears (its own Leak Source too). */
const field = async (seed = 1) => {
  const b = battle(await load('17-9'), seed);
  b.life = 999; b.autoFinish = false;
  b.on('enemySpawn', ({ enemy }) => { if (!placing && !enemy.mem.leakMade) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  const place = b.stageMainline17.placeLeakSource.bind(b.stageMainline17);
  b.stageMainline17.placeLeakSource = (r, c) => { placing = true; const e = place(r, c); placing = false; return e; };
  b.step();
  return b;
};
const lihuo = (b, row, col) => {
  placing = true;
  const e = b.spawnEnemy(LEAK_MAKERS[0], { pos: [row, col], countInTotal: false, route: { start: [row, col], steps: [{ t: 'wait', s: 1e9 }] } });
  placing = false; e.profile.holdsBattle = false;
  return e;
};
const at = e => [Math.round(e.y), Math.round(e.x)];

test("'Lihuo' and its stronger form are reviewed: one Leak Source on its tile or the eight around it; a changed count or taunt is refused", () => {
  for (const key of LEAK_MAKERS) {
    assert.deepEqual([support.enemies[key].policy, support.enemies[key].reasons], ['stats-attacks-and-features', []], key);
    assert.equal(leakMakerNative(record(key), nat(key)), true, key);
  }
  const key = LEAK_MAKERS[0], p = leakMakerParams(record(key));
  assert.deepEqual([p.count, p.tiles.length, p.tiles.every(([r, c]) => Math.abs(r) <= 1 && Math.abs(c) <= 1)], [1, 9, true]);
  const edit = fn => { const r = clone(record(key)); fn(r); return r; };
  for (const [name, fn] of Object.entries({ 'half a Leak Source': r => { r.talents.bb['DeadSummon.max_cnt'] = .5; }, 'none': r => { r.talents.bb['DeadSummon.max_cnt'] = 0; },
    'no taunt': r => { r.stats.tauntLevel = 0; }, 'a skill': r => { r.skills.push({ prefabKey: 'X', bb: {} }); }, 'another line': r => { r.abilities[1].text = 'another'; } }))
    assert.equal(leakMakerNative(edit(fn), nat(key)), false, name);
  assert.equal(leakMakerNative(record(key), nat(key), { ranges: { 'x-4': { grids: [] } } }), false, 'another range');
  assert.equal(leakMakerNative(record(key), nat('enemy_10207_mubrut')), false);
});

test('killed, it leaves one Leak Source on a free tile among the nine; leaving the field it leaves none', async () => {
  // Around (4,5) in 17-9 only four tiles can be built on and walked across: (4,4), (4,5), (4,6) and (3,4).
  const open = [[3, 4], [4, 4], [4, 5], [4, 6]], picked = new Set();
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const b = await field(seed), e = lihuo(b, 4, 5);
    assert.equal(e.s.taunt ?? e.base.tauntLevel, 1);
    b.kill(e, null);
    b.step();
    const made = sources(b);
    assert.equal(made.length, 1, `seed ${seed}`);
    assert.ok(open.some(([r, c]) => r === at(made[0])[0] && c === at(made[0])[1]), `seed ${seed}: ${at(made[0])}`);
    assert.deepEqual([made[0].profile.holdsBattle, made[0].mem.unharmful], [false, true]);
    picked.add(at(made[0]).join());
  }
  assert.ok(picked.size > 1, 'the tile is drawn, not fixed');
  const b = await field(), gone = lihuo(b, 4, 5);
  b._remove(gone, 'withdraw', null, true);
  b.step();
  assert.equal(sources(b).length, 0);
  assert.deepEqual(b.errors ?? [], []);
});

test('tiles that hold a unit or a Leak Source are passed over; with none free nothing appears', async () => {
  const b = await field(), m = b.stageMainline17;
  m.placeLeakSource(4, 4); m.placeLeakSource(4, 6); m.placeLeakSource(3, 4);
  const first = lihuo(b, 4, 5);
  b.kill(first, null); b.step();
  assert.deepEqual(sources(b).map(at).sort().join(' '), '3,4 4,4 4,5 4,6', 'the one tile left');
  const second = lihuo(b, 4, 5);
  b.kill(second, null); b.step();
  assert.equal(sources(b).length, 4, 'none free: none made');
  // Where nothing around it can hold one (the entrance above the Active Originium) it leaves nothing either.
  const third = lihuo(b, 6, 4);
  b.kill(third, null); b.step();
  assert.equal(sources(b).length, 4);
});

test('17-9 and its six-star variant run to the end with PRTS\'s 22 enemies; a \'Lihuo\' worn down by the Active Originium leaves its Leak Source', async () => {
  for (const [id, life, total, makers] of [['17-9', 3, 22, 4], ['17-9_six_star', 1, 23, 5]]) {
    const b = battle(await load(id), 2);
    assert.deepEqual([b.life, b.total], [life, total], id);
    b.life = 999;
    const seen = {}, fallen = {};
    b.on('enemySpawn', ({ enemy }) => { seen[enemy.defId] = (seen[enemy.defId] ?? 0) + 1; });
    b.on('death', c => { const u = c.unit ?? c.target; if (c.reason === 'killed' && !u.mem.leakSource) fallen[u.defId] = (fallen[u.defId] ?? 0) + 1; });
    while (!b.finished && b.time < 900) b.step();
    assert.deepEqual([b.finished, (b.errors ?? []).length], [true, 0], id);
    // Nobody is deployed. The level's entrance leads over Active Originium, whose damage outlasts the slow 'Lihuo'
    // (75,000 HP at 0.3 speed): some fall on the way, and each of those leaves a Leak Source besides the first wave's.
    assert.deepEqual(Object.keys(fallen), ['enemy_10208_mucow'], id);
    assert.ok(fallen.enemy_10208_mucow >= 1 && fallen.enemy_10208_mucow <= makers, id);
    assert.deepEqual([b.result().perPlayer.arkpedia.killed, seen.enemy_10208_mucow, seen[LEAK_SOURCE]], [fallen.enemy_10208_mucow, makers, 1 + fallen.enemy_10208_mucow], id);
    if (id === '17-9') assert.deepEqual([seen.enemy_10202_mubow, seen.enemy_10206_muveg, seen.enemy_10207_mubrut], [10, 4, 4], id);
  }
});
