// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16's boss, the Rampaging Abnormal Manglerbeast `enemy_1571_mirbst` (PRTS 狂躁异质裂兽), levels 0 and 1.
// Reviewed from its pinned prefab and templates. Runtime: server/sim/content/arkpedia-enemy-mirbst.js.
//
// Three modes. Common to all: its own mark `enemy_mirbst_self_mark`, and `mirbst_a[record_damage]` (RecordDamageModifier:
// the damage each unit deals to it, which the Rockfall selector reads).
// - IncreasedDamage `mirbst_t[increased_damage]`: after it outputs damage, the damaged unit gets `mirbst_t[damge_scale]`
//   for `damage_scale_duration` (20 s): attack damage from a unit holding the mark is scaled by `damage_scale` (2).
// - HpRatioCtrl `mirbst_t[hp_ratio_ctrl]`: HP no lower than `min_hp_ratio` (0.2); when that changes damage it gains
//   `mirbst_t[invincible]` (INVINCIBLE), a derived buff. Form 2's passive ends both.
//
// Mode 0 (Default), form 1:
// - Combat on its blocker and Attack on one ground unit within its radius (1.0), each with `_additionalTimes` 1 (two
//   hits). The Attack selector takes both sides except units holding its own mark. `mirbst_m0_a[atk_scale]`: against
//   an enemy-side enemy unit the attack scale is `enemy_atk_scale` (2).
// - M0CrazyBonus: `attack_speed` (+200) and move speed x `move_speed` (2), and `mirbst_mx_t[resistance]`: Physical
//   and Arts damage taken x (1 - `damage_resistance`, 0.5).
// - `mirbst_m0_a[trace_trigger]`: taking damage sets the damage source as its trace target (the game's sandbox hunt:
//   compiled code; PRTS describes it).
// - RunController `mirbst_t[run_controller]`, checked every 0.1 s for `run_duration` (120 s): below `hp_ratio` (0.5),
//   or when it runs out, mode 1 and the skill StartRun.
//
// Mode 1, the flight: no attack, cannot be blocked. RunToNearestHole `mirbst_m1_t[run_hole]` takes the nearest
// reachable position of the stage's `map_position_list`, makes it the only checkpoint of its route, and on arrival
// swaps to the route of the level branch `branch_id`. `mirbst_m1_t[switch_mode]`: before it appears again, mode 2.
//
// Mode 2, form 2: one attack, blocked or not, on ground units of the opposing sides, `attack@max_target` (3) at once.
// - M2LimitCrazyBonus, for `duration` (60 s): ATK + `atk` (x2) and `mirbst_mx_t[resistance]` with its
//   `damage_resistance` (0.6).
// - ThrowStone (cooldown 20 s, first after 10 s): one operator (characters only), by the recorded damage; a
//   projectile for `atk_scale` (1.5) x ATK Physical and Stun for `stun` (10 s).
//
// Two string parameters, which each stage sets for itself: `RunToNearestHole.map_position_list`,
// "(row,col)|(row,col)…", and `RunToNearestHole.branch_id`.
export const RAMPAGING_BEAST = 'enemy_1571_mirbst';
const SELF_MARK = 'enemy_mirbst_self_mark';
const TEXTS = ['第一形态', '攻击为二连击，并使目标受到来自自身的伤害大幅提升',
  '狂怒，攻击无视敌我，且会寻找并攻击对自身造成伤害的单位，受到的物理与法术伤害大幅降低，攻击速度和移动速度大幅提升',
  '持续一定时间或生命值低于一定比例后退出狂怒状态并尝试逃跑', '第二形态', '短暂延迟后再度出现，维持一定时间的狂怒状态，期间受到的物理与法术伤害大幅降低，攻击力大幅提升',
  '攻击自身周围所有我方单位', '【落石】向全场对自身造成最多伤害的单位造成物理伤害并造成<$ba.stun>晕眩</>'];
const KEYS = ['AttackParam.attack@max_target', 'HpRatioCtrl.min_hp_ratio', 'IncreasedDamage.damage_scale', 'IncreasedDamage.damage_scale_duration',
  'M0CrazyBonus.attack@enemy_atk_scale', 'M0CrazyBonus.attack_speed', 'M0CrazyBonus.damage_resistance', 'M0CrazyBonus.move_speed',
  'M2LimitCrazyBonus.atk', 'M2LimitCrazyBonus.damage_resistance', 'M2LimitCrazyBonus.duration',
  'RunController.hp_ratio', 'RunController.run_duration', 'RunToNearestHole.delay'];
