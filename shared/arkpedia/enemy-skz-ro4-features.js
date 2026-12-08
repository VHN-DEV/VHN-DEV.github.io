// SPDX-License-Identifier: GPL-3.0-or-later
// IS4 Sarkaz Roguelike Batch 12 enemies reviewed from pinned prefabs and templates:
// - enemy_2063_skzlch (Sarkaz Maze Guide): ordinary ranged Arts attacker; Talents/1 (skzlch_t[disaster])
//   only logs exit and shows the IS4 rogue toast on REACH_EXIT (meta-only Epoch extension).
// - enemy_2093_skzams (Finale Cadence): ranged Arts attacker with CommonAbility/LogKilled carrying
//   enemy_skzams_passive (BLOCK_FREE = 3 -> unblockable) plus meta-only HP-ratio / exit logging.
// - enemy_2068_skzirn (Holy Automaton): unblockable non-attacker; Rush ramps MOVE_SPEED (+move_speed
//   per stack every interval s up to trig_cnt attempts after predelay_duration, reset on STUNNED or
//   UNMOVABLE), and Boom deals 1.0 * ATK Physical damage via JustSelector to all selectable allies
//   and other enemies on REACH_EXIT.
import { sameOutcomeValue as same } from './enemy-outcome-contracts.js';

const zero = ref => ref?.m_FileID === 0 && ref.m_PathID === '0';
const f32 = v => Math.fround(v);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
const emptyAttrs = a => !!a && ['abnormalFlags', 'abnormalImmunes', 'abnormalAntis', 'abnormalCombos', 'abnormalComboImmunes', 'attributeModifiers']
  .every(k => Array.isArray(a[k]) && a[k].length === 0);

export const SKZLCH_TEXT = 'Extends the duration of the current Epoch upon entering the Objective.';
export const SKZAMS_TEXT = 'Drops a random Collectible when it enters the Protection Objective; Remaining HP carries over to the next operation';
export const SKZIRN_DESCRIPTION = 'Movement Speed gradually increases. Deals Physical damage to all units upon entering the Objective.';

export const isSkzlch = r => r?.prefabKey === 'enemy_2063_skzlch';
export const isSkzams = r => r?.prefabKey === 'enemy_2093_skzams';
export const isSkzirn = r => r?.prefabKey === 'enemy_2068_skzirn';

function ordinaryRangedArtsBody(n, root, mode, { projectileKey, colliderRadius, scaleble }) {
  const combat = n.$ref(mode?._combat), attack = n.$ref(mode?._attack);
  const triggerSibs = n.$siblings(mode?._attackTrigger);
  const scaler = triggerSibs.find(c => '_scaleble' in c);
  const circle = triggerSibs.find(c => 'm_Radius' in c);
  const selector = triggerSibs.find(c => '_targetSide' in c);
  const proj = n.$projectile?.(projectileKey) ?? [];
  const motion = proj.find(c => '_speed' in c), life = proj.find(c => '_maxHitNum' in c);
  return [combat, attack].every(c => c?._attackType === 1 && c._damageType === 2 && c._atkScale === 1
      && c._projectileKey === projectileKey && Array.isArray(c._activeBuffs) && c._activeBuffs.length === 0)
    && scaler?._scaleble === scaleble && scaler._extendable === 0 && scaler._useBlackboardRangeId === 0
    && circle?.m_Radius === f32(colliderRadius)
    && selector?._targetSide === 2 && selector._targetMotion === 1 && selector._targetCategory === 1
    && selector._postFilter === 4 && selector._limitTargetNum === 1 && selector._maxNum === 1
    && motion?._speed === 10 && life?._maxHitNum === 1 && life._alwaysHitTraceTargetInTheEnd === 1
    && life._actionController?._extraBuffsInTheEnd?.length === 0
    && root?._sideTypeIndex === 1 && root._modes.length === 1 && mode?._generalAbilities.length === 0
    && root._blockVolume === 1 && root._canNotExit === 0;
}

