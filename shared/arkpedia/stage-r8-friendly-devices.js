// SPDX-License-Identifier: GPL-3.0-or-later
import native from '../../data/arkpedia-device-native-source.json' with { type: 'json' };
import tables from '../../data/arkpedia-device-source.json' with { type: 'json' };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const findData = (components, predicate) => components?.find(c => predicate(c.data))?.data;
const checkTileRewrite = (prefab) => {
  const comps = prefab?.components;
  const root = findData(comps, d => '_modes' in d);
  const def = findData(comps, d => '_tileOptions' in d);
  return root?._sideType === 1 && root._category === 2 && root._rewriteTileOptions === 1
    && def?._tileOptions?.buildableType === 0 && def._tileOptions.passableMask === 2
    && def._keepCurrentPassableMask === 0 && def._keepCurrentBuildableType === 0
    && def._rewriteTileHeightType === 0;
};
const checkPulseSkillRecord = (record, skill, expectedSkillId, expectedKey, expectedValue) => {
  const phase = record?.phases?.[0];
  const level = skill?.levels?.[0];
  const frame = phase?.attributesKeyFrames?.[0]?.data;
  const bb = Object.fromEntries((level?.blackboard ?? []).map(b => [b.key, b.value]));
  return phase?.rangeId === 'x-1' && frame?.spRecoveryPerSec === 1
    && record?.skills?.[0]?.skillId === expectedSkillId
    && level?.rangeId === 'x-1' && level.skillType === 'AUTO'
    && level.spData?.spType === 'INCREASE_WITH_TIME'
    && level.spData.spCost === 15 && level.spData.initSp === 0 && level.spData.increment === 1
    && bb[expectedKey] === expectedValue;
};

/** FrostNova's Originium Ice Crystal (`trap_022_frosts_friend` / `sktok_frosts_friend`):
 * ally-side non-character device rewriting its tile to fly-only/unbuildable,
 * pulsing Cold (10 s) every 15 s to enemy-side characters (ground + air) in `x-1`,
 * obeying `_ignoreTargetFree === 0` (`_postFilter === 4`). */
export function frostsFriendNativeReviewed(source = native, deviceTables = tables) {
  const prefab = source.prefabs?.trap_022_frosts_friend;
  const skill = source.prefabs?.sktok_frosts_friend?.components;
  const selector = findData(skill, d => '_targetCategory' in d);
  const ability = findData(skill, d => '_activeBuffs' in d);
  const buff = ability?._activeBuffs?.[0];
  const effect = findData(prefab?.components, d => '_buffs' in d)?._buffs?.[0];
  return checkTileRewrite(prefab)
    && effect?.buffKey === 'frosts_effect' && same(effect.attributes?.abnormalFlags, [])
    && selector?._targetSide === 2 && selector._targetMotion === 3 && selector._targetCategory === 1
    && selector._postFilter === 4 && selector._ignoreTargetFree === 0
    && selector._forceIgnoreCamouflage === 0 && selector._limitTargetNum === 0
    && ability?._allowNoTarget === 1 && ability._activeBuffs?.length === 1
    && buff?.buffKey === 'c2e_cold' && buff.loadFromDB === 1 && buff.lifeTimeType === 1
    && checkPulseSkillRecord(
      deviceTables.devices?.trap_022_frosts_friend,
      deviceTables.skills?.sktok_frosts_friend,
      'sktok_frosts_friend', 'cold', 10,
    );
}

/** Patriot's Originium Altar (`trap_023_ore_friend` / `sktok_ore_friend`):
 * ally-side non-character device rewriting its tile to fly-only/unbuildable,
 * pulsing 2,000 True damage (`ore_s`) + mode switch (`ore_buff`) every 15 s
 * to enemy-side characters (ground + air) in `x-1`, obeying `_ignoreTargetFree === 0`. */
export function oreFriendNativeReviewed(source = native, deviceTables = tables) {
  const prefab = source.prefabs?.trap_023_ore_friend;
  const skill = source.prefabs?.sktok_ore_friend?.components;
  const selector = findData(skill, d => '_targetCategory' in d);
  const ability = findData(skill, d => '_activeBuffs' in d);
  const buffs = ability?._activeBuffs ?? [];
  const effect = findData(prefab?.components, d => '_buffs' in d)?._buffs?.[0];
  const oreS = source.templates?.ore_s?.eventToActions?.ON_BUFF_FINISH;
  const oreBuff = source.templates?.ore_buff?.eventToActions?.ON_BUFF_FINISH;
  return checkTileRewrite(prefab)
    && effect?.buffKey === 'frosts_effect' && same(effect.attributes?.abnormalFlags, [5, 7])
    && selector?._targetSide === 2 && selector._targetMotion === 3 && selector._targetCategory === 1
    && selector._postFilter === 0 && selector._ignoreTargetFree === 0
    && selector._forceIgnoreCamouflage === 0 && selector._limitTargetNum === 0
    && ability?._allowNoTarget === 1 && buffs.length === 2
    && buffs[0]?.templateKey === 'ore_s' && buffs[1]?.templateKey === 'ore_buff'
    && buffs[1].blackboard?.some(b => b.key === 'mode' && b.value === 1)
    && oreS?.length === 3 && same(oreS[0]._buffKeys, ['ore_immune'])
    && oreS[1].$type?.includes('IfNot') && oreS[2].$type?.includes('FixedValueDamage')
    && oreS[2]._damageType === 'PURE' && oreS[2]._damageKey === 'value' && oreS[2]._noSourceDamage === false
    && oreBuff?.length === 2 && same(oreBuff[0]._buffKeys, ['ore_listener'])
    && oreBuff[1].$type?.includes('SwitchMode') && oreBuff[1]._loadModeFromBlackboard === true
    && oreBuff[1]._restartFSM === true
    && checkPulseSkillRecord(
      deviceTables.devices?.trap_023_ore_friend,
      deviceTables.skills?.sktok_ore_friend,
      'sktok_ore_friend', 'value', 2000,
    );
}
