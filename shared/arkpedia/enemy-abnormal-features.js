// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16, the two Abnormal creatures. Each is reviewed from its pinned prefab and templates. Runtime:
// server/sim/content/arkpedia-enemy-abnormal.js; their engagement of Miner Guerrillas is the army soldiers' (kind
// minerEngage, enemy-army-features.js).
//
// Abnormal Originium Slug `enemy_10126_rkbomb` (PRTS 异质源石虫) and its α `enemy_10126_rkbomb_2`; Abnormal Manglerbeast
// `enemy_10127_rkmbst` (异质裂兽) and its α `enemy_10127_rkmbst_2`. Both have two modes with the same attacks:
// - Combat on its blocker; Attack on one marked ground unit within 1.0 when not blocked (PRTS: Ursus civilians,
//   Talulah the Fighter and Miner Guerrillas). Both Physical at its ATK.
// - BlockMcreep: engages 1 (Slug) or 3 (Manglerbeast) Miner Guerrillas.
// - Mode 0 holds `rk*_m0_t[shield]`, a pool of `init_shield_hp_ratio` x max HP (10%; 5%) with taunt +1:
//   - damage from a unit holding `enemy_mcreep_self_mark`: its Physical damage is taken from the pool (BlockDamage);
//     when the pool is empty the unit switches to mode 1 for good (the skill M1Start only plays the change) and the
//     buff ends;
//   - any other damage: Physical and Arts are scaled by 1 - `damage_resistance` (0.5).
// - Slug only: before that, damage with a source that is neither untargetable nor invincible is answered with `value`
//   (200) fixed Arts damage to that source (InverseDamage). PRTS: no answer to a device; when the answer fails, this
//   hit is neither absorbed nor reduced.
// - Manglerbeast only: `rkmbst_m0_t[atk_speed]` gives `attack_speed` (+100) in mode 0, and the mode's own passive
//   makes it immune to Fear and Sleep there (PRTS).
import { NEUTRAL_MARK } from './enemy-miner-guerrilla-features.js';

