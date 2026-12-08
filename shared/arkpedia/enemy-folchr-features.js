// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16's last boss, Yurodstvo `enemy_1572_folchr` (PRTS 圣愚), levels 0 and 1. Reviewed from its pinned prefab
// and templates. Runtime: server/sim/content/arkpedia-enemy-folchr.js.
//
// Three modes, and what lasts its whole life: its own mark, and
// - MovedShadowTile `folchr_m0_t[shadow_tile]`: Toxic Pollution on the range `range_id` (x-2) around its tile, moved
//   whenever its tile changes.
// - AttractMcreep `folchr_t[attract_mcreep]`, every 0.5 s: each Miner Guerrilla within `range_radius` (3) that does
//   not wait in a tunnel (`spawnp_t[stop_move]`) has its route replaced by one MOVE checkpoint at the boss's tile,
//   within 0.3 of its centre, if it can be reached.
// - GuoDu, the Domain: a FogProjectile on a target tile and the four around it (x-5) that gives every ally-side unit
//   on them, ground or air, `folchr_m0_s2[atk_speed]` (attack speed `attack_speed`, -70) for 0.31 s, again and again.
//   No end was found for it.
//
// Not in the retained components, and read from the prefab dump instead [from the dump, not re-checked by the review]:
// the two attack triggers' selectors (the first skips units with the Miner Guerrilla's mark), the +1 SP buff of the
// attack (`folchr_m0_atk[add_sp]`, sp 1), M0Reborn's count (1) and mode (1), and the buffs of ReviveEnd (mode 2) and
// SummonFearpj (`folchr_m2_s1[summon]`).
//
// Mode 0 (Default), form 1:
// - Attack: one projectile for ATK Arts on one ground unit anywhere on the field; two triggers, the first skipping
//   units with the Miner Guerrilla's mark, so it prefers anything else. Before each attack it gains 1 SP.
// - PowerAttack (3 SP, cast like an attack): the same choice of target, `atk_scale` (2) x ATK Arts; when it lands, a
//   target already holding the Domain's buff is knocked out outright (InstantKill), otherwise a Domain is made on it.
// - RangeAttack (cooldown 20 s, first after 10 s): every ally-side ground unit within 1.7, `atk_scale` (0.5) x ATK
//   Arts; a Miner Guerrilla hit is feared and disarmed with no time limit (`folchr_s[mcreep_fear]`, checked every
//   0.2 s, ended at full HP).
// - M0Reborn: knocked out once, it comes back after `duration` (0.766 s) with `hp_ratio` of its HP, in mode 1.
//
// Mode 1, the move to the second arena, `m1_revive_duration` (1 s): invincible, cannot be blocked or moved. At its
// start FinishCurrentWave; `interval` (0.99 s) in, its route becomes the route of the level branch `branch_id` and
// the area rows 0-7, columns 15-29 is polluted for good; at its end, mode 2.
//
// Mode 2, form 2:
// - AttributeUpdate: attack interval + `base_attack_time` (4). Attack: five hits 0.25 s apart, each `attack@atk_scale`
//   (0.7) x ATK Arts on one ground unit within its radius, the selector cleared between hits.
// - SummonFearpj (cooldown 30 s, first after 15 s; each stage may set both): `folchr_m2_s1[summon]`, the next phase
//   of the level branch `branch_id`, looped.
// - HpRatioTriggerS2 `folchr_m2_t[s2_trigger]`: for every `hp_ratio` (0.2) of its HP lost since it entered the form,
//   M2AOE: every ally-side ground unit within 1.7, `atk_scale` (1.5) x ATK Arts, Miner Guerrillas feared as above.
import tables from '../../data/arkpedia-device-source.json' with { type: 'json' };

export const YURODSTVO = 'enemy_1572_folchr';
const grids = id => tables.ranges[id].grids.map(g => [g.row, g.col]);
const MINER_MARK = 'enemy_mcreep_self_mark', DOMAIN_BUFF = 'folchr_m0_s2[atk_speed]', FEAR = 'folchr_s[mcreep_fear]';
const TEXTS = ['不可阻挡，自身位置持续弥漫<@eb.key>高危污染</>', '第一形态',
  '【愚昧的茧壳】对周围的我方单位造成法术伤害，使<矿工游击队><$ba.fear>恐惧</>并失去视野，<矿工游击队>生命值为满后解除<$ba.fear>恐惧</>',
  '【精神的重压】每第四次攻击提升攻击力，并在目标周围产生【国度】，如目标已经在【国度】中则强制击倒', '第二形态',
  '进入新的场地作战并全场持续弥漫<@eb.key>高危污染</>', '攻击造成5次法术伤害，优先攻击不同的目标', '【恐惧的蔓延】召唤一定数量的<“惘核”>',
  '【虚无的混乱】每失去20%生命值，圣愚对周围的我方单位造成法术伤害，使<矿工游击队><$ba.fear>恐惧</>并失去视野，<矿工游击队>生命值为满后解除<$ba.fear>恐惧</>'];
