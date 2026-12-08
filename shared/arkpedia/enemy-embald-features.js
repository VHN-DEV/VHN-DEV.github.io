// SPDX-License-Identifier: GPL-3.0-or-later
// The Emperor's Blade in R8-11 (`enemy_1115_embald`):
// - `Modes/Default` has `_combat: null`, `atk: 0`, `bat: 0`, `rangeRadius: 0`, and no `Attack` clip — it never performs
//   ordinary attacks.
// - `CommonAbilities/BlockFree` (`embald_c_blockfree`): permanent `BLOCK_FREE` (unblockable), `UNBALANCE_IMMUNE` (immune
//   to push/pull), and `SLEEPING` combo immunity (`sleep` immune).
// - `Talents/Invincible` (`embald_t_invi`): silenceable `INVINCIBLE` (untargetable + invulnerable).
// - Exit accounting: `stats.lpr === 0` (also `isUnharmfulAndAlwaysCountAsKilled` in R8-11), so leaving costs 0 LP.
// - `Skills/BringDown`: `initCooldown: 7`, `cooldown: 10000`, map-wide selector targeting the nearest live ground
//   neutral unit carrying `mark_neutral_ftrtal[effect]` (Talulah, the Fighter). Stands for `Skill` (2.1s) and at its
//   `OnAttack` event (~0.5333s) applies permanent `embald_s_toTLL_debuff` (`maxStackCnt: 1`, FINAL_SCALER DEF/RES
//   `1 + (-0.5) = 0.5x`).
import clocks from '../../data/arkpedia-embald-animations.json' with { type: 'json' };
import { sameOutcomeValue as same } from './enemy-outcome-contracts.js';

export const EMBALD_KEY = 'enemy_1115_embald';
export const isEmbald = r => r?.prefabKey === EMBALD_KEY;

export const EMBALD_ABILITIES = [
  { text: 'Cannot be attacked, will not deplete Life Points on leaving the field', format: 'NORMAL' },
  { text: 'Permanently applies [Weaken] to <Talulah, the Fighter> (Greatly reduces DEF and RES)', format: 'NORMAL' },
];

const STATS = {
  maxHp: 50000, atk: 0, def: 3000, res: 90, moveSpeed: 0.4, bat: 0, aspd: 100, rangeRadius: 0, rawRangeRadius: 0,
  blockCnt: 1, massLevel: 5, lpr: 0, hpRecoveryPerSec: 0, elementRes: 0, elementDmgRes: 0,
  hitRatePhys: 0, hitRateArts: 0, dmgType: 'phys', dmgTypes: ['phys'], motion: 'WALK',
  immunities: { stun: false, silence: false, sleep: false, frozen: false, levitate: false },
  otherImmunities: ['palsy'], tauntLevel: 0,
};
const TALENTS = { bb: {}, bbStr: {}, groups: {} };
const SKILLS = [{
  prefabKey: 'BringDown', priority: 0, cooldown: 10000, initCooldown: 7, spCost: 0,
  bb: { def: -0.5, magic_resistance: -0.5 }, bbStr: {},
}];

