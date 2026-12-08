// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17: enemies that only react to a Leak Source (PRTS 泄漏源, `enemy_10211_murad`). Each has an ability named
// `MuradPollut`, which the Leak Source's ray runs on a non-character unit it hits ("affected by a Leak Source").
// Runtime: server/sim/content/arkpedia-enemy-leak.js.
//
// - Experimental Sample F-009 `enemy_10201_muinf` (and its `_2` form): `enemy_muinf_t`, HealViaMaxHpRatio on itself,
//   `MuradPollut.hp_ratio` (0.2) of its max HP.
// - Experimental Sample R-044 `enemy_10202_mubow` (and `_2`): `enemy_mubow_t` switches it to mode 1 (S1), whose attack is
//   the same shot dealing Arts damage (`projectile_enemy_mubow_magic`); at that attack `enemy_mubow_switch_back` puts it
//   back in its default mode and restarts the attack's cooldown.
//
// The Leak Source itself (`enemy_10211_murad`; kind leakSource). It cannot be attacked, blocked or moved, and is not
// counted. Two modes: unseen (Default) and shown (S1).
// - HideRoundLaser (unseen; every `cooldown` 6 s): `projectileNum` (8) rays `projectile_enemy_murad_hide`, 45 degrees
//   apart from the left; each flies at speed 6 for at most 1.3 s with a 0.6 circle and stops at the first ground unit
//   of either side it passes (operators only on the players' side: profession mask 639 leaves out summons and
//   devices; never another Leak Source). `enemy_murad_pollut_buff` on what it hits:
//   - a character: `enemy_murad_pollut_buff[ally]` for `dot_duration` (5) s, True damage each interval to a unit whose
//     block mode is ground. By Manhattan distance d: d <= `min_distance` (1): `max_atk_scale` (2) every `interval`
//     (1.5) s; d >= `max_distance` (5): `atk_scale` (1) every `max_interval` (1.5) s; between: every
//     (d - 1) * 1.5 / 4 s, scale 2 - (d - 1) * 2 / 4.
//   - anything else: TriggerAbility `MuradPollut` on it ("affected by a Leak Source").
// - RoundLaser (shown, and only without `enemy_murad_appear_flag`; every 4 s): the same rays as
//   `projectile_enemy_murad` (1.1 s). `enemy_murad_pollut_buff[mode2]`: `atk_scale` (8) True damage at once to a
//   character whose block mode is ground; `MuradPollut` on anything else.
// - LevelUp (once, at `spCost` 50 SP of 1 SP/s): `enemy_murad_s_flag` for `duration` (20) s: mode S1, ATK +`atk`
//   (0.5); when it ends the Leak Source is removed.
// - CheckAppear `enemy_murad_locate_passive` (every 0.1 s on each operator in range `x-5`: its tile and the four
//   around it), for one operator at a time (`enemy_murad_locate_active`): `enemy_murad_check_appear` for 5 s, firing
//   once after `interval` (4) s; `enemy_murad_locate_damage` (`atk_scale` 8 True damage every second); Stun. All end
//   when the operator leaves. While `enemy_murad_check_appear` lasts the Leak Source is shown; when it ends without
//   `enemy_murad_s_flag` it is unseen again. When it fires: every operator with a class gains `sp` (8) SP and the Leak
//   Source is removed. (It also asks for the firewall's weak point, AMa-10's, and puts a card buff with no value of its
//   own on the operator; neither is built.)
// PRTS: a ray's hit does not hasten the reveal, whatever the in-game text says.
//
// Xenofungus `enemy_10203_mumag` (and `_2`; kind chargeRift): ChargeRift (first after `initCooldown` 5 s, then every
// `cooldown` 10 s) needs a Leak Marker in its attack range that is not full (`trap_rift` without
// `trap_rift[sp_full]`); it holds a link `projectile_enemy_mumag_charge` on it for `duration` (15) s, giving it `sp`
// (1) SP a second, with DEF +`def` (200%) for as long.
//
// Stonebreaker Grass `enemy_10204_mudia` (PRTS 破石草; kind leakSplit): `MuradPollut` runs `enemy_mudia_summon`: unless
// it is splitting (`enemy_mudia_summon_ing`) or has split (`enemy_mudia_casted_flag`), it is made to cast SummonSelf,
// whatever it was doing. At the cast's attack event (clip Skill: 2 s, event at 1.1667 s; arkpedia-leak-animations.json)
// `enemy_mudia_summon_self` summons one `enemy_10204_mudia` on its own route, within 0.5 of where it is on each axis,
// counted by the wave, carrying the flag; then it takes the flag itself. The stronger form `enemy_10204_mudia_2` has the
// same template, so its copy is the base enemy too.
//
// Experimental Sample A-000 `enemy_10205_mufly` (and `_2`; kind leakSeeker): a flyer with no attack and three modes.
// - TraceTarget (modes 0 and 1; a new search every `_searchCoolDown` 1 s): it flies to the nearest Leak Source that
//   does not hold its own `enemy_mufly_reached`.
// - ReachedAura (a 0.25 circle): such a Leak Source inside it gets `enemy_mufly_reached` (once each), which makes the
//   Sample cast Charge if that skill is ready: clip Change_1 / Change_2 (1 s, event at 0.667 s), at the event
//   `switch_mode_no_restore` to the next mode. Each mode's Charge fires once (`_maxTriggerTime` 1): a cast cut short
//   is lost for good (PRTS). Mode 2 has neither, so it grows twice at most and then keeps to its route.
// - DefaultBoom / S1Boom / S2Boom (`projectile_on_killed`, not while silenced): killed, it leaves
//   `projectile_enemy_mufly`, which after 1 s deals `atk_scale` (1 / 2 / 3) x ATK Physical damage to the players'
//   ground units inside its 1.25 circle, camouflaged or not.
//
// Three-Lives Flower `enemy_10206_muveg` (PRTS 三生花; and `_2`; kind leakThorns):
// - Its attack deals nothing itself: it puts `muveg_attack_damage` on the target, which 0.7 s later deals ATK as
//   Physical damage.
// - ReverseDamage `enemy_muveg_t`, whenever it takes damage: `atk_value` (350) Physical damage with no source to the one
//   that hurt it; while it holds `enemy_muveg_t[scale_up]`, `high_atk_value` (550) instead to up to `max_target` (5) of
//   the players' units within 1.0 of the one that hurt it.
// - `MuradPollut` gives it `enemy_muveg_t[scale_up]` for `duration` (5) s; again, it starts over.
//
// 'Xixiga' `enemy_10207_mubrut` (PRTS “希希加”; and `_2`; kind leakTripleHit): `MuradPollut` switches it to mode 1 (S1),
// whose attack is the clip Skill with two more hits (`_additionalTimes` 2: three attack events, 0.433 s and 0.833 s
// after the first); when that attack ends `enemy_mubrut_switch_back` puts it back and restarts the attack's cooldown.
//
// 'Lihuo' `enemy_10208_mucow` (PRTS “里霍”; and `_2`; kind leakOnDeath): taunt level 1 ("more likely to be attacked").
// DeadSummon `enemy_mucow_t` ON_OWNER_KILLED: SummonEnemyToTilesByMainline17 on `max_cnt` (1) tile of the range `x-4`
// (its tile and the eight around it): the chapter's system puts a Leak Source there, by its own tile rule.
//
// 'Rusalka' `enemy_10209_mubag` (PRTS “鲁塞尔卡”; and `_2`; kind leakDrinker): a flyer with no attack.
// - AoeDamage `enemy_mubag_aoe_damage`, every `interval` (1) s: `atk_scale` (1) x ATK as Arts damage to every unit of
//   the players' side within `range_radius` (1.6).
// - TraceTarget (a new search every 1 s): it flies to the nearest Leak Source.
// - Skill AtkUp (every `cooldown` 15 s, first at once), only with a Leak Source within 0.25: it stays `anim_duration`
//   (11) s. `enemy_mubag_atk_up` runs 10.5 s and each second gives it ATK +`atk` (7%) for good, up to `max_stack_cnt`
//   (40), as long as that Leak Source is still there; if it is gone the skill is cut short. When the 10.5 s end the Leak
//   Source is removed (`enemy_mubag_kill_murad`). The skill can be silenced and gives no immunity to Stun
//   (`_ignoreSilence` 0, `_immuneStunWhenAffecting` 0), unlike A-000's growth.
//
// Ursus War Sorcerer `enemy_10210_muwiz` (PRTS 乌萨斯战争术师; kind warSorcerer). Its stronger record `_2` is another,
// scripted enemy (17-16) and is not reviewed here.
// - Attack: `projectile_enemy_muwiz` (speed 8); where it lands, every unit of the players' side within 1.0 of the
//   target takes ATK as Arts damage, camouflaged or not.
// - Shiled `enemy_muwiz_t[shield]` (the War Shield, on from the start): Physical or Arts damage below `max_damage`
//   (1200) is cancelled; one hit of that much or more goes through and switches the shield off. While it is on:
//   DEF +`def` (20%), RES `magic_resistance` (-20).
// - GetShield (never by itself; clip Skill, at its event): the shield is on again. `MuradPollut` (`enemy_muwiz_t`)
//   makes it cast GetShield when the shield is off and no skill is running.
// - LockDamage (first after 15 s, then every 15 s; a ground unit of the players' side in its attack range; not while
//   it has stolen its limit): a link `projectile_enemy_muwiz_line` for `hit_duration` (7) s, each second `atk_scale`
//   (0.4) x ATK as Arts damage; when that dealt damage StealAtk takes up to `steal_atk` (50) ATK from the target (it
//   keeps at least 1) and adds it to its own, up to `steal_atk_max` (2050) in all.
import { LEAK_SOURCE } from './stage-mainline17.js';
import deviceTables from '../../data/arkpedia-device-source.json' with { type: 'json' };
import { ownOrRenamed } from './enemy-renamed.js';
import clocks from '../../data/arkpedia-leak-animations.json' with { type: 'json' };

