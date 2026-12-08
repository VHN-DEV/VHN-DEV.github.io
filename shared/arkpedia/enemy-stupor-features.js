// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16, the 'Core of Stupor' `enemy_10128_fearpj` (PRTS “惘核”). Reviewed from its pinned prefab, templates and
// projectile. Runtime: server/sim/content/arkpedia-enemy-stupor.js.
//
// A flying unit with one attack and nothing else:
// - Attack: one ground unit of the player's sides within its range, the record's 1.0 (not a flying one; PRTS). Its projectile
//   `projectile_enemy_fearpj` (speed 10, through walls) checks its hits only when it arrives: every ground unit of
//   those sides within 1.0 of that point takes Arts damage at its ATK, camouflage ignored.
// - Each unit hit receives `feawpj_a[mcreep_fear]`. On a unit without `enemy_mcreep_self_mark` it ends at once. On a
//   Miner Guerrilla it holds Fear and DISARMED with no time limit, and every 0.5 s (the first check after 0.5 s) it
//   ends, taking both with it, when the unit is at full HP. A feared Miner Guerrilla loses HP by its own talent
//   (enemy-miner-guerrilla-features.js), so only a Medic's healing ends it.
// - When that attack ends, `fearpj_m0_t[switch_to_die]`: unless it is levitated, frozen, stunned or asleep, the unit
//   switches to its second mode (which only plays its death) and is killed. PRTS: an attack interrupted by Palsy does
//   not kill it.
// - The record's talents M0Shield, CrazyBonus and BlockMcreep are dormant: the prefab has no object of any of them and
//   no buff reads their values.
// - BornEffect only plays the arrival effect and sound.
export const STUPOR_CORE = 'enemy_10128_fearpj';
const MINER_SELF_MARK = 'enemy_mcreep_self_mark', PROJECTILE = 'projectile_enemy_fearpj';
const FLY_TEXT = '飞行单位', BLAST_TEXT = '接近我方单位时自毁并造成群体法术伤害，能使<矿工游击队>陷入<$ba.fear>恐惧</>';
const DORMANT = ['BlockMcreep.block_mcreep_cnt', 'BlockMcreep.range_radius', 'BlockMcreep.range_radius_add', 'CrazyBonus.attack_speed',
  'M0Shield.damage_resistance', 'M0Shield.init_shield_hp_ratio'];
const DORMANT_OBJECTS = ['M0Shield', 'CrazyBonus', 'BlockMcreep'];
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
export const isStuporCore = r => r?.prefabKey === r?.key && r?.key === STUPOR_CORE;

