// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { withReviewedStageTiming, withStageActionClock, sortClientQueue } from '../tools/arkpedia/stage-waves.mjs';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import original from './fixtures/arkpedia-0-1-wave-actions.json' with { type: 'json' };
import reviews from '../data/arkpedia-stage-action-clock-review.json' with { type: 'json' };
import original02 from './fixtures/arkpedia-0-2-wave-actions.json' with { type: 'json' };
import original05 from './fixtures/arkpedia-0-5-wave-actions.json' with { type: 'json' };

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('data/arkpedia-library.json', root)));
const stage = await createStageLibraryLoader(async url => new Response(await readFile(new URL(url.slice(1), root))))
  .load(manifest.stages.find(entry => entry.id === '0-1'));
const legacy = structuredClone(stage.waveProgram);
for (const fragment of legacy.waves[0].fragments) delete fragment.executionClock;
const options = reviews.sources[original.sourceBlob];

test('reviewed client sorting preserves time order but exchanges equal-time identities', () => {
  const queue = [{time: 1, id: 'a'}, {time: 0, id: 'b'}, {time: 1, id: 'c'}, {time: 0, id: 'd'}];
  sortClientQueue(queue);
  assert.deepEqual(queue.map(x => x.time), [0, 0, 1, 1]);
  assert.deepEqual(queue.map(x => x.id), ['d', 'b', 'a', 'c']);
  assert.deepEqual(sortClientQueue([]), []);
});

test('1-12 uses the reviewed portal routes without replacing the wave schedule', async () => {
  const finale = await createStageLibraryLoader(async url => new Response(await readFile(new URL(url.slice(1), root))))
    .load(manifest.stages.find(entry => entry.id === '1-12'));
  const review = reviews.sources[finale.rules.source.gitBlob];
  const { movement, ...base } = finale.waveProgram;
  const level = {
    options: { moveMultiplier: 0.5 },
    routes: [{ checkpoints: [{ type: 'DISAPPEAR' }, { type: 'WAIT_FOR_SECONDS' }, { type: 'APPEAR_AT_POS' }] }],
  };
  assert.deepEqual(movement, { multiplier: 0.5, routes: 'original-checkpoints' });
  assert.deepEqual(withReviewedStageTiming(level, base, review), finale.waveProgram);
  assert.equal(base.waves.some(wave => wave.fragments.some(fragment => fragment.executionClock)), false);
});

test('3-7 publishes the original movement speed and late wave action queue', async () => {
  const roar = await createStageLibraryLoader(async url => new Response(await readFile(new URL(url.slice(1), root))))
    .load(manifest.stages.find(entry => entry.id === '3-7'));
  const fragments = roar.waveProgram.waves[0].fragments;
  assert.deepEqual(roar.waveProgram.movement, { multiplier: 0.5, routes: 'original-checkpoints' });
  assert.deepEqual(fragments.map(fragment => fragment.executionClock.durationFrames), [728, 960, 1336, 1918, 2303]);
  assert.deepEqual(fragments.at(-1).executionClock.spawnFrames.slice(-2), [[1665, 1696], [2117, 2150]]);
});

for (const { id, time, life, column, row } of [
  { id: '4-1', time: 20.2, life: 5, column: 7, row: 4 },
  { id: '4-3', time: 23.4, life: 3, column: 4, row: 4 },
]) {
  test(`${id} keeps the first enemy on the upper approach at the opening deployment checkpoint`, async () => {
    const level = await createStageLibraryLoader(async url => new Response(await readFile(new URL(url.slice(1), root))))
      .load(manifest.stages.find(entry => entry.id === id));
    const data = { ...mvp, stage: level, enemies: { ...mvp.enemies, ...level.enemies } };
    const battle = new StandardBattle(data, { operators: [defaultBuild(mvp.operators.char_123_fang)] });
    while (battle.time < time && !battle.finished) battle.step();

    assert.equal(battle.life, life);
    const [enemy] = battle.enemies;
    assert.equal(Math.round(enemy.x), column);
    assert.equal(Math.round(enemy.y), row);
    assert.deepEqual(battle.errors, []);
  });
}

