// SPDX-License-Identifier: GPL-3.0-or-later
// Every file-backed stage under data/ must be loadable, use only supported
// enemies, and fight on the shared battle. Files that are not in the public
// catalogue yet stay test-only, but they cannot rot: adding one here is enough
// to exercise it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { applyStage } from '../shared/arkpedia/stages.js';
import { StandardBattle, stageAdapter } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { assertRegularEnemies } from '../shared/arkpedia/enemies.js';
import { excludedStageOperators, stageSquadLimit } from '../shared/arkpedia/stage-roster.js';
import { isStageFile } from './arkpedia/stage-index.mjs';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };

const dataDir = new URL('../data/', import.meta.url);
// Review receipts and stage art manifests share the stage prefix but are not battle bundles.
export const fileBackedStages = (await readdir(dataDir)).filter(isStageFile).sort();

export const STAGE_FILE_GROUPS = 4;
export function stageFileCases(group) {
  if (!Number.isInteger(group) || group < 0 || group >= STAGE_FILE_GROUPS) throw new RangeError('Unknown stage file group');
  return fileBackedStages.filter((_, at) => at % STAGE_FILE_GROUPS === group);
}

export function registerStageFiles(group) {
  const files = stageFileCases(group);
  test(`file-backed stage group ${group} is supported, catalogue-loadable and fightable`, { timeout: 600_000 }, async () => {
    assert.ok(files.length, 'at least one file-backed stage');
    for (const file of files) {
      const stage = JSON.parse(await readFile(new URL(file, dataDir), 'utf8'));
      const id = file.replace(/^arkpedia-stage-/, '').replace(/\.json$/, '');
      assert.ok(stage.code, `${file} code`);
      assert.ok(stage.enemies && Object.keys(stage.enemies).length, `${id} carries enemy records`);
      assert.doesNotThrow(() => assertRegularEnemies({ stage, enemies: stage.enemies }), `${id} enemy admission`);
      for (const [enemyId, record] of Object.entries(stage.enemies)) {
        assert.equal(record.key, enemyId, `${id} record key`);
      }
      const adapter = stageAdapter(stage);
      assert.ok(adapter.spawns.length, `${id} has spawns`);
      for (const spawn of adapter.spawns) assert.ok(stage.enemies[spawn.enemyKey], `${id} ships ${spawn.enemyKey}`);
      // The source level file owns each enemy's database level and attribute overrides.
      for (const config of stage.geometry.enemyConfigurations ?? []) {
        const record = stage.enemies[config.enemy_id];
        if (!record) continue;
        // Local definitions use the full verified original, not the viewer's
        // partial override projection. Their runtime shape was checked above.
        if (Object.hasOwn(stage.enemyAliases ?? {}, config.enemy_id)) continue;
        if (typeof config.database_level === 'number') assert.equal(record.level, config.database_level, `${id} ${config.enemy_id} level`);
        for (const [key, field] of Object.entries({ def: 'def', atk: 'atk', hp: 'maxHp', res: 'res' }))
          if (typeof config.overrides?.[key] === 'number') {
            const expected = config.overrides[key] * (stage.rules?.enemies?.[field] ?? 1)
              * (stage.rules?.enemyScoped?.[config.enemy_id]?.[field] ?? 1) + (stage.rules?.enemyAdd?.[field] ?? 0)
              + (stage.rules?.enemyScopedAdd?.[config.enemy_id]?.[field] ?? 0);
            assert.equal(record.stats[field], expected, `${id} ${config.enemy_id} ${key}`);
          }
      }

      const data = structuredClone(mvp);
      const index = { schemaVersion: 1, defaultStage: id, stages: [{ id, code: stage.code, name: stage.name, data: file }] };
      const { entry } = await applyStage(data, index, null, async () => ({ ok: true, json: async () => stage }));
      assert.equal(entry.id, id); assert.equal(data.stage.code, stage.code);
      for (const enemyId of Object.keys(stage.enemies)) assert.ok(data.enemies[enemyId], `${id} merged ${enemyId}`);

      const excluded = excludedStageOperators(stage, data.operators);
      const battle = new StandardBattle(data, { operators: Object.values(data.operators).filter(op => !excluded.has(op.id)).slice(0, Math.min(12, stageSquadLimit(stage))).map(defaultBuild) });
      battle.setViewport('fullscreen-workspace');
      for (let i = 0; i < Math.round(10 / battle.dt) && !battle.finished; i++) battle.step();
      assert.deepEqual(battle.errors, [], `${id} battle errors`);
    }
  });
}