const KEYS = ['AttractMcreep.range_radius', 'AttractMcreep.range_radius_1', 'AttributeUpdate.attack@atk_scale', 'AttributeUpdate.base_attack_time',
  'GuoDu.attack_speed', 'HpRatioTriggerS2.hp_ratio', 'M0Reborn.duration', 'M0Reborn.hp_ratio', 'M1Passive.hp_recovery_per_sec_by_max_hp_ratio',
  'M1Passive.interval', 'M1Passive.m1_revive_duration'];
const SKILLS = ['RangeAttack', 'PowerAttack', 'SummonFearpj', 'M2AOE'];
/** The area the boss pollutes for good when it moves on, in the level's own (unrelocated) coordinates. */
export const YURODSTVO_AREA = Object.freeze({ rows: [0, 7], cols: [15, 29] });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
const near = (a, b) => Math.abs(a - b) < 1e-6;
const branch = text => typeof text === 'string' && /^[a-z0-9_]+$/.test(text);
export const isYurodstvo = r => r?.prefabKey === YURODSTVO && r.key === YURODSTVO;

/** Every clause of the review by name (`yurodstvoNative` is their conjunction). */
export function yurodstvoChecks(r, n) {
  const bb = r?.talents?.bb ?? {}, str = r?.talents?.bbStr ?? {}, skills = r?.skills ?? [];
  const [range, power, summon, aoe] = skills;
  const record = isYurodstvo(r) && r.rank === 'BOSS' && r.applyWay === 'RANGED' && r.stats.motion === 'WALK' && r.stats.dmgType === 'arts'
    && r.stats.rawRangeRadius > 0 && r.stats.bat > 0
    && same(Object.keys(bb).sort(), KEYS) && same(Object.keys(str).sort(), ['M1Passive.branch_id', 'MovedShadowTile.range_id'])
    && str['MovedShadowTile.range_id'] === 'x-2' && branch(str['M1Passive.branch_id'])
    && bb['GuoDu.attack_speed'] < 0 && bb['GuoDu.attack_speed'] > -100
    && bb['M0Reborn.duration'] > 0 && bb['M0Reborn.hp_ratio'] > 0 && bb['M0Reborn.hp_ratio'] <= 1
    && bb['M1Passive.m1_revive_duration'] > 0 && bb['M1Passive.interval'] > 0 && bb['M1Passive.interval'] < bb['M1Passive.m1_revive_duration']
    && bb['M1Passive.hp_recovery_per_sec_by_max_hp_ratio'] === 1
    && bb['AttributeUpdate.base_attack_time'] > 0 && bb['AttributeUpdate.attack@atk_scale'] > 0
    && bb['HpRatioTriggerS2.hp_ratio'] > 0 && bb['HpRatioTriggerS2.hp_ratio'] < 1
    && bb['AttractMcreep.range_radius'] > 0 && bb['AttractMcreep.range_radius_1'] === bb['AttractMcreep.range_radius']
    && same(skills.map(s => s.prefabKey), SKILLS)
    && range.cooldown > 0 && range.initCooldown >= 0 && range.spCost === 0 && same(Object.keys(range.bb), ['atk_scale']) && range.bb.atk_scale > 0
    && power.cooldown === 0 && power.initCooldown === 0 && Number.isSafeInteger(power.spCost) && power.spCost > 0
    && same(Object.keys(power.bb), ['atk_scale']) && power.bb.atk_scale > 0
    && summon.cooldown > 0 && summon.initCooldown >= 0 && summon.spCost === 0 && !Object.keys(summon.bb).length
    && same(Object.keys(summon.bbStr ?? {}), ['branch_id']) && branch(summon.bbStr.branch_id)
    && aoe.cooldown === 0 && aoe.initCooldown === 0 && aoe.spCost === 0 && same(Object.keys(aoe.bb), ['atk_scale']) && aoe.bb.atk_scale > 0
    && same(r.abilities.map(a => a.text), TEXTS);
  if (!record) return { record: false };
  const T = k => n?.$template?.(k)?.eventToActions, ref = x => n?.$ref?.(x);
  const root = n?.[YURODSTVO]?.find(c => '_modes' in c), modes = (root?._modes ?? []).map(ref), [m0, m1, m2] = modes;
  if (!root || modes.length !== 3 || modes.some(m => !m)) return { record, modes: false };
  const buffs = name => (n?.[name] ?? []).flatMap(c => c._buffs ?? []);
  const has = (name, key) => (n?.[name] ?? []).find(c => key in c);
  // Mode 0.
  const attack0 = ref(m0._attack), trigger0 = ref(m0._attackTrigger);
  const powerCast = has('PowerAttack', '_projectileKey'), powerSkill = has('PowerAttack', '_castLikeAttack');
  const shot = n.$projectile?.('projectile_enemy_folchr'), powerShot = n.$projectile?.('projectile_enemy_folchr_power');
  const rangeCast = has('RangeAttack', '_animKey'), rangeSkill = has('RangeAttack', '_maxTriggerTime'), rangePick = ref(rangeCast?._selector);
  const fear = T(FEAR);
  const fog = has('FogProjectile', '_activeBuffs'), fogPick = ref(fog?._selector), domain = has('GuoDu', '_abilities');
  const shadow = T('folchr_m0_t[shadow_tile]')?.ON_OWNER_ROOT_TILE_CHANGED;
  const attract = (n?.AttractMcreep ?? []).filter(c => c._buffs?.length).map(c => c._buffs[0]);
  const core = T('folchr_t[attract_mcreep_core]')?.ON_BUFF_START;
  // Mode 1.
  const passive = buffs('M1Passive'), revive = T('folchr_m1[revive]');
  const area = revive?.ON_BUFF_TRIGGER?.[1];
  // Mode 2.
  const attack2 = ref(m2._attack), pick2 = ref(attack2?._selector), update = buffs('AttributeUpdate')[0];
  const ratio = T('folchr_m2_t[s2_trigger]'), summonSkill = has('SummonFearpj', '_maxTriggerTime');
  const aoeCast = has('M2AOE', '_animKey'), aoeSkill = has('M2AOE', '_maxTriggerTime'), aoePick = ref(aoeCast?._selector);
  const fearBuff = cast => (cast?._activeBuffs ?? []).map(b => [b.buffKey, b.templateKey, b.lifeTimeType, near(b.triggerInterval, .2)]);
  const circle = (pick, extra = {}) => pick?._targetSide === 2 && pick._targetMotion === 1 && !pick._buffKey && Object.entries(extra).every(([k, v]) => pick[k] === v);
  return { record, modes: true,
    root: root._sideTypeIndex === 1 && same((root._commonAbilities ?? []).map(ref).map(c => (c?._buffs ?? []).map(b => b.buffKey)), [['enemy_folchr_self_mark']]),
    attack: attack0?._animKey === 'Attack' && attack0._projectileKey === 'projectile_enemy_folchr' && attack0._damageType === 2 && attack0._atkScale === 1
      && !attack0._additionalTimes && trigger0?._triggers?.length === 2,
    sp: types(T('modify_sp[start]')?.ON_BUFF_START) === 'ModifySp',
    shots: !!shot && !!powerShot,
    power: powerCast?._projectileKey === 'projectile_enemy_folchr_power' && powerCast._damageType === 2 && powerCast._atkScaleKey === 'atk_scale'
      && powerSkill?._castLikeAttack === 1 && powerSkill._maxTriggerTime === -1,
    range: rangeCast?._animKey === 'Skill_1' && rangeCast._damageType === 2 && rangeCast._atkScaleKey === 'atk_scale' && !rangeCast._projectileKey
      && same(fearBuff(rangeCast), [[FEAR, FEAR, 2, true]]) && rangeSkill?._maxTriggerTime === -1 && circle(rangePick),
    fear: types(fear?.ON_BUFF_START) === 'IfElse' && type(fear.ON_BUFF_START[0]._conditionNode) === 'CheckContainsBuff'
      && same(fear.ON_BUFF_START[0]._conditionNode._buffKeys, [MINER_MARK])
      && (fear.ON_BUFF_START[0]._succeedNodes ?? []).some(x => type(x) === 'CreateBuff' && x._buff?.buffKey === 'fear'),
    reborn: (n?.M0Reborn ?? []).length === 1 && (n?.ReviveEnd ?? []).some(c => c._animKey === 'Die_End'),
    domain: domain?._abilities?.length === 2 && same((fog?._activeBuffs ?? []).map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [[DOMAIN_BUFF, 'empty', 1]])
      && near(fog._activeBuffs[0].blackboard.find(x => x.key === 'duration')?.value, .31) && fogPick?._targetSide === 2 && !!n.$projectile?.('projectile_folchr_m0_guodu')
      && same((fog._activeBuffs[0].attributes ?? fog._activeBuffs[0].attr)?.attributeModifiers?.map(m => [m.attributeType, m.formulaItem, m.loadFromBlackboard]), [[7, 0, 1]]),
    shadow: same(buffs('MovedShadowTile').map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['folchr_m0_t[shadow_tile]', 'folchr_m0_t[shadow_tile]', 2]])
      && types(shadow) === 'ModifyBlackboardStr,AssignRootTileToBB,Main16ChangeTileShadowViaRange,Main16ChangeTileShadowViaRange'
      && shadow[2]._toShadow === true && shadow[2]._useBbPosAsCenterPos === true && shadow[2]._centerPosKey === 'currentPos'
      && shadow[3]._toShadow === false && shadow[3]._centerPosKey === 'lastPos',
    attract: attract.length >= 1 && attract.every(b => b.buffKey === 'folchr_t[attract_mcreep]' && b.lifeTimeType === 2) && attract.some(b => near(b.triggerInterval, .5))
      && types(T('folchr_t[attract_mcreep]')?.ON_BUFF_TRIGGER) === 'CreateBuffUseAbilitySelector'
      && (n?.SelectMcreep ?? []).every(c => ref(c._selector)?._buffKey === MINER_MARK && !ref(c._selector)._buffKeyExcluded)
      && types(core) === 'CheckContainsBuff,IfNot,InsertCheckPointInRuntimeRoute' && same(core[0]._buffKeys, ['spawnp_t[stop_move]'])
      && core[2]._clearRouteBeforeInsert === true && core[2]._type === 'MOVE' && core[2]._checkReachable === true && near(core[2]._reachOffset.x, .3),
    transition: same(passive.map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.durationKey]), [['folchr_m1[passive]', 'empty', 2, 'duration'],
      ['folchr_m1[revive]', 'folchr_m1[revive]', 1, 'm1_revive_duration']])
      && same(passive[0].attributes.abnormalFlags, [5, 22, 3, 6])
      && types(revive?.ON_BUFF_START) === 'FinishCurrentWave' && types(revive.ON_BUFF_TRIGGER) === 'ModifyRuntimeRouteUseBranchRoute,Main16ChangeTileShadowViaRange'
      && area._useArea === true && area._toShadow === true && same([area._beginPosition.row ?? 0, area._beginPosition.col ?? 0], [YURODSTVO_AREA.rows[0], YURODSTVO_AREA.cols[0]])
      && same([area._endPosition.row ?? 0, area._endPosition.col ?? 0], [YURODSTVO_AREA.rows[1], YURODSTVO_AREA.cols[1]])
      && types(revive.ON_BUFF_FINISH) === 'TriggerAbility' && revive.ON_BUFF_FINISH[0]._abilityName === 'ReviveEnd'
      && !ref(m1._attack)?._animKey,
    attack2: attack2?._animKey === 'A_Attack' && attack2._damageType === 2 && !attack2._projectileKey && attack2._additionalTimes === 4
      && near(attack2._triggerDelta, .25) && attack2._atkScaleKey === 'atk_scale' && circle(pick2, { _maxNum: 1 }),
    update: update?.buffKey === 'folchr_m2_t[base_attack_time]' && update.lifeTimeType === 2
      && same((update.attributes ?? update.attr)?.attributeModifiers?.map(m => [m.attributeType, m.formulaItem, m.loadFromBlackboard]), [[8, 0, 1]]),
    ratio: types(ratio?.ON_BUFF_START) === 'MarkCurrentHpRatio' && types(ratio.ON_APPLIED_MODIFIER) === 'HpRatioTrigger,TriggerEnemySkill'
      && ratio.ON_APPLIED_MODIFIER[1]._skillName === 'M2AOE',
    summon: summonSkill?._maxTriggerTime === -1
      && types(T('folchr_m2_s1[summon]')?.ON_BUFF_START) === 'MoveNextLevelBranch' && T('folchr_m2_s1[summon]').ON_BUFF_START[0]._isLoop === true
      && T('folchr_m2_s1[summon]').ON_BUFF_START[0]._maxValidEnemyCount === -1,
    aoe: aoeCast?._animKey === 'Skill_1' && aoeCast._damageType === 2 && aoeCast._atkScaleKey === 'atk_scale' && !aoeCast._projectileKey
      && same(fearBuff(aoeCast), [[FEAR, FEAR, 2, true]]) && aoeSkill?._maxTriggerTime === -1 && circle(aoePick) };
}
export const yurodstvoNative = (r, n) => Object.values(yurodstvoChecks(r, n)).every(v => v === true);