test('5-1 has one objective loss at the live 50-DP checkpoint with no deployments', async () => {
  const level = await createStageLibraryLoader(async url => new Response(await readFile(new URL(url.slice(1), root))))
    .load(manifest.stages.find(entry => entry.id === '5-1'));
  const data = { ...mvp, stage: level, enemies: { ...mvp.enemies, ...level.enemies } };
  const battle = new StandardBattle(data, { operators: [defaultBuild(mvp.operators.char_123_fang)] });
  const leaks = [];
  battle.on('enemyLeak', ({ enemy }) => leaks.push({ id: enemy.defId, row: Math.round(enemy.y) }));

  while (battle.time < 40.5 && !battle.finished) battle.step();

  assert.equal(battle.life, 4);
  assert.deepEqual(leaks, [{ id: 'enemy_1037_lunsbr', row: 4 }]);
  assert.deepEqual(battle.errors, []);
});

const breaker = 'enemy_1039_breakr';
const soldier = 'enemy_1037_lunsbr';
const drone = 'enemy_1005_yokai_2';
for (const { id, checkpoints, expectedLeaks, timeLimit } of [
  { id: '5-3', checkpoints: [[27.5, 3], [30.5, 2], [38.5, 1], [44.5, 1], [47, 0]],
    expectedLeaks: [[breaker, 30], [breaker, 38], [breaker, 46]] },
  { id: '5-4', checkpoints: [[24.5, 3], [26.5, 2], [34.5, 1], [39.5, 1], [42.5, 0]],
    expectedLeaks: [[soldier, 25], [soldier, 33], [soldier, 41]] },
  { id: '5-5', checkpoints: [[42.5, 3], [49.5, 1], [64.5, 1], [70, 0]],
    expectedLeaks: [[soldier, 45], [soldier, 48], [drone, 68]],
    timeLimit: Infinity },
  { id: '5-7', checkpoints: [[26.5, 3], [29.8, 2], [30.2, 1], [30.8, 0]],
    expectedLeaks: [['enemy_1007_slime_3', 29], ['enemy_1007_slime_3', 30], ['enemy_1007_slime_3', 30]] },
  { id: '5-9', checkpoints: [[24.1, 3], [24.8, 2], [29.5, 2], [31.5, 1], [33.8, 0]],
    expectedLeaks: [[soldier, 24], [soldier, 30], [soldier, 33]] },
  { id: '5-10', checkpoints: [[39.5, 3], [43.5, 2], [48.5, 2], [51.5, 1], [54.5, 1], [57, 0]],
    expectedLeaks: [['enemy_1043_zomsbr', 42], ['enemy_1043_zomsbr', 49], ['enemy_1043_zomsbr', 56]] },
  { id: '6-1', checkpoints: [[30.5, 5], [32.5, 4], [37.5, 3], [48.8, 2], [52.5, 1], [60.2, 1], [61, 0]],
    expectedLeaks: [[soldier, 31], [soldier, 35], [soldier, 48], [soldier, 51], [soldier, 60]] },
  { id: '6-2', checkpoints: [[31.5, 3], [33.5, 2], [39.5, 1], [50.5, 1], [54.5, 0]],
    expectedLeaks: [[soldier, 33], [soldier, 37], [soldier, 53]] },
  { id: '6-3', checkpoints: [[45.5, 3], [55.5, 2], [63.5, 1], [66.5, 0]],
    expectedLeaks: [['enemy_1043_zomsbr', 49], ['enemy_1043_zomsbr', 57], ['enemy_1043_zomsbr', 64]] },
  { id: '6-4', checkpoints: [[28.5, 3], [30.5, 3], [31.5, 1], [36, 0]],
    expectedLeaks: [['enemy_1000_gopro_3', 30], ['enemy_1007_slime_3', 31], ['enemy_1000_gopro_3', 34]] },
  { id: '6-5', checkpoints: [[26.5, 3], [30.5, 2], [37.5, 2], [41.5, 1], [45, 0]],
    expectedLeaks: [['enemy_1063_rageth', 28], ['enemy_1043_zomsbr', 39], ['enemy_1043_zomsbr', 44]] },
  { id: '6-7', checkpoints: [[43.5, 20], [50.5, 18], [55.5, 18], [60.5, 17], [65.5, 17]],
    expectedLeaks: [['enemy_1043_zomsbr', 44], ['enemy_1043_zomsbr', 49], ['enemy_1043_zomsbr', 58]] },
  { id: '6-8', checkpoints: [[14.5, 3], [16.5, 3]], expectedLeaks: [] },
  { id: '6-9', checkpoints: [[31.5, 3], [39.5, 2], [42.5, 2], [46.5, 1]],
    expectedLeaks: [['enemy_1064_snsbr', 36], ['enemy_1064_snsbr', 43]] },
  { id: '6-10', checkpoints: [[26.1, 3], [32.1, 2], [37.5, 1], [43.5, 1], [45, 0]],
    expectedLeaks: [['enemy_1065_snwolf', 26], ['enemy_1065_snwolf', 32], ['enemy_1064_snsbr', 44]] },
  { id: '6-11', checkpoints: [[26.5, 3], [32.5, 2], [34.5, 2], [38.5, 1], [39.8, 0]],
    expectedLeaks: [['enemy_1064_snsbr', 29], ['enemy_1065_snwolf', 36], ['enemy_1064_snsbr', 39]] },
  { id: '6-12', checkpoints: [[24.5, 3], [31.5, 1], [33, 0]],
    expectedLeaks: [['enemy_1007_slime_3', 27], ['enemy_1007_slime_3', 28], ['enemy_1007_slime_3', 32]] },
  { id: '6-14', checkpoints: [[18.5, 3], [26.5, 2], [34.5, 1], [40, 0]],
    expectedLeaks: [['enemy_1064_snsbr', 20], ['enemy_1064_snsbr', 26], ['enemy_1064_snsbr', 39]] },
  { id: '6-15', checkpoints: [[18.5, 3], [24.5, 1], [29.5, 0]],
    expectedLeaks: [['enemy_1065_snwolf', 19], ['enemy_1065_snwolf', 21], ['enemy_1065_snwolf', 28]] },
  { id: '6-16', checkpoints: [[32.5, 3], [35.5, 2], [39.5, 1], [45.5, 1], [50.5, 0]],
    expectedLeaks: [['enemy_1064_snsbr', 34], ['enemy_1066_snbow', 38], ['enemy_1064_snsbr', 48]] },
  { id: '7-2', checkpoints: [[13.5, 5], [30.2, 4], [35.5, 3], [43.85, 2], [52.3, 1], [61.2, 1], [64, 0]],
    expectedLeaks: [['enemy_1037_lunsbr', 26], ['enemy_1037_lunsbr', 34], ['enemy_1037_lunsbr', 43],
      ['enemy_1037_lunsbr', 51], ['enemy_1038_lunmag', 62]] },
  { id: '7-3', checkpoints: [[24.8, 3], [29.3, 2], [33.3, 1], [38, 0]],
    expectedLeaks: [['enemy_1043_zomsbr', 25], ['enemy_1043_zomsbr', 31], ['enemy_1043_zomsbr', 35]] },
  { id: '7-4', checkpoints: [[16.2, 3], [20.1, 2], [23.3, 1], [28, 0]],
    expectedLeaks: [['enemy_1077_sotihd', 17], ['enemy_1077_sotihd', 20], ['enemy_1077_sotihd', 25]] },
  { id: '7-6', checkpoints: [[9.5, 3], [12.5, 2], [16.5, 1], [20.5, 1], [23, 0]],
    expectedLeaks: [['enemy_1077_sotihd', 10], ['enemy_1077_sotihd', 15], ['enemy_1077_sotihd', 21]] },
  { id: '7-9', checkpoints: [[15.5, 2], [19.5, 1], [26.5, 1], [30, 0]],
    expectedLeaks: [['enemy_1077_sotihd', 13], ['enemy_1077_sotihd', 18], ['enemy_1077_sotihd', 27]] },
  { id: '7-11', checkpoints: [[25.8, 3], [32.7, 2], [37.5, 1], [43, 0]],
    expectedLeaks: [['enemy_1077_sotihd', 28], ['enemy_1077_sotihd', 32], ['enemy_1077_sotihd', 41]] },
  { id: '7-12', checkpoints: [[15.5, 3], [21.5, 2], [26.5, 1], [37.05, 1], [39.5, 0]],
    expectedLeaks: [['enemy_1078_sotisc', 19], ['enemy_1078_sotisc', 25], ['enemy_1078_sotisc', 37]] },
  { id: '7-13', checkpoints: [[21.5, 3], [21.8, 2], [30.2, 2], [30.6, 1], [38.15, 1], [38.7, 0]],
    expectedLeaks: [['enemy_1078_sotisc', 21], ['enemy_1078_sotisc', 30], ['enemy_1078_sotisc', 38]] },
  { id: '7-14', checkpoints: [[33.2, 1], [34.8, 1], [36.5, 1], [37.7, 0]],
    expectedLeaks: [['enemy_1077_sotihd', 21], ['enemy_1077_sotihd', 28], ['enemy_1077_sotihd', 36]] },
  { id: '7-15', checkpoints: [[27.9, 3], [30.9, 2], [35.9, 1], [42, 0]],
    expectedLeaks: [['enemy_1077_sotihd', 30], ['enemy_1077_sotihd', 34], ['enemy_1077_sotihd', 41]] },
  { id: '7-16', checkpoints: [[25.3, 3], [27.43, 2], [27.9, 1], [43.84, 1], [44.35, 0]],
    expectedLeaks: [['enemy_1077_sotihd', 25], ['enemy_1077_sotihd', 27], ['enemy_1078_sotisc', 44]] },
  { id: '7-17', checkpoints: [[31.8, 3], [35.4, 2], [40.3, 2], [45.5, 1], [56.4, 1], [57.9, 0]],
    expectedLeaks: [['enemy_1078_sotisc', 33], ['enemy_1078_sotisc', 42], ['enemy_1078_sotisc', 57]] },
  { id: '7-18', checkpoints: [[36.9, 1], [43.2, 1], [46.5, 0]],
    expectedLeaks: [['enemy_1078_sotisc', 28], ['enemy_1078_sotisc', 36], ['enemy_1078_sotisc', 45]] },
  { id: 'r8-1', checkpoints: [[11.9, 5], [30.3, 3], [45.15, 2], [50.7, 0]],
    expectedLeaks: [22, 23, 39, 47, 50].map(second => ['enemy_1107_uoffcr', second]) },
]) {
  test(`${id} opening enemies reach the exit in the observed in-game windows`, async () => {
    const level = await createStageLibraryLoader(async url => new Response(await readFile(new URL(url.slice(1), root))))
      .load(manifest.stages.find(entry => entry.id === id));
    const data = { ...mvp, stage: level, enemies: { ...mvp.enemies, ...level.enemies } };
    const battle = new StandardBattle(data, { operators: [defaultBuild(mvp.operators.char_123_fang)] });
    const leaks = [];
    battle.on('enemyLeak', ({ enemy }) => leaks.push([enemy.defId, Math.floor(battle.time)]));

    for (const [time, expectedLife] of checkpoints) {
      while (battle.time < time && !battle.finished) battle.step();
      assert.equal(battle.life, expectedLife, `At ${time}s`);
    }

    if (timeLimit != null) assert.equal(battle.timeLimit, timeLimit);
    assert.deepEqual(leaks, expectedLeaks);
    assert.deepEqual(battle.errors, []);
  });
}