const f32 = Math.fround;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
export const LEAK_HEALERS = Object.freeze(['enemy_10201_muinf', 'enemy_10201_muinf_2']);
export const LEAK_SHOOTERS = Object.freeze(['enemy_10202_mubow', 'enemy_10202_mubow_2']);
const HEAL_TEXT = '受到<泄漏源>的影响时，回复一定生命值', SHOT_TEXT = '受到<泄漏源>的影响后，下一次攻击造成法术伤害';
export const isLeakHealer = r => LEAK_HEALERS.includes(r?.prefabKey) && ownOrRenamed(r);
export const isLeakShooter = r => LEAK_SHOOTERS.includes(r?.prefabKey) && r.key === r.prefabKey;
const reaction = (n, name = 'MuradPollut') => (n?.[name] ?? []).find(c => c._buffs?.length)?._buffs ?? [];

export function leakHealerNative(r, n) {
  if (!isLeakHealer(r) || r.applyWay !== 'MELEE' || r.stats.motion !== 'WALK' || r.stats.dmgType !== 'phys' || r.skills.length
    || !same(Object.keys(r.talents.bb), ['MuradPollut.hp_ratio']) || !(r.talents.bb['MuradPollut.hp_ratio'] > 0) || !(r.talents.bb['MuradPollut.hp_ratio'] <= 1)
    || Object.keys(r.talents.bbStr ?? {}).length || !same(r.abilities.map(a => a.text), [HEAL_TEXT])) return false;
  const root = n?.[r.prefabKey]?.find(c => '_modes' in c), heal = n?.$template?.('enemy_muinf_t')?.eventToActions;
  const buffs = reaction(n);
  return root?._modes?.length === 1 && root._sideTypeIndex === 1
    && same(buffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_muinf_t', 'enemy_muinf_t', 0]])
    && same(Object.keys(heal ?? {}), ['ON_BUFF_START']) && types(heal.ON_BUFF_START) === 'HealViaMaxHpRatio,CreateEffect'
    && heal.ON_BUFF_START[0]._healTarget === 'BUFF_OWNER';
}

export function leakShooterNative(r, n) {
  if (!isLeakShooter(r) || r.applyWay !== 'RANGED' || r.stats.motion !== 'WALK' || r.stats.dmgType !== 'phys' || !same(r.stats.dmgTypes, ['phys', 'arts'])
    || r.skills.length || Object.keys(r.talents.bb).length || Object.keys(r.talents.bbStr ?? {}).length
    || !same(r.abilities.map(a => a.text), [SHOT_TEXT])) return false;
  const ref = x => n?.$ref?.(x), root = n?.[r.prefabKey]?.find(c => '_modes' in c), [m0, m1] = (root?._modes ?? []).map(ref);
  const plain = ref(m0?._attack), arts = ref(m1?._attack), buffs = reaction(n);
  const back = n?.$template?.('enemy_mubow_switch_back')?.eventToActions, to = n?.$template?.('switch_mode_no_restore')?.eventToActions;
  const shot = a => a?._animKey === 'Attack' && a._atkScale === 1 && !a._additionalTimes && (a._activeBuffs ?? []).length === 0;
  return root?._modes?.length === 2 && root._sideTypeIndex === 1 && !!m0 && !!m1
    && shot(plain) && plain._damageType === 1 && plain._projectileKey === 'projectile_enemy_mubow' && ref(m0._combat) === plain
    && shot(arts) && arts._damageType === 2 && arts._projectileKey === 'projectile_enemy_mubow_magic' && ref(m1._combat) === arts
    && !!n.$projectile?.('projectile_enemy_mubow') && !!n.$projectile?.('projectile_enemy_mubow_magic')
    && same(buffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.blackboard.map(x => [x.key, x.value])]), [['enemy_mubow_t', 'switch_mode_no_restore', 0, [['mode', 1]]]])
    && types(to?.ON_BUFF_START) === 'SwitchMode' && to.ON_BUFF_START[0]._loadModeFromBlackboard === true
    && same(Object.keys(back ?? {}), ['ON_BUFF_START']) && types(back.ON_BUFF_START) === 'SwitchMode,UpdateAbilityCoolDown'
    && back.ON_BUFF_START[0]._restoreDefault === true && back.ON_BUFF_START[1]._abilityName === 'Attack' && back.ON_BUFF_START[1]._waitFirstPeriod === true;
}

// ----- the Leak Source -----
export { LEAK_SOURCE };
const SOURCE_TEXTS = ['无法被攻击', '常态不可见，显形后攻击力提升',
  '每过一段时间，发射一圈射线，使首个击中的我方单位在一定时间内持续受到真实伤害，且距离越近受到的伤害越频繁、越高；射线击中目标时，加速自身主动显形',
  '一定时间后主动显形，发射射线的数量与频率提升；显形一段时间后退场', '所在格及周围四格部署干员时显形，期间射线仅影响附近最早部署的干员，持续一定时间后退场并使所有我方干员获得技力'];