const HOLES = 'RunToNearestHole.map_position_list', BRANCH = 'RunToNearestHole.branch_id';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
const holes = text => typeof text === 'string' && /^\(\d+,\d+\)(?:\|\(\d+,\d+\))*$/.test(text);
const branch = text => typeof text === 'string' && /^[a-z0-9_]+$/.test(text);
export const isRampagingBeast = r => r?.prefabKey === RAMPAGING_BEAST && r.key === RAMPAGING_BEAST;

export function rampagingBeastNative(r, n) {
  const bb = r?.talents?.bb ?? {}, str = r?.talents?.bbStr ?? {}, [run, stone] = r?.skills ?? [];
  const frac = k => bb[k] > 0 && bb[k] < 1, pos = k => bb[k] > 0;
  if (!isRampagingBeast(r) || r.rank !== 'BOSS' || r.applyWay !== 'MELEE' || r.stats.motion !== 'WALK' || r.stats.rawRangeRadius !== 1
    || !same(Object.keys(bb).sort(), KEYS) || !same(Object.keys(str).sort(), [BRANCH, HOLES]) || !holes(str[HOLES]) || !branch(str[BRANCH])
    || !['M0CrazyBonus.damage_resistance', 'M2LimitCrazyBonus.damage_resistance', 'RunController.hp_ratio', 'HpRatioCtrl.min_hp_ratio'].every(frac)
    || !KEYS.every(pos) || !Number.isSafeInteger(bb['AttackParam.attack@max_target'])
    || r.skills?.length !== 2 || run.prefabKey !== 'StartRun' || run.cooldown !== 0 || run.initCooldown !== 0 || Object.keys(run.bb).length
    || stone.prefabKey !== 'ThrowStone' || !(stone.cooldown > 0) || !(stone.initCooldown >= 0) || stone.spCost !== 0
    || !same(Object.keys(stone.bb).sort(), ['atk_scale', 'stun']) || !(stone.bb.atk_scale > 0) || !(stone.bb.stun > 0)
    || !same(r.abilities.map(a => a.text), TEXTS)) return false;
  const T = k => n?.$template?.(k)?.eventToActions, ref = x => n?.$ref?.(x);
  const root = n?.[RAMPAGING_BEAST]?.find(c => '_modes' in c), modes = (root?._modes ?? []).map(ref);
  const [m0, m1, m2] = modes;
  if (!root || root._sideTypeIndex !== 1 || root._blockVolume !== 1 || modes.length !== 3 || modes.some(m => !m)) return false;
  const buffsOf = c => (c?._buffs ?? []).map(b => b.buffKey), named = name => (n?.[name] ?? []).find(c => c._buffs?.length);
  const selectorOf = trigger => (trigger ? n.$siblings(trigger) : []).find(c => '_targetSide' in c);
  const hit = (a, anim, times) => a?._animKey === anim && a._damageType === 1 && a._atkScaleKey === 'atk_scale' && a._atkScale === 1
    && !a._projectileKey && (a._additionalTimes ?? 0) === times;
  const common = (root._commonAbilities ?? []).map(ref);
  // Mode 0.
  const combat0 = ref(m0._combat), attack0 = ref(m0._attack), pick0 = selectorOf(ref(m0._attackTrigger));
  const crazy = named('M0CrazyBonus')?._buffs ?? [], scale = T('mirbst_m0_a[atk_scale]')?.ON_CALCULATE_DAMAGE, resist = T('mirbst_mx_t[resistance]')?.ON_TAKE_DAMAGE;
  const control = named('RunController')?._buffs?.[0], running = T('mirbst_t[run_controller]');
  const trace = T('mirbst_m0_a[trace_trigger]')?.ON_TAKE_DAMAGE;
  // Mode 1.
  const hole = T('mirbst_m1_t[run_hole]'), back = T('mirbst_m1_t[switch_mode]')?.ON_BEFORE_APPEAR;
  // Mode 2.
  const attack2 = ref(m2._attack), pick2 = n.$ref(attack2?._selector) ?? selectorOf(ref(m2._attackTrigger));
  const second = named('M2LimitCrazyBonus')?._buffs ?? [], general2 = (m2._generalAbilities ?? []).map(ref);
  const cast = (n?.ThrowStone ?? []).find(c => c._projectileKey), wrapper = (n?.ThrowStone ?? []).find(c => '_maxTriggerTime' in c);
  const pickStone = ref(cast?._selector);
  // The two that last its whole life.
  const more = T('mirbst_t[increased_damage]')?.ON_AFTER_OUTPUT_DAMAGE, scaled = T('mirbst_t[damge_scale]')?.ON_TAKE_DAMAGE;
  const lock = T('mirbst_t[hp_ratio_ctrl]')?.ON_TAKE_DAMAGE, unlock = T('mirbst_m2_a[finish_invincible]')?.ON_BUFF_START;
  return same(common.map(buffsOf), [[SELF_MARK, 'mirbst_a[effect_1]'], ['mirbst_a[record_damage]']])
    && types(T('mirbst_a[record_damage]')?.ON_APPLIED_MODIFIER) === 'RecordDamageModifier'
    && hit(combat0, 'Attack', 1) && hit(attack0, 'Attack', 1) && combat0 !== attack0
    && pick0?._targetSide === 3 && pick0._targetMotion === 1 && pick0._maxNum === 1 && pick0._buffKey === SELF_MARK && pick0._buffKeyExcluded === 1
    && types(scale) === 'IfTargetSide,IfTarget,AtkScaleUp' && scale[0]._sideMask === 'ENEMY' && scale[1]._unitType === 'ENEMY' && scale[2]._atkScaleKey === 'enemy_atk_scale'
    && same(crazy.map(b => [b.buffKey, b.templateKey]), [['mirbst_m0_t[crazy]', 'empty'], ['mirbst_m0_t[resistance]', 'mirbst_mx_t[resistance]']])
    && same(crazy[0].attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem, m.loadFromBlackboard]), [[7, 0, 1], [6, 3, 1]])
    && types(resist) === 'DamageScale' && resist[0]._damageMask === 'PHYSICAL_AND_MAGICAL' && resist[0]._isOneMinus === true && resist[0]._filterDamageType === true
    && types(trace) === 'SandboxSetEnemyTraceTarget' && trace[0]._targetType === 'MODIFIER_SOURCE'
    && control?.templateKey === 'mirbst_t[run_controller]' && control.lifeTimeType === 1 && control.durationKey === 'run_duration' && Math.abs(control.triggerInterval - .1) < 1e-6
    && types(running?.ON_BUFF_TRIGGER) === 'FilterByTargetHpRatio,BlackboardAdd,SwitchMode,TriggerEnemySkill,FinishBuff'
    && running.ON_BUFF_TRIGGER[0]._condType === 'LT' && running.ON_BUFF_TRIGGER[2]._modeIndex === 1 && running.ON_BUFF_TRIGGER[3]._skillName === 'StartRun'
    && types(running.ON_BUFF_FINISH) === 'SandboxEnableTraceTarget,FilterByBlackboardValue,SwitchMode,TriggerEnemySkill,FinishBuff'
    && running.ON_BUFF_FINISH[2]._modeIndex === 1 && running.ON_BUFF_FINISH[3]._skillName === 'StartRun'
    // Mode 1: no attack of its own, and the two buffs that take it to a hole and back.
    && !ref(m1._combat) && !ref(m1._attack)?._animKey
    && same(buffsOf(named('RunToNearestHole')), ['mirbst_m1_t[run_hole]', 'mirbst_m1_t[switch_mode]'])
    && types(hole?.ON_BUFF_START) === 'AssignSpecificPositionAmongPositionListToBlackboard,InsertCheckPointInRuntimeRoute'
    && hole.ON_BUFF_START[0]._positionListKey === 'map_position_list' && hole.ON_BUFF_START[0]._filterType === 'NEAREST_TO_TARGET' && hole.ON_BUFF_START[0]._checkReachable === true
    && hole.ON_BUFF_START[1]._clearRouteBeforeInsert === true && hole.ON_BUFF_START[1]._type === 'MOVE'
    && types(hole.ON_BUFF_TRIGGER).endsWith('ModifyRuntimeRouteUseBranchRoute,FinishBuff')
    && types(back) === 'SwitchMode,FinishBuff' && back[0]._modeIndex === 2
    // Mode 2.
    && ref(m2._combat) === attack2 && attack2?._animKey === 'Attack_2' && attack2._damageType === 1 && !attack2._projectileKey && !attack2._additionalTimes
    && pick2?._targetSide === 2 && pick2._targetMotion === 1 && pick2._maxTargetKey === 'max_target'
    && same(second.map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.durationKey]), [['mirbst_m2_t[crazy]', 'mirbst_m2_t[crazy]', 1, 'duration'],
      ['mirbst_m2_t[resistance]', 'mirbst_mx_t[resistance]', 1, 'duration'], ['mirbst_m2_t[effect_manager]', 'mirbst_m2_t[effect_manager]', 2, 'duration']])
    && same(second[0].attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem, m.loadFromBlackboard]), [[1, 1, 1]])
    && general2.some(c => same(buffsOf(c), ['mirbst_m2_a[finish_invincible]']))
    && types(unlock) === 'FinishBuffsById' && unlock[0]._buffKey === 'mirbst_t[hp_ratio_ctrl]'
    && !!cast && cast._projectileKey === 'projectile_enemy_mirbst_s' && cast._damageType === 1 && cast._atkScaleKey === 'atk_scale'
    && same((cast._activeBuffs ?? []).map(b => b.buffKey), ['stun'])
    && pickStone?._characterOnly === 1 && pickStone._damageRecorderBuffKey === 'mirbst_a[record_damage]' && pickStone._targetMotion === 1
    && wrapper?._maxTriggerTime === -1
    // Whole life.
    && types(more) === 'CreateBuff' && more[0]._buff.buffKey === 'mirbst_t[damge_scale]' && more[0]._buff.durationKey === 'damage_scale_duration' && more[0]._buffOwner === 'MODIFIER_TARGET'
    && types(scaled) === 'CheckContainsBuff,DamageScale' && same(scaled[0]._buffKeys, [SELF_MARK]) && scaled[0]._targetType === 'MODIFIER_SOURCE'
    && scaled[1]._damageMask === 'ANY_ATTACK_EXCEPT_ELEMENT' && !scaled[1]._isOneMinus
    && types(lock) === 'HpNoLessThanCertainPercentModifier,CheckContainsBuff,IfNot,CreateBuff' && same(lock[3]._buff.attributes?.abnormalFlags, ['INVINCIBLE']);
}

