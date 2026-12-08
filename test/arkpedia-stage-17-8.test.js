// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17, sixth piece: 'Xixiga', whose next attack hits three times after a Leak Source affects it
// (shared/arkpedia/enemy-leak-features.js); the supplied Roadblock; 17-8, 17-11 and their six-star variants.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { TRIPLE_HITTERS, tripleHitterNative } from '../shared/arkpedia/enemy-leak-features.js';
import { mainline17Supported, MAINLINE17_CARDS } from '../shared/arkpedia/stage-mainline17.js';
import { affectedByLeakSource } from '../server/sim/content/arkpedia-enemy-leak.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), evidence = await read('../data/arkpedia-enemy-native-abilities.json');
const records = (await read('../data/arkpedia-enemy-records.json')).enemies, support = await read('../data/arkpedia-enemy-support.json');
const clocks = await read('../data/arkpedia-leak-animations.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const FANG = 'char_123_fang';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = .05) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
const record = (key, level = 0) => records[key].levels[level], nat = key => nativeComponents(evidence, key);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const state = e => e.mem.ab.list.find(a => 'triples' in a);
const battle = (stage, seed = 1) => new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed });
let placing = false;
/** 17-8 with everything its waves send removed as it appears and its Leak Marker stopped; an operator on (1,8) and a
 * 'Xixiga' walking into it along the bottom row. */
const duel = async () => {
  const b = battle(await load('17-8'));
  b.life = 999; b.autoFinish = false; b.stageMainline17.candidateTiles = () => [];
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  const fang = b._deployOperator(FANG, 1, 8, 'LEFT', { fromSkill: true });
  fang.base.maxHp = 1e7; fang.base.def = 0; fang.markDirty(); void fang.s; fang.hp = fang.s.maxHp; fang.profile.noAttack = true;
  placing = true;
  const e = b.spawnEnemy(TRIPLE_HITTERS[0], { pos: [1, 6], countInTotal: false, route: { start: [1, 6], end: [1, 11], steps: [{ t: 'move', p: [1, 10] }] } });
  placing = false; e.profile.holdsBattle = false;
  const hits = [], blows = [];
  b.on('damaged', c => { if (c.target === fang && c.source === e) hits.push({ time: b.time, amount: c.amount, type: c.type }); });
  b.on('attack', c => { if (c.attacker === e) blows.push(b.time); });
  return { b, e, a: state(e), fang, hits, blows };
};

test("'Xixiga' and its stronger form are reviewed; a changed attack or clock is refused", () => {
  for (const key of TRIPLE_HITTERS) {
    assert.deepEqual([support.enemies[key].policy, support.enemies[key].reasons], ['stats-attacks-and-features', []], key);
    assert.equal(tripleHitterNative(record(key), nat(key)), true, key);
  }
  const key = TRIPLE_HITTERS[0], edit = fn => { const r = clone(record(key)); fn(r); return r; };
  for (const [name, fn] of Object.entries({ 'a skill': r => { r.skills.push({ prefabKey: 'X', bb: {} }); }, 'a talent value': r => { r.talents.bb['MuradPollut.duration'] = 5; },
    'ranged': r => { r.applyWay = 'RANGED'; }, 'Arts': r => { r.stats.dmgType = 'arts'; }, 'another line': r => { r.abilities[0].text = 'another'; } }))
    assert.equal(tripleHitterNative(edit(fn), nat(key)), false, name);
  for (const [name, fn] of Object.entries({ 'two hits': c => { c.enemies[key].events.Skill.pop(); }, 'two events in the plain attack': c => { c.enemies[key].events.Attack.push(clone(c.enemies[key].events.Attack[0])); },
    'a clip that ends before its last hit': c => { c.enemies[key].durations.Skill = 1.5; } })) {
    const c = clone(clocks); fn(c); assert.equal(tripleHitterNative(record(key), nat(key), c), false, name);
  }
  assert.equal(tripleHitterNative(record(key), nat('enemy_10202_mubow')), false);
});

test('affected by a Leak Source, its next attack hits three times (0.43 s and 0.83 s after the first); then it is itself again', async () => {
  const { b, e, a, hits, blows } = await duel();
  assert.ok(until(b, () => hits.length === 1, 20), 'a plain attack first');
  assert.deepEqual([hits[0].type, hits[0].amount, blows.length], ['phys', 1800, 1]);
  assert.equal(affectedByLeakSource(b, e), 1);
  assert.equal(affectedByLeakSource(b, e), 1, 'a second one before the attack changes nothing more');
  assert.ok(until(b, () => hits.length === 4, b.time + 12));
  assert.deepEqual([hits.slice(1).map(h => h.amount), blows.length, a.triples, a.extraHits, a.leaks], [[1800, 1800, 1800], 2, 1, 2, 2]);
  near(hits[1].time - blows[1], 0, 'the first with the blow');
  near(hits[2].time - hits[1].time, 13 / 30, 'the second');
  near(hits[3].time - hits[1].time, 25 / 30, 'the third');
  near(blows[1] - blows[0], 6, 'its interval before');
  // The clip Skill is 2.2 s with its first hit at 0.83 s: 1.37 s after the blow the attack ends and the 6 s start over.
  assert.ok(until(b, () => hits.length === 5, b.time + 12));
  near(blows[2] - blows[1], 2.2 - 25 / 30 + 6, 'the interval starts over when the attack ends', .1);
  wait(b, 2);
  assert.deepEqual([hits.length, a.triples, blows.length], [5, 1, 3], 'one hit again');
  assert.deepEqual(b.errors ?? [], []);
});

