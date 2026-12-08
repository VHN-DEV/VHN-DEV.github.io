// SPDX-License-Identifier: GPL-3.0-or-later
import { sponsorNative } from './enemy-supply-features.js';
import { cheeringDrone, CHEERING_DESCRIPTION } from './enemy-drone-features.js';
import { RENAMED_ENEMIES } from './enemy-renamed.js';
const finiteStats = r => r?.stats && ['maxHp', 'atk', 'def', 'res', 'moveSpeed', 'bat', 'aspd', 'rangeRadius', 'blockCnt', 'massLevel', 'lpr']
  .every(k => Number.isFinite(r.stats[k])) && r.stats.maxHp > 0 && r.stats.bat > 0 && r.stats.moveSpeed >= 0;
const identity = (r, base) => /^enemy_[a-z0-9_]+$/i.test(base ?? '') && r?.prefabKey === base && r.assetPrefabKey === base
  && Array.isArray(r.skills) && r.skills.length === 0 && (!r.sp || r.sp.maxSp === 0 && r.sp.initSp === 0) && finiteStats(r);

/** Ordinary aliases cannot hide features or a different original prefab. */
export function isBasicEnemyAlias(record, base, policy) {
  return policy === 'basic-stats-and-attacks' && identity(record, base)
    && Array.isArray(record.abilities) && record.abilities.length === 0
    && record.talents && ['bb', 'bbStr', 'groups'].every(k => record.talents[k] && Object.keys(record.talents[k]).length === 0)
    && ['MELEE', 'RANGED', 'NONE'].includes(record.applyWay) && ['WALK', 'FLY'].includes(record.stats.motion);
}
const prefix = ['Flying unit.', 'Does not count towards the defeated enemies counter'];
const supply = reward => ({ abilities: [...prefix, reward], native: sponsorNative,
  numbers: { 'loot.cnt': n => Number.isSafeInteger(n) && n > 0 },
  strings: { 'loot.token_key': s => typeof s === 'string' && /^trap_[a-z0-9_]+$/.test(s) },
  groups: { loot: 'cnt,token_key' }, inactiveSpRecovery: 1 });
/** Each new feature-backed alias is one bounded contract, not arbitrary
 * inheritance. Parameter values and native predicate must both be reviewed. */
export const FEATURE_ALIAS_CONTRACTS = Object.freeze({
  enemy_1105_tyokai: supply('When destroyed, grants a deployable unit'),
  enemy_1105_tyokai_2: supply('When destroyed, grants a large number of deployable units'),
  enemy_1106_byokai: { abilities: [...prefix, CHEERING_DESCRIPTION], native: cheeringDrone,
    numbers: { 'buff.duration': n => [20, 60].includes(n), 'buff.attack_speed': n => n === 100, 'buff.def': n => n === .5 },
    strings: {}, groups: { buff: 'attack_speed,def,duration' }, inactiveSpRecovery: 1, validate: r => r.stats.immunities?.silence === true },
  // Caustic Originium Slug (14-12's 600-HP variant): a stage definition that leaves its talent blackboard undefined keeps
  // the prefab's own (PRTS lists the variant as the same enemy with only its HP changed). Walking, melee, block 1.
  enemy_1424_lrboom: { abilities: ['Upon death, deals Physical damage in an area and causes Originium pollution.',
    'Increases the strength of an Active Originium Storm when consumed by it.'], native: () => true, inheritTalents: true,
    numbers: { 'Boom.atk_scale': n => n === 3.5, 'DetectStorm.range_radius': n => n === .3 }, strings: {},
    groups: { Boom: 'atk_scale', DetectStorm: 'range_radius' }, shape: { applyWay: 'MELEE', motion: 'WALK' } },
});
const keysMatch = (actual, expected) => actual && Object.keys(actual).sort().join() === Object.keys(expected).sort().join();
export function isFeatureEnemyAlias(r, base, policy) {
  const contract = FEATURE_ALIAS_CONTRACTS[base];
  return !!contract && policy === 'stats-attacks-and-features' && identity(r, base)
    && (!contract.validate || contract.validate(r))
    && r.applyWay === (contract.shape?.applyWay ?? 'NONE') && r.stats.motion === (contract.shape?.motion ?? 'FLY') && r.stats.blockCnt === 1
    && Array.isArray(r.abilities) && r.abilities.map(a => a.text).join('|') === contract.abilities.join('|')
    && keysMatch(r.talents?.bb, contract.numbers) && Object.entries(contract.numbers).every(([key, valid]) => valid(r.talents.bb[key]))
    && keysMatch(r.talents?.bbStr, contract.strings) && Object.entries(contract.strings).every(([key, valid]) => valid(r.talents.bbStr[key]))
    && keysMatch(r.talents?.groups, contract.groups) && Object.entries(contract.groups).every(([key, signature]) => Array.isArray(r.talents.groups[key]) && [...r.talents.groups[key]].sort().join() === signature);
}
/** A reviewed second id of a prefab with features (enemy-renamed.js): the prefab's kit, the level's stats. */
export function isRenamedEnemyAlias(r, base, policy) {
  return policy === 'stats-attacks-and-features' && RENAMED_ENEMIES[base] === r?.key && r.prefabKey === base && r.assetPrefabKey === base
    && finiteStats(r) && Array.isArray(r.skills) && Array.isArray(r.abilities) && !!r.talents?.groups;
}
export function isStageEnemyAlias(record, base, policy) {
  return isBasicEnemyAlias(record, base, policy) || isFeatureEnemyAlias(record, base, policy) || isRenamedEnemyAlias(record, base, policy);
}