test('a blocking story needs an explicit completed-story receipt', () => {
  const level = structuredClone(original);
  level.waves[0].fragments[0].actions.unshift({actionType: 'STORY', key: 'reviewed/story', count: 1, preDelay: 0, blockFragment: true});
  assert.throws(() => withStageActionClock(level, legacy, options), /conditional/);
  const accepted = withStageActionClock(level, legacy, {...options, completedStories: ['reviewed/story']});
  assert.equal(accepted.waves[0].fragments[0].executionClock.durationFrames,
    stage.waveProgram.waves[0].fragments[0].executionClock.durationFrames + 1,
    'the completed story still consumes one action frame');
  level.waves[0].fragments[0].actions[0].preDelay = 1;
  assert.throws(() => withStageActionClock(level, legacy, {...options, completedStories: ['reviewed/story']}), /conditional/);
});

test('0-1 queue frames include generated previews, information entries and fragment handoffs', () => {
  const program = withStageActionClock(original, legacy, options);
  let origin = 0;
  const frames = program.waves[0].fragments.flatMap(fragment => {
    const arrivals = fragment.executionClock.spawnFrames.flat().map(frame => origin + frame);
    origin += fragment.executionClock.durationFrames;
    return arrivals;
  });
  // Fixed 30-Hz client execution predictions, checked independently in game.
  // The old flattened program produced 1911 for the soldier (63.7 s).
  assert.deepEqual(frames, [155, 489, 550, 884, 906, 1036, 1370, 1392, 1582, 1604, 1939]);
  assert.deepEqual(program, stage.waveProgram, 'published 0-1 uses the reproducible source clock');
  assert.equal(legacy.waves[0].fragments[0].executionClock, undefined, 'input remains untouched');
});