const RAY_KEYS = ['atk_scale', 'dot_duration', 'endAngle', 'interval', 'max_atk_scale', 'max_distance', 'max_interval', 'min_distance', 'projectileNum', 'startAngle'];
export const isLeakSource = r => r?.prefabKey === LEAK_SOURCE && r.key === LEAK_SOURCE;
const sorted = o => Object.keys(o ?? {}).sort();
/** One clause for each part of the review, so a failing one names itself. */
export function leakSourceChecks(r, n) {
  const skill = k => r.skills.find(s => s.prefabKey === k), [hide, shown, up] = ['HideRoundLaser', 'RoundLaser', 'LevelUp'].map(skill);
  const rays = s => s && same(sorted(s.bb), RAY_KEYS) && s.bb.projectileNum === 8 && s.bb.startAngle === 0 && s.bb.endAngle === 315 && s.spCost === 0
    && s.cooldown > 0 && s.initCooldown >= 0 && s.bb.atk_scale > 0 && s.bb.max_distance > s.bb.min_distance && s.bb.min_distance === 1;
  const record = isLeakSource(r) && r.applyWay === 'NONE' && r.stats.motion === 'FLY' && r.stats.moveSpeed === 0 && r.stats.dmgType === 'none' && r.notCountInTotal === true
    && same(r.skills.map(s => s.prefabKey), ['HideRoundLaser', 'RoundLaser', 'LevelUp']) && rays(hide) && rays(shown)
    && hide.bb.max_atk_scale > hide.bb.atk_scale && hide.bb.interval > 0 && hide.bb.max_interval > 0 && hide.bb.dot_duration > 0
    && same(sorted(up.bb), ['atk', 'duration']) && up.spCost > 0 && up.bb.duration > 0 && up.bb.atk > 0
    && same(r.sp, { type: 'INCREASE_WITH_TIME', maxSp: up.spCost, initSp: 0, increment: 1 })
    && same(sorted(r.talents.bb), ['CheckAppear.atk_scale', 'CheckAppear.enemy_murad_check_appear.duration', 'CheckAppear.enemy_murad_check_appear.interval', 'CheckAppear.enemy_murad_check_appear.sp'])
    && r.talents.bb['CheckAppear.enemy_murad_check_appear.interval'] > 0
    && r.talents.bb['CheckAppear.enemy_murad_check_appear.duration'] >= r.talents.bb['CheckAppear.enemy_murad_check_appear.interval']
    && !Object.keys(r.talents.bbStr ?? {}).length && same(r.abilities.map(a => a.text), SOURCE_TEXTS);
  if (!record) return { record };
  const T = k => n?.$template?.(k)?.eventToActions, ref = x => n?.$ref?.(x), root = n?.[LEAK_SOURCE]?.find(c => '_modes' in c);
  const wrap = name => (n?.[name] ?? []).find(c => '_maxTriggerTime' in c), cast = name => (n?.[name] ?? []).find(c => '_projectileKey' in c);
  const sector = (c, key, buff, template) => c?._projectileKey === key && c._isSectorProjectileMovement === 1 && c._loadFromBlackboard === 1 && c._mainDirction === 3
    && same((c._activeBuffs ?? []).map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [[buff, template, 0]]);
  const ray = (key, life) => {
    const rows = n?.$projectile?.(key) ?? [], pick = rows.find(c => '_professionMask' in c), body = rows.find(c => '_lifeTime' in c);
    return rows.some(c => c.m_Radius === f32(.6)) && rows.some(c => c._speed === 6 && c._moveType === 4)
      && rows.some(c => c._hitPasserby === 1 && c._exceptSource === 1 && c._interval === f32(.1))
      && pick?._targetSide === 3 && pick._targetMotion === 1 && pick._needProfessionMask === 1 && pick._professionMask === 639 && pick._maxNum === 1
      && pick._buffKeyExcluded === 1 && pick._buffKey === 'enemy_murad_passive_buff'
      && body?._lifeTime === f32(life) && body._lifeTimeType === 1 && body._maxHitNum === 1 && body._stopAfterFirstHit === 1;
  };
  const pollute = T('enemy_murad_pollut_buff')?.ON_BUFF_START?.[0], dot = T('enemy_murad_pollut_buff[ally]'), burst = T('enemy_murad_pollut_buff[mode2]')?.ON_BUFF_START?.[0];
  const pure = a => type(a) === 'AdvancedApplyDamage' && a._damageType === 'PURE' && a._atkScaleVar === 'atk_scale';
  const ground = a => type(a) === 'CheckBlockMode' && a._blockMode === 'WALK';
  const character = a => type(a) === 'IfTarget' && a._checkTargetUnitType === true && a._unitType === 'CHARACTER';
  const near = pollute?._succeedNodes?.[1], far = near?._failNodes?.[0], steps = far?._failNodes ?? [];
  const up2 = (n?.LevelUp ?? []).find(c => c._buffs?.length)?._buffs ?? [], flag = T('enemy_murad_s_flag');
  const aura = (n?.CheckAppear ?? []).find(c => c._buffs?.length), locate = T('enemy_murad_locate_passive')?.ON_BUFF_TRIGGER ?? [];
  const appear = T('enemy_murad_check_appear');
  return { record,
    modes: root?._modes?.length === 2 && root._sideTypeIndex === 1 && (root._modes.map(ref)[1]?._generalAbilities ?? []).length === 1,
    unseenRays: sector(cast('HideRoundLaser'), 'projectile_enemy_murad_hide', 'enemy_murad_pollut_buff', 'enemy_murad_pollut_buff')
      && wrap('HideRoundLaser')?._maxTriggerTime === -1 && ray('projectile_enemy_murad_hide', 1.3),
    shownRays: sector(cast('RoundLaser'), 'projectile_enemy_murad', 'enemy_murad_pollut_buff2', 'enemy_murad_pollut_buff[mode2]')
      && wrap('RoundLaser')?._maxTriggerTime === -1 && ray('projectile_enemy_murad', 1.1),
    pollution: type(pollute) === 'IfElse' && character(pollute._conditionNode) && types(pollute._succeedNodes) === 'AssignManhattanDistanceToBB,IfElse'
      && types(pollute._failNodes) === 'TriggerAbility,CreateBuff' && pollute._failNodes[0]._abilityName === 'MuradPollut' && pollute._failNodes[1]._buff.templateKey === 'enemy_murad_pollut_log'
      && near._conditionNode._blackboardKey === 'distance' && near._conditionNode._valueToCompare === 1 && near._conditionNode._condType === 'LE'
      && types(near._succeedNodes) === 'AssignValueToBB,CreateBuff' && near._succeedNodes[0]._copyFromKey === 'max_atk_scale'
      && far._conditionNode._anotherKeyToCompare === 'max_distance' && far._conditionNode._condType === 'GE'
      && types(far._succeedNodes) === 'AssignValueToBB,CreateBuff' && far._succeedNodes[0]._blackboardKey === 'interval' && far._succeedNodes[0]._copyFromKey === 'max_interval'
      && types(steps) === 'CalculateBlackboardValueViaParams,CalculateBlackboardValueViaParams,CalculateBlackboardValueViaParams,CalculateBlackboardValueViaParams,CalculateBlackboardValueViaParams,CalculateBlackboardValueViaParams,CreateBuff'
      && same(steps.slice(0, 6).map(x => [x._inputKey, x._outputKey, x._minusParamKey ?? '', x._multiplyParamKey ?? '', x._dividedParamKey ?? '']),
        [['max_distance', 'distance_inter', 'min_distance', '', ''], ['distance', 'distance', '', '', ''], ['distance', 'distance', 'min_distance', '', ''],
          ['distance', 'interval', '', 'max_interval', 'distance_inter'], ['distance', 'distance_for_atk', '', 'max_atk_scale', 'distance_inter'], ['max_atk_scale', 'atk_scale', 'distance_for_atk', '', '']])
      && [near._succeedNodes[1], far._succeedNodes[1], steps[6]].every(x => x._buff.templateKey === 'enemy_murad_pollut_buff[ally]' && x._buff.durationKey === 'dot_duration'
        && x._buff.maxStackCnt === 1 && x._buff.waitFirstTriggerInterval === true)
      && same(Object.keys(dot ?? {}), ['ON_BUFF_TRIGGER']) && dot.ON_BUFF_TRIGGER.length === 2 && ground(dot.ON_BUFF_TRIGGER[0]) && pure(dot.ON_BUFF_TRIGGER[1]),
    burst: type(burst) === 'IfElse' && character(burst._conditionNode) && burst._succeedNodes.length === 2 && ground(burst._succeedNodes[0]) && pure(burst._succeedNodes[1])
      && types(burst._failNodes) === 'TriggerAbility' && burst._failNodes[0]._abilityName === 'MuradPollut',
    reveal: wrap('LevelUp')?._maxTriggerTime === 1
      && same(up2.map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.durationKey, b.attributes.attributeModifiers.map(a => [a.attributeType, a.formulaItem, a.loadFromBlackboard])]),
        [['enemy_murad_s_flag', 'enemy_murad_s_flag', 1, 'duration', [[1, 1, 1]]]])
      && types(flag?.ON_BUFF_START) === 'SwitchMode' && flag.ON_BUFF_START[0]._modeIndex === 1 && types(flag.ON_BUFF_FINISH) === 'IfTarget,InstantKill',
    counter: same((aura?._buffs ?? []).map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.triggerInterval]), [['enemy_murad_locate_passive', 'enemy_murad_locate_passive', 2, f32(.1)]])
      && aura._removeBuffWhenTargetLeave === 1
      && same((aura._passiveBuffs ?? []).map(b => [b.buffKey, b.attributes.abnormalFlags, b.attributes.abnormalImmunes]), [['enemy_murad_passive_buff', [2, 5, 22, 20], [0, 25, 33]]])
      && types(locate) === 'CheckContainsBuff,IfNot,CreateBuff,CreateBuff,CreateBuff,CreateBuffById'
      && same(locate[0]._buffKeys, ['enemy_murad_locate_active']) && locate[2]._buff.buffKey === 'enemy_murad_locate_active' && locate[2]._buffOwner === 'BUFF_SOURCE'
      && locate[3]._buff.templateKey === 'enemy_murad_check_appear' && locate[3]._buff.lifeTimeType === 'LIMITED' && locate[3]._buff.triggerLifeType === 'LIMITED' && locate[3]._buff.triggerCnt === 1
      && locate[4]._buff.templateKey === 'enemy_murad_locate_damage' && locate[4]._buff.triggerInterval === 1 && locate[4]._buff.waitFirstTriggerInterval === true
      && locate[5]._buffKey === 'stun' && [2, 3, 4].every(i => locate[i]._isDerivedBuff === true && locate[i]._finishDerivedBuffIfParentFinish === true)
      && types(T('enemy_murad_locate_damage')?.ON_BUFF_TRIGGER) === 'AdvancedApplyDamage' && pure(T('enemy_murad_locate_damage').ON_BUFF_TRIGGER[0])
      && types(appear?.ON_BUFF_START) === 'SwitchMode,CreateBuff' && appear.ON_BUFF_START[0]._modeIndex === 1 && appear.ON_BUFF_START[1]._buff.buffKey === 'enemy_murad_appear_flag'
      && types(appear.ON_BUFF_FINISH) === 'CheckContainsBuff,IfNot,SwitchMode' && same(appear.ON_BUFF_FINISH[0]._buffKeys, ['enemy_murad_s_flag']) && appear.ON_BUFF_FINISH[2]._restoreDefault === true
      && types(appear.ON_BUFF_TRIGGER) === 'CreateBuffToCertainProfession,CreateFirewallVulnerabilityButton,AlwaysNext,CreateCardBuff,AlwaysNext,LogExtraBattleInfo,AlwaysNext,InstantKill'
      && appear.ON_BUFF_TRIGGER[0]._professionMask === 'WARRIOR, SNIPER, TANK, MEDIC, SUPPORT, CASTER, SPECIAL, PIONEER'
      && appear.ON_BUFF_TRIGGER[0]._buffData.templateKey === 'enemy_murad_check_appear[sp_recover]' && appear.ON_BUFF_TRIGGER[7]._targetType === 'BUFF_SOURCE'
      && types(T('enemy_murad_check_appear[sp_recover]')?.ON_BUFF_START) === 'ModifySp' && T('enemy_murad_check_appear[sp_recover]').ON_BUFF_START[0]._spString === 'sp' };
}
export const leakSourceNative = (r, n) => Object.values(leakSourceChecks(r, n)).every(v => v === true);
export function leakSourceParams(r) {
  const skill = k => r.skills.find(s => s.prefabKey === k), bb = r.talents.bb, [hide, shown, up] = ['HideRoundLaser', 'RoundLaser', 'LevelUp'].map(skill);
  return { ray: { speed: 6, radius: .6, count: 8 },
    unseen: { cooldown: hide.cooldown, init: hide.initCooldown, life: 1.3, duration: hide.bb.dot_duration, minDistance: hide.bb.min_distance, maxDistance: hide.bb.max_distance,
      scale: hide.bb.atk_scale, maxScale: hide.bb.max_atk_scale, interval: hide.bb.interval, maxInterval: hide.bb.max_interval },
    shown: { cooldown: shown.cooldown, init: shown.initCooldown, life: 1.1, scale: shown.bb.atk_scale },
    reveal: { sp: up.spCost, atk: up.bb.atk, duration: up.bb.duration },
    counter: { tiles: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]], check: .1, hold: bb['CheckAppear.enemy_murad_check_appear.interval'],
      sp: bb['CheckAppear.enemy_murad_check_appear.sp'], scale: bb['CheckAppear.atk_scale'], damageEvery: 1 } };
}

