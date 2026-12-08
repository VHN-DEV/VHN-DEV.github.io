// SPDX-License-Identifier: GPL-3.0-or-later
// Gas Controller (`trap_115_gasctrl`, PRTS 毒雾塔控制; Stationary Security Service LT-8).
// - Root: ally-side trap (`_sideType: 1`, `_category: 2`), ground motion, non-blocking, 0 deployment slot cost,
//   non-withdrawable, `_filterTag: ['Legion_gas_trap']`, 100 HP / 0 ATK / 0 DEF / 0 RES / 0 block / 0 taunt.
// - Default mode general ability `Passive`: `trap_gasctrl_passive` (`empty`, infinite, `abnormalFlags: [5]` = `INVINCIBLE`).
// - Skill `sktok_gasctrl` (`AUTO`, `INCREASE_WITH_TIME`, `spCost: 0`, `initSp: 0`, `rangeId: null`, `_hidden: 1`,
//   `_rangeIdUsageType: 7`): global aura (`_selfOption: 2`, `_removeBuffWhenAbilityDetached: 1`, `_interval: 0`) with
//   `_targetOptions` (`targetSide: 1`, `targetMotion: 3`, `targetCategory: 1`, `ignoreTargetFree: 0`,
//   `ignoreAllyTargetFree: 0`), attaching `legion_poison[g]` (`legion_gas_periodic_damage`, infinite, `triggerLifeType: 2`,
//   `waitFirstTriggerInterval: 1`, `triggerInterval: 1` overridden by blackboard `interval: 0.5`).
// - Template `legion_gas_periodic_damage` (`ON_BUFF_TRIGGER`): reads live `StageDanger` `danger_level` + `boss_add`
//   (`legion_gas_boss_level` stacks on `BUFF_SOURCE`, 0 when absent) + `level_add`, multiplies by `damage` with `_finalAbs`,
//   and emits `NoSourceDamage` (`_damageType: 'PURE'`, `_ignoreForSp: true`, `_damageWithoutModify: false`,
//   `_isEnvDamage: true`, `_attackType: 'NONE'`, `_isUndeadable: false`).
import native from '../../data/arkpedia-device-native-source.json' with { type: 'json' };
import tables from '../../data/arkpedia-device-source.json' with { type: 'json' };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();

export const GAS_CONTROLLER = 'trap_115_gasctrl';
export const GAS_SKILL = 'sktok_gasctrl';
export const GAS_PASSIVE_BUFF = 'trap_gasctrl_passive';
export const GAS_AURA_BUFF = 'legion_poison[g]';
export const GAS_TEMPLATE = 'legion_gas_periodic_damage';
export const GAS_BOSS_BUFF = 'legion_gas_boss_level';

const emptyAttributes = a => !!a
  && ['abnormalFlags', 'abnormalImmunes', 'abnormalAntis', 'abnormalCombos', 'abnormalComboImmunes', 'attributeModifiers']
    .every(k => Array.isArray(a[k]) && a[k].length === 0);