test('the real battle consumes each compiled spawn frame without reapplying fragment preDelay', () => {
  const data = { ...structuredClone(mvp), stage: structuredClone(stage), enemies: { ...mvp.enemies, ...stage.enemies } };
  const battle = new StandardBattle(data, { operators: [defaultBuild(mvp.operators.char_123_fang)] });
  const frames = [];
  battle.on('enemySpawn', ({ enemy }) => {
    frames.push(Math.round(battle.time * 30));
    enemy.base.moveSpeed = 0; enemy.markDirty();
  });
  while (battle.time < 65 && !battle.finished) battle.step();
  assert.deepEqual(frames, [155, 489, 550, 884, 906, 1036, 1370, 1392, 1582, 1604, 1939]);
  assert.deepEqual(battle.errors, []);
});

test('client clock refuses unsupported controls, unknown birth delays and unstable-sort sized queues', () => {
  assert.throws(() => withStageActionClock(original, legacy), /Unreviewed enemy birth delay/);
  assert.throws(() => withStageActionClock(original, { ...legacy, branches: {} }, options), /reviewed unconditional/);
  const conditional = structuredClone(original);
  conditional.waves[0].fragments[1].actions[1].randomSpawnGroupKey = 'unreviewed';
  assert.throws(() => withStageActionClock(conditional, legacy, options), /conditional/);
  const large = structuredClone(original);
  large.waves[0].fragments[0].actions = Array.from({ length: 17 }, () => original.waves[0].fragments[0].actions[0]);
  assert.throws(() => withStageActionClock(large, legacy, options), /queue shape/);
});