export function stuporCoreNative(r, n) {
  if (!isStuporCore(r)) return false;
  const bb = r?.talents?.bb ?? {};
  if (r.stats.motion !== 'FLY' || r.applyWay !== 'RANGED' || r.stats.dmgType !== 'arts' || !(r.stats.rangeRadius > 0) || r.skills.length
    || !same(Object.keys(bb).sort(), DORMANT) || !same(r.abilities.map(a => a.text), [FLY_TEXT, BLAST_TEXT])
    || DORMANT_OBJECTS.some(name => n?.[name])) return false;
  const root = n?.[r.key]?.[0], modes = (root?._modes ?? []).map(m => n.$ref(m));
  if (!root || root._sideTypeIndex !== 1 || modes.length !== 2 || modes.some(m => !m) || (root._commonAbilities ?? []).length) return false;
  const [live, dying] = modes, attack = n.$ref(live._attack), trigger = n.$ref(live._attackTrigger);
  const selector = (trigger ? n.$siblings(trigger) : []).find(c => '_targetSide' in c);
  const end = (attack ? n.$siblings(attack) : []).find(c => '_runActionOnEvent' in c);
  const born = (live._generalAbilities ?? []).map(x => n.$ref(x));
  const fear = n.$template('feawpj_a[mcreep_fear]')?.eventToActions, die = n.$template('fearpj_m0_t[switch_to_die]')?.eventToActions;
  const given = fear?.ON_BUFF_START?.[0], made = (given?._succeedNodes ?? []).map(x => x._buff), check = fear?.ON_BUFF_TRIGGER;
  const shot = n.$projectile(PROJECTILE), life = shot.find(c => '_hitNumType' in c), hit = shot.find(c => '_targetOptions' in c);
  const move = shot.find(c => '_speed' in c), blast = shot.filter(c => c.m_Radius > 0);
  return !!attack && n.$ref(live._combat) === attack && attack._projectileKey === PROJECTILE && attack._damageType === 2
    && attack._atkScale === 1 && attack._atkScaleKey === 'atk_scale' && attack._animKey === 'Attack'
    && !!selector && selector._targetSide === 2 && selector._targetMotion === 1 && selector._maxNum === 1 && !selector._buffKey
    // The buff every hit unit receives, checked every 0.5 s.
    && same((attack._activeBuffs ?? []).map(b => [b.buffKey, b.templateKey, b.triggerInterval, b.waitFirstTriggerInterval, b.lifeTimeType]),
      [['feawpj_a[mcreep_fear]', 'feawpj_a[mcreep_fear]', .5, 1, 2]])
    && same(Object.keys(fear ?? {}).sort(), ['ON_BUFF_START', 'ON_BUFF_TRIGGER']) && fear.ON_BUFF_START.length === 1
    && type(given) === 'IfElse' && type(given._conditionNode) === 'CheckContainsBuff' && given._conditionNode._targetType === 'BUFF_OWNER'
    && same(given._conditionNode._buffKeys, [MINER_SELF_MARK]) && types(given._succeedNodes) === 'CreateBuff,CreateBuff' && types(given._failNodes) === 'FinishBuff'
    && given._succeedNodes.every(x => x._buffOwner === 'BUFF_OWNER' && x._isDerivedBuff === true && x._finishDerivedBuffIfParentFinish === true)
    && made[0].buffKey === 'fear' && made[0].loadFromDB === true && same(made[0].blackboard.map(x => [x.key, x.value]), [['fear', 999999]])
    && made[1].lifeTimeType === 'INFINITY' && same(made[1].attributes.abnormalFlags, ['DISARMED'])
    && types(check) === 'FilterByTargetHpRatio,FinishBuff' && check[0]._targetType === 'BUFF_OWNER' && check[0]._condType === 'EQUALS' && check[0]._value === 1
    // The end of the attack: the death.
    && !!end && end._runActionOnEvent === 5 && same((end._buffs ?? []).map(b => b.templateKey), ['fearpj_m0_t[switch_to_die]'])
    && same(Object.keys(die ?? {}), ['ON_BUFF_START'])
    && types(die.ON_BUFF_START) === 'CheckAbnormalFlag,CheckAbnormalFlag,CheckAbnormalFlag,CheckAbnormalCombo,SwitchMode,CreateBuff,AlwaysNext,InstantKill'
    && same(die.ON_BUFF_START.slice(0, 4).map(x => [x._abnormalFlag ?? x._abnormalCombo, x._targetType, x._isUnset]),
      [['LEVITATE', 'BUFF_OWNER', true], ['FROZEN', 'BUFF_OWNER', true], ['STUNNED', 'BUFF_OWNER', true], ['SLEEPING', 'BUFF_OWNER', true]])
    && die.ON_BUFF_START[4]._modeIndex === 1 && die.ON_BUFF_START[7]._targetType === 'TARGET'
    && !n.$ref(dying._attack) && !(dying._generalAbilities ?? []).length
    // BornEffect: an effect and a sound.
    && born.length === 1 && same(born[0]._buffs.map(b => [b.templateKey, b.overrideEffectKey]), [['empty', 'enemy_fearpj_birth_01']])
    // The projectile: every ground unit within 1.0 of where it arrives, camouflage ignored; buffs to each of them.
    && !!life && life._hitNumType === 2 && life._alwaysHitTraceTargetInTheEnd === 1 && life._actionController._onlyAddBuffsToTraceTarget === 0
    && life._actionController._dontAddBuffs === 0
    && !!hit && hit._targetOptions.targetSide === 2 && hit._targetOptions.targetMotion === 1 && hit._onlyCheckHitWhenReachTarget === 1
    && hit._ignoreCamouflage === 1 && hit._goThroughWall === 1
    && !!move && move._speed === 10 && blast.length === 1 && blast[0].m_Radius === 1;
}

/** The blast's radius, the shot's speed and the interval of the full-HP check: prefab values, reviewed above. */
export const stuporCoreParams = () => ({ radius: 1, speed: 10, check: .5 });

const core = (note, extra = {}) => ({ matchesRecord: isStuporCore, covers: stuporCoreNative, note, ...extra });
/** 'talent:M0Shield' and 'talent:BlockMcreep' are shared keys (enemy-army-features.js): for this record they are dormant. */
export const STUPOR_FEATURES = Object.freeze({
  'talent:CrazyBonus': core("'Core of Stupor': dormant, no object carries it; the key holds the unit's own attack (kind stuporCore): an Arts blast that fears Miner Guerrillas, after which it dies", {
    explains: text => text === FLY_TEXT || text === BLAST_TEXT,
    // BornEffect, the one general ability: an effect and a sound, reviewed above.
    nativeClaim: () => ({ active: 1 }),
    ability: r => ({ kind: 'stuporCore', params: () => stuporCoreParams(r) }) }),
});