// ----- the Xenofungus -----
export const XENOFUNGI = Object.freeze(['enemy_10203_mumag', 'enemy_10203_mumag_2']);
const CHARGE_TEXT = '对攻击范围内的泄漏标记持续施法，使其更快产生<泄漏源>，期间自身防御力提升';
export const isXenofungus = r => XENOFUNGI.includes(r?.prefabKey) && ownOrRenamed(r);
export function xenofungusNative(r, n) {
  const s = r?.skills?.[0];
  if (!isXenofungus(r) || r.applyWay !== 'RANGED' || r.stats.motion !== 'WALK' || r.stats.dmgType !== 'arts' || !(r.stats.rangeRadius > 0)
    || r.skills.length !== 1 || s.prefabKey !== 'ChargeRift' || s.spCost !== 0 || !(s.cooldown > 0) || !(s.initCooldown >= 0)
    || !same(sorted(s.bb), ['def', 'duration', 'hit_duration', 'sp']) || !(s.bb.def > 0) || !(s.bb.sp > 0) || !(s.bb.duration > 0) || s.bb.hit_duration !== s.bb.duration
    || Object.keys(r.talents.bb).length || Object.keys(r.talents.bbStr ?? {}).length || !same(r.abilities.map(a => a.text), [CHARGE_TEXT])) return false;
  const ref = x => n?.$ref?.(x), root = n?.[r.prefabKey]?.find(c => '_modes' in c), mode = ref(root?._modes?.[0]), attack = ref(mode?._attack);
  const wrap = (n?.ChargeRift ?? []).find(c => '_maxTriggerTime' in c), cast = (n?.ChargeRift ?? []).find(c => '_projectileKey' in c);
  const link = n?.$projectile?.('projectile_enemy_mumag_charge') ?? [], give = n?.$template?.('enemy_mumag_s[modify_sp]')?.eventToActions;
  return root?._modes?.length === 1 && root._sideTypeIndex === 1 && attack?._projectileKey === 'projectile_enemy_mumag' && attack._damageType === 2 && ref(mode._combat) === attack
    && wrap?._maxTriggerTime === -1 && cast?._projectileKey === 'projectile_enemy_mumag_charge' && cast._selectTargetSource === 1 && cast._waitForProjectileInvalid === 1
    && same((cast._activeBuffs ?? []).map(b => [b.buffKey, b.templateKey]), [['enemy_mumag_s[modify_sp]', 'enemy_mumag_s[modify_sp]']])
    && link.some(c => c._keepHitTarget === 1 && c._lifeTimeType === 2) && !!n.$projectile?.('projectile_enemy_mumag')
    && types(give?.ON_BUFF_START) === 'ModifySp' && give.ON_BUFF_START[0]._spString === 'sp' && give.ON_BUFF_START[0]._targetType === 'BUFF_OWNER';
}

// ----- the Three-Lives Flower -----
export const THORNS = Object.freeze(['enemy_10206_muveg', 'enemy_10206_muveg_2']);
const THORN_TEXTS = ['受到攻击时对目标造成物理伤害', '受到<泄漏源>的影响后一段时间内，受到攻击时造成的物理伤害变为溅射且伤害提升'];
const THORN_KEYS = ['MuradPollut.duration', 'ReverseDamage.atk_value', 'ReverseDamage.high_atk_value', 'ReverseDamage.max_target', 'ReverseDamage.range_radius'];
export const isThorn = r => THORNS.includes(r?.prefabKey) && r.key === r.prefabKey;
export function thornNative(r, n) {
  const bb = r?.talents?.bb ?? {};
  if (!isThorn(r) || r.applyWay !== 'MELEE' || r.stats.motion !== 'WALK' || r.stats.dmgType !== 'phys' || r.skills.length || !same(sorted(bb), THORN_KEYS)
    || !(bb['MuradPollut.duration'] > 0) || !(bb['ReverseDamage.atk_value'] > 0) || !(bb['ReverseDamage.high_atk_value'] > bb['ReverseDamage.atk_value'])
    || !Number.isSafeInteger(bb['ReverseDamage.max_target']) || bb['ReverseDamage.max_target'] < 1 || bb['ReverseDamage.range_radius'] !== 1
    || Object.keys(r.talents.bbStr ?? {}).length || !same(r.abilities.map(a => a.text), THORN_TEXTS)) return false;
  const ref = x => n?.$ref?.(x), root = n?.[r.prefabKey]?.find(x => '_modes' in x), attack = ref(ref(root?._modes?.[0])?._combat);
  const buffs = name => (n?.[name] ?? []).find(x => x._buffs?.length)?._buffs ?? [];
  const late = n?.$template?.('muveg_attack_damage')?.eventToActions?.ON_BUFF_TRIGGER, back = n?.$template?.('enemy_muveg_t')?.eventToActions?.ON_TAKE_DAMAGE;
  const [branch] = back ?? [], area = branch?._succeedNodes?.[0], single = branch?._failNodes?.[0];
  return root?._modes?.length === 1 && root._sideTypeIndex === 1 && attack?._animKey === 'Attack' && !attack._projectileKey
    && same((attack._activeBuffs ?? []).map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.lifeTime, b.triggerInterval, b.triggerCnt]), [['muveg_attack_damage', 'muveg_attack_damage', 1, 1, f32(.7), 1]])
    && type(late?.[0]) === 'AdvancedApplyDamage' && late[0]._damageType === 'PHYSICAL' && late[0]._targetType === 'BUFF_OWNER' && late[0]._defaultAtkScale === 1
    && same(buffs('MuradPollut').map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.durationKey]), [['enemy_muveg_t[scale_up]', 'empty', 1, 'duration']])
    && same(buffs('ReverseDamage').map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_muveg_t', 'enemy_muveg_t', 2]])
    && back?.length === 1 && type(branch) === 'IfElse' && type(branch._conditionNode) === 'CheckContainsBuff' && same(branch._conditionNode._buffKeys, ['enemy_muveg_t[scale_up]'])
    && type(area) === 'AOEDamage' && area._targetType === 'MODIFIER_SOURCE' && area._damageType === 'PHYSICAL' && area._useRadius === true && area._radius === 1
    && area._useDamageFromBB === true && area._damageKey === 'high_atk_value' && area._isNoSourceDamage === true && area._maxTargetCountKey === 'max_target' && area._targetOptions.targetSide === 'ENEMY'
    && type(single) === 'FixedValueDamage' && single._damageType === 'PHYSICAL' && single._damageKey === 'atk_value' && single._noSourceDamage === true
    && single._targetType === 'MODIFIER_SOURCE' && single._multiplierByKey === false;
}
export const thornParams = r => ({ delay: .7, duration: r.talents.bb['MuradPollut.duration'], value: r.talents.bb['ReverseDamage.atk_value'], high: r.talents.bb['ReverseDamage.high_atk_value'],
  max: r.talents.bb['ReverseDamage.max_target'], radius: r.talents.bb['ReverseDamage.range_radius'] });