export function gasControllerNativeReviewed(e = native, t = tables) {
  const rows = e.prefabs?.[GAS_CONTROLLER]?.components ?? [];
  const byId = ref => rows.find(c => c.pathId === String(ref?.m_PathID))?.data;
  const root = rows.find(c => '_modes' in c.data)?.data;
  const mode = byId(root?._modes?.[0]);
  const passive = byId(mode?._generalAbilities?.[0]);
  const passiveBuff = passive?._buffs?.[0];
  const attack = byId(mode?._attack);
  const S = e.statusDefinitions ?? {};

  const skillRows = e.prefabs?.[GAS_SKILL]?.components ?? [];
  const skillById = ref => skillRows.find(c => c.pathId === String(ref?.m_PathID))?.data;
  const skillRoot = skillRows.find(c => '_rangeIdUsageType' in c.data)?.data;
  const aura = skillRows.find(c => '_selfOption' in c.data)?.data;
  const auraBuff = aura?._buffs?.[0];
  const options = skillById(aura?._targetValidator)?._targetOptions;

  const events = e.templates?.[GAS_TEMPLATE]?.eventToActions;
  const actions = events?.ON_BUFF_TRIGGER;

  const record = t.devices?.[GAS_CONTROLLER];
  const frames = record?.phases?.[0]?.attributesKeyFrames ?? [];
  const skillRecord = t.skills?.[GAS_SKILL];
  const skill = skillRecord?.levels?.[0];

  return root?._sideType === 1 && root._category === 2 && root._motionMode === 0
    && root._blockMode === 0 && root._ignoreBlockMode === 0
    && root._occupiedRemainingCharacterCnt === 0 && root._withdrawable === 0 && root._ignoreParentWithdrawable === 0
    && root._disableClickCharacterInfo === 1 && root._disableUIHub === 1 && root._blockRadiusSquare === 0.5
    && same(root._filterTag, ['Legion_gas_trap'])
    && root._modes?.length === 1 && root._commonAbilities?.length === 0
    && mode?._combat?.m_PathID === '0' && mode._generalAbilities?.length === 1
    && attack?._activeBuffs?.length === 0 && attack._hasNoActionNode === 0
    && passive?._buffs?.length === 1 && passiveBuff.buffKey === GAS_PASSIVE_BUFF
    && passiveBuff.templateKey === 'empty' && passiveBuff.lifeTimeType === 2
    && same(passiveBuff.attributes?.abnormalFlags, [S.INVINCIBLE]) && S.INVINCIBLE === 5
    && ['abnormalImmunes', 'abnormalAntis', 'abnormalCombos', 'abnormalComboImmunes', 'attributeModifiers']
      .every(k => passiveBuff.attributes?.[k]?.length === 0)
    && skillRoot?._hidden === 1 && skillRoot._maxTriggerTime === -1 && skillRoot._rangeIdUsageType === 7
    && skillRoot._canSilenced === 0 && skillRoot._canUseInAbnormalState === 0
    && aura?._selfOption === 2 && aura._removeBuffWhenAbilityDetached === 1 && aura._attachPassiveBuffsOnDummy === 1
    && aura._ignoreIfOwnerDead === 0 && aura._interval === 0 && aura._selector?.m_PathID === '0'
    && aura._passiveBuffs?.length === 0 && aura._buffs?.length === 1
    && auraBuff.buffKey === GAS_AURA_BUFF && auraBuff.templateKey === GAS_TEMPLATE
    && auraBuff.lifeTimeType === 2 && auraBuff.triggerLifeType === 2 && auraBuff.triggerCnt === 0
    && auraBuff.triggerInterval === 1 && auraBuff.waitFirstTriggerInterval === 1 && auraBuff.firstTriggerInterval === -1
    && auraBuff.maxStackCnt === 1 && auraBuff.disableOverride === 1
    && ['isSilenceable', 'isStunnable', 'isFreezable', 'isLevitatable', 'isGroundBoundable'].every(k => auraBuff[k] === 0)
    && same(auraBuff.blackboard, [{ key: 'boss_add', value: 0, valueStr: '' }])
    && emptyAttributes(auraBuff.attributes)
    && options?.targetSide === 1 && options.targetMotion === 3 && options.targetCategory === 1
    && Object.keys(options ?? {}).length === 20
    && Object.entries(options).every(([k, v]) => ['targetSide', 'targetMotion', 'targetCategory'].includes(k) || v === 0)
    && same(Object.keys(events ?? {}), ['ON_BUFF_TRIGGER'])
    && types(actions) === 'LegionModeOnlyAssignDangerLevelToBB,AssignBuffCountIntoBlackboard,BlackboardAdd,BlackboardAdd,CalculateBlackboardValueViaParams,NoSourceDamage'
    && actions[0]._dangerLevelKey === 'danger_level'
    && actions[1]._targetType === 'BUFF_SOURCE' && actions[1]._buffKey === GAS_BOSS_BUFF
    && actions[1]._stackCountKey === 'boss_add' && actions[1]._stackCountPeeling === 0
    && actions[1]._getStackCountFromFirstBuff === false && actions[1]._useValidStackCount === false
    && actions[2]._blackboardKey === 'danger_level' && actions[2]._addition === 0
    && actions[2]._additionKey === 'boss_add' && actions[2]._outputKey === null && actions[2]._maxKey === null
    && actions[3]._blackboardKey === 'danger_level' && actions[3]._addition === 0
    && actions[3]._additionKey === 'level_add' && actions[3]._outputKey === null && actions[3]._maxKey === null
    && actions[4]._inputKey === 'danger_level' && actions[4]._outputKey === 'final_damage'
    && actions[4]._multiplyParamKey === 'damage' && actions[4]._dividedParamKey === null
    && actions[4]._addParamKey === null && actions[4]._minusParamKey === null
    && actions[4]._minValueKey === null && actions[4]._maxValueKey === null
    && actions[4]._finalAbs === true && actions[4]._finalCeil === false && actions[4]._finalFloor === false
    && actions[4]._finalRound === false && actions[4]._useAbilityBlackboard === false
    && actions[5]._damageType === 'PURE' && actions[5]._damageKey === 'final_damage'
    && actions[5]._ignoreForSp === true && actions[5]._damageWithoutModify === false
    && actions[5]._attackType === 'NONE' && actions[5]._isEnvDamage === true
    && actions[5]._isUndeadable === false && actions[5]._ignoreCancelReasonMask === 'NONE'
    && actions[5]._instantKillLikeDamage === false && actions[5]._isNotChangeableValue === false
    && actions[5]._multiplierByKey === false
    && record?.name === '毒雾塔控制' && record.appellation === 'Gas Controller'
    && record.profession === 'TRAP' && record.position === 'NONE'
    && record.phases?.length === 1 && record.phases[0].rangeId === null
    && frames.length === 2 && frames[0].level === 1 && frames[1].level === 30 && same(frames[0].data, frames[1].data)
    && frames[0].data.maxHp === 100 && frames[0].data.atk === 0 && frames[0].data.def === 0
    && frames[0].data.magicResistance === 0 && frames[0].data.blockCnt === 0 && frames[0].data.tauntLevel === 0
    && same(record.skills?.map(s => s.skillId), [GAS_SKILL])
    && skillRecord?.levels?.length === 1 && skillRecord.hidden === false
    && skill?.skillType === 'AUTO' && skill.durationType === 'NONE' && skill.rangeId === null
    && skill.prefabId === GAS_SKILL && skill.duration === 0
    && skill.spData?.spType === 'INCREASE_WITH_TIME' && skill.spData.spCost === 0 && skill.spData.initSp === 0
    && same(skill.blackboard, [
      { key: 'interval', value: 0.5, valueStr: null },
      { key: 'level_add', value: 1, valueStr: null },
      { key: 'damage', value: 10, valueStr: null },
    ]);
}