export const ABNORMAL_SLUGS = Object.freeze(['enemy_10126_rkbomb', 'enemy_10126_rkbomb_2']);
export const ABNORMAL_MANGLERBEASTS = Object.freeze(['enemy_10127_rkmbst', 'enemy_10127_rkmbst_2']);
const MINER_SELF_MARK = 'enemy_mcreep_self_mark';
const SLUG_TEXT = '更容易受到我方的攻击，受到伤害降低，受到攻击时对目标造成法术伤害', BEAST_TEXT = '更容易受到我方的攻击，受到伤害降低，攻击速度提升';
const BREAK_TEXT = '被<矿工游击队>攻击数次后失去能力';
const ENGAGE_KEYS = ['BlockMcreep.block_mcreep_cnt', 'BlockMcreep.range_radius', 'BlockMcreep.range_radius_add'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
const own = (r, keys) => r?.prefabKey === r?.key && keys.includes(r.key);
export const isAbnormalSlug = r => own(r, ABNORMAL_SLUGS);
export const isAbnormalManglerbeast = r => own(r, ABNORMAL_MANGLERBEASTS);
export const isAbnormal = r => isAbnormalSlug(r) || isAbnormalManglerbeast(r);
const talent = r => isAbnormalSlug(r) ? 'Shield' : 'M0Shield';

// The Miner Guerrilla branch of the pool, shared by both.
const pool = node => type(node) === 'IfElse' && type(node._conditionNode) === 'CheckContainsBuff'
  && node._conditionNode._targetType === 'MODIFIER_SOURCE' && same(node._conditionNode._buffKeys, [MINER_SELF_MARK])
  && types(node._succeedNodes) === 'BlockDamage,IsBlackboardZero,SwitchMode,TriggerEnemySkill,PlayAudio,FinishBuff'
  && node._succeedNodes[0]._filterDamageType === true && node._succeedNodes[0]._damageMask === 'PHYSICAL' && node._succeedNodes[0]._useDynamicVar === true
  && node._succeedNodes[2]._modeIndex === 1 && node._succeedNodes[3]._skillName === 'M1Start'
  && types(node._failNodes) === 'DamageScale' && node._failNodes[0]._filterDamageType === true
  && node._failNodes[0]._damageMask === 'PHYSICAL_AND_MAGICAL' && node._failNodes[0]._isOneMinus === true;
const answer = node => type(node) === 'IfElse' && type(node._conditionNode) === 'VertifyTarget' && node._conditionNode._target === 'MODIFIER_SOURCE'
  && types(node._succeedNodes) === 'CheckAbnormalFlags,IfNot,InverseDamage,CreateEffect,PlayAudio'
  && same(node._succeedNodes[0]._abnormalFlags, ['TARGET_FREE', 'INVINCIBLE']) && node._succeedNodes[0]._targetType === 'MODIFIER_SOURCE'
  && node._succeedNodes[2]._damageType === 'MAGICAL' && node._succeedNodes[2]._fixValue === true && node._succeedNodes[2]._damageValueKey === 'value'
  && !node._failNodes?.length;

/** `engageNative`: the army soldiers' review of the shared engagement buff (enemy-army-features.js). */
export function abnormalNative(r, n, engageNative) {
  if (!isAbnormal(r)) return false;
  const slug = isAbnormalSlug(r), T = talent(r), bb = r?.talents?.bb ?? {}, skill = r?.skills?.[0];
  const keys = [...ENGAGE_KEYS, `${T}.damage_resistance`, `${T}.init_shield_hp_ratio`, slug ? 'Shield.value' : 'M0Shield.attack_speed'].sort();
  const ratio = bb[`${T}.init_shield_hp_ratio`], reduction = bb[`${T}.damage_resistance`];
  if (r.stats.motion !== 'WALK' || r.applyWay !== 'MELEE' || r.skills.length !== 1 || skill.prefabKey !== 'M1Start' || skill.cooldown !== 0 || skill.initCooldown !== 0
    || Object.keys(skill.bb).length || !same(Object.keys(bb).sort(), keys) || !(ratio > 0 && ratio < 1) || !(reduction > 0 && reduction < 1)
    || !(slug ? bb['Shield.value'] > 0 : bb['M0Shield.attack_speed'] > 0)
    || !same(r.abilities.map(a => a.text), [slug ? SLUG_TEXT : BEAST_TEXT, BREAK_TEXT])) return false;
  const root = n?.[r.key]?.[0], modes = [(n?.Default ?? [])[0], (n?.M1 ?? []).find(c => '_combat' in c)];
  const buffs = (n?.[T] ?? []).flatMap(c => c._buffs ?? []), shield = buffs[0];
  const events = n?.$template?.(shield?.templateKey)?.eventToActions, start = events?.ON_BUFF_START, take = events?.ON_TAKE_DAMAGE;
  const strike = a => a?._damageType === 1 && a._atkScaleKey === 'atk_scale' && a._atkScale === 1 && !a._projectileKey;
  const selectorOf = mode => { const t = n.$ref(mode._attackTrigger); return (t ? n.$siblings(t) : []).find(c => '_targetSide' in c); };
  const change = (n?.M1Start ?? []).find(c => '_maxTriggerTime' in c);
  return !!root && root._sideTypeIndex === 1 && root._modes?.length === 2 && root._blockVolume === 1 && engageNative(r, n)
    && modes.every(m => !!m && strike(n.$ref(m._combat)) && strike(n.$ref(m._attack)) && n.$ref(m._combat) !== n.$ref(m._attack)
      && selectorOf(m)?._targetMotion === 1 && selectorOf(m)._maxNum === 1 && selectorOf(m)._buffKey === (slug ? NEUTRAL_MARK : MINER_SELF_MARK))
    && same(buffs.map(b => b.buffKey), slug ? ['rkbomb_m0_t[shield]'] : ['rkmbst_m0_t[shield]', 'rkmbst_m0_t[atk_speed]'])
    // Taunt +1 on the pool; the Manglerbeast's second buff adds its `attack_speed`.
    && same(shield.attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem, m.value, m.loadFromBlackboard]), [[20, 0, 1, 0]])
    && (slug || same(buffs[1].attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem, m.loadFromBlackboard]), [[7, 0, 1]]) && buffs[1].templateKey === 'empty')
    && (slug || same((n?.M0Passive ?? []).flatMap(c => c._buffs ?? []).map(b => [b.templateKey, b.attributes.abnormalImmunes]), [['empty', [33]]])
      && same((modes[0]._generalAbilities ?? []).map(x => n.$ref(x)), n.M0Passive) && !(modes[1]._generalAbilities ?? []).length)
    && same(Object.keys(events ?? {}).sort(), ['ON_BUFF_START', 'ON_TAKE_DAMAGE'])
    && types(start) === 'AssignAttributeAsDynamicVarToBB,CalculateBlackboardValueViaParams' && start[0]._attributeType === 'MAX_HP' && start[1]._multiplyParamKey === 'init_shield_hp_ratio'
    && (slug ? take.length === 2 && answer(take[0]) && pool(take[1]) : take.length === 1 && pool(take[0]))
    && !!change && change._maxTriggerTime === 1;
}

export function minerBarrierParams(r) {
  const T = talent(r), bb = r.talents.bb;
  return { ratio: bb[`${T}.init_shield_hp_ratio`], reduction: bb[`${T}.damage_resistance`], taunt: 1,
    ...(isAbnormalSlug(r) ? { answer: bb['Shield.value'] } : { aspd: bb['M0Shield.attack_speed'], immune: ['fear', 'sleep'] }) };
}

const part = value => value > 0 && value < 1;
export const BARRIER_SIZE = Object.freeze({ 'Shield.init_shield_hp_ratio': part, 'M0Shield.init_shield_hp_ratio': part });
const TEXTS = r => [isAbnormalSlug(r) ? SLUG_TEXT : BEAST_TEXT, BREAK_TEXT];
/** The barrier's feature entry, for the key each creature's talent carries ('talent:Shield' is shared: enemy-features.js). */
export const abnormalBarrierFeature = engageNative => ({ matchesRecord: isAbnormal, covers: (r, n) => abnormalNative(r, n, engageNative),
  note: 'Abnormal Originium Slug and Manglerbeast: a barrier only Miner Guerrillas break; while it holds, taunt +1 and half damage from everything else',
  explains: (text, r) => TEXTS(r).includes(text),
  // A stage may scale the barrier's size (six-star 16-8 doubles the Slug's); it stays a part of max HP.
  stageMultipliers: BARRIER_SIZE,
  ability: r => ({ kind: 'minerBarrier', params: () => minerBarrierParams(r) }) });
