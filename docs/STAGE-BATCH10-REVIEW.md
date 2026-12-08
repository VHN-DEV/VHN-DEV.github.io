# Stage Batch 10 Review

This batch admits the eight quick-win targets whose behavior is 100% settled by pinned game tables, original level blobs, and native enemy prefabs.

## Admitted Targets (+8 stages)

1. **Reedless `climb_tower` maps with Reeds `map_tile_blackb_assign` rune (`lt-2_lt_10_02`, `lt-4_lt_13_04`, `lt-4_lt_14_04`, +3 stages):**
   - Pinned original level blobs (`level_lt10_02.json`, `level_lt13_04.json`, `level_lt14_04.json`) contain zero `tile_reed*` tiles, zero reed-creating/igniting devices or enemies, and empty `reedIgnitions`. Their `map_tile_blackb_assign` rune (`tile_reed|tile_reedf|tile_reedw`) configures tile blackboards for terrain absent from the map (no-op).
   - Updated `compileStageReeds` and `prepareStageReeds` (`tools/arkpedia/stage-reeds.mjs`) to validate `reedTileParameters` and verify `level.mapData.tiles` contains no `tile_reed*` tiles, returning `null` when `reedIgnitions` is empty while keeping `reedIgnitions` on reedless terrain strictly rejected.

2. **`cv-ex-6_challenge_mode` (`enemy_1352_eslime_2.Boom.add_count` +3, +1 stage):**
   - `level_act28side_ex06.json` (`FOUR_STAR`) adds `+3` to `enemy_1352_eslime_2`'s `Boom.add_count` (1 → 4).
   - `RADIOACTIVE_FEATURES['talent:Boom']` (`shared/arkpedia/enemy-radioactive-features.js`) now reads `r.talents.bb['Boom.add_count']` into `deathEnergyPulse`'s `blackboard.add_count` (consumed by `enemy_esabr_add_energy`'s `energyAdd` opcode) and declares bounded `stageAdditions` (`Number.isSafeInteger(v) && v >= 1 && v <= 1024`), wired through `ENEMY_FEATURES['talent:Boom']` (`shared/arkpedia/enemy-features.js`).

3. **`ic-ex-7_challenge_mode` (`enemy_1264_durgrd_2.Rage.duration` ×1.5, +1 stage) & `ic-s-1_challenge_mode` (`enemy_1258_durman_2.Evade.duration` ×3, +1 stage):**
   - Both stages' `enemy_exclude` (`enemy_1265_durcar`) and `ic-s-1_challenge_mode`'s `level_hidden_group_enable` (`fstar`) already compile cleanly.
   - `ENEMY_FEATURES['talent:Rage']` (`shared/arkpedia/enemy-features.js`) now declares bounded `stageMultipliers` for `'Rage.duration'` (`v > 0 && v <= 3600`), extending `enemy_1264_durgrd_2`'s `oneShotHpBuff` duration from 30 s to 45 s.
   - `ENEMY_FEATURES['talent:Evade']` (`shared/arkpedia/enemy-features.js`) now declares bounded `stageMultipliers` for `'Evade.duration'` (`v > 0 && v <= 3600`), extending `enemy_1258_durman_2`'s initial timed `ab:evade` duration from 30 s to 90 s.

4. **`vi-7` & `vi-7_challenge_mode` (`enemy_1512_mcmstr.cuttree` override, +2 stages):**
   - Pinned `level_act8mini_07.json` overrides `enemy_1512_mcmstr`'s `skills` sparsely with `[{ prefabKey: 'cuttree', priority: 0, cooldown: 25, initCooldown: 25, spCost: 0, blackboard: [{ key: 'max_cnt', value: 1 }] }]` while retaining database `bomb[reborning]`.
   - `BIG_UGLY_THING_FEATURES['talent:bird_run']` (`shared/arkpedia/enemy-big-ugly-thing-features.js`) now declares `stageSparseSkills`, `stageSkillSetOverride` (`cuttree` on level 0), `stageSkillTimingOverrides` (`cuttree.cooldown > 0`, `cuttree.initCooldown >= 0`), and `stageSkillOverrides` (`cuttree.max_cnt === 1`), and `bigUglyThingParams` / `bigUglyThing.validate` (`server/sim/content/arkpedia-enemy-big-ugly-thing.js`) pass and validate `p.cut.maxCount === 1` alongside `cooldown` and `initial`.
