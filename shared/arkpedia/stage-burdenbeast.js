// SPDX-License-Identifier: GPL-3.0-or-later
// Burdenbeast Traveler (trap_764_skzshp, PRTS 驮兽旅行家): an ally-side placed blocker (Integrated Strategies #4).
// - Root: Character component (side 1 ally, ground, block radius² 0.5, melee build tile, withdraw cost recover 0.5).
// - Default mode: an ordinary attack (`_attackType` 1, `_damageType` 1 Physical, ATK x1, no cooldown of its own, so the
//   record's 2 s base attack time paces it) on one target (`_maxNum` 1) selected by an enemy-side, ground-only selector
//   (`_targetMotion` 1) that skips TARGET_FREE (`_postFilter` 4, `_ignoreTargetFree` 0), in range 0-1 (its own tile).
// - Common ability: `skzshp_passive` (HEAL_FREE, flag 7, for life) and `skzshp_a` (`log_killed`, no combat effect).
// - Talent 1 (`skzshp_t[cost_recover]`): infinite non-silenceable/non-stunnable/non-freezable/non-levitatable/
//   non-groundboundable trigger buff (`triggerInterval` -1 -> blackboard `interval` 5 s, `waitFirstTriggerInterval` 1),
//   invoking `ModifyCost` with blackboard `cost` (2) on `ON_BUFF_TRIGGER`.
// - Record: 10000 HP, 500 ATK, 500 DEF, 0 RES, block 2, BAT 2 s, ASPD 100, taunt 0 at every level (both key frames equal).
import native from '../../data/arkpedia-device-native-source.json' with { type: 'json' };
import tables from '../../data/arkpedia-device-source.json' with { type: 'json' };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const STAT_KEYS = ['maxHp', 'atk', 'def', 'magicResistance', 'blockCnt', 'baseAttackTime', 'attackSpeed', 'tauntLevel'];