const COMPONENTS = ["{\"_abilityInputTargetAsSortSource\":0,\"_abnormalCombo\":1,\"_abnormalFlag\":20,\"_buffKey\":\"mark_neutral_ftrtal[effect]\",\"_buffKeyExcluded\":0,\"_buffs\":[],\"_checkOrInsteadOfAnd\":0,\"_checkUnitType\":0,\"_excludeAbnormalFlag\":46,\"_excludeOwner\":0,\"_excludeSomeAbnormalFlags\":0,\"_filterBuffSource\":0,\"_filterTag\":\"\",\"_filterTagList\":[],\"_filterTokenHost\":0,\"_forceIgnoreCamouflage\":0,\"_ignoreAllyTargetFree\":0,\"_ignoreHealFree\":0,\"_ignoreHitRange\":0,\"_ignoreMotionMode\":0,\"_ignoreTargetFree\":0,\"_limitTargetNum\":1,\"_maxNum\":1,\"_maxTargetKey\":\"max_target\",\"_needProfessionMask\":0,\"_onlyIgnoreSomeOfTargetFreeCase\":0,\"_postFilter\":4,\"_professionMask\":0,\"_sortByTauntAtLast\":0,\"_tagExcluded\":0,\"_targetCategory\":1,\"_targetMotion\":1,\"_targetSide\":2,\"_unitTypeMask\":0,\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:6959540303033999559\"}}","{\"_activeBuffs\":[],\"_affectedBySlowDown\":1,\"_allowNoTarget\":0,\"_alwaysIncludeTarget\":1,\"_alwaysPutIncludeTargetFirst\":0,\"_animKey\":\"\",\"_atkScale\":1,\"_atkScaleKey\":\"atk_scale\",\"_attachPassiveBuffsOnDummy\":1,\"_attackType\":1,\"_checkFaceToFirstCastTargetDownAttack\":0,\"_cooldown\":0,\"_cooldownKey\":\"duration\",\"_damageType\":1,\"_deliveryParaWhenReplaceActionNode\":0,\"_downAnimKey\":\"\",\"_downEndAnimKey\":\"\",\"_elementDamageType\":0,\"_endAnimKey\":\"\",\"_epDamageRatio\":0,\"_escapeTime\":0,\"_extraDamageType\":0,\"_faceToDefault\":0,\"_faceToFirstCastTarget\":0,\"_faceToFront\":0,\"_faceToTarget\":1,\"_forceAsDmgOrHealAbility\":0,\"_forceFaceToDirection\":0,\"_ignoreIfOwnerDead\":0,\"_ignorePalsyInterrupt\":0,\"_interruptAbilityOnDetach\":0,\"_interuptIfTargetDead\":0,\"_maxAnimScale\":-1,\"_metadata\":{\"blackboardPrefix\":\"\",\"namedAsAlias\":\"\"},\"_onlyPlayEndAnimWhenIsLastAbility\":0,\"_preDelay\":0,\"_resetCdStrategy\":1,\"_selectTargetSource\":1,\"_selectTargetTiming\":0,\"_selector\":{\"ref\":null},\"_timeMode\":0,\"_upAnimKey\":\"\",\"_upEndAnimKey\":\"\",\"_useDynamicAttackType\":0,\"_waitForAttackEvent\":1,\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:4381884627089348317\"}}","{\"_activeBuffs\":[{\"attributes\":{\"abnormalAntis\":[],\"abnormalComboImmunes\":[],\"abnormalCombos\":[],\"abnormalFlags\":[],\"abnormalImmunes\":[],\"attributeModifiers\":[{\"attributeType\":2,\"fetchBaseValueFromSourceEntity\":0,\"formulaItem\":3,\"loadFromBlackboard\":1,\"value\":0},{\"attributeType\":3,\"fetchBaseValueFromSourceEntity\":0,\"formulaItem\":3,\"loadFromBlackboard\":1,\"value\":0}]},\"audioSignal\":\"\",\"blackboard\":[],\"buffKey\":\"embald_s_toTLL_debuff\",\"clearAllStackCntWhenTimeUp\":0,\"disableOverride\":0,\"durationKey\":\"\",\"enableInitDirectionFromSource\":0,\"firstTriggerInterval\":-1,\"independentCharacterSource\":0,\"isDamageMissable\":0,\"isDurableBuff\":0,\"isFreezable\":0,\"isGroundBoundable\":0,\"isLevitatable\":0,\"isSilenceable\":0,\"isStunnable\":0,\"lifeTime\":0,\"lifeTimeType\":2,\"loadFromDB\":0,\"maxStackCnt\":1,\"maxValidStackCnt\":-1,\"onEventPriority\":0,\"overrideEffectKey\":\"enemy_embald_skill_01_buff\",\"overrideKey\":\"\",\"overrideOnEventPriority\":0,\"overrideType\":0,\"priority\":-1,\"priorityBBKeys\":[],\"refreshRemainingTimeWhenStackMax\":0,\"remainingTimeKey\":\"\",\"statusResistable\":2,\"stripBlackboardParamsWithBuffKey\":0,\"takeSnapshotWhenExtend\":0,\"templateKey\":\"empty\",\"triggerCnt\":0,\"triggerInterval\":-1,\"triggerLifeType\":0,\"waitFirstTriggerInterval\":1}],\"_affectedBySlowDown\":1,\"_allowNoTarget\":0,\"_alwaysIncludeTarget\":1,\"_alwaysPutIncludeTargetFirst\":0,\"_animKey\":\"Skill\",\"_atkScale\":1,\"_atkScaleKey\":\"atk_scale\",\"_attachPassiveBuffsOnDummy\":1,\"_attackType\":4,\"_checkFaceToFirstCastTargetDownAttack\":0,\"_cooldown\":0,\"_cooldownKey\":\"duration\",\"_damageType\":1,\"_deliveryParaWhenReplaceActionNode\":0,\"_downAnimKey\":\"\",\"_downEndAnimKey\":\"\",\"_elementDamageType\":0,\"_endAnimKey\":\"Idle\",\"_epDamageRatio\":0,\"_escapeTime\":0,\"_extraDamageType\":0,\"_faceToDefault\":0,\"_faceToFirstCastTarget\":0,\"_faceToFront\":0,\"_faceToTarget\":1,\"_forceAsDmgOrHealAbility\":0,\"_forceFaceToDirection\":0,\"_ignoreIfOwnerDead\":0,\"_ignorePalsyInterrupt\":0,\"_interruptAbilityOnDetach\":0,\"_interuptIfTargetDead\":0,\"_maxAnimScale\":1,\"_metadata\":{\"blackboardPrefix\":\"\",\"namedAsAlias\":\"\"},\"_onlyPlayEndAnimWhenIsLastAbility\":0,\"_preDelay\":0.5,\"_resetCdStrategy\":1,\"_selectTargetSource\":2,\"_selectTargetTiming\":0,\"_selector\":{\"ref\":\"local\"},\"_timeMode\":1,\"_upAnimKey\":\"\",\"_upEndAnimKey\":\"\",\"_useDynamicAttackType\":0,\"_waitForAttackEvent\":1,\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:4381884627089348317\"}}","{\"_addEnemyIdToSignalId\":0,\"_castLikeAttack\":0,\"_checkParentActive\":0,\"_familyMask\":3,\"_ignoreSilence\":0,\"_immuneStunWhenAffecting\":0,\"_maxTriggerTime\":-1,\"_overwriteInitCooldown\":-1,\"_resetCdWaitFirstPeriod\":1,\"_resetMainAbilityCdWhenCastEnd\":0,\"_trigger\":{\"ref\":\"local\"},\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:-5087399121287503180\"}}","{\"_addIndexToSignalId\":0,\"_alwaysHideHp\":{\"isDefined\":0,\"value\":0},\"_alwaysHideSp\":{\"isDefined\":0,\"value\":0},\"_animatorHooker\":{\"ref\":null},\"_attack\":{\"ref\":\"local\"},\"_attackTrigger\":{\"ref\":\"local\"},\"_bodyTransform\":{\"ref\":\"local\"},\"_combat\":{\"ref\":null},\"_extraRangesToShow\":[],\"_generalAbilities\":[],\"_hideUIAttackRange\":0,\"_includeIndexZero\":0,\"_overrideDeadEffect\":\"\",\"_overrideStartEffect\":\"\",\"_rangeToShow\":{\"ref\":null},\"_updateAttackRangeExtendByAttributeDirty\":0,\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:5390319429299248724\"}}","{\"_allowFalldownWhenReborn\":0,\"_alwaysCheckCurrentPoint\":0,\"_alwaysHideHp\":0,\"_alwaysShowHp\":0,\"_animator\":{\"ref\":\"local\"},\"_blockVolume\":1,\"_bodyDirectionPolicy\":0,\"_canNotExit\":0,\"_commonAbilities\":[{\"ref\":\"local\"}],\"_deadEffect\":\"\",\"_defaultBodyColor\":{\"a\":1,\"b\":1,\"g\":1,\"r\":1},\"_delayToBorn\":0,\"_disableBornTweenColor\":0,\"_disableRenderLocateRange\":0,\"_dontSetEnemyFaceByCursorWhenBorn\":0,\"_effectTransform\":{\"ref\":\"local\"},\"_groundBoundHeightZOffset\":0.10000000149011612,\"_height\":0,\"_hideBulletSpModes\":[],\"_hideShadowOnRecycle\":0,\"_hideShadowOnReset\":0,\"_hudPluginReplacePairs\":[],\"_idleWhenBorn\":0,\"_isFixedRotation\":0,\"_keepMoveAnimScale\":0,\"_locateRange\":{\"ref\":null},\"_modes\":[{\"ref\":\"local\"}],\"_onlyDelayToBornOnTileStart\":0,\"_overrideGraphicBound\":-1,\"_scaleMoveAnimationRange\":{\"x\":0,\"y\":0},\"_scaleMoveBySpeed\":0,\"_shadow\":{\"ref\":\"local\"},\"_showDebugName\":0,\"_showSpAsBulletMode\":0,\"_sideTypeIndex\":1,\"_specialBlockCondition\":{\"_buffKeyPairs\":[],\"_filterTags\":[],\"_type\":0},\"_spineLikeHeightUpdateRatio\":0.25,\"_startEffect\":\"\",\"_uiMountPoint\":{\"ref\":null},\"_useMoveDirAsFaceDir\":0,\"_useSpecificDeadAnim\":0,\"_useSpecificReachExitAnim\":0,\"_useSpineLikeHeightUpdate\":0,\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:-6629209555389654693\"}}","{\"_alwaysUseSpineOffset\":0,\"_attachOffset\":0.10000000149011612,\"_autoAttachToGround\":0,\"_boneToFollow\":{\"ref\":null},\"_easeType\":1,\"_enableAdvanced\":0,\"_faceSwitcher\":{\"ref\":null},\"_graphic\":{\"ref\":null},\"_simpleFollow\":0,\"_simplyUseTileHeight\":0,\"_specialInit\":0,\"_sprite\":{\"ref\":null},\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:-2368896203154538901\"}}","{\"_animationName\":\"Default\",\"addNormals\":0,\"calculateTangents\":0,\"clearStateOnDisable\":0,\"disableRenderingOnOverride\":1,\"fixDrawOrder\":0,\"immutableTriangles\":0,\"initialFlipX\":0,\"initialFlipY\":0,\"initialSkinName\":\"default\",\"loop\":0,\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:175525945580115722\"},\"maskInteraction\":0,\"maskMaterials\":{\"materialsInsideMask\":[],\"materialsMaskDisabled\":[],\"materialsOutsideMask\":[]},\"pmaVertexColors\":1,\"separatorSlotNames\":[],\"singleSubmesh\":0,\"skeletonDataAsset\":{\"ref\":\"ext:6027090197837288914\"},\"timeScale\":1,\"tintBlack\":0,\"updateWhenInvisible\":3,\"useClipping\":1,\"zSpacing\":0}","{\"_animations\":[{\"animKey\":\"Move\",\"animName\":\"Move\",\"ignoreMissing\":0,\"loop\":1,\"speed\":1},{\"animKey\":\"Idle\",\"animName\":\"Idle\",\"ignoreMissing\":0,\"loop\":1,\"speed\":1},{\"animKey\":\"Skill\",\"animName\":\"Skill\",\"ignoreMissing\":0,\"loop\":0,\"speed\":1},{\"animKey\":\"Default\",\"animName\":\"Default\",\"ignoreMissing\":0,\"loop\":0,\"speed\":1}],\"_cacheBoundsCenter\":1,\"_enableShowDamageFlash\":1,\"_faceSwitcher\":{\"ref\":\"local\"},\"_headTransform\":{\"ref\":\"local\"},\"_hitTransform\":{\"ref\":\"local\"},\"_mixSettings\":[],\"_muzzleTransform\":{\"ref\":null},\"_neverImmediatelyFaceSwitcher\":0,\"_resetSkinToInitial\":0,\"_shadowTransform\":{\"ref\":null},\"_skeleton\":{\"ref\":\"local\"},\"_specialPoint0\":{\"ref\":null},\"_specialPoint1\":{\"ref\":null},\"_specialPoint10\":{\"ref\":null},\"_specialPoint11\":{\"ref\":null},\"_specialPoint12\":{\"ref\":null},\"_specialPoint13\":{\"ref\":null},\"_specialPoint14\":{\"ref\":null},\"_specialPoint15\":{\"ref\":null},\"_specialPoint2\":{\"ref\":null},\"_specialPoint3\":{\"ref\":null},\"_specialPoint4\":{\"ref\":null},\"_specialPoint5\":{\"ref\":null},\"_specialPoint6\":{\"ref\":null},\"_specialPoint7\":{\"ref\":null},\"_specialPoint8\":{\"ref\":null},\"_specialPoint9\":{\"ref\":null},\"_spineScale\":1,\"_spineSkins\":[],\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:6360585277869116281\"}}","{\"_attachPassiveBuffsOnDummy\":1,\"_buffs\":[{\"attributes\":{\"abnormalAntis\":[],\"abnormalComboImmunes\":[0],\"abnormalCombos\":[],\"abnormalFlags\":[3,8],\"abnormalImmunes\":[],\"attributeModifiers\":[]},\"audioSignal\":\"\",\"blackboard\":[],\"buffKey\":\"embald_c_blockfree\",\"clearAllStackCntWhenTimeUp\":0,\"disableOverride\":1,\"durationKey\":\"\",\"enableInitDirectionFromSource\":0,\"firstTriggerInterval\":-1,\"independentCharacterSource\":0,\"isDamageMissable\":0,\"isDurableBuff\":0,\"isFreezable\":0,\"isGroundBoundable\":0,\"isLevitatable\":0,\"isSilenceable\":0,\"isStunnable\":0,\"lifeTime\":0,\"lifeTimeType\":2,\"loadFromDB\":0,\"maxStackCnt\":1,\"maxValidStackCnt\":-1,\"onEventPriority\":0,\"overrideEffectKey\":\"enemy_embald_invincible_buff\",\"overrideKey\":\"\",\"overrideOnEventPriority\":0,\"overrideType\":0,\"priority\":-1,\"priorityBBKeys\":[],\"refreshRemainingTimeWhenStackMax\":0,\"remainingTimeKey\":\"\",\"statusResistable\":2,\"stripBlackboardParamsWithBuffKey\":0,\"takeSnapshotWhenExtend\":0,\"templateKey\":\"empty\",\"triggerCnt\":0,\"triggerInterval\":-1,\"triggerLifeType\":0,\"waitFirstTriggerInterval\":1}],\"_forceAsDmgOrHealAbility\":0,\"_ignoreIfOwnerDead\":0,\"_interruptAbilityOnDetach\":0,\"_metadata\":{\"blackboardPrefix\":\"\",\"namedAsAlias\":\"\"},\"_selector\":{\"ref\":null},\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:3800760148018415462\"}}","{\"_attachPassiveBuffsOnDummy\":1,\"_buffs\":[{\"attributes\":{\"abnormalAntis\":[],\"abnormalComboImmunes\":[],\"abnormalCombos\":[],\"abnormalFlags\":[5],\"abnormalImmunes\":[],\"attributeModifiers\":[]},\"audioSignal\":\"\",\"blackboard\":[],\"buffKey\":\"embald_t_invi\",\"clearAllStackCntWhenTimeUp\":0,\"disableOverride\":1,\"durationKey\":\"\",\"enableInitDirectionFromSource\":0,\"firstTriggerInterval\":-1,\"independentCharacterSource\":0,\"isDamageMissable\":0,\"isDurableBuff\":0,\"isFreezable\":0,\"isGroundBoundable\":0,\"isLevitatable\":0,\"isSilenceable\":1,\"isStunnable\":0,\"lifeTime\":0,\"lifeTimeType\":2,\"loadFromDB\":0,\"maxStackCnt\":1,\"maxValidStackCnt\":-1,\"onEventPriority\":0,\"overrideEffectKey\":\"\",\"overrideKey\":\"\",\"overrideOnEventPriority\":0,\"overrideType\":0,\"priority\":-1,\"priorityBBKeys\":[],\"refreshRemainingTimeWhenStackMax\":0,\"remainingTimeKey\":\"\",\"statusResistable\":2,\"stripBlackboardParamsWithBuffKey\":0,\"takeSnapshotWhenExtend\":0,\"templateKey\":\"empty\",\"triggerCnt\":0,\"triggerInterval\":-1,\"triggerLifeType\":0,\"waitFirstTriggerInterval\":1}],\"_forceAsDmgOrHealAbility\":0,\"_ignoreIfOwnerDead\":0,\"_interruptAbilityOnDetach\":0,\"_metadata\":{\"blackboardPrefix\":\"\",\"namedAsAlias\":\"\"},\"_selector\":{\"ref\":null},\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:3800760148018415462\"}}","{\"_defaultLOrR\":3,\"_switchTime\":0.15000000596046448,\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:-8154061065964361586\"}}","{\"_keepTarget\":0,\"_minTargetNum\":1,\"_overrideSearchTargetTick\":-1,\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:8607874384982393801\"}}","{\"m_Enabled\":1,\"m_Script\":{\"ref\":\"ext:248012603862317511\"}}"];

