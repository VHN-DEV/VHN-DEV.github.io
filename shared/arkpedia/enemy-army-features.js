// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16, the Ursus army's soldiers. Each is reviewed from its pinned prefab and templates. Runtime:
// server/sim/content/arkpedia-enemy-army.js.
//
// Army Infiltrator `enemy_10120_uaghst` (PRTS 集团军潜行兵) and Army Phantom `enemy_10120_uaghst_2` (集团军幽灵兵):
// - Cannot be blocked (the handbook line).
// - Attack: the selector takes one ground unit holding `mark_neutral[effect]` within its radius (1.0), so it attacks only
//   neutral units (PRTS: Ursus civilians, Talulah the Fighter and Miner Guerrillas) and never an operator.
// - BlockMcreep `mainline16_g[block_mcreep]`, every 0.3 s: while it engages fewer than `block_mcreep_cnt` Miner
//   Guerrillas, the nearest ground one holding `enemy_mcreep_able_to_be_blocked` inside a circle of `range_radius`
//   (0.9) gets `block_mcreep[to_mcreep]`: UNMOVABLE, and the soldier gets `block_mcreep[stack]`, also UNMOVABLE.
//   Both stand and fight. That buff checks every 0.3 s that the Miner Guerrilla is still within `range_radius` +
//   `range_radius_add` (1.0), and ends otherwise or when the soldier is gone (a derived buff); the Miner Guerrilla
//   can then be engaged again.
//
// Army Shieldguard `enemy_10124_uashld` (集团军盾卫) and Army Veteran Shieldguard `enemy_10124_uashld_2` (集团军中坚盾卫):
// - Taunt level 1 in the record (the handbook's "more likely to be attacked").
// - Two attacks, both Physical at its ATK: Combat (Attack_A) on the operator blocking it, and Attack (Attack_B) on one
//   marked neutral ground unit within its radius (1.0).
// - BlockMcreep as above, with `block_mcreep_cnt` 3.
// - ExtraPower `uashld_t[limit_damage]`: while it holds the commander's order `enemy_uacomd_extra_power`, Physical and
//   Arts damage it takes is scaled by 1 - `damage_resistance` (0.4). `uashld_a[extra_effect]` only shows that state.
//
// Army Mobile Crossbowman `enemy_10121_uasnip` (集团军机动弩手) and Army Elite Crossbowman `enemy_10121_uasnip_2`
// (集团军精锐弩手):
// - Attack: a Physical bolt (`projectile_enemy_uasnip`, a plain projectile) at ATK x `atk_scale_2` (2.5) on one ground
//   unit in range. Its trigger also needs the buff `uasnip_no_ally_nearby_able_attack`.
// - Combat (animation Skill): a Physical strike at its ATK on the operator blocking it.
// - ExtraPowerListener `uasnip_t[power_listener]`, every 0.1 s: that buff is removed while a player-side unit, or a
//   neutral unit holding `enemy_mcreep_self_mark`, is within `radius_1` (1.5) of it, and given back otherwise. While it
//   holds the commander's order the circle is `radius_2` (0.5).
//
// Army Frontline Commander `enemy_10125_uacomd` (集团军前线指挥员) and Army Senior Commander `enemy_10125_uacomd_2`
// (集团军核心指挥官):
// - Combat on its blocker, Attack on one marked neutral ground unit within its radius (1.0), as the Shieldguard.
// - BlockMcreep with `block_mcreep_cnt` 1.
// - AuraOverseeBattle: while it is on the field, every ground unit holding `enemy_field_army_self_mark` holds
//   `enemy_uacomd_extra_power`, the commander's order (removed when the ability is gone). It carries no such mark.
//
// Army Light Artillery `enemy_10122_uacann` (集团军轻型火炮) and Army Heavy Artillery `enemy_10122_uacann_2`
// (集团军重型火炮):
// - Attack, blocked or not: a shell (`projectile_enemy_uacann`) for Physical damage of its ATK on one ground unit in
//   range (10). PRTS: the shell hits every unit within `projectile_range` (1.0) of the target.
// - `uacann_ma[emit_projectile]`: where the shell hits its target it leaves `projectile_enemy_uacann_range`, a
//   circle of 1.5 for `projectile_life_time` (3 s). A ground unit inside holds `uacann_ma[range_damage]`: `value`
//   (100; 150) fixed Arts damage every 1 s. Areas stack.
// - Its trigger tries, first, a selector of units holding `enemy_mcreep_self_mark` that needs the commander's order,
//   then the plain selector: under the order it prefers Miner Guerrillas.
//
// Fortbreaker `enemy_10123_uareap` (破城者) and Fortbreaker Mk-II `enemy_10123_uareap_2` (破城者·Ⅱ型). The Mk-II's record
// has two more talents, AttackParam (`attack@max_target` 3) and KillBonusAura; its prefab has no object of either
// name and the same components as the base one, and PRTS describes it exactly as the base one. They are carried as
// dormant.
// - `_blockVolume` 3: it takes three block.
// - Attack: a Physical bolt (`projectile_enemy_uareap`, one target) at its ATK on one ground unit in range (1.7).
//   Combat: a Physical strike on its blocker.
// - BlockMcreep with `block_mcreep_cnt` 3.
// - Skill SkyProjectile (cooldown 10 s, first after 5 s; needs a ground unit in range): `uareap_s[assign_addition_cnt]`
//   sets the number of missiles to 3, or 6 under the commander's order; MainMultiRangedAttack fires them 0.2 s apart.
//   Each (`projectile_enemy_uareap_skill`) deals Physical damage of `atk_scale` (0.7) x ATK to every ground unit
//   within 1.1 of where it lands.
import { NEUTRAL_MARK } from './enemy-miner-guerrilla-features.js';
import { isAbnormal, abnormalNative, abnormalBarrierFeature } from './enemy-abnormal-features.js';
import { isRampagingBeast, rampagingBeastNative } from './enemy-mirbst-features.js';
import { STUPOR_CORE, isStuporCore, stuporCoreNative } from './enemy-stupor-features.js';

