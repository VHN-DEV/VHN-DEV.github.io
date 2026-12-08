// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17's last boss `enemy_1593_musnake` (PRTS “终始”). Runtime: server/sim/content/arkpedia-enemy-last-boss.js.
// Its wall and its holes are kept by the chapter's boss system (stage-mainline17-boss.js, arkpedia-stage-mainline17.js).
//
// From its prefab, its templates and its record:
// - A giant: its hit area is 7 by 4, centred on it (the prefab's BoxCollider2D; PRTS the same). It cannot move
//   (flag 22), does not attack (`applyWay` NONE) and has no ordinary death (`enemy_musnake_before_dead`).
// - Firewall (`enemy_musnake_t[damage_resistance]`, AMa-10's template): the rectangle of its hit area; Physical or Arts
//   damage from a source behind a standing side is cut by `DamageResistance.damage_resistance`.
// - `InitFireButton` (0.5 s after it comes in): `CreateFirewallVulnerabilityButton` with `_createForAllWalls`. PRTS
//   lists the holes on the left, right and bottom sides; that is followed (nothing can stand above it).
// - `StepKill`, every 0.1 s (`enemy_musnake_hp_ratio_trigger`): once it has lost more than `StepKill.hp_ratio` of its
//   max HP since the mark, a hole opens above it for 10 s (10 strikes) and it is invincible and starts no skill
//   meanwhile. Broken: the skill `Injured` (`enemy_jmusnake_get_injured`: `hp_ratio` of its max HP as True damage; it
//   does nothing for `stun_duration` s). Not broken: it heals `StepKill.enemy_musnake_heal_buff.hp_ratio` of its max HP.
// - A fatal hit (`enemy_musnake_before_dead`): it stays, invincible; 0.5 s later a hole opens above it (15 strikes,
//   999,999 s). Broken (or run out): it is killed and the current wave is finished and skipped.
// - `GlobalLineAttack`: one shot down every column from the top (`_attackFromTop`, `_borderToPeel` 1; projectile speed
//   10, radius 0.5, 10 s, the first ground unit of the players' side, selectable or not). No damage (the skill has no
//   `atk_scale` and PRTS says none); AMa-10's Torrent Shock for `stun` s at `value` True damage a second. Silence does
//   not stop it, and it cannot be stunned while it casts (`_ignoreSilence`, `_immuneStunWhenAffecting`).
// - `TimeOut` (`enemy_musnake_time_out`): a countdown of `interval` s on screen; `duration` s after it comes in it
//   leaves and `value` (-50) is added to the Life Points.
// Readings [inference]:
// - The mark is the HP ratio at the moment a check passes (at first, the ratio it came in with).
// - The columns are every column but the board's two outermost, and a shot runs the whole column.
// - Its skill's clock runs on while a hole is open above it and while it is injured; a cast under way goes on when a
//   hole opens and is cut short only by `Injured` (`_interruptCurAbility`).
// - Killed in the level's last wave, nothing that is left holds the battle: the level's story plays there.
import clocks from '../../data/arkpedia-leak-animations.json' with { type: 'json' };
import { LAST_BOSS, mainline17BossNativeReviewed, firewallDefinition } from './stage-mainline17-boss.js';

const f32 = Math.fround;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
const sorted = o => Object.keys(o ?? {}).sort();
export const LAST_BOSS_TEXTS = Object.freeze(['每失去一定生命值，获得无敌，期间若完成指定交互则受到伤害并<$ba.stun>晕眩</>一段时间，否则回复一定生命值',
  '【防火墙】自身周围的边界拥有“防火墙”，受到来自“防火墙”外的物理与法术伤害大幅降低', '【信息洪流】对固定方向发射信息洪流，使首个击中的单位<$ba.stun>晕眩</>一段时间，期间持续受到真实伤害',
  '【中断】战斗经过较长时间后，消失，并扣除50点目标生命', '无法被传送']);
export const isLastBoss = r => r?.key === LAST_BOSS && r.prefabKey === LAST_BOSS;
/** The prefab's BoxCollider2D (7 by 4, no offset) is not in the native view; it is read in the prefab dump and equals
 * the boss system's `firewallWidth` and `firewallHeight`, which is checked. */
