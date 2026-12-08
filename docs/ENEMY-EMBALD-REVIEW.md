# Emperor's Blade (`enemy_1115_embald`) — R8-11 Native Review

## Source & Scope
- Enemy record: `enemy_1115_embald` (`'Emperor\'s Blade'`, level `0`, `rank: BOSS`, `lpr: 0`, `atk: 0`, `bat: 0`, `rangeRadius: 0`) from `data/arkpedia-enemy-records.json`.
- Prefab closure: `dyn/battle/prefabs/enemies/enemy_1115_embald.prefab` (`battle/enm_pfb_6.ab`, 14 reachable components) and `empty` buff template in `data/arkpedia-enemy-native-abilities.json`.
- Animation clocks: `refs/arts/enm_art_6.ab` (`enemy_1115_embald_SkeletonData`, `skeletonDataPathId: 6027090197837288914`, 61,302 bytes), retained in `data/arkpedia-embald-animations.json` (`Skill: 2.0999999046325684` s, `OnAttack: 0.5333333611488342` s).

## Verified Native Behaviour
- **No ordinary attack**: `Modes/Default` has `_combat: null`, `atk: 0`, `bat: 0`, and no `Attack` clip (`e.profile.noAttack = true`).
- **CommonAbility (`BlockFree` / `embald_c_blockfree`)**: permanent (`lifeTimeType: 2`, `isSilenceable: 0`), `abnormalFlags: [3, 8]` (`BLOCK_FREE` -> `unblockable: true`; `UNBALANCE_IMMUNE` -> `noDisplace: true`), and `abnormalComboImmunes: [0]` (`SLEEPING` -> `'sleep'` immune).
- **Talent (`Invincible` / `embald_t_invi`)**: permanent (`lifeTimeType: 2`) and silenceable (`isSilenceable: 1`), `abnormalFlags: [5]` (`INVINCIBLE` -> `untargetable: true` + `invulnerable: true`).
- **Exit accounting**: `stats.lpr === 0` (and R8-11 wave spawns carry `isUnharmfulAndAlwaysCountAsKilled: true`), so leaving the field costs `0` LP.
- **Skill (`BringDown`)**: `initCooldown: 7` s, `cooldown: 10000` s, `_ignoreSilence: 0`, `_affectedBySlowDown: 1`. Map-wide selector (`_targetSide: 2`, `_targetMotion: 1`, `_targetCategory: 1`, `_postFilter: 4` nearest, `_excludeAbnormalFlag: 46`, `_abnormalCombo: 1`, `_buffKey: "mark_neutral_ftrtal[effect]"`). Stands for the `Skill` clip (`~2.1` s) and at `OnAttack` (`~0.5333` s) applies permanent `embald_s_toTLL_debuff` (`lifeTimeType: 2`, `maxStackCnt: 1`, `FINAL_SCALER` DEF/RES `1 + (-0.5) = 0.5x`), compounding multiplicatively with Talulah, the Fighter's below-50%-HP `halfhp` buffs (`defPct: 0.5`, `resPct: 0.5` -> `0.75x` base).
- **Prerequisite mark fix**: `enemy_3002_ftrtal` (`NeutralTag`) carries both `mark_neutral[effect]` and `mark_neutral_ftrtal[effect]`; `server/sim/content/arkpedia-enemy-talulah-fighter.js` now attaches both at spawn.

## Artwork Status
- `refs/arts/enm_art_6.ab` contains a distinct `enemy_1115_embald_SkeletonData` (`61,302` bytes, vs `enemy_1520_empgrd`'s `242,088`-byte skeleton) plus `_Atlas` and `_Material`.
- `enemy_1115_embald` is not yet listed in `data/arkpedia-enemy-artwork.json` or `arkpedia-sd-assets/manifest.json` (matching `enemy_3002_ftrtal`), and `arkpedia-sd-assets` was not modified in this task.

## Stage Availability & Active Originium
- `enemy_1115_embald` is admitted in `data/arkpedia-enemy-support.json` (`reasons: []`) and `data/arkpedia-enemy-runtime-plans.json`, and `r8-11` / `r8-11_challenge_mode` are published as `available` in `data/arkpedia-library.json`.
- At `(4, 5)` in `r8-11`, `tile_infection` carries `{ atk: 0.5, attack_speed: 50, cd_max: 12, cd_min: 8, damage: 70, duration: 300 }`. Retained native evidence in `data/arkpedia-device-native-source.json` (`battle/prefabs/[uc]tiles.ab` `tile_infection.prefab`, `m_Script: 8764313853837755128`, one `periodic_damage` buff with `attributeModifiers` `1` `atk` & `7` `attack_speed`) confirms neither `tile_infection` nor `periodic_damage` references `cd_min` or `cd_max`, so `shared/arkpedia/stage-terrain.js` admits that exact 6-key set under the native verification check.

