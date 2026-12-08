// SPDX-License-Identifier: GPL-3.0-or-later
// Modules worn by a stage's preset operators (`uniEquipIds` on a predefined character). Player loadouts have no
// modules; only a module reviewed here, at its reviewed stage, is accepted. Compile-time only.
//
// Logos, CCR-Δ `uniequip_002_logos` stage 3 (14-11, 14-20). Reviewed from the Global table rows and the pinned CN
// client's `[uc]equips.ab` prefabs and buff templates (data/arkpedia-predefined-module-source.json):
// - Attributes: +170 max HP, +67 ATK.
// - Trait part `logos_equip_1_3_p1` (hidden talent key `10`, `ep_damage_ratio` 0.08) attaches `logos_e_002_tr` for life:
//   after Logos outputs MAGICAL damage, the damaged unit takes Necrosis (DARK) element injury equal to the damage
//   value x 0.08 (`_isFixedEpDamage`, the fixed scale key is empty, so the ratio applies once).
// - Talent part `logos_equip_1_3_p2` (talent key `11_root`, talent index 0) replaces Lexical Evolution's buff
//   `logos_t_1` with the template `logos_e_002_t_1`: the same extra shot (probability 0.6, Arts ATK x0.6, or x0.65 from
//   Potential 5; Slow 0.8 s), and, when the shot's target is in its Necrosis burst (`IsTargetInEPBreakRecovery` DARK),
//   Elemental damage of ATK x0.6 after the Arts damage.
//
// Mantra, PRI-X `uniequip_002_mantra` stage 3 (16-13). Global does not have her yet, so the table rows are the CN ones
// at the pinned CN commit (`cnTableSource`); texts stay in the source language, like her operator record.
// - Attributes: +145 max HP, +87 ATK.
// - Trait part `mantra_equip_1_3_p1` attaches `mantra_e_002[tr]` for life: damage Mantra outputs to a unit in an element
//   burst's recovery (any element: `_checkRecoveryType` false) is scaled by `damage_scale` 1.1, with no filter on the
//   damage type or the way it is applied. [inference: the unnamed `DamageScale` key is the trait's one blackboard key]
// - Talent part (data only, no prefab) replaces talent 0's numbers: `atk_scale` 1.6 and `prob` 0.15, or 1.7 and 0.18
//   from Potential 5.
//
// Closure, TAC-X `uniequip_002_closur` stage 3 (17-14). CN tables, like Mantra's.
// - Attributes: +180 max HP, +30 ATK, +25 DEF.
// - Trait part `closur_equip_1_1_p1` (hidden talent key `10`, `damage_scale` 0.85) attaches `closur_e_002_tr` to her
//   reinforcements as `closur_e_002[friend]`: damage a reinforcement takes from a unit it is blocking is scaled by 0.85,
//   whatever its type.
// - Talent part (data only) replaces talent 1's numbers: `cost` -5 and `atk` 0.08, or -6 and 0.08 from Potential 3.
import source from '../../data/arkpedia-predefined-module-source.json' with { type: 'json' };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = action => String(action?.$type ?? '').replace('Torappu.Battle.Action.Nodes+', '').replace(', Assembly-CSharp', '');
const pairs = rows => (rows ?? []).map(x => [x.key, x.value]);
export const LOGOS = 'char_4133_logos', LOGOS_MODULE = 'uniequip_002_logos';

export const MANTRA = 'char_4204_mantra', MANTRA_MODULE = 'uniequip_002_mantra';