test('runtime rejects malformed execution clock entries instead of silently using flattened offsets', () => {
  const corrupt = structuredClone(stage);
  corrupt.waveProgram.waves[0].fragments[1].executionClock.spawnFrames[0][0] = -1;
  const data = { ...structuredClone(mvp), stage: corrupt, enemies: { ...mvp.enemies, ...stage.enemies } };
  assert.throws(() => new StandardBattle(data, { operators: [defaultBuild(mvp.operators.char_123_fang)] }), /spawn execution frames/);
});

test('runtime rejects simultaneous, unordered and out-of-fragment client spawn frames', () => {
  const rejects = mutate => {
    const corrupt = structuredClone(stage);
    const fragment = corrupt.waveProgram.waves[0].fragments[3];
    mutate(fragment.executionClock);
    const data = { ...structuredClone(mvp), stage: corrupt, enemies: { ...mvp.enemies, ...stage.enemies } };
    assert.throws(() => new StandardBattle(data, { operators: [defaultBuild(mvp.operators.char_123_fang)] }), /spawn execution frames/);
  };
  rejects(clock => { clock.spawnFrames[1][0] = clock.spawnFrames[0][0]; });
  rejects(clock => { clock.spawnFrames[0].reverse(); });
  rejects(clock => { clock.spawnFrames[0][0] = clock.durationFrames; });
});