const TEMPLATES = { empty: { templateKey: 'empty', effectKey: '', onEventPriority: 'DEFAULT', eventToActions: {} } };

const f32 = Math.fround;
const CLOCK = {
  durations: { Skill: f32(2.0999999046325684) },
  events: { Skill: f32(0.5333333611488342) },
};

const norm = v => Array.isArray(v) ? v.map(norm) : v && typeof v === 'object' ? ('m_PathID' in v && Object.keys(v).length === 2
  ? { ref: v.m_PathID === '0' ? null : v.m_FileID === 0 ? 'local' : 'ext:' + v.m_PathID }
  : Object.fromEntries(Object.entries(v).filter(([k]) => !['m_GameObject', 'm_Name', 'm_Father', 'm_Children'].includes(k)).map(([k, x]) => [k, norm(x)]))) : v;
const refs = v => Array.isArray(v) ? v.flatMap(refs) : v && typeof v === 'object' ? ('m_PathID' in v && v.m_FileID === 0 && v.m_PathID !== '0' && Object.keys(v).length === 2 ? [v]
  : Object.entries(v).filter(([k]) => k !== 'm_GameObject').flatMap(([, x]) => refs(x))) : [];
function closure(n) {
  const seen = new Set(), todo = Object.values(n).flat();
  while (todo.length) {
    const c = todo.pop();
    if (!c || seen.has(c)) continue;
    seen.add(c);
    todo.push(...n.$siblings(c), ...refs(c).map(r => n.$ref(r)).filter(Boolean));
  }
  return [...seen].map(c => JSON.stringify(norm(c))).sort();
}