/** Exact Gas Controller damage formula from `legion_gas_periodic_damage`. */
export function gasControllerDamage({ dangerLevel = 0, bossAdd = 0, levelAdd = 1, damage = 7 }) {
  return Math.abs((dangerLevel + bossAdd + levelAdd) * damage);
}

/** Reviewed Gas Controller definition; validates instance and blackboard bounds. */
export function gasControllerDefinition(instance) {
  if (!gasControllerNativeReviewed() || !instance || !Number.isSafeInteger(instance.level)
    || instance.level < 1 || instance.level > 30 || instance.skillLevel !== 1
    || instance.skillIndex !== 0
    || !['UP', 'RIGHT', 'DOWN', 'LEFT'].includes(instance.direction)
    || !Number.isFinite(instance.interval) || instance.interval < 1 / 30 || instance.interval > 60
    || !Number.isSafeInteger(instance.levelAdd) || instance.levelAdd < 0 || instance.levelAdd > 50
    || !Number.isFinite(instance.damage) || instance.damage <= 0 || instance.damage > 100) {
    throw Error('Unsupported original Gas Controller instance');
  }
  const d = tables.devices[GAS_CONTROLLER].phases[0].attributesKeyFrames[0].data;
  return Object.freeze({
    kind: 'gas-controller',
    name: 'Gas Controller',
    hp: d.maxHp,
    atk: d.atk,
    def: d.def,
    res: d.magicResistance,
    block: d.blockCnt,
    taunt: d.tauntLevel,
    interval: instance.interval,
    levelAdd: instance.levelAdd,
    damage: instance.damage,
    direction: instance.direction,
    description: `Every ${instance.interval} s, inflicts (${instance.levelAdd} + Danger Level) × ${instance.damage} True environment damage to all selectable allied characters.`,
  });
}
