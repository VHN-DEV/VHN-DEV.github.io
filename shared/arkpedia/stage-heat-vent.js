// SPDX-License-Identifier: GPL-3.0-or-later
// Waste Heat Vent `trap_124_eradio` (PRTS 废热喷口, "Come Catastrophes or Wakes of Vultures" and later). Reviewed from its
// pinned prefab, templates and records. Runtime: server/sim/content/arkpedia-stage-heat-vents.js.
//
// - An enemy-side device of the default category (`_sideType` 2, `_category` 1): operators can attack it. Its tile
//   becomes high ground only fliers cross (`_tileOptions`). 4,000 HP, 3,000 DEF, taunt -1, HP bar hidden, never
//   withdrawn. `trap_eradio_eradio_trait` cancels every damage it would take (UNHURTABLE), cannot be blocked or healed.
// - Skill `sktok_eradio` (AUTO, 50 SP at 1 SP/s; no SP while it runs; Silence does not stop it). Its four levels are
//   the states a level can place it in: it starts at 25, 0, 50 or 0 SP, and the fourth gains 1 SP for a hit where the
//   others gain 2.
// - `trap_eradio_modify_sp_damaged` (ON_TAKE_DAMAGE): `sp` SP for every damage it is dealt, cancelled or not.
// - While the skill runs (`duration` 10 s): every second [PRTS; the cast's cooldown is the unit's 1.0 s attack time]
//   every ground unit of either side on its range `5-1` (its own tile and the five ahead), devices left out
//   (`_targetSide` 3, `_targetMotion` 1, `_targetCategory` 1, no target limit), takes
//   `trap_eradio_damage_with_energy`: `value` (200) fixed Arts damage of the damage-over-time kind, and, when it has
//   an Energy meter and is not overloaded, `energy` (1) Energy; and `eradio_reduce_speed`: Movement Speed
//   x (1 + `move_speed`) for `buff_time` (1 s), never stacked.
// Readings [inference]: the first of those comes as the skill starts, and ten come in its 10 s.
import native from '../../data/arkpedia-device-native-source.json' with { type: 'json' };
import tables from '../../data/arkpedia-device-source.json' with { type: 'json' };

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
export const HEAT_VENT = 'trap_124_eradio', HEAT_VENT_SKILL = 'sktok_eradio';
const START_SP = [25, 0, 50, 0], HIT_SP = [2, 2, 2, 1];
export const HEAT_VENT_DIRECTIONS = Object.freeze({ UP: [1, 0], RIGHT: [0, 1], DOWN: [-1, 0], LEFT: [0, -1] });