// ----- 'Xixiga' -----
export const TRIPLE_HITTERS = Object.freeze(['enemy_10207_mubrut', 'enemy_10207_mubrut_2']);
const TRIPLE_TEXT = '受到<泄漏源>的影响后，下一次攻击变为三连击';
export const isTripleHitter = r => TRIPLE_HITTERS.includes(r?.prefabKey) && ownOrRenamed(r);
/** The two later hits of the triple attack, as seconds after its first. */
const tripleGaps = (key, c = clocks) => {
  const e = c.enemies?.[key], plain = e?.events?.Attack ?? [], three = e?.events?.Skill ?? [];
  if (plain.length !== 1 || three.length !== 3 || [...plain, ...three].some(x => x.name !== 'OnAttack') || !(e.durations.Skill > three[2].time)) return null;
  return { gaps: [three[1].time - three[0].time, three[2].time - three[0].time], rest: e.durations.Skill - three[0].time };
};
export function tripleHitterNative(r, n, c = clocks) {
  if (!isTripleHitter(r) || r.applyWay !== 'MELEE' || r.stats.motion !== 'WALK' || r.stats.dmgType !== 'phys' || r.skills.length || Object.keys(r.talents.bb).length
    || Object.keys(r.talents.bbStr ?? {}).length || !same(r.abilities.map(a => a.text), [TRIPLE_TEXT])) return false;
  const ref = x => n?.$ref?.(x), root = n?.[r.prefabKey]?.find(x => '_modes' in x), [m0, m1] = (root?._modes ?? []).map(ref);
  const plain = ref(m0?._combat), three = ref(m1?._combat), buffs = reaction(n);
  const back = n?.$template?.('enemy_mubrut_switch_back')?.eventToActions, to = n?.$template?.('switch_mode_no_restore')?.eventToActions, t = tripleGaps(r.prefabKey, c);
  return root?._modes?.length === 2 && root._sideTypeIndex === 1 && plain?._animKey === 'Attack' && !plain._additionalTimes && plain._damageType === 1
    && three?._animKey === 'Skill' && three._additionalTimes === 2 && three._waitAttackEventForAllAttacks === 1 && three._damageType === 1 && three._atkScale === 1
    && same(buffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.blackboard.map(x => [x.key, x.value])]), [['enemy_mubrut_t', 'switch_mode_no_restore', 0, [['mode', 1]]]])
    && types(to?.ON_BUFF_START) === 'SwitchMode' && to.ON_BUFF_START[0]._loadModeFromBlackboard === true
    && same(Object.keys(back ?? {}), ['ON_BUFF_START']) && types(back.ON_BUFF_START) === 'SwitchMode,UpdateAbilityCoolDown'
    && back.ON_BUFF_START[0]._restoreDefault === true && back.ON_BUFF_START[1]._abilityName === 'Combat' && back.ON_BUFF_START[1]._waitFirstPeriod === true
    && !!t && t.gaps[0] > 0 && t.gaps[1] > t.gaps[0];
}

// ----- the Ursus War Sorcerer -----
export const WAR_SORCERER = 'enemy_10210_muwiz';
const SORCERER_TEXTS = ['攻击造成法术溅射伤害', '拥有可以抵挡物理和法术伤害的护盾，护盾在受到单次超过一定值的伤害时破碎；护盾生效时，自身防御力大幅提升，法术抗性降低；受到<泄漏源>的影响时，生成该护盾',
  '会锁定我方单位持续造成法术伤害，期间偷取目标一定攻击力'];
const SORCERER_TALENTS = ['Shiled.def', 'Shiled.hp_ratio', 'Shiled.magic_resistance', 'Shiled.max_damage', 'StealAtk.steal_atk', 'StealAtk.steal_atk_max'];
export const isWarSorcerer = r => r?.prefabKey === WAR_SORCERER && r.key === WAR_SORCERER;
const sorcererClock = (c = clocks) => { const e = c.enemies?.[WAR_SORCERER], at = e?.events?.Skill; return { duration: e?.durations?.Skill, windup: at?.length === 1 && at[0].name === 'OnAttack' ? at[0].time : NaN }; };
export function warSorcererNative(r, n, c = clocks) {
  const bb = r?.talents?.bb ?? {}, skill = k => r.skills.find(s => s.prefabKey === k), lock = r?.skills && skill('LockDamage'), get = r?.skills && skill('GetShield');
  if (!isWarSorcerer(r) || r.applyWay !== 'RANGED' || r.stats.motion !== 'WALK' || r.stats.dmgType !== 'arts' || !(r.stats.rangeRadius > 0)
    || !same(r.skills.map(s => s.prefabKey), ['GetShield', 'LockDamage']) || !same(sorted(bb), SORCERER_TALENTS) || !(bb['Shiled.max_damage'] > 0) || !(bb['Shiled.hp_ratio'] > 0)
    || !(bb['StealAtk.steal_atk'] > 0) || !(bb['StealAtk.steal_atk_max'] >= bb['StealAtk.steal_atk']) || !same(sorted(get.bb), ['dynamic_add']) || !(get.bb.dynamic_add > 0)
    || !same(sorted(lock.bb), ['atk_scale', 'hit_duration', 'projectile_life_time']) || !(lock.bb.atk_scale > 0) || !(lock.bb.hit_duration > 0) || lock.bb.projectile_life_time !== lock.bb.hit_duration
    || !(lock.cooldown > 0) || !(lock.initCooldown >= 0) || lock.spCost !== 0 || Object.keys(r.talents.bbStr ?? {}).length || !same(r.abilities.map(a => a.text), SORCERER_TEXTS)) return false;
  const T = k => n?.$template?.(k)?.eventToActions, ref = x => n?.$ref?.(x), root = n?.[WAR_SORCERER]?.find(x => '_modes' in x), attack = ref(ref(root?._modes?.[0])?._combat);
  const buffs = name => (n?.[name] ?? []).find(x => x._buffs?.length)?._buffs ?? [], wraps = name => (n?.[name] ?? []).find(x => '_maxTriggerTime' in x);
  const shot = n?.$projectile?.('projectile_enemy_muwiz') ?? [], line = n?.$projectile?.('projectile_enemy_muwiz_line') ?? [];
  const shield = T('enemy_muwiz_t[shield]'), taken = shield?.ON_TAKE_DAMAGE, hit = taken?.[1], on = shield?.ON_BUFF_TRIGGER?.[0]?._succeedNodes?.[0]?._buff;
  const react = T('enemy_muwiz_t')?.ON_BUFF_START, again = T('enemy_muwiz_get_shield')?.ON_BUFF_START, cast = (n?.LockDamage ?? []).find(x => x._projectileKey);
  const steal = (n?.StealAtk ?? []).find(x => '_stealOnceBBKey' in x), clock = sorcererClock(c);
  return root?._modes?.length === 1 && root._sideTypeIndex === 1 && attack?._projectileKey === 'projectile_enemy_muwiz' && attack._damageType === 2
    && shot.some(x => x.m_Radius === 1) && shot.some(x => x._speed === 8) && shot.some(x => x._onlyCheckHitWhenReachTarget === 1 && x._ignoreCamouflage === 1 && x._targetOptions?.targetSide === 2)
    && same(buffs('Shiled').map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_muwiz_t[shield]', 'enemy_muwiz_t[shield]', 2]])
    && types(taken) === 'FilterDamageModifer,IfElse' && taken[0]._filterDamageType === true && taken[0]._damageMask === 'PHYSICAL_AND_MAGICAL'
    && hit._conditionNode._blackboardKey === 'dynamic' && hit._conditionNode._condType === 'GT' && types(hit._succeedNodes) === 'AssignModifierValueIntoBlackboard,IfElse'
    && hit._succeedNodes[1]._conditionNode._anotherKeyToCompare === 'max_damage' && hit._succeedNodes[1]._conditionNode._condType === 'GE'
    && types(hit._succeedNodes[1]._succeedNodes) === 'AssignValueToBB' && hit._succeedNodes[1]._succeedNodes[0]._blackboardKey === 'dynamic'
    && types(hit._succeedNodes[1]._failNodes) === 'CancelModifier'
    && types(shield.ON_BUFF_START) === 'AssignAttributeAsDynamicVarToBB' && shield.ON_BUFF_START[0]._attributeType === 'MAX_HP' && shield.ON_BUFF_START[0]._scaleVar === 'hp_ratio'
    && on?.buffKey === 'enemy_muwiz_shield_fx' && same(on.attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem, m.loadFromBlackboard]), [['DEF', 'MULTIPLIER', true], ['MAGIC_RESISTANCE', 'ADDITION', true]])
    && same(reaction(n).map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_muwiz_t', 'enemy_muwiz_t', 0]])
    && types(react) === 'CheckContainsBuff,IfNot,CheckEnemySkillAffecting,IfNot,TriggerEnemySkill' && same(react[0]._buffKeys, ['enemy_muwiz_shield_fx']) && react[4]._skillName === 'GetShield'
    && types(again) === 'AddBuffBlackboard,CreateEffect' && again[0]._blackboardKey === 'dynamic' && again[0]._buffKey === 'enemy_muwiz_t[shield]' && again[0]._additionKey === 'dynamic_add'
    && wraps('GetShield')?._maxTriggerTime === -1 && wraps('LockDamage')?._maxTriggerTime === -1
    && cast?._projectileKey === 'projectile_enemy_muwiz_line' && cast._damageType === 2 && cast._selectTargetSource === 1 && cast._waitForProjectileInvalid === 1
    && line.some(x => x._keepHitTarget === 1 && x._lifeTimeType === 2 && x._getLifeTimeFromBB === 1)
    // (The component that attaches `enemy_muwiz_steal[atk]` to the lock is not kept by the native view; its template is.)
    && types(T('enemy_muwiz_steal[atk]')?.ON_BEFORE_TARGET_APPLY_MODIFIER) === 'TriggerAbility' && T('enemy_muwiz_steal[atk]').ON_BEFORE_TARGET_APPLY_MODIFIER[0]._abilityName === 'StealAtk'
    && steal?._attributeType === 1 && steal._stealOnceBBKey === 'steal_atk' && steal._stealMaxBBKey === 'steal_atk_max' && steal._keepTargetAttributeAtLeastOneAfterSteal === 1
    && clock.duration > 0 && clock.windup > 0 && clock.windup < clock.duration;
}
export const warSorcererParams = r => { const bb = r.talents.bb, lock = r.skills.find(s => s.prefabKey === 'LockDamage'); return {
  attack: { speed: 8, radius: 1 }, shield: { threshold: bb['Shiled.max_damage'], def: bb['Shiled.def'], res: bb['Shiled.magic_resistance'] }, renew: sorcererClock(),
  lock: { cooldown: lock.cooldown, init: lock.initCooldown, duration: lock.bb.hit_duration, every: 1, scale: lock.bb.atk_scale, range: r.stats.rangeRadius,
    steal: bb['StealAtk.steal_atk'], max: bb['StealAtk.steal_atk_max'] } }; };