export function embaldNative(r, n) {
  if (!isEmbald(r) || r.level !== 0 || !same(r.stats, STATS) || !same(r.abilities, EMBALD_ABILITIES)
    || !same(r.talents, TALENTS) || !same(r.skills, SKILLS)) return false;
  if (!n || !same(closure(n), COMPONENTS) || Object.entries(TEMPLATES).some(([k, v]) => !same(n.$template(k), v))) return false;
  const root = n[r.prefabKey]?.find(v => '_modes' in v), graphic = n.$ref(root?._animator), clock = clocks.enemies[r.prefabKey];
  return root?._sideTypeIndex === 1 && !!clock
    && n.$ref(graphic?._skeleton)?.skeletonDataAsset?.m_PathID === clock.source?.skeletonDataPathId
    && clock.durations.Skill === CLOCK.durations.Skill
    && clock.events.Skill?.length === 1 && clock.events.Skill[0].name === 'OnAttack'
    && clock.events.Skill[0].time === CLOCK.events.Skill;
}

/** Runtime parameters from the pinned skill, buff keys, target mark, and animation clock. */
export function embaldParams(r) {
  const s = r.skills[0];
  return {
    skill: {
      key: s.prefabKey,
      priority: s.priority,
      cooldown: s.cooldown,
      initial: s.initCooldown,
      def: s.bb.def,
      res: s.bb.magic_resistance,
      anim: { dur: CLOCK.durations.Skill, hit: CLOCK.events.Skill },
    },
    buffs: {
      blockFree: 'embald_c_blockfree',
      invincible: 'embald_t_invi',
      weaken: 'embald_s_toTLL_debuff',
    },
    targetMark: 'mark_neutral_ftrtal[effect]',
  };
}

const feature = { matchesRecord: isEmbald, covers: embaldNative };
const lines = new Set(EMBALD_ABILITIES.map(a => a.text));
export const EMBALD_FEATURES = {
  'skill:BringDown': {
    ...feature,
    explains: text => lines.has(text),
    nativeClaim: () => ({ wrappers: 1, active: 1 }),
    note: "The Emperor's Blade in R8-11: unattackable/unblockable, 0 LP exit cost, permanently applies [Weaken] to Talulah, the Fighter",
    ability: { kind: 'embald', params: embaldParams },
  },
};
