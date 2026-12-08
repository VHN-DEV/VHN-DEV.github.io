// SPDX-License-Identifier: GPL-3.0-or-later
// A stage may own its squad (1-2 is the first). The battle must use exactly
// those builds even when the caller passes different selections.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import manifest from '../data/arkpedia-library.json' with { type: 'json' };
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import stage from '../data/arkpedia-stage-1-2.json' with { type: 'json' };
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { fixedSquadBuilds, recordFor } from '../shared/arkpedia/loadout.js';
import { StandardBattle, stageAdapter } from '../server/sim/arkpedia.js';

const data = () => ({ ...structuredClone(mvp), stage, enemies: { ...mvp.enemies, ...stage.enemies } });

test('1-2 carries its eight fixed builds with the level-file fields', () => {
  assert.equal(stage.fixedSquad.length, 8);
  assert.equal(stageAdapter(stage).fixedSquad.length, 8);
  const builds = fixedSquadBuilds(data());
  assert.deepEqual(builds.map(build => build.id), stage.fixedSquad.map(entry => entry.unit_id));
  for (const [i, build] of builds.entries()) {
    assert.equal(build.elite, stage.fixedSquad[i].elite);
    assert.equal(build.level, stage.fixedSquad[i].level);
    assert.equal(build.skillRank, stage.fixedSquad[i].skill_level);
    assert.equal(build.potential, stage.fixedSquad[i].potential + 1);
  }
});
test('the battle uses the fixed squad even when the selection is empty', () => {
  const battle = new StandardBattle(data(), { operators: [] });
  battle.setViewport('fullscreen-workspace');
  assert.deepEqual(Object.keys(battle.bench), stage.fixedSquad.map(entry => entry.unit_id));
  for (let i = 0; i < 300 && !battle.finished; i++) battle.step();
  assert.deepEqual(battle.errors, []);
});

test('the final fixed-squad potential rank discounts deployment costs', () => {
  const liveCosts = new Map([
    ['char_123_fang', 8],
    ['char_122_beagle', 16],
    ['char_121_lava', 28],
  ]);
  const context = data();
  context.stage = { ...stage, fixedSquad: stage.fixedSquad
    .filter(entry => liveCosts.has(entry.unit_id))
    .map(entry => ({ ...entry, elite: 1, level: 55, potential: 5 })) };
  const builds = fixedSquadBuilds(context);
  assert.equal(builds.length, liveCosts.size);
  for (const build of builds) {
    assert.equal(build.potential, 6);
    assert.equal(recordFor(build, context).stats.cost, liveCosts.get(build.id));
  }
});

test('6-7 supplies the fixed-squad stats shown in the game', async () => {
  const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL('..' + url, import.meta.url))));
  const level = await loader.load(manifest.stages.find(entry => entry.id === '6-7'));
  const context = {
    ...mvp,
    stage: level,
    operators: { ...mvp.operators, ...level.operators },
    enemies: { ...mvp.enemies, ...level.enemies },
  };
  const battle = new StandardBattle(context, { operators: [] });
  for (const [id, expected] of [
    ['char_123_fang', [325, 330, 1325, 8]],
    ['char_367_swllow', [523, 135, 1306, 13]],
    ['char_017_huang', [691, 366, 2305, 24]],
    ['char_187_ccheal', [424, 162, 1446, 18]],
    ['char_002_amiya', [644, 113, 1684, 19]],
  ]) {
    const { atk, def, maxHp } = recordFor(battle.bench[id].build, context).stats;
    assert.deepEqual([atk, def, maxHp, battle.cost(id)], expected, id);
  }
});