const sorcererPart = note => ({ matchesRecord: isWarSorcerer, covers: warSorcererNative, note });

// ----- 'Rusalka' -----
export const LEAK_DRINKERS = Object.freeze(['enemy_10209_mubag', 'enemy_10209_mubag_2']);
const DRINKER_TEXTS = ['飞行单位', '持续对周围造成法术伤害', '场上存在<泄漏源>时，前往距离最近的<泄漏源>所在位置，抵达时停留一段时间，期间逐渐提升攻击力，结束时消除该<泄漏源>'];
const DRINKER_TALENTS = ['AoeDamage.atk_scale', 'AoeDamage.interval', 'AoeDamage.range_radius', 'ReachedAura.duration', 'ReachedAura.interval'];
export const isLeakDrinker = r => LEAK_DRINKERS.includes(r?.prefabKey) && r.key === r.prefabKey;
export function leakDrinkerNative(r, n) {
  const s = r?.skills?.[0], bb = r?.talents?.bb ?? {};
  if (!isLeakDrinker(r) || r.applyWay !== 'NONE' || r.stats.motion !== 'FLY' || r.stats.dmgType !== 'arts' || r.skills.length !== 1 || s.prefabKey !== 'AtkUp' || s.spCost !== 0
    || !(s.cooldown > 0) || !(s.initCooldown >= 0) || !same(sorted(s.bb), ['anim_duration', 'atk', 'max_stack_cnt']) || !(s.bb.anim_duration > 0) || !(s.bb.atk > 0)
    || !Number.isSafeInteger(s.bb.max_stack_cnt) || s.bb.max_stack_cnt < 1 || !same(sorted(bb), DRINKER_TALENTS) || !(bb['AoeDamage.interval'] > 0)
    || !(bb['AoeDamage.range_radius'] > 0) || !(bb['AoeDamage.atk_scale'] > 0) || Object.keys(r.talents.bbStr ?? {}).length || !same(r.abilities.map(a => a.text), DRINKER_TEXTS)) return false;
  const T = k => n?.$template?.(k)?.eventToActions, ref = x => n?.$ref?.(x), root = n?.[r.prefabKey]?.find(x => '_modes' in x), mode = ref(root?._modes?.[0]);
  const buffs = name => (n?.[name] ?? []).find(x => x._buffs?.length)?._buffs ?? [], wrap = (n?.AtkUp ?? []).find(x => '_maxTriggerTime' in x), cast = (n?.AtkUp ?? []).find(x => x._cooldownKey === 'anim_duration');
  const aoe = T('enemy_mubag_aoe_damage')?.ON_BUFF_TRIGGER, kill = T('enemy_mubag_kill_murad'), up = T('enemy_mubag_atk_up'), stack = up?.ON_BUFF_TRIGGER?.[0];
  return root?._modes?.length === 1 && root._sideTypeIndex === 1 && !!ref(mode?._combat) && !ref(mode._combat)._projectileKey
    && same(buffs('AoeDamage').map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.triggerLifeType, b.triggerInterval]), [['enemy_mubag_aoe_damage', 'enemy_mubag_aoe_damage', 2, 2, 1]])
    && types(aoe) === 'AOEDamage' && aoe[0]._damageType === 'MAGICAL' && aoe[0]._targetType === 'BUFF_OWNER' && aoe[0]._damageScale === 'atk_scale' && aoe[0]._targetOptions.targetSide === 'ENEMY'
    && aoe[0]._targetOptions.targetMotion === 'ALL'
    && (n?.TraceTarget ?? []).some(x => x._searchCoolDown === 1 && x._enableTraceTarget === 1)
    && same(buffs('ReachedAura').map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_mubag_kill_murad', 'enemy_mubag_kill_murad', 2]])
    && (n.ReachedAura ?? []).some(x => x._removeBuffWhenTargetLeave === 1)
    && types(kill?.ON_BUFF_TRIGGER) === 'CheckEnemySkillAffecting,InstantKill' && kill.ON_BUFF_TRIGGER[1]._targetType === 'BUFF_OWNER'
    && types(kill.ON_BUFF_START) === 'CreateBuff' && kill.ON_BUFF_START[0]._buff.buffKey === 'enemy_mubag_kill_murad[flag]' && kill.ON_BUFF_START[0]._buffOwner === 'BUFF_SOURCE'
    && wrap?._maxTriggerTime === -1 && wrap._ignoreSilence === 0 && wrap._immuneStunWhenAffecting === 0 && cast?._timeMode === 3
    && type(stack) === 'IfElse' && same(stack._conditionNode._buffKeys, ['enemy_mubag_kill_murad[flag]']) && types(stack._succeedNodes) === 'CreateBuff'
    && stack._succeedNodes[0]._buff.buffKey === 'enemy_mubag_atk_up[atk]' && stack._succeedNodes[0]._buff.maxStackCnt === 99
    && same(stack._succeedNodes[0]._buff.attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem, m.loadFromBlackboard]), [['ATK', 'MULTIPLIER', true]])
    && types(stack._failNodes) === 'InterruptEnemyAbility' && types(up.ON_BUFF_FINISH) === 'TriggerBuffsByKeys' && same(up.ON_BUFF_FINISH[0]._buffKeys, ['enemy_mubag_kill_murad[flag]'])
    && types(T('enemy_mubag_kill_murad[flag]')?.ON_BUFF_TRIGGER) === 'TriggerBuffsByKeys';
}
export const leakDrinkerParams = r => { const s = r.skills[0], bb = r.talents.bb; return { search: 1, reach: .25,
  aura: { every: bb['AoeDamage.interval'], radius: bb['AoeDamage.range_radius'], scale: bb['AoeDamage.atk_scale'] },
  drink: { cooldown: s.cooldown, init: s.initCooldown, duration: s.bb.anim_duration, gain: 10.5, every: 1, atk: s.bb.atk, max: s.bb.max_stack_cnt } }; };