test('0-2 compiles independent wave queues and reads the original movement multiplier', async () => {
  const second = await createStageLibraryLoader(async url => new Response(await readFile(new URL(url.slice(1), root))))
    .load(manifest.stages.find(entry => entry.id === '0-2'));
  const program = withStageActionClock(original02, second.waveProgram, reviews.sources[original02.sourceBlob]);
  assert.deepEqual(program, second.waveProgram);
  assert.deepEqual(program.waves[0].fragments[1].executionClock.spawnFrames, [[152], [363, 394], [575, 636]]);
  assert.deepEqual(program.waves[1].fragments[0].executionClock.spawnFrames, [[122], [485], [486]]);
  assert.equal(program.movement.multiplier, original02.options.moveMultiplier);
  const data = { ...structuredClone(mvp), stage: second, enemies: { ...mvp.enemies, ...second.enemies } };
  const battle = new StandardBattle(data, { operators: [defaultBuild(mvp.operators.char_123_fang)] });
  while (battle.time < 10) battle.step();
  const enemy = battle.enemies[0];
  assert.equal(battle.flags.moveScale, 0.5);
  assert.deepEqual(enemy.route.legs.filter(l => l.t === 'move').map(l => [l.c, l.r]), [[6, 2], [3, 3], [0, 2], [0, 2]]);
  const bad = structuredClone(original02); bad.options.moveMultiplier = NaN;
  assert.throws(() => withStageActionClock(bad, second.waveProgram, reviews.sources[original02.sourceBlob]), /source movement/);
});

test('0-5 large client queues require the reviewed sort and reproduce the published clock', async () => {
  const fifth = await createStageLibraryLoader(async url => new Response(await readFile(new URL(url.slice(1), root))))
    .load(manifest.stages.find(entry => entry.id === '0-5'));
  const review = reviews.sources[original05.sourceBlob];
  assert.throws(() => withStageActionClock(original05, fifth.waveProgram, { ...review, queueOrder: 'stable-small' }), /queue shape/);
  assert.deepEqual(withStageActionClock(original05, fifth.waveProgram, review), fifth.waveProgram);
  const data = { ...structuredClone(mvp), stage: fifth, enemies: { ...mvp.enemies, ...fifth.enemies } };
  const battle = new StandardBattle(data, { operators: [defaultBuild(mvp.operators.char_123_fang)] });
  const arrivals = [];
  battle.on('enemySpawn', ({ enemy }) => {
    arrivals.push(battle.time); enemy.base.moveSpeed = 0; enemy.markDirty();
  });
  while (battle.time < 97 && !battle.finished) battle.step();
  assert.equal(arrivals.length, 24);
  assert.equal(Math.round(arrivals[0] * 30), 92);
  assert.equal(Math.round(arrivals[11] * 30), 1883, 'drone checkpoint independently observed near 62.8s');
  assert.deepEqual(battle.errors, []);
});