/** One clause for each part, so a failing one names itself. */
export function heatVentChecks(e = native, t = tables) {
  const rows = (e.prefabs?.[HEAT_VENT]?.components ?? []).map(c => c.data), skill = (e.prefabs?.[HEAT_VENT_SKILL]?.components ?? []).map(c => c.data);
  const root = rows.find(d => '_modes' in d), mode = rows.find(d => '_tileOptions' in d), trait = rows.find(d => d._buffs?.length)?._buffs ?? [];
  const wrap = skill.find(d => '_maxTriggerTime' in d), cast = skill.find(d => d._activeBuffs?.length), pick = skill.find(d => '_targetSide' in d);
  const gain = skill.find(d => d._buffs?.[0]?.buffKey === 'trap_eradio_modify_sp_damaged')?._buffs ?? [];
  const T = k => e.templates?.[k]?.eventToActions, hit = T('trap_eradio_damage_with_energy')?.ON_BUFF_START, [slow, burn] = cast?._activeBuffs ?? [];
  const record = t.devices?.[HEAT_VENT], frames = record?.phases?.[0]?.attributesKeyFrames ?? [], levels = t.skills?.[HEAT_VENT_SKILL]?.levels ?? [];
  const bb = l => Object.fromEntries((l.blackboard ?? []).map(x => [x.key, x.value]));
  return {
    body: root?._sideType === 2 && root._category === 1 && root._withdrawable === 0 && root._alwaysHideHp === 1 && root._modes.length === 1 && !root._commonAbilities.length
      && same(root._filterTag, ['TAG_TRAP_ERADIO']) && root._buildCondition?.buildableType === 2 && root._rewriteTileOptions === 1
      && mode?._tileOptions.passableMask === 2 && mode._tileOptions.heightType === 1 && mode._tileOptions.buildableType === 0 && !mode._generalAbilities.length
      && mode._attack?.m_PathID === '0' && mode._combat?.m_PathID === '0',
    trait: same(trait.map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.attributes.abnormalFlags]), [['trap_eradio_eradio_trait', 'trap_eradio_eradio_trait', 2, [7, 15, 8, 3]]])
      && types(T('trap_eradio_eradio_trait')?.ON_TAKE_DAMAGE) === 'CancelModifier' && T('trap_eradio_eradio_trait').ON_TAKE_DAMAGE[0]._reason === 'UNHURTABLE',
    charge: wrap?._maxTriggerTime === -1 && wrap._allowSpRecoveryWhenAffecting === 0 && wrap._canSilenced === 0 && wrap._canCastWithNoSp === 0 && wrap._allowNoTarget === 1
      && same(gain.map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['trap_eradio_modify_sp_damaged', 'trap_eradio_modify_sp_damaged', 2]])
      && type(T('trap_eradio_modify_sp_damaged')?.ON_TAKE_DAMAGE?.[0]) === 'ModifySp' && T('trap_eradio_modify_sp_damaged').ON_TAKE_DAMAGE[0]._spString === 'sp'
      && T('trap_eradio_modify_sp_damaged').ON_TAKE_DAMAGE[0]._targetType === 'TARGET',
    blast: pick?._targetSide === 3 && pick._targetMotion === 1 && pick._targetCategory === 1 && pick._limitTargetNum === 0
      && cast?._allowNoTarget === 1 && cast._preDelay === 0 && cast._projectileKey === undefined && cast._activeBuffs.length === 2
      && slow.buffKey === 'eradio_reduce_speed' && slow.templateKey === 'empty' && slow.lifeTimeType === 1 && slow.durationKey === 'buff_time' && slow.overrideType === 3
      && same(slow.attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem, m.loadFromBlackboard]), [[6, 1, 1]])
      && burn.buffKey === 'trap_eradio_damage_with_energy' && burn.templateKey === 'trap_eradio_damage_with_energy' && burn.lifeTimeType === 0
      && types(hit) === 'FixedValueDamage,CheckContainsBuff,CheckContainsBuff,IfNot,AddAbilityBlackboard,TriggerSpecifiedAbility'
      && hit[0]._damageType === 'MAGICAL' && hit[0]._damageKey === 'value' && hit[0]._attackType === 'BUFF' && hit[0]._targetType === 'TARGET'
      && same(hit[1]._buffKeys, ['blacksteel_energy[mark]']) && same(hit[2]._buffKeys, ['act28side_over_energy_buff'])
      && hit[4]._addBlackboardKey === 'energy' && hit[4]._abilityName === 'blacksteel_energy' && hit[5]._triggerEnergyBuffAbility === true,
    record: record?.name === '废热喷口' && same(record.skills.map(s => s.skillId), [HEAT_VENT_SKILL]) && record.phases.length === 1 && record.phases[0].rangeId === '5-1'
      && frames.length === 2 && frames.every(f => same([f.data.maxHp, f.data.def, f.data.magicResistance, f.data.blockCnt, f.data.tauntLevel, f.data.baseAttackTime], [4000, 3000, 0, 0, -1, 1]))
      && same(t.ranges?.['5-1']?.grids, [0, 1, 2, 3, 4, 5].map(col => ({ row: 0, col })))
      && levels.length === 4 && levels.every((l, i) => l.skillType === 'AUTO' && l.rangeId === '5-1' && l.duration === 10 && l.spData.spType === 'INCREASE_WITH_TIME'
        && l.spData.spCost === 50 && l.spData.initSp === START_SP[i] && l.spData.increment === 1
        && same(bb(l), { duration: 10, buff_time: 1, move_speed: -.7, value: 200, sp: HIT_SP[i], energy: 1 })),
  };
}
export const heatVentNativeReviewed = (e = native, t = tables) => Object.values(heatVentChecks(e, t)).every(v => v === true);

/** A vent as a level places it: its skill level is its starting state, its direction where it blows. Its level (1 to
 * 3 in the levels) changes nothing: both key frames carry the same numbers. */
export function heatVentDefinition(instance) {
  const step = HEAT_VENT_DIRECTIONS[instance?.direction];
  if (!heatVentNativeReviewed() || !Number.isSafeInteger(instance.level) || instance.level < 1 || instance.level > 30
    || ![1, 2, 3, 4].includes(instance.skillLevel) || !step) throw Error('Unsupported Waste Heat Vent instance');
  const level = tables.skills[HEAT_VENT_SKILL].levels[instance.skillLevel - 1], bb = Object.fromEntries(level.blackboard.map(x => [x.key, x.value]));
  const frame = tables.devices[HEAT_VENT].phases[0].attributesKeyFrames[0].data;
  return { kind: 'heat-vent', hp: frame.maxHp, def: frame.def, res: frame.magicResistance, taunt: frame.tauntLevel, direction: instance.direction,
    spCost: level.spData.spCost, initSp: level.spData.initSp, spPerSecond: level.spData.increment, spPerHit: bb.sp,
    seconds: bb.duration, every: frame.baseAttackTime, damage: bb.value, energy: bb.energy, speed: Math.round((1 + bb.move_speed) * 1e6) / 1e6, slowSeconds: bb.buff_time,
    range: tables.ranges['5-1'].grids.map(g => [g.col * step[0] + 0, g.col * step[1] + 0]) };
}