export const ARMY_INFILTRATOR = 'enemy_10120_uaghst', ARMY_PHANTOM = 'enemy_10120_uaghst_2';
export const ARMY_SHIELDGUARDS = Object.freeze(['enemy_10124_uashld', 'enemy_10124_uashld_2']);
export const ARMY_CROSSBOWMEN = Object.freeze(['enemy_10121_uasnip', 'enemy_10121_uasnip_2']);
export const ARMY_COMMANDERS = Object.freeze(['enemy_10125_uacomd', 'enemy_10125_uacomd_2']);
export const ARMY_ARTILLERY = Object.freeze(['enemy_10122_uacann', 'enemy_10122_uacann_2']);
export const FORTBREAKER = 'enemy_10123_uareap', FORTBREAKER_MK2 = 'enemy_10123_uareap_2';
const DORMANT_MK2 = ['AttackParam.attack@max_target', 'KillBonusAura.attack_speed', 'KillBonusAura.hp_ratio', 'KillBonusAura.max_stack_cnt'];
export const ARMY_ORDER = 'enemy_uacomd_extra_power', MINER_SELF_MARK = 'enemy_mcreep_self_mark', ARMY_SELF_MARK = 'enemy_field_army_self_mark';
const COMMAND_TEXT = '给予战场中集团军敌人<@eb.key>指令</>';
const SHELL_TEXT = '攻击会留下燃烧区域', SHELL_ORDER_TEXT = '受到指挥官<@eb.key>指令</>时优先攻击<矿工游击队>';
const FORT_TEXT = n => `只能被阻挡数大于等于3的单位阻挡，${`能和${n}名<矿工游击队>交战`}`, MISSILE_TEXT = '发射数枚飞弹造成范围伤害', MISSILE_ORDER_TEXT = '受到指挥官<@eb.key>指令</>时飞弹数量增加';
const UNBLOCKABLE_TEXT = '无法被阻挡', ENGAGE_TEXT = n => `能和${n}名<矿工游击队>交战`;
const SHIELD_TEXT = n => `容易受到我方单位的攻击，${ENGAGE_TEXT(n)}`, SHIELD_ORDER_TEXT = '受到指挥官<@eb.key>指令</>时受到伤害降低';
const BOW_TEXT = '周围有我方单位或<矿工游击队>时被干扰，无法进行远程攻击', BOW_ORDER_TEXT = '受到指挥官<@eb.key>指令</>时干扰范围缩小';
const ENGAGE_KEYS = ['BlockMcreep.block_mcreep_cnt', 'BlockMcreep.range_radius', 'BlockMcreep.range_radius_add'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
const own = (r, keys) => r?.prefabKey === r?.key && keys.includes(r.key);
export const isArmyInfiltrator = r => own(r, [ARMY_INFILTRATOR, ARMY_PHANTOM]);
export const isArmyShieldguard = r => own(r, ARMY_SHIELDGUARDS);
export const isArmyCrossbowman = r => own(r, ARMY_CROSSBOWMEN);
export const isArmyCommander = r => own(r, ARMY_COMMANDERS);
export const isArmyArtillery = r => own(r, ARMY_ARTILLERY);
export const isFortbreaker = r => own(r, [FORTBREAKER, FORTBREAKER_MK2]);
const isEngager = r => isArmyInfiltrator(r) || isArmyShieldguard(r) || isArmyCommander(r) || isFortbreaker(r) || isAbnormal(r);
const buffKeys = (n, name) => (n?.[name] ?? []).flatMap(c => c._buffs ?? []).map(b => b.buffKey).sort();
const root = (r, n) => { const o = n?.[r.key]?.[0]; return !!o && o._sideTypeIndex === 1 && o._modes?.length === 1; };
const physical = (a, anim, scaleKey = 'atk_scale') => a?._animKey === anim && a._damageType === 1 && a._atkScaleKey === scaleKey && a._atkScale === 1;
// The selector beside the attack trigger: one ground unit of the opposing sides, optionally only one holding `mark`.
const attackSelector = (n, mark) => {
  const trigger = n?.$ref?.((n?.Default ?? [])[0]?._attackTrigger);
  const selector = (trigger ? n.$siblings(trigger) : []).find(c => '_targetSide' in c);
  return selector?._targetSide === 2 && selector._targetMotion === 1 && selector._maxNum === 1 && (selector._buffKey || '') === mark ? trigger : null;
};

// The radius of a projectile's own circle: the one collider among its rows that is not a point.
const areaRadius = (n, key) => { const rows = (n?.$projectile?.(key) ?? []).filter(c => c.m_Radius > .01); return rows.length === 1 ? rows[0].m_Radius : NaN; };

// mainline16_g[block_mcreep] and block_mcreep[to_mcreep], shared by every soldier that engages Miner Guerrillas.
export function engageNative(r, n) {
  const bb = r?.talents?.bb ?? {};
  if (!(Number.isSafeInteger(bb['BlockMcreep.block_mcreep_cnt']) && bb['BlockMcreep.block_mcreep_cnt'] >= 1)
    || !(bb['BlockMcreep.range_radius'] > 0) || !(bb['BlockMcreep.range_radius_add'] >= 0)) return false;
  const T = k => n?.$template?.(k)?.eventToActions;
  const engage = (n?.Passive ?? []).flatMap(c => c._buffs ?? []).find(b => b.buffKey === 'mainline16_g[block_mcreep]');
  const nearest = n?.$ref?.((n?.SelectNearestMcreep ?? [])[0]?._selector);
  const run = T('mainline16_g[block_mcreep]')?.ON_BUFF_TRIGGER, hold = T('block_mcreep[to_mcreep]');
  return !!engage && Math.abs(engage.triggerInterval - .3) < 1e-6 && engage.triggerLifeType === 2
    && nearest?._targetMotion === 1 && nearest._maxNum === 1 && nearest._buffKey === 'enemy_mcreep_able_to_be_blocked'
    && types(run) === 'FilterByBuffStackCount,CreateBuffUseAbilitySelector'
    && run[0]._buffKey === 'block_mcreep[stack]' && run[0]._stackCountKey === 'block_mcreep_cnt' && run[0]._condType === 'LT'
    && run[1]._abilityName === 'SelectNearestMcreep' && run[1]._buff.templateKey === 'block_mcreep[to_mcreep]'
    && same(run[1]._buff.attributes?.abnormalFlags, ['UNMOVABLE']) && run[1]._isDerivedBuff === true && run[1]._finishDerivedBuffIfParentFinish === true
    && Math.abs(run[1]._buff.triggerInterval - .3) < 1e-6
    && types(hold?.ON_BUFF_START) === 'CreateBuff,FinishBuffsById,BlackboardAdd'
    && hold.ON_BUFF_START[0]._buff.buffKey === 'block_mcreep[stack]' && same(hold.ON_BUFF_START[0]._buff.attributes?.abnormalFlags, ['UNMOVABLE'])
    && hold.ON_BUFF_START[0]._buffOwner === 'BUFF_SOURCE' && hold.ON_BUFF_START[1]._buffKey === 'enemy_mcreep_able_to_be_blocked'
    && hold.ON_BUFF_START[2]._blackboardKey === 'range_radius' && hold.ON_BUFF_START[2]._additionKey === 'range_radius_add'
    && types(hold.ON_BUFF_TRIGGER) === 'CheckTargetInRange,IfNot,FinishBuff' && hold.ON_BUFF_TRIGGER[0]._checkRadius === true
    && types(hold.ON_BUFF_FINISH) === 'CreateBuff,CreateBuff' && hold.ON_BUFF_FINISH[1]._buff.buffKey === 'enemy_mcreep_able_to_be_blocked';
}

export function armyInfiltratorNative(r, n) {
  const bb = r?.talents?.bb ?? {};
  if (!isArmyInfiltrator(r) || r.stats.motion !== 'WALK' || r.stats.rawRangeRadius !== 1 || r.applyWay !== 'NONE' || r.skills.length
    || !same(Object.keys(bb).sort(), ENGAGE_KEYS)
    || !same(r.abilities.map(a => a.text), [UNBLOCKABLE_TEXT, ENGAGE_TEXT(bb['BlockMcreep.block_mcreep_cnt'])])) return false;
  const attack = (n?.Attack ?? [])[0];
  return root(r, n) && engageNative(r, n) && !n.Combat
    && same(buffKeys(n, 'Passive'), ['enemy_field_army_self_mark', 'mainline16_g[block_mcreep]'])
    && physical(attack, 'Attack') && !attack._projectileKey && !!attackSelector(n, NEUTRAL_MARK);
}

export function armyShieldguardNative(r, n) {
  const bb = r?.talents?.bb ?? {}, dr = bb['ExtraPower.damage_resistance'];
  if (!isArmyShieldguard(r) || r.stats.motion !== 'WALK' || r.stats.rawRangeRadius !== 1 || r.applyWay !== 'MELEE' || r.skills.length
    || r.stats.tauntLevel !== 1 || !(dr > 0 && dr < 1) || !same(Object.keys(bb).sort(), [...ENGAGE_KEYS, 'ExtraPower.damage_resistance'])
    || !same(r.abilities.map(a => a.text), [SHIELD_TEXT(bb['BlockMcreep.block_mcreep_cnt']), SHIELD_ORDER_TEXT])) return false;
  const combat = (n?.Combat ?? [])[0], attack = (n?.Attack ?? [])[0];
  const limit = n?.$template?.('uashld_t[limit_damage]')?.eventToActions, shown = n?.$template?.('uashld_a[extra_effect]')?.eventToActions;
  const take = limit?.ON_TAKE_DAMAGE, show = shown?.ON_BUFF_TRIGGER;
  return root(r, n) && engageNative(r, n)
    && same(buffKeys(n, 'Passive'), ['enemy_field_army_self_mark', 'mainline16_g[block_mcreep]', 'uashld_a[extra_effect]'])
    && same(buffKeys(n, 'ExtraPower'), ['uashld_t[limit_damage]'])
    && physical(combat, 'Attack_A') && !combat._projectileKey && physical(attack, 'Attack_B') && !attack._projectileKey
    && !!attackSelector(n, NEUTRAL_MARK)
    && same(Object.keys(limit ?? {}), ['ON_TAKE_DAMAGE']) && types(take) === 'CheckContainsBuff,DamageScale'
    && same(take[0]._buffKeys, [ARMY_ORDER]) && take[0]._targetType === 'BUFF_OWNER'
    && take[1]._filterDamageType === true && take[1]._damageMask === 'PHYSICAL_AND_MAGICAL' && take[1]._isOneMinus === true
    && take[1]._filterApplyWay === false && take[1]._filterModifierKey === false && !take[1]._customKey
    // The second passive buff only adds and removes an empty marker for the effect.
    && same(Object.keys(shown ?? {}), ['ON_BUFF_TRIGGER']) && types(show) === 'IfElse'
    && types(show[0]._succeedNodes) === 'CheckContainsBuff,IfNot,CreateBuff' && show[0]._succeedNodes[2]._buff.templateKey === 'empty'
    && types(show[0]._failNodes) === 'FinishBuffsById';
}

// One interference check of uasnip_t[power_listener]: either kind of unit inside the circle `radiusKey` ends the
// buff that allows the ranged attack; with neither it is given back.
const ABLE = 'uasnip_no_ally_nearby_able_attack';
function interference(node, radiusKey) {
  const c = node?._conditionsNode ?? [], give = node?._failNodes?.at(-1);
  return type(node) === 'IfConditions' && node._isAnd === false && c.length === 2
    && c.every(x => type(x) === 'CheckHasUnitInRange' && x._targetType === 'BUFF_OWNER' && x._checkRadius === true && x._radiusKey === radiusKey
      && x._checkRangeId === false && x._checkSideType === true)
    && c[0]._targetSide === 'ALLY' && c[0]._checkContainsBuff === false
    && c[1]._targetSide === 'NEUTRAL' && c[1]._checkContainsBuff === true && c[1]._buffKey === MINER_SELF_MARK
    && types(node._succeedNodes) === 'FinishBuffsById' && node._succeedNodes[0]._buffKey === ABLE
    && types(node._failNodes) === 'CheckContainsBuff,IfNot,CreateBuff' && give._buff.buffKey === ABLE && give._buff.templateKey === 'empty';
}

export function armyCrossbowmanNative(r, n) {
  const bb = r?.talents?.bb ?? {}, K = 'ExtraPowerListener.';
  if (!isArmyCrossbowman(r) || r.stats.motion !== 'WALK' || !(r.stats.rawRangeRadius > 0) || r.applyWay !== 'RANGED' || r.skills.length
    || !same(Object.keys(bb).sort(), [K + 'attack@atk_scale_2', K + 'radius_1', K + 'radius_2'])
    || !(bb[K + 'attack@atk_scale_2'] > 0) || !(bb[K + 'radius_2'] > 0) || !(bb[K + 'radius_1'] >= bb[K + 'radius_2'])
    || !same(r.abilities.map(a => a.text), [BOW_TEXT, BOW_ORDER_TEXT])) return false;
  const combat = (n?.Combat ?? [])[0], attack = (n?.Attack ?? [])[0], trigger = attackSelector(n, '');
  const listen = (n?.ExtraPowerListener ?? []).flatMap(c => c._buffs ?? [])[0];
  const events = n?.$template?.('uasnip_t[power_listener]')?.eventToActions, run = events?.ON_BUFF_TRIGGER;
  const bolt = n?.$projectile?.('projectile_enemy_uasnip') ?? [];
  return root(r, n) && same(buffKeys(n, 'Passive'), ['enemy_field_army_self_mark'])
    && same(buffKeys(n, 'ExtraPowerListener'), ['uasnip_t[power_listener]'])
    && Math.abs(listen.triggerInterval - .1) < 1e-6 && listen.triggerLifeType === 2
    && physical(combat, 'Skill') && !combat._projectileKey
    && physical(attack, 'Attack', 'atk_scale_2') && attack._projectileKey === 'projectile_enemy_uasnip'
    && !!trigger && trigger._checkContainBuffs === 1 && same(trigger._buffKeys, [ABLE]) && trigger._excludeBuffs === 0
    // A plain bolt: it adds no buff and hits only the unit it was fired at.
    && bolt.length === 3 && bolt.every(c => !c._buffs?.length && !c._actionController?._extraBuffsInTheEnd?.length)
    && same(Object.keys(events ?? {}), ['ON_BUFF_TRIGGER']) && types(run) === 'IfElse'
    && type(run[0]._conditionNode) === 'CheckContainsBuff' && same(run[0]._conditionNode._buffKeys, [ARMY_ORDER])
    && types(run[0]._succeedNodes) === 'IfElse,IfConditions' && interference(run[0]._succeedNodes[1], 'radius_2')
    && types(run[0]._failNodes) === 'FinishBuffsById,AlwaysNext,IfConditions' && interference(run[0]._failNodes[2], 'radius_1');
}

export function armyCommanderNative(r, n) {
  const bb = r?.talents?.bb ?? {};
  if (!isArmyCommander(r) || r.stats.motion !== 'WALK' || r.stats.rawRangeRadius !== 1 || r.applyWay !== 'MELEE' || r.skills.length
    || !same(Object.keys(bb).sort(), ENGAGE_KEYS)
    || !same(r.abilities.map(a => a.text), [COMMAND_TEXT, ENGAGE_TEXT(bb['BlockMcreep.block_mcreep_cnt'])])) return false;
  const combat = (n?.Combat ?? [])[0], attack = (n?.Attack ?? [])[0];
  const aura = (n?.AuraOverseeBattle ?? []).find(c => c._buffs?.length), to = aura ? n.$ref(aura._targetValidator) : null;
  return root(r, n) && engageNative(r, n)
    && same(buffKeys(n, 'Passive'), ['mainline16_g[block_mcreep]', 'uacomd_a[effect]'])
    && physical(combat, 'Attack') && !combat._projectileKey && physical(attack, 'Attack') && !attack._projectileKey
    && !!attackSelector(n, NEUTRAL_MARK)
    && !!aura && same(aura._buffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [[ARMY_ORDER, 'empty', 2]])
    && aura._removeBuffWhenAbilityDetached === 1
    && !!to && to._targetOptions?.targetMotion === 1 && same(to._buffs, [ARMY_SELF_MARK]);
}

export function armyArtilleryNative(r, n) {
  const bb = r?.talents?.bb ?? {}, K = 'ProjectileBoomRange.attack@';
  if (!isArmyArtillery(r) || r.stats.motion !== 'WALK' || !(r.stats.rawRangeRadius > 0) || r.applyWay !== 'RANGED' || r.skills.length
    || !same(Object.keys(bb).sort(), [K + 'projectile_life_time', K + 'projectile_range', K + 'value'])
    || !(bb[K + 'projectile_life_time'] > 0) || !(bb[K + 'projectile_range'] > 0) || !(bb[K + 'value'] > 0)
    || !same(r.abilities.map(a => a.text), [SHELL_TEXT, SHELL_ORDER_TEXT])) return false;
  const mode = (n?.Default ?? [])[0], attack = (n?.Attack ?? []).find(a => a._projectileKey);
  const either = n?.$ref?.(mode?._attackTrigger), triggers = (either?._triggers ?? []).map(t => n.$ref(t));
  const pick = t => (t ? n.$siblings(t) : []).find(c => '_targetSide' in c);
  const emit = n?.$template?.('uacann_ma[emit_projectile]')?.eventToActions?.ON_BUFF_START;
  const burn = n?.$template?.('uacann_ma[range_damage]')?.eventToActions, shown = n?.$template?.('uacann_a[extra_effect]')?.eventToActions?.ON_BUFF_TRIGGER;
  const area = n?.$projectile?.('projectile_enemy_uacann_range') ?? [], zone = area.find(c => c._rangeToLoad);
  return root(r, n) && same(buffKeys(n, 'Passive'), [ARMY_SELF_MARK, 'uacann_a[extra_effect]'])
    // One attack, blocked or not.
    && !!attack && n.$ref(mode._combat) === n.$ref(mode._attack) && physical(attack, 'Attack') && attack._projectileKey === 'projectile_enemy_uacann'
    && same((attack._activeBuffs ?? []).map(b => b.buffKey), ['uacann_ma[emit_projectile]'])
    // First the ordered trigger on marked Miner Guerrillas, then the plain one.
    && triggers.length === 2 && triggers[0]._checkContainBuffs === 1 && same(triggers[0]._buffKeys, [ARMY_ORDER])
    && pick(triggers[0])?._buffKey === MINER_SELF_MARK && pick(triggers[0])._targetMotion === 1
    && !triggers[1]._checkContainBuffs && pick(triggers[1])?._targetMotion === 1 && !pick(triggers[1])._buffKey && pick(triggers[1])._maxNum === 1
    && types(emit) === 'CheckUnitAlive,EmitProjectile' && emit[1]._projectileKey === 'projectile_enemy_uacann_range' && emit[1]._ev === 'ON_HIT_OBJECT'
    && same(emit[1]._buffDataList.map(b => [b.buffKey, b.triggerInterval]), [['uacann_ma[range_damage]', 1]])
    && same(Object.keys(burn ?? {}), ['ON_BUFF_TRIGGER']) && types(burn.ON_BUFF_TRIGGER) === 'FixedValueDamage'
    && burn.ON_BUFF_TRIGGER[0]._damageType === 'MAGICAL' && burn.ON_BUFF_TRIGGER[0]._damageKey === 'value'
    && !!zone && zone._targetOptions.targetMotion === 1 && zone._targetOptions.targetSide === 2
    && area.some(c => c._actionController?._detachBuffsWhenTargetLeave === 1 && c._getLifeTimeFromBB === 1)
    && Math.abs(areaRadius(n, 'projectile_enemy_uacann_range') - 1.5) < 1e-6
    && types(shown) === 'IfElse' && types(shown[0]._succeedNodes) === 'CheckContainsBuff,IfNot,CreateBuff' && shown[0]._succeedNodes[2]._buff.templateKey === 'empty';
}

export function fortbreakerNative(r, n) {
  const bb = r?.talents?.bb ?? {}, skill = r?.skills?.[0];
  if (!isFortbreaker(r) || r.stats.motion !== 'WALK' || !(r.stats.rawRangeRadius > 0) || r.applyWay !== 'RANGED' || r.skills.length !== 1
    || skill.prefabKey !== 'SkyProjectile' || !(skill.cooldown > 0) || !(skill.initCooldown >= 0) || skill.spCost !== 0
    || !same(Object.keys(skill.bb), ['atk_scale']) || !(skill.bb.atk_scale > 0)
    || !same(Object.keys(bb).sort(), r.key === FORTBREAKER_MK2 ? [...DORMANT_MK2, ...ENGAGE_KEYS].sort() : ENGAGE_KEYS)
    // The Mk-II's two extra talents have nothing to act through.
    || r.key === FORTBREAKER_MK2 && (n?.AttackParam || n?.KillBonusAura)
    || !same(r.abilities.map(a => a.text), [FORT_TEXT(bb['BlockMcreep.block_mcreep_cnt']), MISSILE_TEXT, MISSILE_ORDER_TEXT])) return false;
  const combat = (n?.Combat ?? [])[0], attack = (n?.Attack ?? [])[0], multi = (n?.MainMultiRangedAttack ?? []).find(c => c._projectileKey);
  const count = n?.$template?.('uareap_s[assign_addition_cnt]')?.eventToActions?.ON_BUFF_START;
  const shown = n?.$template?.('uareap_a[effect_manager]')?.eventToActions?.ON_BUFF_TRIGGER;
  const missile = n?.$projectile?.('projectile_enemy_uareap_skill') ?? [], blast = missile.find(c => c._rangeToLoad);
  const times = node => node?._blackboardKeys === 'times' && node._abilityName === 'MainMultiRangedAttack' ? node._value : null;
  return root(r, n) && n[r.key][0]._blockVolume === 3 && engageNative(r, n)
    && same(buffKeys(n, 'Passive'), [ARMY_SELF_MARK, 'mainline16_g[block_mcreep]'])
    && same(buffKeys(n, 'PowerEffectManager'), ['uareap_a[effect_manager]'])
    && physical(combat, 'F_Combat') && !combat._projectileKey
    && physical(attack, 'F_Attack') && attack._projectileKey === 'projectile_enemy_uareap' && !!attackSelector(n, '')
    && !(n.$projectile('projectile_enemy_uareap') ?? []).some(c => c._rangeToLoad)
    && !!multi && physical(multi, 'F_Skill') && Math.abs(multi._triggerDelta - .2) < 1e-6 && multi._refreshTimesOnCastStart === 1
    && types(count) === 'IfElse' && type(count[0]._conditionNode) === 'CheckContainsBuff' && same(count[0]._conditionNode._buffKeys, [ARMY_ORDER])
    && times(count[0]._succeedNodes?.[0]) === 6 && times(count[0]._failNodes?.[0]) === 3
    && !!blast && blast._targetOptions.targetMotion === 1 && blast._targetOptions.targetSide === 2
    && Math.abs(areaRadius(n, 'projectile_enemy_uareap_skill') - 1.1) < 1e-6
    && types(shown) === 'IfElse' && types(shown[0]._succeedNodes) === 'CheckContainsBuff,IfNot,CreateBuff' && shown[0]._succeedNodes[2]._buff.templateKey === 'empty';
}

const engageOf = r => { const bb = r.talents.bb;
  return { interval: .3, radius: bb['BlockMcreep.range_radius'], add: bb['BlockMcreep.range_radius_add'], count: bb['BlockMcreep.block_mcreep_cnt'] }; };
export function minerEngageParams(r) {
  // The Infiltrator's only attack takes marked neutral units. The Shieldguard strikes its blocker, and otherwise a
  // marked neutral unit within `reach`.
  // The Fortbreaker's attacks are its own (kind missileBarrage); it only engages.
  return isFortbreaker(r) ? { mark: NEUTRAL_MARK, neutralOnly: false, engage: engageOf(r) }
    // The Abnormal creatures are no army soldiers; their Attack's circle is 1.0 whatever the record's radius.
    : isAbnormal(r) ? { mark: NEUTRAL_MARK, neutralOnly: false, reach: 1, soldier: false, engage: engageOf(r) }
    // A Commander carries no army mark: its own order never reaches it.
    : isArmyCommander(r) ? { mark: NEUTRAL_MARK, neutralOnly: false, reach: r.stats.rawRangeRadius, soldier: false, engage: engageOf(r) }
    : isArmyShieldguard(r) ? { mark: NEUTRAL_MARK, neutralOnly: false, reach: r.stats.rawRangeRadius, engage: engageOf(r) }
    : { mark: NEUTRAL_MARK, neutralOnly: true, engage: engageOf(r) };
}
export const armyCommandParams = () => ({ order: ARMY_ORDER, mark: ARMY_SELF_MARK });
/** `splash` is the shell's own radius (PRTS: its `projectile_range`); the burning area's 1.5 and 1 s are the prefab's. */
export function burningShellParams(r) {
  const bb = r.talents.bb, K = 'ProjectileBoomRange.attack@';
  return { order: ARMY_ORDER, splash: bb[K + 'projectile_range'], zone: { radius: 1.5, duration: bb[K + 'projectile_life_time'], interval: 1, damage: bb[K + 'value'] } };
}
export function missileBarrageParams(r) {
  const skill = r.skills[0];
  return { order: ARMY_ORDER, blockWeight: 3, cooldown: skill.cooldown, init: skill.initCooldown, scale: skill.bb.atk_scale, radius: 1.1, count: 3, orderedCount: 6, delta: .2 };
}
export const orderedProtectionParams = r => ({ order: ARMY_ORDER, reduction: r.talents.bb['ExtraPower.damage_resistance'] });
export function interferedShotParams(r) {
  const bb = r.talents.bb, K = 'ExtraPowerListener.';
  return { order: ARMY_ORDER, interval: .1, radius: bb[K + 'radius_1'], orderedRadius: bb[K + 'radius_2'], shotScale: bb[K + 'attack@atk_scale_2'] };
}

const engagerNative = (r, n) => isArmyInfiltrator(r) ? armyInfiltratorNative(r, n) : isArmyShieldguard(r) ? armyShieldguardNative(r, n)
  : isArmyCommander(r) ? armyCommanderNative(r, n) : isFortbreaker(r) ? fortbreakerNative(r, n) : abnormalNative(r, n, engageNative);
const engageText = r => { const n = r.talents.bb['BlockMcreep.block_mcreep_cnt']; return isArmyShieldguard(r) ? SHIELD_TEXT(n) : isFortbreaker(r) ? FORT_TEXT(n) : ENGAGE_TEXT(n); };
export const ARMY_FEATURES = Object.freeze({
  // The Infiltrator's unblockable handbook line is the shared key 'ability:无法被阻挡' (enemy-reactive-features.js).
  'talent:BlockMcreep': { matchesRecord: r => isEngager(r) || isStuporCore(r), covers: (r, n) => isStuporCore(r) ? stuporCoreNative(r, n) : engagerNative(r, n),
    note: 'Army Infiltrator, Phantom, Shieldguards, Commanders, the Fortbreaker and the Abnormal creatures: engage Miner Guerrillas in reach (both stand); the Infiltrators attack only neutral units',
    // The army soldiers' engagement rides on a general ability of theirs; the Abnormal creatures' does not.
    // Nor does the 'Core of Stupor', where the talent is dormant.
    nativeClaim: p => ({ active: /^enemy_1012[678]_/.test(p?.rootName ?? '') ? 0 : 1 }),
    explains: (text, r) => !isAbnormal(r) && text === engageText(r),
    ability: r => isStuporCore(r) ? null : { kind: 'minerEngage', params: () => minerEngageParams(r) } },
  'talent:ExtraPower': { matchesRecord: isArmyShieldguard, covers: armyShieldguardNative,
    note: 'Army Shieldguards: Physical and Arts damage taken is reduced while they hold the commander\'s order',
    explains: text => text === SHIELD_ORDER_TEXT,
    ability: r => ({ kind: 'orderedProtection', params: () => orderedProtectionParams(r) }) },
  'talent:ExtraPowerListener': { matchesRecord: isArmyCrossbowman, covers: armyCrossbowmanNative,
    note: 'Army Crossbowmen: no ranged attack while a player unit or Miner Guerrilla is near; the circle shrinks under the commander\'s order',
    nativeClaim: () => ({ active: 1 }), explains: text => text === BOW_TEXT || text === BOW_ORDER_TEXT,
    ability: r => ({ kind: 'interferedShot', params: () => interferedShotParams(r) }) },
  [`ability:${COMMAND_TEXT}`]: { matchesRecord: isArmyCommander, covers: armyCommanderNative,
    note: 'Army Commanders: every army soldier on the field holds the commander\'s order while one is alive',
    ability: () => ({ kind: 'armyCommand', params: () => armyCommandParams() }) },
  'talent:ProjectileBoomRange': { matchesRecord: isArmyArtillery, covers: armyArtilleryNative,
    note: 'Army Artillery: its shell leaves a burning area; under the commander\'s order it prefers Miner Guerrillas',
    nativeClaim: () => ({ active: 1 }), explains: text => text === SHELL_TEXT || text === SHELL_ORDER_TEXT,
    ability: r => ({ kind: 'burningShell', params: () => burningShellParams(r) }) },
  // The Slug's barrier is the shared key 'talent:Shield' (enemy-features.js).
  // On the 'Core of Stupor' the talent is dormant: no object carries it (enemy-stupor-features.js).
  'talent:M0Shield': (barrier => ({ ...barrier, matchesRecord: r => barrier.matchesRecord(r) || isStuporCore(r),
    covers: (r, n) => isStuporCore(r) ? stuporCoreNative(r, n) : barrier.covers(r, n),
    nativeClaim: p => ({ active: p?.rootName === STUPOR_CORE ? 0 : 1 }),
    explains: (text, r) => !isStuporCore(r) && barrier.explains(text, r),
    ability: r => isStuporCore(r) ? null : barrier.ability(r) }))(abnormalBarrierFeature(engageNative)),
  'skill:M1Start': { matchesRecord: isAbnormal, covers: (r, n) => abnormalNative(r, n, engageNative), nativeClaim: () => ({ wrappers: 1 }),
    note: 'Abnormal creatures: the change of mode when the barrier breaks (kind minerBarrier)' },
  // Shared with the Rampaging Abnormal Manglerbeast, whose form 2 does hit `attack@max_target` units (enemy-mirbst-features.js).
  'talent:AttackParam': { matchesRecord: r => own(r, [FORTBREAKER_MK2]) || isRampagingBeast(r),
    covers: (r, n) => isRampagingBeast(r) ? rampagingBeastNative(r, n) : fortbreakerNative(r, n),
    note: 'Fortbreaker Mk-II: dormant, no object carries it. Rampaging Abnormal Manglerbeast: the targets of its form 2 attack (kind rampagingBeast)' },
  'talent:KillBonusAura': { matchesRecord: r => own(r, [FORTBREAKER_MK2]), covers: fortbreakerNative, note: 'Fortbreaker Mk-II: dormant, no object carries it' },
  'skill:SkyProjectile': { matchesRecord: isFortbreaker, covers: fortbreakerNative,
    note: 'Fortbreaker and Mk-II: take three block; fire 3 area missiles (6 under the commander\'s order)',
    nativeClaim: () => ({ wrappers: 1, active: 1 }), explains: text => text === MISSILE_TEXT || text === MISSILE_ORDER_TEXT,
    ability: r => ({ kind: 'missileBarrage', params: () => missileBarrageParams(r) }) },
});