export function yurodstvoParams(r) {
  const bb = r.talents.bb, str = r.talents.bbStr, skill = key => r.skills.find(s => s.prefabKey === key);
  const range = skill('RangeAttack'), power = skill('PowerAttack'), summon = skill('SummonFearpj'), aoe = skill('M2AOE');
  return { shotSpeed: 8, miner: { radius: bb['AttractMcreep.range_radius'], interval: .5, offset: .3 }, pollution: grids(str['MovedShadowTile.range_id']),
    domain: { aspd: bb['GuoDu.attack_speed'], hold: .31, tiles: grids('x-5') }, fearCheck: .2,
    cocoon: { cooldown: range.cooldown, init: range.initCooldown, scale: range.bb.atk_scale, radius: 1.7 },
    weight: { sp: power.spCost, scale: power.bb.atk_scale },
    reborn: { duration: bb['M0Reborn.duration'], hpRatio: bb['M0Reborn.hp_ratio'] },
    move: { duration: bb['M1Passive.m1_revive_duration'], at: bb['M1Passive.interval'], branchId: str['M1Passive.branch_id'], area: YURODSTVO_AREA },
    second: { bat: bb['AttributeUpdate.base_attack_time'], scale: bb['AttributeUpdate.attack@atk_scale'], hits: 5, gap: .25, reach: r.stats.rawRangeRadius },
    summon: { cooldown: summon.cooldown, init: summon.initCooldown, branchId: summon.bbStr.branch_id },
    chaos: { step: bb['HpRatioTriggerS2.hp_ratio'], scale: aoe.bb.atk_scale, radius: 1.7 } };
}

