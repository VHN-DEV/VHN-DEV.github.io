# Chapter 8 Friendly Originium Devices (`r8-5`, `r8-6`)

Implemented and verified from the pinned CN asset bundles (`pkgrps/btl_pfb_tokens_0.ab`, `battle/prefabs/[uc]skills.ab`), `buff_template_data.json`, and `Kengxxiao/ArknightsGameData` tables (`character_table`, `skill_table`, `range_table`):

1. **FrostNova's Originium Ice Crystal** (`trap_022_frosts_friend`, `霜星的源石冰晶`)
   - Native prefab (`trap_022_frosts_friend.prefab`): `_sideType: 1` (ally), `_category: 2`, `_rewriteTileOptions: 1`, `Default._tileOptions` (`buildableType: 0`, `passableMask: 2` → `build: 'NONE', pass: 'FLY'`).
   - Native skill (`sktok_frosts_friend.prefab`): `AUTO`, `INCREASE_WITH_TIME`, `spCost: 15`, `initSp: 0`, `increment: 1`, `rangeId: 'x-1'`, `blackboard: [{ key: 'cold', value: 10 }]`.
   - Selector: `_targetSide: 2` (enemy-side characters), `_targetMotion: 3` (ground + air), `_targetCategory: 1`, `_postFilter: 4`, `_ignoreTargetFree: 0`, `_forceIgnoreCamouflage: 0`, `_limitTargetNum: 0`. Applies `c2e_cold` (10 s Cold, freezing via the standard status pipeline on stack), leaving allied operators and neutral `enemy_3002_ftrtal` (Talulah, the Fighter) untouched.

2. **Patriot's Originium Altar** (`trap_023_ore_friend`, `爱国者的源石祭坛`)
   - Native prefab (`trap_023_ore_friend.prefab`): `_sideType: 1` (ally), `_category: 2`, `_rewriteTileOptions: 1`, `Default._tileOptions` (`buildableType: 0`, `passableMask: 2` → `build: 'NONE', pass: 'FLY'`), `Effect` abnormal flags `[5, 7]` (`INVINCIBLE`, `HEAL_FREE`).
   - Native skill (`sktok_ore_friend.prefab`): `AUTO`, `INCREASE_WITH_TIME`, `spCost: 15`, `initSp: 0`, `increment: 1`, `rangeId: 'x-1'`, `blackboard: [{ key: 'value', value: 2000 }]`.
   - Selector: `_targetSide: 2` (enemy-side characters), `_targetMotion: 3` (ground + air), `_targetCategory: 1`, `_postFilter: 0`, `_ignoreTargetFree: 0`, `_forceIgnoreCamouflage: 0`, `_limitTargetNum: 0`. Applies `ore_s` (2,000 True damage unless `ore_immune`) and `ore_buff` (`ore_listener` mode switch), honoring invulnerability/target-free/pulse-immunity and leaving allied operators and neutral `enemy_3002_ftrtal` untouched.

## Verification

- Native review guards: `shared/arkpedia/stage-r8-friendly-devices.js` (`frostsFriendNativeReviewed`, `oreFriendNativeReviewed`).
- Unit and compiled-stage tests: `test/arkpedia-r8-friendly-devices.test.js`.
- Library rebuild & checks: `r8-5`, `r8-5_challenge_mode`, `r8-6`, `r8-6_challenge_mode` (`+4` Main Story stages).