export function mantraModuleReviewed(e = source) {
  const module = e.modules?.[MANTRA_MODULE], equip = module?.equip, phases = module?.battle?.phases ?? [], phase = phases[2];
  const [trait, talent] = phase?.parts ?? [];
  const tr = trait?.overrideTraitDataBundle?.candidates, t = talent?.addOrOverrideTalentDataBundle?.candidates;
  const unlocked = c => c?.unlockCondition?.phase === 'PHASE_2' && c.unlockCondition.level === 60;
  const part = key => e.prefabs?.[key]?.components?.map(c => c.data) ?? [];
  const root = part(MANTRA_MODULE), p1 = part('mantra_equip_1_3_p1'), buffs = p1[0]?._buffs ?? [];
  const actions = e.templates?.['mantra_e_002[tr]']?.eventToActions, out = actions?.ON_OUTPUT_DAMAGE ?? [];
  const cond = out[0]?._conditionNode, scale = out[0]?._succeedNodes ?? [];
  return module?.tables === 'cn' && e.cnTableSource?.commit === e.nativeSource?.commit
    && equip?.charId === MANTRA && equip.type === 'ADVANCED' && equip.typeIcon === 'pri-x' && equip.tmplId == null
    && equip.unlockEvolvePhase === 'PHASE_2' && equip.unlockLevel === 60
    && phases.length === 3 && phase.equipLevel === 3 && phase.parts.length === 2
    && same(pairs(phase.attributeBlackboard), [['max_hp', 145], ['atk', 87]]) && same(phase.tokenAttributeBlackboard, {})
    && trait.target === 'TRAIT' && trait.isToken === false && trait.resKey === 'mantra_equip_1_3_p1'
    && trait.addOrOverrideTalentDataBundle.candidates == null && tr?.length === 1 && unlocked(tr[0])
    && tr[0].requiredPotentialRank === 0 && same(pairs(tr[0].blackboard), [['damage_scale', 1.1]])
    && tr[0].rangeId == null && tr[0].prefabKey == null && tr[0].overrideDescripton == null
    && talent.target === 'TALENT_DATA_ONLY' && talent.isToken === false && talent.resKey == null
    && talent.overrideTraitDataBundle.candidates == null && t?.length === 2
    && t.every(c => unlocked(c) && c.talentIndex === 0 && c.prefabKey === '1' && c.isHideTalent === false && c.rangeId == null
      && c.tokenKey == null && c.validModeIndices == null && c.name === t[0].name)
    && same(t.map(c => c.requiredPotentialRank), [0, 4])
    && same(pairs(t[0].blackboard), [['atk_scale', 1.6], ['prob', .15]])
    && same(pairs(t[1].blackboard), [['atk_scale', 1.7], ['prob', .18]])
    && [trait, talent].every(p => p.validInGameTag == null && p.validInMapTag == null)
    // Prefabs: the root only names an effect; the trait part holds one buff for life and overwrites no talent.
    && root.length === 1 && same(root[0]._effects, ['equipment_system_primcaster_buff_x']) && !('_buffs' in root[0])
    && p1.length === 1 && !('_overwriteTalentKey' in p1[0]) && buffs.length === 1
    && buffs[0].buffKey === 'mantra_e_002[tr]' && buffs[0].templateKey === 'mantra_e_002[tr]' && buffs[0].lifeTimeType === 2
    && buffs[0].loadFromDB === 0 && buffs[0].maxStackCnt === 1 && same(buffs[0].blackboard, [])
    && same(buffs[0].attributes, { abnormalFlags: [], abnormalImmunes: [], abnormalAntis: [], abnormalCombos: [],
      abnormalComboImmunes: [], attributeModifiers: [] })
    // Trait template: output damage to a unit in any element burst's recovery is scaled, whatever its type.
    && same(Object.keys(actions ?? {}), ['ON_OUTPUT_DAMAGE']) && same(out.map(type), ['IfElse'])
    && type(cond) === 'IsTargetInEPBreakRecovery' && cond._target === 'MODIFIER_TARGET' && cond._checkRecoveryType === false
    && cond._elementType === 'NONE' && out[0]._failNodes == null
    && same(scale.map(type), ['DamageScale']) && scale[0]._filterDamageType === false && scale[0]._filterApplyWay === false
    && scale[0]._filterModifierKey === false && scale[0]._isOneMinus === false && scale[0]._isStackable === false
    && scale[0]._isValidStackCnt === false && scale[0]._cachedDeltaValueToBBKey === '' && scale[0]._customKey === '';
}

