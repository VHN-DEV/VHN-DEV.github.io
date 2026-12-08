# Rubble and Burdenbeast Traveler

Batch 7 device review covering `Rubble` (`trap_027_stone`) and `Burdenbeast Traveler` (`trap_764_skzshp`).

## 1. Rubble (`trap_027_stone`)

Publishes the 4 sole-blocker stages (`kr-1`, `kr-1_challenge_mode`, `isw-du_level_obt_roguelike_ro2_level_rogue2_t-2`, `lt-7_lt_01_07`) alongside other stages whose remaining blockers are satisfied.

### Native evidence

`shared/arkpedia/stage-scenery.js` (`sceneryNativeReviewed('trap_027_stone')`) checks the pinned prefab `trap_027_stone` (`pkgrps/btl_pfb_tokens_0.ab`), the CN device record (`trap_027_stone`), and the CN skill record (`sktok_stone`, `prefabId: null`):
- **Root:** ally-side (`_sideType: 1`), obstacle category (`_category: 4`), withdrawable (`_withdrawable: 1`, `_withdrawCostRecoverRatio: 0.5`), `_rewriteTileOptions: 1`, `_occupiedRemainingCharacterCnt: 0`, `_blockRadiusSquare: Math.fround(0.2)`, melee build condition (`buildableType: 1`), `_ignoreBlockAnyRoutes: 0`.
- **Default mode:** `_tileOptions: { passableMask: 0, buildableType: 0, overrideObstacleLikeMoveCost: 1 }`; one general ability (`Passive`) carrying `stun_immune` (`templateKey: 'empty'`, `lifeTimeType: 2`, `abnormalImmunes: [0]` = `STUNNED`).
- **Common abilities:** `stone_c[log_killed]` (`log_killed`) and `stone_c[log_born]` (`log_born`) with no attribute modifiers or flags.
- **Record & skill:** `8000` HP / `0` ATK / `0` DEF / `0` RES, `blockCnt: 3`, `cost: 5`, `respawnTime: 5`, `tauntLevel: 0` (levels 1 and 30 identical); passive skill `sktok_stone` has no prefab and empty blackboard.
- **Level instances:** visible predefined instances with `skillIndex` in `[0, -1]`, `mainSkillLvl: 1`, `level: 1..30`, no `overrideSkillBlackboard`. No supply-card (`tokenCards`) instances exist in the pinned levels. Stage rules such as `char_attribute_mul` (e.g. `0.5x` HP in `kr-1` -> `4000` HP; `2x` HP in `rogue2_t-2` -> `16000` HP) apply via `stageDeviceAttributes`.

### Runtime

`server/sim/content/arkpedia-stage-scenery.js` spawns `Rubble` via `spawnStageObstacle`, configuring the obstacle tile (`crate`, cost-1000 routing, block 3, `blockRadiusSquare` 0.2), `unit.def.immune = new Set(['stun'])`, and retreat refund (`Math.floor(5 * 0.5) = 2` DP).

---

## 2. Burdenbeast Traveler (`trap_764_skzshp`)

Publishes the 12 sole-blocker IS4 stages (`isw-no_level_obt_roguelike_ro4_level_rogue4_1-2`, `1-4`, `5-2`, `5-5`, `1-1_r1`, `1-2_r1`, `1-4_r1`, `5-2_r1`, `5-5_r1`, `isw-sp_level_obt_roguelike_ro4_level_rogue4_t-3`, `t-8`, `t-3_r1`).

### Native evidence

`shared/arkpedia/stage-burdenbeast.js` (`burdenbeastNativeReviewed`) checks the pinned prefab `trap_764_skzshp` (`pkgrps/btl_pfb_tokens_3.ab`), the retained template `skzshp_t[cost_recover]` (`buff_template_data.json`), and the CN device/range tables:
- **Root:** `Character` component (`_motionMode: 0`, `_blockMode: 0`, `_occupiedRemainingCharacterCnt: 0`, `_buildCondition.buildableType: 1`, `needSpecifyDirection: 1`, `_withdrawCostRecoverRatio: 0.5`).
- **Default mode:** normal physical melee attack (`_attackType: 1`, `_damageType: 1`, `_atkScale: 1`, `_cooldown: 0`, no `_activeBuffs`, paced by `baseAttackTime: 2`), `Trigger` (`_minTargetNum: 1`, range `0-1`), enemy-side ground-only 1-target selector (`_targetSide: 2`, `_targetMotion: 1`, `_targetCategory: 1`, `_postFilter: 4`, `_ignoreTargetFree: 0`, `_maxNum: 1`, `_limitTargetNum: 1`).
- **Common abilities:** `skzshp_passive` (`HEAL_FREE`, flag 7, for life) and `skzshp_a` (`log_killed`, no combat effect). No status immunities (`abnormalImmunes: []`).
- **Talent `1`:** `skzshp_t[cost_recover]` (`lifeTimeType: 2`, `triggerLifeType: 2`, `triggerCnt: 0`, `triggerInterval: -1`, `waitFirstTriggerInterval: 1`, `isSilenceable: 0`, `isStunnable: 0`, `isFreezable: 0`, `isLevitatable: 0`, `isGroundBoundable: 0`), referencing template `skzshp_t[cost_recover]` (`ON_BUFF_TRIGGER` -> `ModifyCost` with `_blackboardKey: "cost"`).
- **Record:** `10000` HP, `500` ATK, `500` DEF, `0` RES, `blockCnt: 2`, `baseAttackTime: 2`, `attackSpeed: 100`, `tauntLevel: 0`, `skills: []`, talent blackboard `interval: 5`, `cost: 2` (levels 1 and 30 identical).
- **Level instances:** across IS4 levels, `trap_764_skzshp` appears with `hidden: true`, `skillIndex: -1`, `mainSkillLvl: 1`, `level: 1`, no overrides, and `ACTIVATE_PREDEFINED` wave actions gated behind `hiddenGroup: "cargo"` (off by default in standard IS4 runs; when active/unhidden, `StageBurdenbeasts` supports both initial placement and `ACTIVATE_PREDEFINED` alias activation).

### Runtime

`server/sim/content/arkpedia-stage-burdenbeasts.js`:
- Spawns ally device (`characterLikeDevice: true`, `canHitFly: false`, `groundOnly: true`, `maxTargets: 1`, `noHeal: true`, `blockRadiusSquare: 0.5`, `tauntLevel: 0`), runs `updateAlly` on tick, and handles `ACTIVATE_PREDEFINED` via `activate(alias)`.
- Attaches `skzshp_passive` (`healFree: true, noHeal: true`) and `skzshp_t[cost_recover]` (`interval: 5`, `persist: true`), calling `battle.addDp('arkpedia', 2)` every 5 s while `unit.alive && unit.deployed` (first grant at 5.0 s, clamped to `dpMax`, unaffected by Stun/Freeze/Silence/Sleep).

## Checked & Not Checked

- **Checked:** `test/arkpedia-rubble-burdenbeast.test.js`, `test/arkpedia-stage-scenery.test.js`, `test/arkpedia-shieldguard.test.js`, `node tools/arkpedia/stage-device-source.mjs --check`, `node tools/arkpedia/device-runtime.mjs --check`, `npm run content:library:check`.
- **Not checked:** In-game client frame-by-frame animation clip timing (`Attack` wind-up OnAttack event); `hiddenGroup: "cargo"` runtime collectible activation in IS4.