export function skzlchNative(r, n) {
  if (!isSkzlch(r) || r.level !== 0 || r.applyWay !== 'RANGED' || r.stats.dmgType !== 'arts'
    || r.stats.motion !== 'WALK' || r.stats.rangeRadius !== 1.5 || r.stats.lpr !== 1
    || r.notCountInTotal || r.skills.length || Object.keys(r.talents.groups).length
    || !same(r.abilities, [{ text: SKZLCH_TEXT, format: 'NORMAL' }])) return false;
  const root = n[r.prefabKey]?.[0], mode = n.$ref(root?._modes?.[0]);
  if (!root || root._commonAbilities.length !== 0
    || !ordinaryRangedArtsBody(n, root, mode, { projectileKey: 'projectile_enemy_skzlch', colliderRadius: 1, scaleble: 1 })) return false;
  const talent = n['1']?.[0], buff = talent?._buffs?.[0], ev = n.$template?.('skzlch_t[disaster]')?.eventToActions;
  return talent?._buffs.length === 1 && buff?.buffKey === 'skzlch_t[disaster]' && buff.templateKey === 'skzlch_t[disaster]'
    && buff.lifeTimeType === 2 && emptyAttrs(buff.attributes)
    && same(Object.keys(ev ?? {}), ['ON_OWNER_FINISH'])
    && types(ev.ON_OWNER_FINISH) === 'FilterDeathReason,LogExtraBattleInfo,RoguelikeShowToastRL04'
    && ev.ON_OWNER_FINISH[0]._finishReason === 'REACH_EXIT'
    && ev.ON_OWNER_FINISH[1]._key === 'rogue_disaster_envoy_reach_exit'
    && ev.ON_OWNER_FINISH[2]._toastTypeRL04 === 'DISASTER_CONTINUE';
}

export function skzamsNative(r, n) {
  if (!isSkzams(r) || ![0, 1].includes(r.level) || r.applyWay !== 'RANGED' || r.stats.dmgType !== 'arts'
    || r.stats.motion !== 'WALK' || r.stats.rangeRadius !== 10 || r.stats.lpr !== 1
    || r.notCountInTotal || r.skills.length || Object.keys(r.talents.groups).length
    || !same(r.abilities, [{ text: SKZAMS_TEXT, format: 'NORMAL' }])) return false;
  const root = n[r.prefabKey]?.[0], mode = n.$ref(root?._modes?.[0]), common = n.LogKilled?.[0];
  if (!root || root._commonAbilities.length !== 1 || n.$ref(root._commonAbilities[0]) !== common
    || !ordinaryRangedArtsBody(n, root, mode, { projectileKey: 'projectile_enemy_skzams', colliderRadius: 2.1, scaleble: 0 })) return false;
  const buffs = common?._buffs ?? [];
  if (buffs.length !== 3 || !buffs.every(b => b.lifeTimeType === 2)) return false;
  const [killed, exit, passive] = buffs;
  const killedEv = n.$template?.('log_killed')?.eventToActions;
  const exitEv = n.$template?.('enemy_skzams_log_exit')?.eventToActions;
  const emptyEv = n.$template?.('empty')?.eventToActions;
  return killed.templateKey === 'log_killed' && emptyAttrs(killed.attributes)
    && exit.templateKey === 'enemy_skzams_log_exit' && emptyAttrs(exit.attributes)
    && passive.buffKey === 'enemy_skzams_passive' && passive.templateKey === 'empty'
    && same(passive.attributes?.abnormalFlags, [3])
    && emptyAttrs({ ...passive.attributes, abnormalFlags: [] })
    && types(killedEv?.ON_OWNER_KILLED) === 'LogExtraBattleInfo'
    && same(Object.keys(exitEv ?? {}).sort(), ['ON_OWNER_KILLED', 'ON_OWNER_REACH_EXIT'])
    && types(exitEv?.ON_OWNER_REACH_EXIT) === 'LogExtraBattleInfo,LogExtraBattleInfo'
    && types(exitEv?.ON_OWNER_KILLED) === 'LogExtraBattleInfo'
    && Object.keys(emptyEv ?? {}).length === 0;
}