export const CLOSURE = 'char_4228_closur', CLOSURE_MODULE = 'uniequip_002_closur';
export function closureModuleReviewed(e = source) {
  const module = e.modules?.[CLOSURE_MODULE], equip = module?.equip, phases = module?.battle?.phases ?? [], phase = phases[2];
  const [display, hidden, talent] = phase?.parts ?? [];
  const trait = display?.overrideTraitDataBundle?.candidates, h = hidden?.addOrOverrideTalentDataBundle?.candidates, t = talent?.addOrOverrideTalentDataBundle?.candidates;
  const unlocked = c => c?.unlockCondition?.phase === 'PHASE_2' && c.unlockCondition.level === 60;
  const part = key => e.prefabs?.[key]?.components?.map(c => c.data) ?? [];
  const root = part(CLOSURE_MODULE), p1 = part('closur_equip_1_1_p1'), buffs = p1.find(c => '_buffs' in c)?._buffs ?? [];
  const taken = e.templates?.closur_e_002_tr?.eventToActions;
  return module?.tables === 'cn' && e.cnTableSource?.commit === e.nativeSource?.commit
    && equip?.charId === CLOSURE && equip.type === 'ADVANCED' && equip.typeIcon === 'tac-x' && equip.tmplId == null
    && equip.unlockEvolvePhase === 'PHASE_2' && equip.unlockLevel === 60
    && phases.length === 3 && phase.equipLevel === 3 && phase.parts.length === 3
    && same(pairs(phase.attributeBlackboard), [['max_hp', 180], ['atk', 30], ['def', 25]]) && same(phase.tokenAttributeBlackboard, {})
    && display.target === 'DISPLAY' && display.isToken === false && display.addOrOverrideTalentDataBundle.candidates == null
    && trait?.length === 1 && unlocked(trait[0]) && trait[0].requiredPotentialRank === 0 && same(trait[0].blackboard, [])
    && trait[0].rangeId == null && trait[0].prefabKey == null
    && hidden.target === 'TALENT' && hidden.isToken === false && hidden.resKey === 'closur_equip_1_1_p1'
    && hidden.overrideTraitDataBundle.candidates == null && h?.length === 1 && unlocked(h[0]) && h[0].requiredPotentialRank === 0
    && h[0].talentIndex === -1 && h[0].prefabKey === '10' && h[0].isHideTalent === true && h[0].rangeId == null && h[0].tokenKey == null
    && same(pairs(h[0].blackboard), [['damage_scale', .85]])
    && talent.target === 'TALENT_DATA_ONLY' && talent.isToken === false && talent.resKey == null
    && talent.overrideTraitDataBundle.candidates == null && t?.length === 2
    && t.every(c => unlocked(c) && c.talentIndex === 1 && c.prefabKey === '2' && c.isHideTalent === false && c.rangeId == null
      && c.tokenKey == null && c.validModeIndices == null && c.name === t[0].name)
    && same(t.map(c => c.requiredPotentialRank), [0, 2])
    && same(pairs(t[0].blackboard), [['cost', -5], ['atk', .08]]) && same(pairs(t[1].blackboard), [['cost', -6], ['atk', .08]])
    && [display, hidden, talent].every(p => p.validInGameTag == null && p.validInMapTag == null)
    // Prefabs: the root only names an effect; the part overwrites talent key 10 with one buff on her reinforcements.
    && root.length === 1 && same(root[0]._effects, ['equipment_system_tactician_buff_x']) && !('_buffs' in root[0])
    && p1.find(c => '_overwriteTalentKey' in c)?._overwriteTalentKey === '10' && buffs.length === 1
    && buffs[0].buffKey === 'closur_e_002[friend]' && buffs[0].templateKey === 'closur_e_002_tr' && buffs[0].lifeTimeType === 2
    && p1.find(c => '_buffs' in c)._removeBuffWhenTargetLeave === 1
    // Template: damage taken from a unit this one is blocking is scaled, whatever its type.
    && same(Object.keys(taken ?? {}), ['ON_TAKE_DAMAGE']) && same(taken.ON_TAKE_DAMAGE.map(type), ['CheckBlocked', 'DamageScale'])
    && taken.ON_TAKE_DAMAGE[0]._targetType === 'MODIFIER_SOURCE' && taken.ON_TAKE_DAMAGE[0]._checkBlockedBySource === true
    && taken.ON_TAKE_DAMAGE[0]._sourceType === 'BUFF_OWNER' && taken.ON_TAKE_DAMAGE[0]._checkBlockedBySourceToken === false
    && taken.ON_TAKE_DAMAGE[1]._filterDamageType === false && taken.ON_TAKE_DAMAGE[1]._filterApplyWay === false
    && taken.ON_TAKE_DAMAGE[1]._isOneMinus === false && taken.ON_TAKE_DAMAGE[1]._isStackable === false;
}