const BODY = Object.freeze({ w: 7, h: 4 });
const lastClock = (c = clocks) => { const e = c.enemies?.[LAST_BOSS], at = e?.events?.Skill_1 ?? [];
  return { fire: at.length === 1 && at[0].name === 'OnAttack' ? at[0].time : NaN, duration: e?.durations?.Skill_1 }; };

/** One clause for each part, so a failing one names itself. */
export function lastBossChecks(r, n, c = clocks) {
  if (!isLastBoss(r)) return { record: false };
  const bb = r.talents?.bb ?? {}, [flood, injured] = r.skills ?? [];
  const record = r.applyWay === 'NONE' && r.stats.motion === 'WALK' && r.stats.moveSpeed === 0 && same(r.skills.map(s => s.prefabKey), ['GlobalLineAttack', 'Injured'])
    && same(sorted(flood.bb), ['stun', 'value']) && flood.bb.stun > 0 && flood.bb.value > 0 && flood.cooldown > 0 && flood.initCooldown >= 0 && flood.spCost === 0
    && same(sorted(injured.bb), ['hp_ratio', 'stun_duration']) && injured.bb.hp_ratio > 0 && injured.bb.hp_ratio < 1 && injured.bb.stun_duration > 0
    && same(sorted(bb), ['DamageResistance.damage_resistance', 'StepKill.enemy_musnake_heal_buff.hp_ratio', 'StepKill.hp_ratio', 'TimeOut.duration', 'TimeOut.interval', 'TimeOut.value'])
    && bb['DamageResistance.damage_resistance'] > 0 && bb['DamageResistance.damage_resistance'] < 1 && bb['StepKill.hp_ratio'] > 0 && bb['StepKill.hp_ratio'] < 1
    && bb['StepKill.enemy_musnake_heal_buff.hp_ratio'] > 0 && bb['StepKill.enemy_musnake_heal_buff.hp_ratio'] <= 1 && bb['TimeOut.duration'] > 0 && bb['TimeOut.interval'] > 0
    && Number.isSafeInteger(bb['TimeOut.value']) && bb['TimeOut.value'] < 0 && !Object.keys(r.talents.bbStr ?? {}).length && same(r.abilities.map(a => a.text), LAST_BOSS_TEXTS);
  if (!record) return { record };
  const T = k => n?.$template?.(k)?.eventToActions, rows = name => n?.[name] ?? [], wrap = name => rows(name).find(x => '_maxTriggerTime' in x);
  const buffs = name => rows(name).find(x => x._buffs?.length)?._buffs ?? [], root = n?.[LAST_BOSS]?.find(x => '_modes' in x);
  const cast = rows('GlobalLineAttack').find(x => x._projectileKey), shot = n?.$projectile?.('projectile_enemy_musnake') ?? [], pick = shot.find(x => '_ignoreTargetFree' in x);
  const cut = T('enemy_muama_t[damage_resistance]')?.ON_TAKE_DAMAGE, line = T('enemy_muama_line_buff');
  const step = T('enemy_musnake_hp_ratio_trigger'), button = step?.ON_BUFF_TRIGGER?.[1], held = step?.ON_BUFF_TRIGGER?.[2]?._buff;
  const dead = T('enemy_musnake_before_dead')?.ON_BEFORE_TRY_SET_HP_ZERO, last = T('enemy_musnake_during_click')?.ON_BUFF_TRIGGER?.[0];
  const kill = T('enemy_musnake_kill_self_buff')?.ON_BUFF_TRIGGER ?? [], out = T('enemy_musnake_time_out'), wall = firewallDefinition(LAST_BOSS);
  const waiting = b => same(b?.attributes?.abnormalFlags, ['INVINCIBLE', 'SKILL_NOT_ACTIVATABLE']) && b.buffKey === 'enemy_musnake_during_click';
  const clock = lastClock(c);
  return { record,
    body: root?._modes?.length === 1 && root._sideTypeIndex === 1 && root._commonAbilities?.length === 1 && wall.width === BODY.w && wall.height === BODY.h,
    wall: mainline17BossNativeReviewed() && same(buffs('DamageResistance').map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.attributes.abnormalFlags]), [['enemy_musnake_t[damage_resistance]', 'enemy_muama_t[damage_resistance]', 2, [22]]])
      && types(cut) === 'CheckFirewallDamageSource,DamageScale' && cut[1]._filterDamageType === true && cut[1]._damageMask === 'PHYSICAL_AND_MAGICAL' && cut[1]._isOneMinus === true,
    entry: same(buffs('InitFireButton').map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.lifeTime]), [['enemy_musnake_init_fire_button', 'enemy_musnake_init_fire_button', 1, .5]])
      && types(T('enemy_musnake_init_fire_button')?.ON_BUFF_FINISH) === 'CreateFirewallVulnerabilityButton' && T('enemy_musnake_init_fire_button').ON_BUFF_FINISH[0]._createForAllWalls === true,
    flood: wrap('GlobalLineAttack')?._maxTriggerTime === -1 && wrap('GlobalLineAttack')._ignoreSilence === 1 && wrap('GlobalLineAttack')._immuneStunWhenAffecting === 1
      && cast?._animKey === 'Skill_1' && cast._allowNoTarget === 1 && cast._attackFromTop === 1 && cast._borderToPeel === 1
      && same(cast._activeBuffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.durationKey, b.triggerInterval]), [['enemy_musnake_line_buff', 'enemy_muama_line_buff', 1, 'stun', 1]])
      && shot.some(x => x.m_Radius === .5) && shot.some(x => x._speed === 10 && x._moveType === 4) && shot.some(x => x._hitPasserby === 1) && shot.some(x => x._lifeTime === 10 && x._maxHitNum === 1 && x._stopAfterMaxHit === 1)
      && pick?._targetSide === 2 && pick._targetMotion === 1 && pick._ignoreTargetFree === 1 && pick._maxNum === 1
      && types(line?.ON_BUFF_START) === 'CreateBuff' && line.ON_BUFF_START[0]._buff.buffKey === 'stun' && types(line.ON_BUFF_TRIGGER) === 'FixedValueDamage' && line.ON_BUFF_TRIGGER[0]._damageType === 'PURE',
    steps: same(buffs('StepKill').map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_musnake_hp_ratio_trigger', 'enemy_musnake_hp_ratio_trigger', 2], ['enemy_musnake_before_dead', 'enemy_musnake_before_dead', 2],
      ['enemy_musnake_stun_buff', 'enemy_musnake_stun_buff', 2], ['enemy_musnake_heal_buff', 'enemy_musnake_heal_buff', 2], ['enemy_musnake_kill_self_buff', 'enemy_musnake_kill_self_buff', 2]])
      && buffs('StepKill')[0].triggerInterval === f32(.1) && types(step?.ON_BUFF_START) === 'MarkCurrentHpRatio'
      && types(step.ON_BUFF_TRIGGER) === 'HpRatioTrigger,Mainline17CreateBossClickCounterButton,CreateBuff' && step.ON_BUFF_TRIGGER[0]._condType === 'GT'
      && button._requiredClickCount === 10 && button._duration === 10 && button._successBuffKey === 'enemy_musnake_stun_buff' && button._failedBuffKey === 'enemy_musnake_heal_buff' && waiting(held)
      && types(T('enemy_musnake_stun_buff')?.ON_BUFF_TRIGGER) === 'FinishBuffsById,TriggerEnemySkill' && T('enemy_musnake_stun_buff').ON_BUFF_TRIGGER[1]._skillName === 'Injured'
      && T('enemy_musnake_stun_buff').ON_BUFF_TRIGGER[1]._interruptCurAbility === true
      && types(T('enemy_musnake_heal_buff')?.ON_BUFF_TRIGGER).startsWith('FinishBuffsById,HealViaMaxHpRatio') && T('enemy_musnake_heal_buff').ON_BUFF_TRIGGER[1]._healTarget === 'BUFF_OWNER'
      && wrap('Injured')?._maxTriggerTime === -1 && rows('Injured').some(x => x._cooldownKey === 'stun_duration' && x._timeMode === 3)
      && types(T('enemy_jmusnake_get_injured')?.ON_BUFF_START) === 'DamageViaMaxHpRatio' && T('enemy_jmusnake_get_injured').ON_BUFF_START[0]._damageType === 'PURE'
      && T('enemy_jmusnake_get_injured').ON_BUFF_START[0]._targetType === 'BUFF_OWNER',
    end: types(dead) === 'CreateBuff' && waiting(dead[0]._buff) && dead[0]._buff.templateKey === 'enemy_musnake_during_click' && dead[0]._buff.triggerInterval === .5 && dead[0]._buff.triggerCnt === 1
      && type(last) === 'Mainline17CreateBossClickCounterButton' && last._requiredClickCount === 15 && last._duration === 999999
      && last._successBuffKey === 'enemy_musnake_kill_self_buff' && last._failedBuffKey === 'enemy_musnake_kill_self_buff'
      && same(kill.map(type).filter(t => t !== 'AlwaysNext'), ['FinishBuffsById', 'InstantKill', 'FinishCurrentWave', 'PlayAudio'])
      && kill.find(x => type(x) === 'InstantKill')._targetType === 'BUFF_OWNER' && kill.find(x => type(x) === 'FinishCurrentWave')._finishAndSkip === true,
    timeout: same(buffs('TimeOut').map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.durationKey, b.triggerCnt]), [['enemy_musnake_time_out', 'enemy_musnake_time_out', 1, 'duration', 1]])
      && types(out?.ON_BUFF_START) === 'SetEnemyBossCountDown' && out.ON_BUFF_START[0]._countDownKey === 'interval' && out.ON_BUFF_START[0]._loadFromBlackboard === true
      && same(out.ON_BUFF_TRIGGER.map(type).filter(t => t !== 'AlwaysNext'), ['FinishBuffsById', 'InstantKill', 'ShakeCamera', 'ModifyLifePoint', 'PlayAudio'])
      && out.ON_BUFF_TRIGGER.find(x => type(x) === 'InstantKill')._noReason === true && out.ON_BUFF_TRIGGER.find(x => type(x) === 'ModifyLifePoint')._blackboardKey === 'value',
    clocks: clock.fire > 0 && clock.duration > clock.fire };
}
export const lastBossNative = (r, n, c = clocks) => Object.values(lastBossChecks(r, n, c)).every(v => v === true);
export function lastBossParams(r) {
  const [flood, injured] = r.skills, bb = r.talents.bb, wall = firewallDefinition(LAST_BOSS);
  return { body: { ...BODY }, cut: Math.round((1 - bb['DamageResistance.damage_resistance']) * 1e6) / 1e6,
    entry: { delay: .5, sides: ['left', 'right', 'bottom'] },
    flood: { cooldown: flood.cooldown, init: flood.initCooldown, stun: flood.bb.stun, value: flood.bb.value, every: 1, speed: 10, radius: .5, life: 10, peel: 1, ...lastClock() },
    step: { ratio: bb['StepKill.hp_ratio'], every: .1, strikes: 10, seconds: 10, heal: bb['StepKill.enemy_musnake_heal_buff.hp_ratio'] },
    injured: { seconds: injured.bb.stun_duration, damage: injured.bb.hp_ratio },
    end: { delay: .5, strikes: 15, seconds: 999999 },
    timeout: { seconds: bb['TimeOut.duration'], shown: bb['TimeOut.interval'], life: -bb['TimeOut.value'] },
    wall: { seconds: wall.holeSeconds, strikes: wall.strikes } };
}

const part = note => ({ matchesRecord: isLastBoss, covers: lastBossNative, note });
export const LAST_BOSS_FEATURES = Object.freeze({
  "talent:StepKill": { ...part("'The End and the Beginning': its wall's holes, the hole above it at each fifth of its HP and at its end, its flood down every column and its countdown (kind lastBoss)"),
    nativeClaim: () => ({ wrappers: 2, active: 1 }), explains: text => LAST_BOSS_TEXTS.includes(text),
    ability: r => ({ kind: 'lastBoss', params: () => lastBossParams(r) }) },
  'talent:TimeOut': part("'The End and the Beginning': the countdown after which it leaves"),
  'skill:GlobalLineAttack': part("'The End and the Beginning': the flood down every column"),
  'skill:Injured': part("'The End and the Beginning': what it does when the hole above it is broken"),
});
/** `talent:DamageResistance` is also AMa-10's key: enemy-features.js sends each record to its own review. */
export const LAST_BOSS_WALL = Object.freeze(part("'The End and the Beginning': its firewall"));