export function rampagingBeastParams(r) {
  const bb = r.talents.bb, str = r.talents.bbStr ?? {}, stone = r.skills[1];
  const list = str[HOLES].split('|').map(x => x.slice(1, -1).split(',').map(Number));
  // `swing`: how long it stands for an attack. Its clip lengths are not extracted; one second, or its interval if shorter.
  return { reach: r.stats.rawRangeRadius, swing: 1,
    rage: { aspd: bb['M0CrazyBonus.attack_speed'], move: bb['M0CrazyBonus.move_speed'], reduction: bb['M0CrazyBonus.damage_resistance'] },
    enemyScale: bb['M0CrazyBonus.attack@enemy_atk_scale'],
    mark: { scale: bb['IncreasedDamage.damage_scale'], duration: bb['IncreasedDamage.damage_scale_duration'] },
    lock: bb['HpRatioCtrl.min_hp_ratio'],
    flee: { hpRatio: bb['RunController.hp_ratio'], after: bb['RunController.run_duration'], holes: list, branchId: str[BRANCH] },
    second: { atk: bb['M2LimitCrazyBonus.atk'], reduction: bb['M2LimitCrazyBonus.damage_resistance'], duration: bb['M2LimitCrazyBonus.duration'],
      targets: bb['AttackParam.attack@max_target'] },
    stone: { cooldown: stone.cooldown, init: stone.initCooldown, scale: stone.bb.atk_scale, stun: stone.bb.stun } };
}