export function logosModuleReviewed(e = source) {
  const module = e.modules?.[LOGOS_MODULE], equip = module?.equip, phases = module?.battle?.phases ?? [], phase = phases[2];
  const [display, hidden, talent] = phase?.parts ?? [];
  const trait = display?.overrideTraitDataBundle?.candidates, h = hidden?.addOrOverrideTalentDataBundle?.candidates;
  const t = talent?.addOrOverrideTalentDataBundle?.candidates;
  const unlocked = c => c?.unlockCondition?.phase === 'PHASE_2' && c.unlockCondition.level === 60;
  const part = key => e.prefabs?.[key]?.components?.map(c => c.data) ?? [];
  const p1 = part('logos_equip_1_3_p1'), p2 = part('logos_equip_1_3_p2');
  const key = rows => rows.find(c => '_overwriteTalentKey' in c)?._overwriteTalentKey;
  const buffs = rows => rows.find(c => '_buffs' in c)?._buffs ?? [];
  const tr = e.templates?.logos_e_002_tr?.eventToActions, tt = e.templates?.logos_e_002_t_1?.eventToActions;
  const after = tr?.ON_AFTER_OUTPUT_DAMAGE ?? [], cast = tt?.ON_ABILITY_CAST_ON_TARGET ?? [];
  const shot = cast[2], hit = shot?._actions ?? [];
  return equip?.charId === LOGOS && equip.type === 'ADVANCED' && equip.typeIcon === 'ccr-d' && equip.tmplId == null
    && equip.unlockEvolvePhase === 'PHASE_2' && equip.unlockLevel === 60
    && phases.length === 3 && phase.equipLevel === 3 && phase.parts.length === 3
    && same(pairs(phase.attributeBlackboard), [['max_hp', 170], ['atk', 67]]) && same(phase.tokenAttributeBlackboard, {})
    && display.target === 'DISPLAY' && display.isToken === false && display.addOrOverrideTalentDataBundle.candidates == null
    && trait?.length === 1 && unlocked(trait[0]) && trait[0].requiredPotentialRank === 0 && same(trait[0].blackboard, [])
    && trait[0].rangeId == null && trait[0].prefabKey == null && trait[0].overrideDescripton == null
    && hidden.target === 'TALENT' && hidden.isToken === false && hidden.resKey === 'logos_equip_1_3_p1'
    && hidden.overrideTraitDataBundle.candidates == null && h?.length === 1 && unlocked(h[0]) && h[0].requiredPotentialRank === 0
    && h[0].talentIndex === -1 && h[0].prefabKey === '10' && h[0].isHideTalent === true && h[0].rangeId == null && h[0].tokenKey == null
    && same(pairs(h[0].blackboard), [['ep_damage_ratio', .08]])
    && talent.target === 'TALENT' && talent.isToken === false && talent.resKey === 'logos_equip_1_3_p2'
    && talent.overrideTraitDataBundle.candidates == null && t?.length === 2
    && t.every(c => unlocked(c) && c.talentIndex === 0 && c.prefabKey === '11_root' && c.isHideTalent === false && c.rangeId == null
      && c.tokenKey == null && c.name === 'Lexical Evolution')
    && same(t.map(c => c.requiredPotentialRank), [0, 4])
    && same(pairs(t[0].blackboard), [['prob', .6], ['atk_scale', .6], ['sluggish', .8], ['element_atk_scale', .6]])
    && same(pairs(t[1].blackboard), [['prob', .6], ['atk_scale', .65], ['sluggish', .8], ['element_atk_scale', .6]])
    && [display, hidden, talent].every(p => p.validInGameTag == null && p.validInMapTag == null)
    // Prefabs: each part overwrites one talent key with one buff held for life.
    && key(p1) === '10' && buffs(p1).length === 1 && buffs(p1)[0].buffKey === 'logos_e_002_tr'
    && buffs(p1)[0].templateKey === 'logos_e_002_tr' && buffs(p1)[0].lifeTimeType === 2 && same(buffs(p1)[0].blackboard, [])
    && key(p2) === '11_root' && buffs(p2).length === 1 && buffs(p2)[0].buffKey === 'logos_t_1'
    && buffs(p2)[0].templateKey === 'logos_e_002_t_1' && buffs(p2)[0].lifeTimeType === 2
    && same(buffs(p2)[0].blackboard.map(x => [x.key, x.valueStr]), [['ability_name', 'LogosT1Attack'], ['projectile', 'projectile_chr_logos_t']])
    // Trait template: Arts damage output -> fixed Necrosis injury of the damage value x ep_damage_ratio.
    && same(Object.keys(tr ?? {}), ['ON_AFTER_OUTPUT_DAMAGE'])
    && same(after.map(type), ['IsBlackboardZero', 'IfNot', 'FilterDamageModifer', 'AssignDamageValueToBlackboard',
      'CalculateBlackboardValueViaParams', 'ApplyElementDamage'])
    && after[0]._var === 'ep_damage_ratio'
    && after[2]._filterDamageType === true && after[2]._damageMask === 'MAGICAL' && after[2]._filterAttackType === false
    && after[2]._filterModifierSource === false && after[2]._filterApplyWay === false && after[2]._filterSharedMask === false
    && after[3]._owner === 'MODIFIER_TARGET' && after[3]._assignValueWithoutCalculate === true && after[3]._assignRealDelta === false
    && after[4]._inputKey === 'value' && after[4]._outputKey === 'value' && after[4]._multiplyParamKey === 'ep_damage_ratio'
    && after[4]._dividedParamKey == null && after[4]._addParamKey == null && after[4]._minusParamKey == null && after[4]._finalAbs === true
    && after[5]._elementDamageType === 'DARK' && after[5]._sourceType === 'BUFF_OWNER' && after[5]._targetType === 'MODIFIER_TARGET'
    && after[5]._isFixedEpDamage === true && after[5]._fixedEpDamageKey === 'value' && after[5]._fixedEpDamageScale === ''
    && after[5]._noSource === false && after[5]._isEnvElementDamage === false
    // Talent template: the extra shot, then Elemental damage while the target's Necrosis burst runs.
    && same(Object.keys(tt ?? {}), ['ON_ABILITY_CAST_ON_TARGET', 'ON_BUFF_TRIGGER'])
    && same(cast.map(type), ['FilterAbilityFamily', 'Dice', 'EmitProjectileUseAbilitySelector'])
    && same(tt.ON_BUFF_TRIGGER, cast.slice(1))
    && cast[0]._familyGroupMask === 'ATTACK' && cast[1]._probKey === 'prob'
    && shot._ev === 'ON_HIT_OBJECT' && shot._emitCount === 1 && shot._cacheAtkToActions === true && shot._excludeTarget === false
    && same(shot._buffDataList.map(b => [b.buffKey, b.loadFromDB]), [['sluggish', true]])
    && same(hit.map(type), ['AdvancedApplyDamage', 'IsTargetInEPBreakRecovery', 'AdvancedApplyDamage'])
    && hit[0]._damageType === 'MAGICAL' && hit[0]._atkScaleVar === 'atk_scale' && hit[0]._applyWay === 'NONE'
    && hit[1]._target === 'TARGET' && hit[1]._checkRecoveryType === true && hit[1]._elementType === 'DARK'
    && hit[2]._damageType === 'ELEMENT' && hit[2]._atkScaleVar === 'element_atk_scale' && hit[2]._applyWay === 'NONE'
    && hit[2]._sourceType === 'SOURCE' && hit[2]._targetType === 'TARGET' && hit[2]._noSource === false;
}