test('the later hits are lost on a target that has left, and when it is stunned', async () => {
  const one = await duel();
  until(one.b, () => one.hits.length === 1, 20);
  affectedByLeakSource(one.b, one.e);
  until(one.b, () => one.hits.length === 2, one.b.time + 12);
  one.b._remove(one.fang, 'withdraw', null, true);
  wait(one.b, 1.5);
  assert.deepEqual([one.hits.length, one.a.extraHits], [2, 0]);
  const two = await duel();
  until(two.b, () => two.hits.length === 1, 20);
  affectedByLeakSource(two.b, two.e);
  until(two.b, () => two.hits.length === 2, two.b.time + 12);
  two.b.applyStatus(two.e, 'stun', { duration: 2 });
  wait(two.b, 1.5);
  assert.deepEqual([two.hits.length, two.a.extraHits], [2, 0]);
});

test('a level may supply Roadblocks and nothing else; a Leak Source is never put on a placed device\'s tile', async () => {
  assert.deepEqual(MAINLINE17_CARDS, ['trap_001_crate']);
  const level = cards => ({ enemyDbRefs: [{ id: TRIPLE_HITTERS[0], level: 0 }], waves: [{ fragments: [{ actions: [{ actionType: 'SPAWN', key: TRIPLE_HITTERS[0] }] }] }],
    predefines: { tokenInsts: [], tokenCards: cards.map(c => ({ inst: { characterKey: c.key }, hidden: c.hidden ?? false })) }, mapData: { tiles: [{ tileKey: 'tile_road' }] } });
  assert.equal(mainline17Supported(level([{ key: 'trap_001_crate' }])), true);
  assert.equal(mainline17Supported(level([{ key: 'trap_001_crate', hidden: true }])), false);
  assert.equal(mainline17Supported(level([{ key: 'trap_001_crate' }, { key: 'trap_002_emp' }])), false);
  const b = battle(await load('17-8'));
  b.step();
  const m = b.stageMainline17, before = m.candidateTiles();
  assert.ok(before.some(([r, c]) => r === 6 && c === 5));
  // PRTS: the Marker starts with 20 SP.
  assert.deepEqual(m.markers.map(d => [d.row, d.col, Math.round(d.sp)]), [[5, 2, 20]]);
  const crate = b.spawnDevice('trap_001_crate', 6, 5, { name: 'Roadblock', hp: 1000 });
  assert.ok(crate);
  assert.deepEqual(m.candidateTiles(), before.filter(([r, c]) => !(r === 6 && c === 5)));
});

test('17-8, 17-11 and their six-star variants run to the end with PRTS\'s enemies', async () => {
  for (const [id, life, total, counts] of [['17-8', 3, 40, { enemy_10201_muinf: 24, enemy_10202_mubow: 8, enemy_10206_muveg: 3, enemy_10207_mubrut: 5 }],
    ['17-8_six_star', 1, 40, { enemy_10201_muinf: 24, enemy_10202_mubow: 8, enemy_10206_muveg: 3, enemy_10207_mubrut: 5 }],
    ['17-11', 3, 50, { enemy_10201_muinf: 29, enemy_10205_mufly: 14, enemy_10207_mubrut: 4 }], ['17-11_six_star', 1, 50, { enemy_10201_muinf: 29, enemy_10205_mufly: 14, enemy_10207_mubrut: 4 }]]) {
    const b = battle(await load(id), 2);
    assert.deepEqual([b.life, b.total], [life, total], id);
    b.life = 999;
    const seen = {};
    b.on('enemySpawn', ({ enemy }) => { seen[enemy.defId] = (seen[enemy.defId] ?? 0) + 1; });
    while (!b.finished && b.time < 900) b.step();
    assert.deepEqual([b.finished, (b.errors ?? []).length, b.result().perPlayer.arkpedia.killed], [true, 0, 0], id);
    for (const [key, n] of Object.entries(counts)) assert.equal(seen[key], n, `${id}: ${key}`);
    // 17-11: PRTS's 3 Stonebreaker Grass, and one more of them and of the total for each split.
    assert.equal(b.total, total + (seen.enemy_10204_mudia ? seen.enemy_10204_mudia - 3 : 0), id);
  }
});