export function skzirnNative(r, n) {
  if (!isSkzirn(r) || r.level !== 0 || r.applyWay !== 'MELEE' || r.stats.dmgType !== 'none'
    || r.stats.motion !== 'WALK' || r.stats.rangeRadius !== 0 || r.notCountInTotal || r.skills.length
    || !same(r.abilities, [{ text: 'Cannot be blocked.', format: 'NORMAL' }, { text: SKZIRN_DESCRIPTION, format: 'NORMAL' }])
    || Object.keys(r.talents.groups).join() !== 'Rush'
    || [...r.talents.groups.Rush].sort().join() !== 'predelay_duration,skzirn_t[trigger].interval,skzirn_t[trigger].move_speed,skzirn_t[trigger].trig_cnt'
    || Object.keys(r.talents.bbStr).length) return false;
  const bb = r.talents.bb;
  if (!(bb['Rush.predelay_duration'] >= 0) || !(bb['Rush.skzirn_t[trigger].interval'] > 0)
    || !(bb['Rush.skzirn_t[trigger].move_speed'] > 0)
    || !(Number.isSafeInteger(bb['Rush.skzirn_t[trigger].trig_cnt']) && bb['Rush.skzirn_t[trigger].trig_cnt'] >= 1)) return false;
  const root = n[r.prefabKey]?.[0], mode = n.$ref(root?._modes?.[0]), common = n.JustSelector?.[0];
  if (!root || root._sideTypeIndex !== 1 || root._modes.length !== 1 || root._blockVolume !== 1 || root._canNotExit !== 0
    || root._commonAbilities.length !== 1 || n.$ref(root._commonAbilities[0]) !== common
    || !mode || mode._generalAbilities.length !== 0 || !zero(mode._combat) || !zero(mode._attack) || !zero(mode._attackTrigger)) return false;

  const rushBuffs = n.Rush?.[0]?._buffs ?? [];
  if (rushBuffs.length !== 4) return false;
  const [la, lb, lc, predelay] = rushBuffs;
  if (![la, lb, lc].every((b, i) => b.templateKey === `skzirn_t_listener[${['a', 'b', 'c'][i]}]`
      && b.lifeTimeType === 2 && b.triggerLifeType === 2 && b.triggerInterval === f32(.1) && b.waitFirstTriggerInterval === 0)
    || predelay.buffKey !== 'skzirn_t_predelay' || predelay.templateKey !== 'empty'
    || predelay.lifeTimeType !== 1 || predelay.durationKey !== 'predelay_duration') return false;
  const laAct = n.$template?.('skzirn_t_listener[a]')?.eventToActions?.ON_BUFF_TRIGGER;
  const lbAct = n.$template?.('skzirn_t_listener[b]')?.eventToActions?.ON_BUFF_TRIGGER;
  const lcAct = n.$template?.('skzirn_t_listener[c]')?.eventToActions?.ON_BUFF_TRIGGER;
  const trigAct = n.$template?.('skzirn_t[trigger]')?.eventToActions?.ON_BUFF_TRIGGER;
  const spawnedTrig = lcAct?.[2]?._buff, spawnedCore = trigAct?.[2]?._buff;
  if (types(laAct) !== 'CheckAbnormalFlag,FinishBuffsById' || laAct[0]._abnormalFlag !== 'STUNNED' || laAct[1]._buffKey !== 'skzirn_t[trigger]'
    || types(lbAct) !== 'CheckAbnormalFlag,FinishBuffsById' || lbAct[0]._abnormalFlag !== 'UNMOVABLE' || lbAct[1]._buffKey !== 'skzirn_t[trigger]'
    || types(lcAct) !== 'CheckContainsBuff,IfNot,CreateBuff' || lcAct[0]._buffKeys?.join() !== 'skzirn_t[trigger]'
    || spawnedTrig?.templateKey !== 'skzirn_t[trigger]' || spawnedTrig.overrideType !== 'UNIQUE'
    || spawnedTrig.lifeTimeType !== 'INFINITY' || spawnedTrig.triggerLifeType !== 'INFINITY'
    || spawnedTrig.waitFirstTriggerInterval !== false || spawnedTrig.stripBlackboardParamsWithBuffKey !== true
    || types(trigAct) !== 'CheckContainsBuff,IfNot,CreateBuff' || trigAct[0]._buffKeys?.join() !== 'skzirn_t_predelay'
    || trigAct[2]._isDerivedBuff !== true || trigAct[2]._finishDerivedBuffIfParentFinish !== true
    || spawnedCore?.overrideType !== 'STACK' || spawnedCore.lifeTimeType !== 'INFINITY'
    || same(spawnedCore.attributes?.attributeModifiers?.map(m => [m.attributeType, m.formulaItem, m.loadFromBlackboard]),
      [['MOVE_SPEED', 'MULTIPLIER', true]]) !== true) return false;

  const boomBuff = n.Boom?.[0]?._buffs?.[0];
  const boomEv = n.$template?.('skzirn_t[boom]')?.eventToActions?.ON_OWNER_FINISH;
  const dmgEv = n.$template?.('skzirn_t[damage]')?.eventToActions?.ON_BUFF_START;
  const selector = n.$ref(common?._selector), selectorSibs = n.$siblings(selector);
  const scaler = selectorSibs.find(c => '_useBlackboardRangeId' in c);
  return n.Boom?.[0]?._buffs.length === 1 && boomBuff?.templateKey === 'skzirn_t[boom]' && boomBuff.lifeTimeType === 2
    && selector?._targetSide === 3 && selector._targetMotion === 3 && selector._targetCategory === 1
    && selector._postFilter === 4 && selector._ignoreTargetFree === 0 && selector._forceIgnoreCamouflage === 0
    && selector._limitTargetNum === 0 && selector._excludeOwner === 0
    && scaler?._useBlackboardRangeId === 0 && !selectorSibs.some(c => 'm_Radius' in c)
    && types(boomEv) === 'FilterDeathReason,CreateEffect,CreateBuffUseAbilitySelector,CreateBuff'
    && boomEv[0]._finishReason === 'REACH_EXIT'
    && boomEv[2]._abilityName === 'JustSelector' && boomEv[2]._excludeTarget === true
    && boomEv[2]._excludeTargetType === 'BUFF_OWNER' && boomEv[2]._buff?.templateKey === 'skzirn_t[damage]'
    && types(dmgEv) === 'CreateEffect,AdvancedApplyDamage'
    && dmgEv[1]._targetType === 'TARGET' && dmgEv[1]._damageType === 'PHYSICAL'
    && dmgEv[1]._atkScaleVar === 'boom_atk_scale' && dmgEv[1]._defaultAtkScale === 1
    && dmgEv[1]._applyWay === 'NONE' && dmgEv[1]._attackType === 'BUFF' && dmgEv[1]._ignoreForSp === true;
}

export const skzirnParams = r => {
  const bb = r.talents.bb;
  return {
    predelay: bb['Rush.predelay_duration'],
    interval: bb['Rush.skzirn_t[trigger].interval'],
    increase: bb['Rush.skzirn_t[trigger].move_speed'],
    limit: bb['Rush.skzirn_t[trigger].trig_cnt'],
    exitScale: 1,
  };
};

export const SKZIRN_ABILITY = { kind: 'skzirnAutomaton', params: skzirnParams };

export const SKZ_RO4_FEATURES = Object.freeze({
  [`ability:${SKZLCH_TEXT}`]: {
    matchesRecord: isSkzlch,
    covers: skzlchNative,
    note: 'Sarkaz Maze Guide: ordinary ranged Arts attacker; skzlch_t[disaster] logs exit and shows IS4 toast only (no in-battle effect)',
  },
  [`ability:${SKZAMS_TEXT}`]: {
    matchesRecord: isSkzams,
    covers: skzamsNative,
    nativeClaim: () => ({ active: 1 }),
    trait: { flags: { unblockable: true } },
    note: 'Finale Cadence: unblockable (enemy_skzams_passive BLOCK_FREE) ranged Arts attacker; collectible drop and HP carryover are meta-only',
  },
});
