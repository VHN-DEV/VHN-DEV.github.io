// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17, third piece: the Stonebreaker Grass, which splits once when a Leak Source affects it
// (shared/arkpedia/enemy-leak-features.js), and 17-4 with its six-star variant.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { nativeComponents } from '../shared/arkpedia/enemy-support.js';
import { SPLITTER, splitterNative } from '../shared/arkpedia/enemy-leak-features.js';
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
const record = (key, level = 0) => records[key].levels[level], nat = key => nativeComponents(evidence, key);
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const state = e => e.mem.ab.list.find(a => 'split' in a);
const plants = b => b.enemies.filter(e => e.alive && e.defId === SPLITTER);
let placing = false;
/** 17-4 with every unit the waves send removed as it appears, and its Leak Marker stopped. */
const field = async (seed = 1) => {
  const stage = await load('17-4');
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed });
  b.life = 999; b.autoFinish = false; b.stageMainline17.candidateTiles = () => [];
  b.on('enemySpawn', ({ enemy }) => { if (!placing && !enemy.mem.leakSource) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  return b;
};
/** A Stonebreaker Grass standing on a tile; its copies are let through. */
const plant = (b, row, col) => {
  placing = true;
  const e = b.spawnEnemy(SPLITTER, { pos: [row, col], countInTotal: false, route: { start: [row, col], steps: [{ t: 'wait', s: 1e9 }] } });
  e.profile.holdsBattle = false;
  return e;
};

test('the Stonebreaker Grass is reviewed: one copy of itself at the cast\'s event, both marked', () => {
  assert.deepEqual([support.enemies[SPLITTER].policy, support.enemies[SPLITTER].reasons, support.enemies[SPLITTER].spawns], ['stats-attacks-and-features', [], [SPLITTER]]);
  assert.equal(splitterNative(record(SPLITTER), nat(SPLITTER)), true);
  const edit = fn => { const r = clone(record(SPLITTER)); fn(r); return r; };
  for (const [name, fn] of Object.entries({ 'a cooldown of its own': r => { r.skills[0].cooldown = 10; }, 'a value': r => { r.skills[0].bb.cnt = 2; }, 'another line': r => { r.abilities[0].text = 'another'; },
    'a talent': r => { r.talents.bb['MuradPollut.hp_ratio'] = .2; }, 'ranged': r => { r.applyWay = 'RANGED'; } }))
    assert.equal(splitterNative(edit(fn), nat(SPLITTER)), false, name);
  for (const [name, fn] of Object.entries({ 'no event': c => { c.enemies[SPLITTER].events.Skill = []; }, 'an event after the end': c => { c.enemies[SPLITTER].events.Skill[0].time = 3; },
    'two events': c => { c.enemies[SPLITTER].events.Skill.push(clone(c.enemies[SPLITTER].events.Skill[0])); } })) {
    const c = clone(clocks); fn(c); assert.equal(splitterNative(record(SPLITTER), nat(SPLITTER), c), false, name);
  }
  for (const id of ['17-16']) assert.equal(manifest.stages.find(s => s.id === id).availability, 'blocked', id);
});

test('affected by a Leak Source it stops and splits: after 1.17 s a marked copy within half a tile, counted; neither splits again', async () => {
  const b = await field(), e = plant(b, 2, 4), a = state(e), total = b.total;
  assert.equal(affectedByLeakSource(b, e), 1);
  assert.deepEqual([!!a.cast, e.profile.noAttack, !!e.s.flags.noMove, a.split], [true, true, true, false]);
  assert.equal(affectedByLeakSource(b, e), 1, 'again while splitting: nothing more');
  wait(b, 1.1);
  assert.equal(plants(b).length, 1);
  wait(b, .15);
  const [copy] = plants(b).filter(u => u !== e);
  assert.ok(copy, 'the copy at the event');
  assert.ok(Math.abs(copy.y - 2) <= .5 + 1e-9 && Math.abs(copy.x - 4) <= .5 + 1e-9, `within half a tile: ${copy.y},${copy.x}`);
  assert.deepEqual([a.split, state(copy).split, b.total, a.casts, a.children], [true, true, total + 1, 1, 1]);
  assert.ok(a.cast, 'the cast goes on to its end');
  wait(b, .9);
  assert.deepEqual([a.cast, e.profile.noAttack ?? false, !!e.s.flags.noMove], [null, false, false]);
  for (const u of [e, copy]) { affectedByLeakSource(b, u); wait(b, 1.5); }
  assert.deepEqual([plants(b).length, a.casts, state(copy).casts, a.leaks], [2, 1, 0, 3]);
  placing = false;
  assert.deepEqual(b.errors ?? [], []);
});

test('cut short before the event it has not split and the next Leak Source splits it; one that dies first leaves no copy', async () => {
  const b = await field(), e = plant(b, 2, 4), a = state(e);
  affectedByLeakSource(b, e);
  wait(b, .5);
  b.applyStatus(e, 'stun', { duration: 1 });
  wait(b, .1);
  assert.deepEqual([a.cast, a.split], [null, false]);
  affectedByLeakSource(b, e);
  assert.equal(a.cast, null, 'stunned, it does nothing');
  wait(b, 1.2);
  affectedByLeakSource(b, e);
  wait(b, 1.3);
  assert.deepEqual([a.split, plants(b).length, a.casts], [true, 2, 2]);
  const other = plant(b, 5, 2);
  affectedByLeakSource(b, other);
  wait(b, .5);
  b.kill(other, null);
  wait(b, 1.5);
  assert.equal(plants(b).length, 2);
  placing = false;
});

test('a Leak Source\'s ray splits it', async () => {
  const b = await field(), m = b.stageMainline17;
  const e = plant(b, 2, 6), a = state(e);
  m.placeLeakSource(2, 4);
  wait(b, 5.8);
  assert.equal(a.casts, 0);
  wait(b, 2);
  assert.deepEqual([a.casts, a.split, plants(b).length], [1, true, 2]);
  placing = false;
});

test('17-4 and its six-star variant run to the end: PRTS\'s 31 enemies at the start, and one more for each split', async () => {
  for (const [id, life] of [['17-4', 3], ['17-4_six_star', 1]]) {
    const stage = await load(id);
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: [FANG].map(k => defaultBuild(mvp.operators[k])) }, { seed: 4 });
    assert.deepEqual([b.life, b.total], [life, 31], id);
    b.life = 999;
    const seen = new Map(); let copies = 0;
    b.on('enemySpawn', ({ enemy }) => { seen.set(enemy.defId, (seen.get(enemy.defId) ?? 0) + 1); if (enemy.defId === SPLITTER) b.after(0, () => { if (state(enemy)?.split && !state(enemy).casts) copies += 1; }); });
    while (!b.finished && b.time < 900) b.step();
    assert.deepEqual([b.finished, (b.errors ?? []).length], [true, 0], id);
    // PRTS: 20 of F-009, 4 Xenofungi, 7 Stonebreaker Grass (the three of a hidden group never come).
    assert.deepEqual([seen.get('enemy_10201_muinf'), seen.get('enemy_10203_mumag'), seen.get(SPLITTER) - copies], [20, 4, 7], id);
    assert.ok(copies >= 1 && copies <= 7, `${id}: ${copies} copies`);
    assert.equal(b.total, 31 + copies, id);
  }
});