export function burdenbeastNativeReviewed(e = native, t = tables) {
  const prefab = e.prefabs?.trap_764_skzshp;
  if (!prefab) return false;
  const rows = prefab.components.map(x => x.data), byPath = id => prefab.components.find(x => x.pathId === String(id))?.data;
  const root = rows.find(x => '_modes' in x);
  if (root?._modes?.length !== 1 || root._commonAbilities?.length !== 1) return false;
  const mode = byPath(root._modes[0].m_PathID), attack = byPath(mode?._attack?.m_PathID);
  const trigger = byPath(mode?._attackTrigger?.m_PathID);
  const selector = rows.find(x => '_targetSide' in x && '_postFilter' in x && x.m_GameObject?.m_PathID === trigger?.m_GameObject?.m_PathID);
  const range = rows.find(x => '_useBlackboardRangeId' in x && x.m_GameObject?.m_PathID === trigger?.m_GameObject?.m_PathID);
  const common = byPath(root._commonAbilities[0].m_PathID);
  const unhealable = common?._buffs?.find(b => b.buffKey === 'skzshp_passive');
  const log = common?._buffs?.find(b => /^log_/.test(b.templateKey));
  const talentMeta = prefab.components.find(x => x.object === '1' && '_overwriteTalentKey' in x.data)?.data;
  const talentAbility = prefab.components.find(x => x.object === '1' && '_buffs' in x.data)?.data;
  const costBuff = talentAbility?._buffs?.length === 1 ? talentAbility._buffs[0] : null;
  const tpl = e.templates?.['skzshp_t[cost_recover]'];
  const costActions = tpl?.eventToActions?.ON_BUFF_TRIGGER;
  const S = e.statusDefinitions ?? {};
  const record = t.devices?.trap_764_skzshp, frames = record?.phases?.[0]?.attributesKeyFrames ?? [];
  const bb = Object.fromEntries((record?.talents?.[0]?.candidates?.[0]?.blackboard ?? []).map(p => [p.key, p.value]));
  return root._motionMode === 0 && root._blockMode === 0 && root._occupiedRemainingCharacterCnt === 0
    && root._buildCondition?.buildableType === 1 && root._buildCondition?.needSpecifyDirection === 1
    && root._withdrawCostRecoverRatio === 0.5
    && mode._combat?.m_PathID === '0' && mode._generalAbilities?.length === 0
    && attack?._attackType === 1 && attack._damageType === 1 && attack._atkScale === 1 && attack._cooldown === 0
    && attack._activeBuffs?.length === 0 && attack._elementDamageType === 0 && attack._extraDamageType === 0 && attack._animKey === 'Attack'
    && trigger?._minTargetNum === 1 && range?._useBlackboardRangeId === 0
    && selector?._targetSide === 2 && selector._targetMotion === 1 && selector._targetCategory === 1 && selector._postFilter === 4
    && selector._ignoreTargetFree === 0 && selector._maxNum === 1 && selector._limitTargetNum === 1
    && selector._needProfessionMask === 0 && selector._sortByTauntAtLast === 0
    && common._buffs?.length === 2
    && same(unhealable?.attributes?.abnormalFlags, [S.HEAL_FREE]) && S.HEAL_FREE === 7
    && unhealable.lifeTimeType === 2 && unhealable.attributes.attributeModifiers.length === 0 && unhealable.attributes.abnormalImmunes.length === 0
    && log?.attributes.attributeModifiers.length === 0 && log.attributes.abnormalFlags.length === 0
    && talentMeta?._overwriteTalentKey === '' && talentMeta._checkValidBySkillIndex?.length === 0
    && costBuff?.buffKey === 'skzshp_t[cost_recover]' && costBuff.templateKey === 'skzshp_t[cost_recover]'
    && costBuff.lifeTimeType === 2 && costBuff.triggerLifeType === 2 && costBuff.triggerCnt === 0
    && costBuff.triggerInterval === -1 && costBuff.waitFirstTriggerInterval === 1 && costBuff.firstTriggerInterval === -1
    && costBuff.isSilenceable === 0 && costBuff.isStunnable === 0 && costBuff.isFreezable === 0
    && costBuff.isLevitatable === 0 && costBuff.isGroundBoundable === 0
    && costBuff.attributes.abnormalFlags.length === 0 && costBuff.attributes.abnormalImmunes.length === 0
    && costBuff.attributes.attributeModifiers.length === 0 && costBuff.blackboard.length === 0
    && costActions?.length === 1 && costActions[0].$type === 'Torappu.Battle.Action.Nodes+ModifyCost, Assembly-CSharp'
    && costActions[0]._sourceType === 'SOURCE' && costActions[0]._blackboardKey === 'cost'
    && record?.profession === 'TRAP' && record.phases.length === 1 && record.phases[0].rangeId === '0-1'
    && same(t.ranges?.['0-1']?.grids, [{ row: 0, col: 0 }]) && record.skills?.length === 0
    && frames.length === 2 && STAT_KEYS.every(k => frames[0].data[k] === frames[1].data[k])
    && bb.interval === 5 && bb.cost === 2;
}

/** Reviewed Burdenbeast Traveler stats; the instance level does not change them. */
export function burdenbeastDefinition(instance) {
  if (!burdenbeastNativeReviewed() || !instance || !Number.isSafeInteger(instance.level) || instance.level < 1 || instance.level > 30
    || instance.skillLevel !== 1 || !['UP', 'RIGHT', 'DOWN', 'LEFT'].includes(instance.direction))
    throw Error('Unsupported original Burdenbeast Traveler instance');
  const d = tables.devices.trap_764_skzshp.phases[0].attributesKeyFrames[0].data;
  const bb = Object.fromEntries(tables.devices.trap_764_skzshp.talents[0].candidates[0].blackboard.map(p => [p.key, p.value]));
  return Object.freeze({ kind: 'burdenbeast', name: 'Burdenbeast Traveler',
    hp: d.maxHp, atk: d.atk, def: d.def, res: d.magicResistance, block: d.blockCnt,
    bat: d.baseAttackTime, aspd: d.attackSpeed, taunt: d.tauntLevel, blockRadiusSquare: 0.5,
    interval: bb.interval, cost: bb.cost, direction: instance.direction,
    description: `Blocks ${d.blockCnt} and strikes one blocked ground enemy for ${d.atk} Physical damage every ${d.baseAttackTime} s. Recovers ${bb.cost} DP every ${bb.interval} s; cannot be healed.` });
}
