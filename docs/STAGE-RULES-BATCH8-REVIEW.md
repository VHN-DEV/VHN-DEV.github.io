# Stage Rules Batch 8 Review

This batch admits only stage-rule mechanics settled unambiguously by pinned game tables, prefabs, and runtime contracts, and parks malformed or ambiguous rules for separate resolution.

## Admitted Rules & Unlocked Stages (+11 stages)

1. **Legacy numeric `difficultyMask: 3` (`LevelData.Difficulty.ALL` = `NORMAL | FOUR_STAR`, `1 | 2`):**
   - Audited all receipts in `data/stage-rules/`: `0` receipts use `1`; `7` receipts use `3` (`tb-1`, `tb-1_challenge_mode`, `tb-9`, `vi-4`, `vi-4_challenge_mode`, `vi-7`, `vi-7_challenge_mode`), none of which have `six_star` variants.
   - `shared/arkpedia/stage-rules.js` now admits `3` alongside `'ALL'`.
   - Unlocks:
     - `tb-1` and `tb-1_challenge_mode` (`char_attribute_mul` on `trap_027_stone` Rubble, `max_hp: 2`, consumed by `StageScenery`).
     - `tb-9` (`char_skill_cd_mul` on `trap_008_farm` Command Terminal, `scale: 0.5`, consumed by `ManualStageDevices`).
     - `vi-4` (`char_attribute_add` on `trap_007_ballis` Turret, `atk: 250`, consumed by `StageTurrets`; `vi-4`'s `FOUR_STAR` rules remain inactive on normal difficulty).

2. **`env_gbuff_new: sp_recovery_reduction` (`vi-4_challenge_mode`):**
   - Pinned CN prefab `dyn/battle/prefabs/[uc]globalbuffs/sp_recovery_reduction.prefab` (`battle/prefabs/[uc]globalbuffs.ab`, retained in `data/arkpedia-environment-native-source.json` via `tools/arkpedia/extract-stage-environments.py`) configures `_options = { targetSide: 1, targetMotion: 3, targetCategory: 1, enableAdvancedOptions: 0 }` and a permanent `empty` buff with one attribute modifier: `attributeType: 14` (`SP_RECOVERY_PER_SEC`), `formulaItem: 3` (`FINAL_SCALER`), `loadFromBlackboard: 1`.
   - `shared/arkpedia/stage-environments.js`, `shared/arkpedia/stage-rules.js`, and `server/sim/content/arkpedia-stage-environments.js` validate the pinned prefab and `sp_recovery_per_sec > 0`, and apply `spRecoveryMul: environment.sp_recovery_per_sec` (`0.25` on `vi-4_challenge_mode`) to deployed allied operators and tokens (`['op', 'token']`), excluding devices.

3. **`char_skill_cd_mul` extensions (`aw-6_challenge_mode`, `cv-ex-2_challenge_mode`, `sv-2_challenge_mode`, `ta-s-2_challenge_mode`):**
   - `aw-6_challenge_mode` (`char: "trap_076_bgarms"`, `scale: 0.5`): `trap_076_bgarms` is admitted in `stage-rules.js` and `StagePowerArmor` scales `spCost` (`100 -> 50`) via `stageDeviceSkillCost`, halving the driver SP needed for activation.
   - `cv-ex-2_challenge_mode` (`professionMask: "TRAP"`, `buildableMask: "NONE"`, `scale: 1.5`): `cv-ex-2` places only 6 `trap_124_eradio` Waste Heat Vents (`profession: 'TRAP'`, `position: 'NONE'`). `stage-rules.js` admits `TRAP` + `NONE` (rejecting unreviewed `TRAP` + `ALL`), and `StageHeatVents` scales `spCost` (`50 -> 75`) via `stageDeviceSkillCost` without altering `initSp`.
   - `sv-2_challenge_mode` (`professionMask: 1023`, `buildableMask: 3`, `scale: 2`) and `ta-s-2_challenge_mode` (`professionMask: 1023`, `buildableMask: "ALL"`, `scale: 1.5`): `stage-rules.js` emits `{ attribute: 'skillCost', professionMask: 1023, buildableMask: 3, scale }` in `allyCards`. `StandardBattle._deploy` scales `unit.skill.spCostMul` before `SkillRuntime.reset()` (covering operators and operator tokens, preserving `initSp` and floored `spCost` invariants), and `stageDeviceSkillCost` scales `TRAP` stage devices (`trap_005_sensor` Detector on `sv-2_challenge_mode`: `15 -> 30`; `ta-s-2_challenge_mode` has no placed devices and only passive `trap_286_tjgsd` at `spCost: 0`).

4. **`ta-ex-4_challenge_mode` (`char_cost_mul` on `trap_286_tjgsd`, `scale: 1.5`):**
   - `stage-rules.js` admits `char: "trap_286_tjgsd"` on `char_cost_mul` with `ids: ['trap_286_tjgsd']`.
   - `stageCardMultiplier` in `shared/arkpedia/stage-card-rules.js` checks `rule.ids` against `record.id ?? record.unitId`, and `tools/arkpedia/build-stage.mjs` passes `id: t.unit_id` when computing token DP cost, raising Writing Knife DP cost from `20` to `30` without altering operator DP costs.

5. **`vi-5_challenge_mode` (`enemy_skill_init_cd_mul` + `enemy_skill_cd_mul` + `enemy_skill_blackb_mul` on `enemy_1508_faust` `CriticalHit`):**
   - `stage-rules.js` adds `enemy_skill_init_cd_mul` (`enemySkillInitPeriodScoped`).
   - `shared/arkpedia/stage-enemy-talents.js` admits `enemy_1508_faust.CriticalHit` (base `cooldown: 17`, `initCooldown: 17`) in `SKILL_PERIOD_TARGETS` and `SKILL_INIT_PERIOD_TARGETS`, applied in `tools/arkpedia/build-stage.mjs`.
   - `shared/arkpedia/enemy-rusthammer-features.js` declares `stageSkillMultipliers.CriticalHit.atk_scale` (`> 0`), scaling `atk_scale` from `2` to `2.4` and `cooldown`/`initCooldown` from `17` to `12.75`.

## Parked / Rejected Rules

- **`dv-s-1` (`enemy_attribute_mul` with `professionMask: 895`):** `895` (`1023 & ~128`, i.e. `~TOKEN`) is unique among all `enemy_attribute_mul` runes in `data/stage-rules/`. Parked until C# `RuneManager` confirms whether `enemy_attribute_mul` ignores `professionMask`.
- **`dh-ex-3_challenge_mode` (`global_forbid_location` with `professionMask: "TRAP"`, `char_skill_cd_mul` with `character: "trap_041_fcanon"`):** Uses misspelled `character` key on `char_skill_cd_mul` for the unimplemented device Kite (`trap_041_fcanon`, which also blocks `dh-ex-3`), plus `TRAP`-scoped `global_forbid_location`. Parked.
- **`dh-ex-7_challenge_mode` (`global_forbid_location` trailing `))`):** Official JSON contains malformed coordinate list `"(5,9)|(5,10)|(6,11)|(1,11)|(2,9)|(2,10))"`. Parked until C# parser handling of the trailing `)` is verified.
- **`se-1` / `se-1_challenge_mode` (`map_tile_blackb_add` with `dynamic: 1` and trailing `|`):** Uses unreviewed `dynamic: 1` (not `mode: 1`) and malformed `"(2,6)|(3,7)|(3,6)|(2,4)|(4,2)|"`. Parked.
- **`tb-8_challenge_mode` (`enemy_skill_blackb_mul` on `enemy_1088_ltsmer` with `sp: 1.5`):** Omits both a `skill` selector and `SkillName.` prefix. Parked until C# unqualified blackboard lookup is verified.
- **`vi-7` / `vi-7_challenge_mode`:** `difficultyMask: 3` unblocks `char_attribute_add` on `trap_007_ballis`, while both stages remain blocked on `enemy_1512_mcmstr` (`Unsupported original enemy skill/SP override`).