/** The two level branches the boss's data names: its route into the second arena, and the Cores it summons (a
 * sequence branch: one phase for each cast, looped). */
export function yurodstvoBranchBindings(level) {
  const data = (level?.enemyDbRefs ?? []).find(r => r.id === YURODSTVO);
  if (!data) return { route: [], sequence: [] };
  // The database's names, unless the stage's own data names others.
  const talent = (data.overwrittenData?.talentBlackboard ?? []).find(x => x.key === 'M1Passive.branch_id')?.valueStr;
  const skill = (data.overwrittenData?.skills ?? []).find(s => s.prefabKey === 'SummonFearpj')?.blackboard?.find(x => x.key === 'branch_id')?.valueStr;
  return { route: [talent ?? 'folchr_m2_route'], sequence: [skill ?? 'folchr_fearpj_route'] };
}

const part = note => ({ matchesRecord: isYurodstvo, covers: yurodstvoNative, note });
const timing = { cooldown: v => Number.isFinite(v) && v > 0, initCooldown: v => Number.isFinite(v) && v >= 0 };
export const YURODSTVO_FEATURES = Object.freeze({
  'talent:GuoDu': { ...part('Yurodstvo: both forms, the Domain, its move to the second arena and its skills (kind yurodstvo)'),
    nativeClaim: () => ({ wrappers: 4, active: 4 }), explains: text => TEXTS.includes(text),
    // H16-4 sets when the Cores are summoned.
    stageSkillTimingOverrides: { SummonFearpj: timing },
    ability: r => ({ kind: 'yurodstvo', params: () => yurodstvoParams(r) }) },
  'talent:M0Reborn': part('Yurodstvo: knocked out once, it comes back'),
  'talent:M1Passive': part('Yurodstvo: the move to the second arena'),
  'talent:AttributeUpdate': part('Yurodstvo: the slower five-hit attack of form 2'),
  'talent:HpRatioTriggerS2': part('Yurodstvo: Chaos of Nothingness at each fifth of its HP'),
  'talent:AttractMcreep': part('Yurodstvo: Miner Guerrillas nearby walk to it'),
  'talent:MovedShadowTile': part('Yurodstvo: the pollution around it'),
  'skill:RangeAttack': part('Yurodstvo: Cocoon of Ignorance'),
  // skill:PowerAttack (Weight of the Spirit and the Domain) is a shared key: enemy-wine-features.js dispatches to this review.
  'skill:SummonFearpj': part('Yurodstvo: the Cores it summons'),
  'skill:M2AOE': part('Yurodstvo: Chaos of Nothingness'),
});
