# Gas Controller (`trap_115_gasctrl`)

Batch 11 device review covering `Gas Controller` (`trap_115_gasctrl`, PRTS 毒雾塔控制) for Stationary Security Service LT-8 stages (`lt-1_lt_08_01`..`lt-5_lt_08_05`).

## Native evidence

`shared/arkpedia/stage-gas-controller.js` (`gasControllerNativeReviewed`) validates the pinned prefabs (`trap_115_gasctrl` in `pkgrps/btl_pfb_tokens_1.ab`, `sktok_gasctrl` in `battle/prefabs/[uc]skills.ab`), the retained buff template `legion_gas_periodic_damage` (`buff_template_data.json`), the CN device/skill records, and `statusDefinitions`:

- **Device prefab (`trap_115_gasctrl`):**
  - Ally-side (`_sideType: 1`), non-character trap (`_category: 2`), ground motion (`_motionMode: 0`), non-blocking (`_blockMode: 0`), `0` deployment slot cost (`_occupiedRemainingCharacterCnt: 0`), non-withdrawable (`_withdrawable: 0`), `_filterTag: ['Legion_gas_trap']`, `_blockRadiusSquare: 0.5`.
  - Default mode runs one general ability (`Passive`), granting `trap_gasctrl_passive` (`templateKey: 'empty'`, `lifeTimeType: 2`) with `abnormalFlags: [5]` (`INVINCIBLE`), no other flags or immunities.
  - Record (`trap_115_gasctrl`): `100` HP, `0` ATK, `0` DEF, `0` RES, `blockCnt: 0`, `tauntLevel: 0` across levels 1–30; skill `sktok_gasctrl`.
- **Skill prefab & DB (`sktok_gasctrl`):**
  - `AUTO` / `INCREASE_WITH_TIME`, `spCost: 0`, `initSp: 0`, `rangeId: null`, `_hidden: 1`, `_rangeIdUsageType: 7` (map-wide global aura).
  - Aura ability (`_selfOption: 2`, `_removeBuffWhenAbilityDetached: 1`, `_interval: 0`) with `_targetValidator._targetOptions`: `targetSide: 1` (ally), `targetMotion: 3` (ground + air), `targetCategory: 1` (characters only), `ignoreTargetFree: 0`, `ignoreAllyTargetFree: 0` (all other options `0`).
  - Attaches `legion_poison[g]` (`templateKey: 'legion_gas_periodic_damage'`, `lifeTimeType: 2`, `triggerLifeType: 2`, `waitFirstTriggerInterval: 1`, `triggerInterval: 1` overridden by blackboard `interval: 0.5`, `maxStackCnt: 1`, `blackboard: [{ key: 'boss_add', value: 0 }]`).
  - DB blackboard defaults: `interval: 0.5`, `level_add: 1`, `damage: 10`.
- **Template (`legion_gas_periodic_damage`, `ON_BUFF_TRIGGER`):**
  1. `LegionModeOnlyAssignDangerLevelToBB`: `danger_level` = live `StageDanger` level (`b.stageDanger.level`).
  2. `AssignBuffCountIntoBlackboard`: `boss_add` = `legion_gas_boss_level` stack count on `BUFF_SOURCE` (0 when absent).
  3. `BlackboardAdd`: `danger_level += boss_add`.
  4. `BlackboardAdd`: `danger_level += level_add`.
  5. `CalculateBlackboardValueViaParams`: `final_damage = Math.abs(danger_level * damage)` (`_finalAbs: true`, no ceil/floor/round).
  6. `NoSourceDamage`: `_damageType: 'PURE'` (`type: 'true'`), `_ignoreForSp: true` (`noSp: true`), `_damageWithoutModify: false`, `_isEnvDamage: true` (`isEnvironment: true`), `_attackType: 'NONE'`, `_isUndeadable: false`.

## Level instances & `lt-3_lt_08_03` review

Across `lt-1_lt_08_01`..`lt-5_lt_08_05`:
- Placed at `(0, 0)` (`tile_forbidden`), `hidden: false`, `skillIndex: 0`, `mainSkillLvl: 1`, `level: 1`, `direction: 'UP'`.
- `overrideSkillBlackboard` sets `level_add: 1`, `damage: 7`, and `interval: 0.5` — except `lt-3_lt_08_03`, which spells `"intervel": 0.5`. Because `sktok_gasctrl` in `skill_table.json` already defaults `interval` to `0.5`, both ignoring the misspelled key and applying `0.5` produce the exact same effective `interval === 0.5`. `compileGasControllerInstance` accepts `"intervel"` only when `"interval"` is absent and `value === 0.5` (and rejects any other unknown key or value).
- None of `lt-1_lt_08_01`..`lt-5_lt_08_05` contain `legion_gas_boss_level` or `legion_gas_add_damage_level`; `compileGasControllerInstance` rejects levels containing them. `lt-6_lt_08_06` stays blocked on `trap_114_smkbmb` and `enemy_6014_crzgas`, and `_ex` stages stay blocked on `hard_mode`.

## Runtime

`server/sim/content/arkpedia-stage-gas-controllers.js` (`StageGasControllers`):
- Spawns `trap_115_gasctrl` with `0` deployment slot cost, `profession: 'TRAP'`, and `trap_gasctrl_passive` (`invulnerable: true`, `noMove: true`, `noDisplace: true`, `disarm: true`).
- Syncs `legion_poison[g]` (`interval: spec.interval`, waiting first `0.5` s) onto selectable allied characters (`side === 'ally'`, `characterLikeTarget(u)`, ground + air, excluding `untargetable`, `sleep`, `isolated`/`!allySelectable`, `hidden`, and regular devices).
- On each tick, emits `Math.abs((dangerLevel + bossAdd + levelAdd) * damage)` True environment damage (`sourceless: true`, `noSp: true`, `isEnvironment: true`, `canDodge: false`) reading the live `b.stageDanger?.level ?? 0`.
