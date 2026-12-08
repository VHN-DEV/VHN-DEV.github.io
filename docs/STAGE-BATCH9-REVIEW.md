# Stage Batch 9 Review

This batch audits the three single-blocker `enemy-parameters` targets (`dm-mo-1`, `fa-7`, `isw-sp_level_obt_roguelike_ro2_level_rogue2_ev-1`) and the four sole-blocker `contingency_contract` stages (`level_crisis_v2_01-01`, `level_crisis_v2_01-03`, `level_crisis_v2_01-06`, `level_crisis_v2_03-03`), admitting only behavior 100% settled by pinned game tables, levels, and native prefabs.

## Admitted Targets (+2 stages)

1. **`isw-sp_level_obt_roguelike_ro2_level_rogue2_ev-1` (`enemy_1104_lfkght_2`, Blade Helmet Knightclub Elite):**
   - Original level `level_rogue2_ev-1.json` overrides `enemy_1104_lfkght_2` attributes (`maxHp: 24000`, `atk: 700`) and `skills[0]` (`AtkDesWeaken`: `cooldown: 40`, `initCooldown: 5`, `blackboard: [{ key: 'atk', value: -0.5 }, { key: 'duration', value: 40 }]`).
   - `BLADE_FEATURES['skill:AtkDesWeaken']` (`shared/arkpedia/enemy-blade-features.js`) already reads `cooldown`, `initCooldown`, and `bb.duration` directly into `bladeKnight` (`server/sim/content/arkpedia-enemy-stat-debuff.js`).
   - Declared bounded `stageSkillTimingOverrides` (`cooldown > 0`, `initCooldown >= 0`) and `stageSkillOverrides` (`duration > 0`) on `BLADE_FEATURES['skill:AtkDesWeaken']`.

2. **`dm-mo-1` (`enemy_1073_dscout_2.revive.stop_duration`):**
   - Original level `level_act9d0_mo01.json` injects `{ key: 'revive.stop_duration', value: 400 }` into `enemy_1073_dscout_2.overwrittenData.talentBlackboard`.
   - `enemy_1073_dscout_2` has DB talent `warn.hp_ratio: 0.999` and DB skill `Awake`, and its complete pinned native prefab (`dyn/battle/prefabs/enemies/enemy_1073_dscout_2.prefab` in `data/arkpedia-enemy-native-abilities.json`, verified by `sentinelNative`) contains only `Undead`, `Warn`, and `Awake` — no `Revive` component, no `Sleep` mode, and no `revive` or `stop_duration` key anywhere in the prefab or its buff templates (`enemy_hp_listener`, `dscout_t[buff]`, `dscout_cancel_undead`). Standby enemies (`enemy_1074_dbskar`, `enemy_1075_dmgswd`) use `revive.unmove_duration`.
   - Declared bounded `stageInjectedParameters` (`'revive.stop_duration': { type: 'number', validate: v => Number.isFinite(v) && v >= 0 }`) on `SARKAZ_ALARM_FEATURES['talent:warn']` (`shared/arkpedia/enemy-sarkaz-alarm-features.js`), matching the precedent of inert camera/level keys such as `DamageResistance.boss_room`.

## Parked Targets (5 stages)

1. **`fa-7` (`enemy_1508_faust` with `skills: [{ prefabKey: 'default_key', priority: 0, cooldown: 5, initCooldown: 5, spCost: 0, blackboard: null }]`):**
   - `level_act13d0_07.json` overrides `enemy_1508_faust` with `invincible.duration: 50` and a single skill slot `{ prefabKey: 'default_key', ... }` while `branches: null`.
   - Whether C# `OverwrittenData.skills` replaces Faust's database skills (`CriticalHit`, `SummonBallis`) with `default_key` (disabling `CriticalHit`) or ignores `default_key` (leaving `CriticalHit` at 17s/17s) is not verified by pinned C# source/tables here (`isw-df_level_obt_roguelike_ro2_level_rogue2_b-6` similarly parks rune `default_key`). Parked.

2. **Contingency Contract base levels (`level_crisis_v2_01-01`, `level_crisis_v2_01-03`, `level_crisis_v2_01-06`, `level_crisis_v2_03-03`):**
   - `contingency_contract` is closed except for `CONTRACT_BASE_LEVELS` (`level_crisis_v2_05-01` only, asserted in `test/arkpedia-stage-ink-archive.test.js`), and `planStage` requires every `CONTRACT_BASE_LEVELS` entry to have compiled contract data in `data/arkpedia-ccb-contracts.json` (`tools/arkpedia/ccb-contracts.mjs` extracts only `level_crisis_v2_05-01` from `arkpedia-data` branch `feat/ccb-helper-season5`).
   - `cc-stages.json` lacks `name` for `01-03`, `01-06`, and `03-03`; `01-06` is absent from `archive.json`; `01-03` and `03-03` span multiple CC seasons with unreviewed contracts; and `01-01` enables hidden group `noduskls` in its own level runes (which `compileStageContracts` explicitly rejects via `empty(base.hiddenGroups)`) alongside >5 unreviewed contract hidden groups. All four stay parked.