const drinkerPart = note => ({ matchesRecord: isLeakDrinker, covers: leakDrinkerNative, note });

// ----- 'Lihuo' -----
export const LEAK_MAKERS = Object.freeze(['enemy_10208_mucow', 'enemy_10208_mucow_2']);
const MAKER_TEXTS = ['更容易受到攻击', '被击倒时在周围生成一个<泄漏源>'];
const MAKER_RANGE = 'x-4';
export const isLeakMaker = r => LEAK_MAKERS.includes(r?.prefabKey) && r.key === r.prefabKey;
export function leakMakerNative(r, n, t = deviceTables) {
  if (!isLeakMaker(r) || r.applyWay !== 'MELEE' || r.stats.motion !== 'WALK' || r.stats.tauntLevel !== 1 || r.skills.length
    || !same(Object.keys(r.talents.bb), ['DeadSummon.max_cnt']) || !Number.isSafeInteger(r.talents.bb['DeadSummon.max_cnt']) || r.talents.bb['DeadSummon.max_cnt'] < 1
    || Object.keys(r.talents.bbStr ?? {}).length || !same(r.abilities.map(a => a.text), MAKER_TEXTS)) return false;
  const root = n?.[r.prefabKey]?.find(x => '_modes' in x), buffs = (n?.DeadSummon ?? []).find(x => x._buffs?.length)?._buffs ?? [];
  const killed = n?.$template?.('enemy_mucow_t')?.eventToActions, summon = killed?.ON_OWNER_KILLED?.[0];
  return root?._modes?.length === 1 && root._sideTypeIndex === 1
    && same(buffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_mucow_t', 'enemy_mucow_t', 2]])
    && same(Object.keys(killed ?? {}), ['ON_OWNER_KILLED']) && types(killed.ON_OWNER_KILLED) === 'SummonEnemyToTilesByMainline17,CreateEffect'
    && summon._sourceType === 'BUFF_OWNER' && summon._rangeId === MAKER_RANGE && summon._loadTileCntFromBlackboard === true && summon._tileCntKey === 'max_cnt'
    && t.ranges?.[MAKER_RANGE]?.grids?.length === 9;
}
export const leakMakerParams = (r, t = deviceTables) => ({ count: r.talents.bb['DeadSummon.max_cnt'], tiles: t.ranges[MAKER_RANGE].grids.map(g => [g.row, g.col]) });

// ----- the Stonebreaker Grass -----
export const SPLITTER = 'enemy_10204_mudia';
const SPLIT_TEXT = '首次受到<泄漏源>的影响时，分裂自身';
/** Both forms. The stronger one's prefab uses the same template, whose summon names the base enemy: by the data a
 * Crimson Stonebreaker Grass splits off a plain one. PRTS's text names the stronger form; the data is followed. */
export const SPLITTERS = Object.freeze([SPLITTER, 'enemy_10204_mudia_2']);
export const isSplitter = r => SPLITTERS.includes(r?.prefabKey) && ownOrRenamed(r);
const splitClock = (key, c = clocks) => { const e = c.enemies?.[key], at = e?.events?.Skill; return { duration: e?.durations?.Skill, windup: at?.length === 1 && at[0].name === 'OnAttack' ? at[0].time : NaN }; };
export function splitterNative(r, n, c = clocks) {
  const s = r?.skills?.[0];
  if (!isSplitter(r) || r.applyWay !== 'MELEE' || r.stats.motion !== 'WALK' || r.skills.length !== 1 || s.prefabKey !== 'SummonSelf' || s.spCost !== 0
    || s.cooldown < 99999 || Object.keys(s.bb).length || Object.keys(r.talents.bb).length || Object.keys(r.talents.bbStr ?? {}).length
    || !same(r.abilities.map(a => a.text), [SPLIT_TEXT])) return false;
  const root = n?.[r.prefabKey]?.find(x => '_modes' in x), rows = n?.SummonSelf ?? [], wrap = rows.find(x => '_maxTriggerTime' in x), cast = rows.find(x => x._animKey === 'Skill');
  // The native view keeps the skill's wrapper and cast, not the two components that attach its buffs (the split at the
  // attack event, the busy flag for the cast's length); those are read in the prefab dump.
  const react = n?.$template?.('enemy_mudia_summon')?.eventToActions?.ON_BUFF_START, split = n?.$template?.('enemy_mudia_summon_self')?.eventToActions?.ON_BUFF_START, node = split?.[0];
  const clock = splitClock(r.prefabKey, c);
  return root?._modes?.length === 1 && root._sideTypeIndex === 1 && wrap?._maxTriggerTime === -1 && !!cast
    && same(reaction(n).map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_mudia_summon', 'enemy_mudia_summon', 0]])
    && types(react) === 'CheckContainsBuff,IfNot,CheckContainsBuff,IfNot,TriggerEnemySkill' && same(react[0]._buffKeys, ['enemy_mudia_summon_ing'])
    && same(react[2]._buffKeys, ['enemy_mudia_casted_flag']) && react[4]._skillName === 'SummonSelf' && react[4]._interruptCurAbility === true
    && types(split) === 'SummonEnemiesFollowMyRoute,CreateBuff' && node._enemyKey === SPLITTER && node._summonCount === 1 && node._delayTime === 0
    && node._managedByScheduler === true && node._dontBlockWave === true && node._randomOffsetBound === .5 && node._useRandomDelay === false
    && node._stopSummonIfHostDead === true && node._unharmful === false && node._addBuffToEnemy === true && node._buffToEnemy.buffKey === 'enemy_mudia_casted_flag'
    && split[1]._buff.buffKey === 'enemy_mudia_casted_flag' && split[1]._buffOwner === 'BUFF_OWNER'
    && clock.duration > 0 && clock.windup > 0 && clock.windup < clock.duration;
}

// ----- Experimental Sample A-000 -----
export const SEEKERS = Object.freeze(['enemy_10205_mufly', 'enemy_10205_mufly_2']);
const SEEKER_TEXTS = ['飞行单位', '死亡后对周围造成大量物理伤害', '不断移动至最近的<泄漏源>，每经过一个<泄漏源>，自身体型变大且死亡后造成的伤害提升，最多提升2次'];
const BOOMS = ['DefaultBoom', 'S1Boom', 'S2Boom'];
export const isSeeker = r => SEEKERS.includes(r?.prefabKey) && r.key === r.prefabKey;
const seekerClock = (key, c = clocks) => {
  const e = c.enemies?.[key], at = name => { const ev = e?.events?.[name]; return ev?.length === 1 && ev[0].name === 'OnAttack' ? ev[0].time : NaN; };
  return ['Change_1', 'Change_2'].map(name => ({ clip: name, duration: e?.durations?.[name], windup: at(name) }));
};
export function seekerNative(r, n, c = clocks) {
  if (!isSeeker(r) || r.applyWay !== 'NONE' || r.stats.motion !== 'FLY' || r.stats.dmgType !== 'none'
    || !same(r.skills.map(s => [s.prefabKey, s.spCost, Object.keys(s.bb).length]), [['Charge', 0, 0], ['Charge', 0, 0]])
    || !same(sorted(r.talents.bb), BOOMS.map(k => `${k}.atk_scale`).sort()) || !BOOMS.every(k => r.talents.bb[`${k}.atk_scale`] > 0)
    || Object.keys(r.talents.bbStr ?? {}).length || !same(r.abilities.map(a => a.text), SEEKER_TEXTS) || r.abilities[1].format !== 'SILENCE') return false;
  const T = k => n?.$template?.(k)?.eventToActions, ref = x => n?.$ref?.(x), root = n?.[r.prefabKey]?.find(x => '_modes' in x);
  const wraps = (n?.Charge ?? []).filter(x => '_maxTriggerTime' in x), casts = (n?.Charge ?? []).filter(x => '_animKey' in x && x._animKey);
  const trace = n?.TraceTarget ?? [], aura = n?.ReachedAura ?? [], reached = T('enemy_mufly_reached')?.ON_BUFF_START, killed = T('projectile_on_killed')?.ON_OWNER_KILLED;
  const boom = name => (n?.[name] ?? []).find(x => x._buffs?.length), shell = n?.$projectile?.('projectile_enemy_mufly') ?? [], pick = shell.find(x => x._targetOptions);
  const hit = name => { try { return JSON.parse(boom(name)?._projectileActions?.SerializedState ?? '[]'); } catch { return []; } };
  const clock = seekerClock(r.prefabKey, c);
  return root?._modes?.length === 3 && root._sideTypeIndex === 1 && root._modes.map(ref).every(m => m && ref(m._combat) && !ref(m._combat)._projectileKey)
    && wraps.length === 2 && wraps.every(w => w._maxTriggerTime === 1 && w._ignoreSilence === 1 && w._immuneStunWhenAffecting === 1)
    && same(casts.map(x => x._animKey).sort(), ['Change_1', 'Change_2'])
    && trace.length === 2 && trace.every(t => t._searchCoolDown === 1 && t._enableTraceTarget === 1 && t._removeTraceTargetWhenReached === 1)
    && aura.length === 2 && aura.every(x => x._onlyAddBuffOnceForEachTarget === 1 && same(x._buffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_mufly_reached', 'enemy_mufly_reached', 2]]))
    && types(reached) === 'TriggerEnemySkill' && reached[0]._skillName === 'Charge' && reached[0]._checkSkillActive === true && reached[0]._checkSkillReady === true
    && reached[0]._ownerType === 'BUFF_SOURCE'
    && BOOMS.every(name => same((boom(name)?._buffs ?? []).map(b => [b.buffKey, b.templateKey, b.blackboard.map(x => [x.key, x.valueStr])]), [['enemy_mufly_boom', 'projectile_on_killed', [['projectile', 'projectile_enemy_mufly']]]])
      && hit(name).length === 1 && type(hit(name)[0]) === 'AdvancedApplyDamage' && hit(name)[0]._damageType === 'PHYSICAL' && hit(name)[0]._atkScaleVar === 'atk_scale' && hit(name)[0]._applyWay === 'NONE')
    && types(killed) === 'CheckAbnormalFlag,EmitProjectile' && killed[0]._abnormalFlag === 'SILENCED' && killed[0]._isUnset === true
    && shell.some(x => x.m_Radius === 1.25) && shell.some(x => x._lifeTime === 1 && x._lifeTimeType === 1 && x._alwaysReachInTheEnd === 1)
    && pick?._targetOptions.targetSide === 2 && pick._targetOptions.targetMotion === 1 && pick._onlyCheckHitWhenReachTarget === 1 && pick._ignoreCamouflage === 1
    && clock.every(x => x.duration > 0 && x.windup > 0 && x.windup < x.duration);
}
export const seekerParams = r => ({ search: 1, reach: .25, growths: seekerClock(r.prefabKey), blast: { radius: 1.25, delay: 1, scales: BOOMS.map(k => r.talents.bb[`${k}.atk_scale`]) } });
const seekerPart = note => ({ matchesRecord: isSeeker, covers: seekerNative, note });

export const LEAK_FEATURES = Object.freeze({
  'talent:Shiled': { ...sorcererPart('Ursus War Sorcerer: the War Shield, its splash attack, the lock that steals ATK (kind warSorcerer)'),
    nativeClaim: () => ({ wrappers: 2 }), explains: text => SORCERER_TEXTS.includes(text), ability: r => ({ kind: 'warSorcerer', params: () => warSorcererParams(r) }) },
  'talent:StealAtk': sorcererPart('Ursus War Sorcerer: the ATK it steals'),
  'skill:GetShield': sorcererPart('Ursus War Sorcerer: the War Shield renewed'),
  'skill:LockDamage': sorcererPart('Ursus War Sorcerer: the lock'),
  'skill:AtkUp': { ...drinkerPart("'Rusalka': flies to the nearest Leak Source, gains ATK on it and removes it; hurts everything near it every second (kind leakDrinker)"),
    nativeClaim: () => ({ wrappers: 1 }), explains: text => DRINKER_TEXTS.includes(text), ability: r => ({ kind: 'leakDrinker', params: () => leakDrinkerParams(r) }) },
  'talent:AoeDamage': drinkerPart("'Rusalka': the Arts damage around it"),
  'talent:ReachedAura': drinkerPart("'Rusalka': the Leak Source it has reached"),
  'talent:DeadSummon': { matchesRecord: isLeakMaker, covers: leakMakerNative, note: "'Lihuo': killed, it leaves a Leak Source on a tile around it (kind leakOnDeath); its taunt is the record's stat",
    explains: text => MAKER_TEXTS.includes(text), ability: r => ({ kind: 'leakOnDeath', params: () => leakMakerParams(r) }) },
  [`ability:${TRIPLE_TEXT}`]: { matchesRecord: isTripleHitter, covers: tripleHitterNative, note: "'Xixiga': its next attack hits three times after a Leak Source affects it (kind leakTripleHit)",
    nativeClaim: () => ({ active: 1 }), explains: text => text === TRIPLE_TEXT, ability: r => ({ kind: 'leakTripleHit', params: () => tripleGaps(r.prefabKey) }) },
  'talent:DefaultBoom': { ...seekerPart('Experimental Sample A-000: seeks Leak Sources, grows twice, bursts when killed (kind leakSeeker)'),
    // Its two Charge wrappers: one is claimed here, the other by the shared skill:Charge entry (which claims one for
    // every record that has the key).
    nativeClaim: () => ({ wrappers: 1, active: 1 }), explains: text => SEEKER_TEXTS.includes(text), ability: r => ({ kind: 'leakSeeker', params: () => seekerParams(r) }) },
  'talent:S1Boom': seekerPart('Experimental Sample A-000: the burst of its second form'),
  'talent:S2Boom': seekerPart('Experimental Sample A-000: the burst of its third form'),
  // skill:Charge (its growth) is a shared key: enemy-features.js dispatches to this review.
  'skill:SummonSelf': { matchesRecord: isSplitter, covers: splitterNative, note: 'Stonebreaker Grass: splits once when a Leak Source affects it (kind leakSplit)',
    nativeClaim: () => ({ wrappers: 1 }), explains: text => text === SPLIT_TEXT, dependsOn: () => [SPLITTER],
    ability: r => ({ kind: 'leakSplit', params: () => ({ child: SPLITTER, offset: .5, ...splitClock(r.prefabKey) }) }) },
  // Two enemies carry values under this talent name: F-009 (its heal) and the Three-Lives Flower (how long it is strengthened).
  'talent:MuradPollut': { matchesRecord: r => isLeakHealer(r) || isThorn(r), covers: (r, n) => isThorn(r) ? thornNative(r, n) : leakHealerNative(r, n),
    note: 'Experimental Sample F-009: heals when a Leak Source affects it (kind leakHeal) / Three-Lives Flower: strikes back, in an area while strengthened (kind leakThorns)',
    explains: (text, r) => isThorn(r) ? THORN_TEXTS.includes(text) : text === HEAL_TEXT,
    ability: r => isThorn(r) ? { kind: 'leakThorns', params: () => thornParams(r) } : { kind: 'leakHeal', params: () => ({ ratio: r.talents.bb['MuradPollut.hp_ratio'] }) } },
  'talent:ReverseDamage': { matchesRecord: isThorn, covers: thornNative, note: 'Three-Lives Flower: what it deals back' },
  [`ability:${SHOT_TEXT}`]: { matchesRecord: isLeakShooter, covers: leakShooterNative, note: 'Experimental Sample R-044: its next attack is Arts after a Leak Source affects it (kind leakArtsShot)',
    nativeClaim: () => ({ active: 1 }), explains: text => text === SHOT_TEXT, ability: () => ({ kind: 'leakArtsShot', params: () => ({}) }) },
  'talent:CheckAppear': { matchesRecord: isLeakSource, covers: leakSourceNative, note: 'Leak Source: its rays, its reveal and the counter on the tiles around it (kind leakSource)',
    nativeClaim: () => ({ wrappers: 3 }), explains: text => SOURCE_TEXTS.includes(text), ability: r => ({ kind: 'leakSource', params: () => leakSourceParams(r) }) },
  'skill:HideRoundLaser': { matchesRecord: isLeakSource, covers: leakSourceNative, note: 'Leak Source: the unseen rays' },
  'skill:RoundLaser': { matchesRecord: isLeakSource, covers: leakSourceNative, note: 'Leak Source: the rays once shown' },
  'skill:LevelUp': { matchesRecord: isLeakSource, covers: leakSourceNative, note: 'Leak Source: it shows itself for good, then leaves' },
  'skill:ChargeRift': { matchesRecord: isXenofungus, covers: xenofungusNative, note: 'Xenofungus: charges a Leak Marker in range (kind chargeRift)',
    nativeClaim: () => ({ wrappers: 1 }), explains: text => text === CHARGE_TEXT,
    ability: r => ({ kind: 'chargeRift', params: () => ({ cooldown: r.skills[0].cooldown, init: r.skills[0].initCooldown, duration: r.skills[0].bb.duration,
      sp: r.skills[0].bb.sp, every: 1, def: r.skills[0].bb.def, range: r.stats.rangeRadius }) }) },
});

export const SEEKER_CHARGE = Object.freeze({ ...seekerPart('Experimental Sample A-000: it grows at a Leak Source'), explains: text => SEEKER_TEXTS.includes(text) });