/** The level branch the boss's stage data names: the route it takes after reaching a hole. */
export function rampagingBeastBranchBindings(level) {
  const ref = (level?.enemyDbRefs ?? []).find(r => r.id === RAMPAGING_BEAST);
  const row = (ref?.overwrittenData?.talentBlackboard ?? []).find(x => x.key === BRANCH);
  return row?.valueStr ? [row.valueStr] : [];
}

const part = note => ({ matchesRecord: isRampagingBeast, covers: rampagingBeastNative, note });
export const RAMPAGING_BEAST_FEATURES = Object.freeze({
  'talent:M0CrazyBonus': { ...part('Rampaging Abnormal Manglerbeast: both forms, its flight between them and Rockfall (kind rampagingBeast)'),
    nativeClaim: () => ({ wrappers: 2, active: 6 }), explains: text => TEXTS.includes(text),
    // Each stage names its own flight tiles and return branch.
    stageStringOverrides: { [HOLES]: holes, [BRANCH]: branch },
    ability: r => ({ kind: 'rampagingBeast', params: () => rampagingBeastParams(r) }) },
  'talent:RunController': part('Rampaging Abnormal Manglerbeast: when its first rage ends'),
  'talent:RunToNearestHole': part('Rampaging Abnormal Manglerbeast: the flight to a hole and the return'),
  'talent:M2LimitCrazyBonus': part('Rampaging Abnormal Manglerbeast: the second rage'),
  'talent:IncreasedDamage': part('Rampaging Abnormal Manglerbeast: units it has damaged take more from it'),
  'talent:HpRatioCtrl': part('Rampaging Abnormal Manglerbeast: the HP lock of form 1'),
  'skill:StartRun': part('Rampaging Abnormal Manglerbeast: the start of its flight'),
  'skill:ThrowStone': part('Rampaging Abnormal Manglerbeast: Rockfall'),
});