const fits = (build, operator) => build?.id === operator && build.elite === 2 && build.level >= 60
  && Number.isSafeInteger(build.potential) && build.potential >= 1 && build.potential <= 6;
const talentOf = (candidates, build, index = 0) => {
  const c = candidates.findLast(c => build.potential - 1 >= c.requiredPotentialRank);
  return { index, name: c.name, description: c.upgradeDescription, blackboard: c.blackboard, bb: Object.fromEntries(pairs(c.blackboard)) };
};

/** The reviewed module of a preset operator, or an error. `module` is `{ id, stage }`; `build` is the operator's build.
 * The stage compiler stores the result on the preset entry; the battle applies it with predefined-module-record.js and
 * never imports this file or its source data. */
export function predefinedModuleDefinition(module, build) {
  if (module?.stage === 3 && module.id === LOGOS_MODULE && fits(build, LOGOS) && logosModuleReviewed()) {
    const phase = source.modules[LOGOS_MODULE].battle.phases[2];
    return { id: LOGOS_MODULE, stage: 3, operator: LOGOS, name: source.modules[LOGOS_MODULE].equip.uniEquipName,
      stats: { maxHp: 170, atk: 67 }, epDamageRatio: .08, element: 'apoptosis',
      trait: phase.parts[0].overrideTraitDataBundle.candidates[0].additionalDescription,
      talent: talentOf(phase.parts[2].addOrOverrideTalentDataBundle.candidates, build) };
  }
  if (module?.stage === 3 && module.id === MANTRA_MODULE && fits(build, MANTRA) && mantraModuleReviewed()) {
    const phase = source.modules[MANTRA_MODULE].battle.phases[2];
    return { id: MANTRA_MODULE, stage: 3, operator: MANTRA, name: source.modules[MANTRA_MODULE].equip.uniEquipName,
      stats: { maxHp: 145, atk: 87 }, burstDamageScale: 1.1,
      trait: phase.parts[0].overrideTraitDataBundle.candidates[0].additionalDescription,
      talent: talentOf(phase.parts[1].addOrOverrideTalentDataBundle.candidates, build) };
  }
  if (module?.stage === 3 && module.id === CLOSURE_MODULE && fits(build, CLOSURE) && closureModuleReviewed()) {
    const phase = source.modules[CLOSURE_MODULE].battle.phases[2];
    return { id: CLOSURE_MODULE, stage: 3, operator: CLOSURE, name: source.modules[CLOSURE_MODULE].equip.uniEquipName,
      stats: { maxHp: 180, atk: 30, def: 25 }, blockedDamageScale: .85,
      trait: phase.parts[0].overrideTraitDataBundle.candidates[0].overrideDescripton,
      talent: talentOf(phase.parts[2].addOrOverrideTalentDataBundle.candidates, build, 1) };
  }
  throw Error(`Unsupported predefined operator module: ${module?.id}`);
}
