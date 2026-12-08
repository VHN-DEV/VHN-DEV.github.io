// SPDX-License-Identifier: GPL-3.0-or-later
// The ink event's enemies (PRTS 辞岁行, stages TA), first group. Runtime: server/sim/content/arkpedia-enemy-ink.js.
// The printing itself is the stage's (stage-ink.js, arkpedia-stage-ink.js).
//
// - 操戈 `enemy_10164_tjgxb` (and `_2`; kind inkGiver). Talent `1` (`enemy_tjgxb_buff_other`): another enemy that comes
//   within `range_radius` and has fewer than `max_stack_cnt` layers of `enemy_tjgxb[buff]` gets one layer, and the giver
//   dies at once. A layer is ATK + `atk_scale` of the giver's ATK, DEF + `def_scale` of its DEF and RES +
//   `magic_resistance_scale` of its RES. [PRTS: normal or elite enemies only, never another 操戈, ground only; each
//   further layer repeats the first one's numbers.]
// - 挽弓 `enemy_10165_tjggb` (and `_2`; kind inkArcher): its attack fires three shots (`_additionalTimes` 2, each at
//   one of the clip's three events) and, at equal taunt, picks a unit standing on a character tile first
//   (`_secondaryFilter` 3 on `act49side_on_char_tile`).
// - 拔山 `enemy_10166_tjgdlb` (and `_2`; kind inkWarden). Talent `1` (`enemy_tjgdlb_print_dmg_scale`): the stamp's
//   damage to it is multiplied by `damage_scale`. Standing on a character tile it stops that tile's patch from being
//   printed: that is the system's own list (`_enemyAbleToBlockPrintingKeys`).
// - 炊事 `enemy_3013_tjglb` (kind inkCook): a unit of the players' side (`_sideTypeIndex` 2) that attacks nothing. Talent
//   `2` (`enemy_tjglb_try_add_sp`) reaches `range_radius` around it: an operator who comes within it gains `sp` SP
//   (ModifySp, every kind of skill) and the 炊事 dies at once (InstantKill). It costs no Life Point and is not counted.
// - 挟潮 `enemy_10167_tjgsfj` (and `_2`; kind inkWriter). Talent `1` holds `enemy_tjgsfj_writable` and a check every
//   second (`enemy_tjgsfj_trigger_write`): standing on an empty character tile with the mark still on, it is made to
//   cast `write` (TriggerEnemySkill, interrupting what it does). The cast is its Skill clip; at the clip's event
//   (`enemy_tjgsfj_write`) the tile, if still empty, takes the character `Camp` and the mark is removed for good.
//   [PRTS: an elite, Arts, ranged, never an air target.]
// - 扶潮 `enemy_10173_tjgbsf` (and `_2`; kind inkWriter): the same writer with its own check and cast
//   (`enemy_tjgbsf_trigger_write`, `enemy_tjgbsf_write`). It writes `Anchor`, and its check begins with
//   `Act49SideCheckWordTileBuildable`: it does not write on a special character tile [PRTS].
// - 云中墨贼 `enemy_10169_tjgtsz` (and `_2`; kind inkThief): a flying unit. Talent `1` holds `enemy_tjgtsz_erasable` and a
//   check every second (`enemy_tjgtsz_trigger_erase`): over a tile whose character is not none, `Empty`, `Pure` (占)
//   or `Carp` (鱼), with the mark on and not casting, it is made to cast `erase` (`duration` 5 s). At `interval` (3.5 s,
//   `enemy_tjgtsz_do_erase`) the tile, if it still has such a character, becomes empty and the mark is removed. When
//   the cast ends without the mark (`enemy_tjgtsz_switch_mode`), it changes to its second mode and its Movement Speed
//   is scaled for good by 1 + `move_speed` (-0.6: x0.4, FINAL_SCALER). [PRTS: never an air target.]
// - 浪里玄条 `enemy_10168_tjgly` (and `_2`; kind inkFish, on its talent). Talent `1` holds `enemy_tjgdly_passive`: each
//   time its tile changes, unless it is diving, surfacing, in its dive cooldown or crippled, an `Empty` character tile
//   under it becomes `Pure` (占) and it casts `dive` (the clip `Skill_Begin`). When the dive ends (`enemy_tjgly_dive`)
//   it gets `enemy_tjgly_diving` (cannot be hurt, blocked or moved, does not die, immune to the control effects), the
//   tile becomes `Carp` (鱼), and it is put on the tile's centre and bound to it. Every `enemy_tjgly_diving.interval`
//   (4 s) it looks for its next tile (`Act49SideEnemyTjglyTryFindNextTile`: compiled code, so the choice is PRTS's:
//   next to it, low ground, an empty character tile or no character tile, the shortest way to its next checkpoint,
//   character tiles first, then left, right, down, up). `surface` (the clip `Skill_End`) ends the form and empties the
//   tile; `enemy_tjgly_surface` stuns it for `stun_duration` if it was printed out. The two cooldowns `cd_normal` (it
//   left the tiles by itself) and `cd_print` (printed out) are the system's (`act49side_buff_to_tjgly`,
//   `act49side_buff_to_tjgly_print`). [PRTS: the Knife on its tile kills it.]
// - 饷事 `enemy_3012_tjgcb` (kind inkCarrier): a unit of the players' side (`_sideTypeIndex` 2) that attacks nothing;
//   reaching its route's end it adds `cost` DP (`enemy_tjgcb_charge_cost`, ON_OWNER_REACH_EXIT). It costs no Life
//   Point and is not counted.
import clocks from '../../data/arkpedia-ink-animations.json' with { type: 'json' };
import { INK_SOLDIERS, PRINT_BLOCKERS, INK_FRIEND, INK_WRITERS, INK_COOK, INK_SCRIBES, INK_THIEVES, INK_FISH } from './stage-ink.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
const own = r => !!r?.prefabKey && r.key === r.prefabKey;
export const INK_ARCHERS = Object.freeze(['enemy_10165_tjggb', 'enemy_10165_tjggb_2']);
export const isInkGiver = r => own(r) && INK_SOLDIERS.includes(r.key);
export const isInkArcher = r => own(r) && INK_ARCHERS.includes(r.key);
export const isInkWarden = r => own(r) && PRINT_BLOCKERS.includes(r.key);
export const isInkCarrier = r => own(r) && r.key === INK_FRIEND;
export const isInkCook = r => own(r) && r.key === INK_COOK;
export const isInkWriter = r => own(r) && INK_WRITERS.includes(r.key);
export const isInkFish = r => own(r) && INK_FISH.includes(r.key);
export const isInkThief = r => own(r) && INK_THIEVES.includes(r.key);
export const isInkScribe = r => own(r) && INK_SCRIBES.includes(r.key);
export const isInkEnemy = r => isInkGiver(r) || isInkArcher(r) || isInkWarden(r) || isInkCarrier(r) || isInkFish(r);
const GIVER_TEXT = '靠近敌方单位后，自身消失并使其获得自身部分攻击力、防御力与法术抗性，每个单位最多生效三次';
const ARCHER_TEXTS = ['三连击', '优先攻击字格上的友方单位'];
const WARDEN_TEXTS = ['受到活字印章拓印的伤害减少', '站在字格上时，使所在字格以及相连的所有字格上的字不被拓印生效'];
const CARRIER_TEXTS = ['友好单位', '进入目标点后提供部署费用'];
const COOK_TEXTS = ['友好单位', '靠近友方干员后提供技力并消失'];
const WRITER_TEXT = '进入第一个空字格时，写下一个兵字';
const FISH_TEXTS = ['可以在空字格间，以字形态移动', '字形态被活字印章拓印出后，脱离字形态，<$ba.stun>晕眩</>一段时间，且一段时间内不能再化为字形态', '无法被传送'];
const THIEF_TEXTS = ['飞行单位', '遇到第一个字后，一定时间后将字取走，之后自身移动速度降低'];
const SCRIBE_TEXT = '进入第一个空字格时，写下一个友字';
const texts = r => r.abilities.map(a => a.text);
const talentBuffs = n => (n?.['1'] ?? []).find(c => c._buffs?.length)?._buffs ?? [];
const root = (r, n) => n?.[r.prefabKey]?.find(x => '_modes' in x);

export function inkGiverNative(r, n) {
  const bb = r?.talents?.bb ?? {}, T = n?.$template?.('enemy_tjgxb_buff_other')?.eventToActions?.ON_BUFF_START, made = T?.[4]?._buff;
  return isInkGiver(r) && r.applyWay === 'MELEE' && r.stats.motion === 'WALK' && !r.skills.length && same(texts(r), [GIVER_TEXT])
    && same(Object.keys(bb).sort(), ['1.atk_scale', '1.def_scale', '1.magic_resistance_scale', '1.max_stack_cnt', '1.range_radius'])
    && bb['1.atk_scale'] > 0 && bb['1.def_scale'] > 0 && bb['1.magic_resistance_scale'] > 0 && Number.isSafeInteger(bb['1.max_stack_cnt']) && bb['1.max_stack_cnt'] >= 1 && bb['1.range_radius'] > 0
    && root(r, n)?._sideTypeIndex === 1 && root(r, n)._modes.length === 3 && talentBuffs(n)[0]?.templateKey === 'enemy_tjgxb_buff_other'
    && types(T) === 'FilterByBuffStackCount,AssignAttributeToBB,AssignAttributeToBB,AssignAttributeToBB,CreateBuff,CreateBuff,SwitchMode,InstantKill'
    && T[7]._targetType === 'BUFF_SOURCE' && T[7]._skipReborn === true
    && T[0]._buffKey === 'enemy_tjgxb[buff]' && T[0]._stackCountKey === 'max_stack_cnt' && T[0]._condType === 'LT'
    && same(T.slice(1, 4).map(x => [x._targetType, x._attributeType, x._scaleVar]), [['BUFF_SOURCE', 'ATK', 'atk_scale'], ['BUFF_SOURCE', 'DEF', 'def_scale'], ['BUFF_SOURCE', 'MAGIC_RESISTANCE', 'magic_resistance_scale']])
    && made?.buffKey === 'enemy_tjgxb[buff]' && made.overrideType === 'STACK' && made.lifeTimeType === 'INFINITY'
    && same(made.attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem]), [['ATK', 'ADDITION'], ['DEF', 'ADDITION'], ['MAGIC_RESISTANCE', 'ADDITION']]);
}
const archerClock = (key, c = clocks) => { const e = c.enemies?.[key], at = e?.events?.Attack ?? []; return { duration: e?.durations?.Attack, releases: at.filter(x => x.name === 'OnAttack').map(x => x.time) }; };
export function inkArcherNative(r, n, c = clocks) {
  const attack = (n?.Attack ?? []).find(x => '_additionalTimes' in x), pick = (n?.$siblings?.(n?.Default?.[0]?._attackTrigger) ?? []).find(x => '_secondaryFilter' in x), clock = archerClock(r?.prefabKey, c);
  const shot = n?.$projectile?.('projectile_enemy_tjggb') ?? [];
  return isInkArcher(r) && r.applyWay === 'RANGED' && r.stats.motion === 'WALK' && r.stats.rangeRadius > 0 && !r.skills.length && !Object.keys(r.talents.bb).length && same(texts(r), ARCHER_TEXTS)
    && root(r, n)?._sideTypeIndex === 1 && root(r, n)._modes.length === 1
    && attack?._additionalTimes === 2 && attack._waitAttackEventForAllAttacks === 1 && attack._projectileKey === 'projectile_enemy_tjggb' && attack._damageType === 1 && attack._atkScale === 1 && attack._animKey === 'Attack'
    && pick?._secondaryFilter === 3 && pick._buffKey === 'act49side_on_char_tile' && pick._targetSide === 2 && pick._targetMotion === 1 && pick._maxNum === 1
    && shot.some(x => x._speed === 10) && clock.releases.length === 3 && clock.duration > clock.releases[2] && clock.releases[0] > 0;
}
export function inkWardenNative(r, n) {
  const bb = r?.talents?.bb ?? {}, T = n?.$template?.('enemy_tjgdlb_print_dmg_scale')?.eventToActions?.ON_TAKE_DAMAGE;
  return isInkWarden(r) && r.applyWay === 'MELEE' && r.stats.motion === 'WALK' && !r.skills.length && same(texts(r), WARDEN_TEXTS)
    && same(Object.keys(bb), ['1.damage_scale']) && bb['1.damage_scale'] > 0 && bb['1.damage_scale'] < 1
    && root(r, n)?._sideTypeIndex === 1 && root(r, n)._modes.length === 1
    && same(talentBuffs(n).map(b => [b.buffKey, b.templateKey, b.lifeTimeType]), [['enemy_tjgdlb_print_dmg_scale', 'enemy_tjgdlb_print_dmg_scale', 2]])
    && types(T) === 'CheckModifierContainsKey,DamageScale' && T[0]._customKey === 'act49side_print_dmg';
}
export function inkCarrierNative(r, n) {
  const bb = r?.talents?.bb ?? {}, T = n?.$template?.('enemy_tjgcb_charge_cost')?.eventToActions?.ON_OWNER_REACH_EXIT;
  return isInkCarrier(r) && r.applyWay === 'NONE' && r.stats.motion === 'WALK' && r.stats.lpr === 0 && r.notCountInTotal === true && !r.skills.length && same(texts(r), CARRIER_TEXTS)
    && same(Object.keys(bb), ['1.cost']) && Number.isSafeInteger(bb['1.cost']) && bb['1.cost'] > 0
    && root(r, n)?._sideTypeIndex === 2 && talentBuffs(n).some(b => b.templateKey === 'enemy_tjgcb_charge_cost')
    && types(T) === 'ModifyCost' && T[0]._blackboardKey === 'cost' && T[0]._sourceType === 'BUFF_OWNER';
}
export function inkCookNative(r, n) {
  const bb = r?.talents?.bb ?? {}, T = n?.$template?.('enemy_tjglb_try_add_sp')?.eventToActions?.ON_BUFF_START;
  const aura = (n?.['2'] ?? []).find(c => c._buffs?.length), who = (n?.$siblings?.(aura?._targetValidator) ?? []).find(x => x._targetOptions)?._targetOptions;
  return isInkCook(r) && r.applyWay === 'NONE' && r.stats.motion === 'WALK' && r.stats.lpr === 0 && r.notCountInTotal === true && !r.skills.length && same(texts(r), COOK_TEXTS)
    && same(Object.keys(bb).sort(), ['2.range_radius', '2.sp']) && bb['2.range_radius'] > 0 && Number.isSafeInteger(bb['2.sp']) && bb['2.sp'] > 0
    && root(r, n)?._sideTypeIndex === 2
    && same(aura?._buffs.map(b => [b.buffKey, b.templateKey]), [['enemy_tjglb_try_add_sp', 'enemy_tjglb_try_add_sp']]) && aura._removeBuffWhenTargetLeave === 1
    // The eight operator classes, on the ground or raised: no summon, no device.
    && who?.professionMask === 639 && who.targetCategory === 1 && who.targetMotion === 3
    && types(T) === 'IsCharacter,ModifySp,AlwaysNext,InstantKill' && T[1]._spString === 'sp' && T[1]._spMask === 'ALL' && T[1]._targetType === 'BUFF_OWNER' && T[3]._targetType === 'SOURCE';
}
// The prefab plays the animation key `Skill` as the clip `Black_Skill`.
const writerClock = (key, c = clocks, clip = 'Black_Skill') => { const e = c.enemies?.[key], at = (e?.events?.[clip] ?? []).filter(x => x.name === 'OnAttack'); return { duration: e?.durations?.[clip], at: at.length === 1 ? at[0].time : NaN }; };
export function inkWriterNative(r, n, c = clocks) {
  const check = n?.$template?.('enemy_tjgsfj_trigger_write')?.eventToActions?.ON_BUFF_TRIGGER, made = n?.$template?.('enemy_tjgsfj_write')?.eventToActions?.ON_BUFF_START;
  const cast = (n?.write ?? []).find(x => '_animKey' in x), marks = talentBuffs(n), clock = writerClock(r?.prefabKey, c);
  return isInkWriter(r) && r.applyWay === 'RANGED' && r.stats.motion === 'WALK' && r.stats.rangeRadius > 0 && !Object.keys(r.talents.bb).length && same(texts(r), [WRITER_TEXT])
    && same(r.skills.map(x => [x.prefabKey, x.cooldown, x.initCooldown, Object.keys(x.bb).length]), [['write', 99999, 99999, 0]])
    && root(r, n)?._sideTypeIndex === 1 && root(r, n)._modes.length === 1
    && same(marks.map(b => [b.buffKey, b.templateKey, b.triggerInterval > 0 ? b.triggerInterval : 0]), [['enemy_tjgsfj_writable', 'empty', 0], ['enemy_tjgsfj_trigger_write', 'enemy_tjgsfj_trigger_write', 1]])
    && types(check) === 'Act49SideCheckCharacterTileType,CheckContainsBuff,CheckContainsBuff,IfNot,TriggerEnemySkill'
    && check[0]._tileType === 'Empty' && same(check[1]._buffKeys, ['enemy_tjgsfj_writable']) && same(check[2]._buffKeys, ['enemy_tjgsfj_unmovable'])
    && check[4]._skillName === 'write' && check[4]._interruptCurAbility === true
    && types(made) === 'Act49SideCheckCharacterTileType,Act49SideWriteCharacter,FinishBuffsById'
    && made[0]._tileType === 'Empty' && made[1]._tileType === 'Camp' && made[2]._buffKey === 'enemy_tjgsfj_writable'
    && cast?._animKey === 'Skill' && cast._waitForAttackEvent === 1 && cast._allowNoTarget === 1
    && clock.duration > clock.at && clock.at > 0;
}
// 扶潮 plays `Skill` as the clip `White_Skill`.
export function inkScribeNative(r, n, c = clocks) {
  const check = n?.$template?.('enemy_tjgbsf_trigger_write')?.eventToActions?.ON_BUFF_TRIGGER, made = n?.$template?.('enemy_tjgbsf_write')?.eventToActions?.ON_BUFF_START;
  const cast = (n?.write ?? []).find(x => '_animKey' in x), marks = talentBuffs(n), clock = writerClock(r?.prefabKey, c, 'White_Skill');
  return isInkScribe(r) && r.applyWay === 'RANGED' && r.stats.motion === 'WALK' && r.stats.rangeRadius > 0 && !Object.keys(r.talents.bb).length && same(texts(r), [SCRIBE_TEXT])
    && same(r.skills.map(x => [x.prefabKey, x.cooldown, x.initCooldown, Object.keys(x.bb).length]), [['write', 99999, 99999, 0]])
    && root(r, n)?._sideTypeIndex === 1 && root(r, n)._modes.length === 1
    && same(marks.map(b => [b.buffKey, b.templateKey, b.triggerInterval > 0 ? b.triggerInterval : 0]), [['enemy_tjgsfj_writable', 'empty', 0], ['enemy_tjgbsf_trigger_write', 'enemy_tjgbsf_trigger_write', 1]])
    && types(check) === 'Act49SideCheckWordTileBuildable,Act49SideCheckCharacterTileType,CheckContainsBuff,CheckContainsBuff,IfNot,TriggerEnemySkill'
    && check[1]._tileType === 'Empty' && same(check[2]._buffKeys, ['enemy_tjgsfj_writable']) && same(check[3]._buffKeys, ['enemy_tjgsfj_unmovable'])
    && check[5]._skillName === 'write' && check[5]._interruptCurAbility === true
    && types(made) === 'Act49SideCheckCharacterTileType,Act49SideWriteCharacter,FinishBuffsById'
    && made[0]._tileType === 'Empty' && made[1]._tileType === 'Anchor' && made[2]._buffKey === 'enemy_tjgsfj_writable'
    && cast?._animKey === 'Skill' && cast._waitForAttackEvent === 1 && cast._allowNoTarget === 1
    && clock.duration > clock.at && clock.at > 0;
}
const fishClock = (key, c = clocks) => ({ dive: c.enemies?.[key]?.durations?.F_Skill_Begin, surface: c.enemies?.[key]?.durations?.F_Skill_End });
export function inkFishNative(r, n, c = clocks) {
  const bb = r?.talents?.bb ?? {}, T = n?.$template, pass = T?.('enemy_tjgdly_passive')?.eventToActions?.ON_OWNER_ROOT_TILE_CHANGED;
  const dive = T?.('enemy_tjgly_dive')?.eventToActions?.ON_BUFF_FINISH, form = T?.('enemy_tjgly_diving')?.eventToActions, out = T?.('enemy_tjgly_surface')?.eventToActions;
  const cast = key => (n?.[key] ?? []).find(x => '_animKey' in x), clock = fishClock(r?.prefabKey, c), made = dive?.[0]?._buff, stun = out?.ON_BUFF_FINISH?.[1]?._buff;
  return isInkFish(r) && r.applyWay === 'MELEE' && r.stats.motion === 'WALK' && same(texts(r), FISH_TEXTS)
    && same(Object.keys(bb).sort(), ['1.cd_normal', '1.cd_print']) && bb['1.cd_normal'] > 0 && bb['1.cd_print'] > bb['1.cd_normal']
    && same(r.skills.map(x => [x.prefabKey, x.cooldown, x.initCooldown, Object.keys(x.bb)]), [['dive', 99999, 99999, ['enemy_tjgly_diving.interval']], ['surface', 99999, 99999, ['stun_duration']]])
    && r.skills[0].bb['enemy_tjgly_diving.interval'] > 0 && r.skills[1].bb.stun_duration > 0
    && root(r, n)?._sideTypeIndex === 1 && root(r, n)._modes.length === 1
    // (The two blink immunities come in either order.)
    && same(talentBuffs(n).map(b => [b.buffKey, b.templateKey]).sort(), [['enemy_tjgdly_dive_cd', 'empty'], ['enemy_tjgdly_passive', 'enemy_tjgdly_passive'], ['immune_shu_blink', 'empty'], ['immune_yu_blink', 'empty']])
    && types(pass) === 'CheckContainsBuff,IfNot,Act49SideCheckCharacterTileType,Act49SideWriteCharacter,TriggerEnemySkill'
    && same(pass[0]._buffKeys, ['enemy_tjgly_diving', 'enemy_tjgly_dive', 'enemy_tjgly_surface', 'enemy_tjgly_dive_in_cd', 'cripple']) && pass[2]._tileType === 'Empty' && pass[3]._tileType === 'Pure' && pass[4]._skillName === 'dive'
    && types(dive) === 'CreateBuff,Act49SideSetEntityAnimatorColor,Act49SideWriteCharacter,AssignGridPositionToBlackboard,BlinkNode,Act49SideEnemyTjglyLockSelfWithTile'
    && made?.buffKey === 'enemy_tjgly_diving' && made.lifeTimeType === 'INFINITY' && same(made.attributes.abnormalFlags, ['INVINCIBLE', 'UNBALANCE_IMMUNE', 'BLOCK_FREE', 'UNMOVABLE_PRIVATE', 'UNDEADABLE']) && dive[2]._tileType === 'Carp'
    && types(form?.ON_BUFF_TRIGGER) === 'Act49SideEnemyTjglyTryFindNextTile'
    && types(out?.ON_BUFF_LATE_ENABLE) === 'FinishBuffsById,Act49SideWriteCharacter,AlwaysNext,Act49SideSetEntityAnimatorColor' && out.ON_BUFF_LATE_ENABLE[0]._buffKey === 'enemy_tjgly_diving' && out.ON_BUFF_LATE_ENABLE[1]._tileType === 'Empty'
    && types(out.ON_BUFF_FINISH) === 'CheckContainsBuff,CreateBuff,FinishBuffsById' && same(out.ON_BUFF_FINISH[0]._buffKeys, ['enemy_tjgly[stun_mark]']) && same(stun?.attributes.abnormalFlags, ['STUNNED']) && stun.durationKey === 'stun_duration'
    && cast('dive')?._animKey === 'Skill_Begin' && cast('surface')?._animKey === 'Skill_End' && clock.dive > 0 && clock.surface > 0;
}
export function inkThiefNative(r, n) {
  const check = n?.$template?.('enemy_tjgtsz_trigger_erase')?.eventToActions?.ON_BUFF_TRIGGER, take = n?.$template?.('enemy_tjgtsz_do_erase')?.eventToActions?.ON_BUFF_TRIGGER;
  const end = n?.$template?.('enemy_tjgtsz_switch_mode')?.eventToActions?.ON_BUFF_START, marks = talentBuffs(n), bb = r?.skills?.[0]?.bb ?? {};
  const kept = list => (list ?? []).filter(x => type(x) === 'Act49SideCheckCharacterTileType').map(x => x._tileType).sort();
  return isInkThief(r) && r.applyWay === 'RANGED' && r.stats.motion === 'FLY' && r.stats.rangeRadius > 0 && !Object.keys(r.talents.bb).length && same(texts(r), THIEF_TEXTS)
    && same(r.skills.map(x => [x.prefabKey, x.cooldown, x.initCooldown]), [['erase', 99999, 99999]]) && same(Object.keys(bb).sort(), ['duration', 'interval', 'move_speed'])
    && bb.duration > bb.interval && bb.interval > 0 && bb.move_speed > -1 && bb.move_speed < 0
    && root(r, n)?._sideTypeIndex === 1 && root(r, n)._modes.length === 2
    && same(marks.map(b => [b.buffKey, b.templateKey, b.triggerInterval > 0 ? b.triggerInterval : 0]), [['enemy_tjgtsz_erasable', 'empty', 0], ['enemy_tjgtsz_trigger_erase', 'enemy_tjgtsz_trigger_erase', 1]])
    && types(check) === 'Act49SideCheckCharacterTileType,IfNot,Act49SideCheckCharacterTileType,IfNot,Act49SideCheckCharacterTileType,IfNot,Act49SideCheckCharacterTileType,IfNot,CheckContainsBuff,CheckContainsBuff,IfNot,TriggerEnemySkill'
    && same(kept(check), ['Carp', 'Empty', 'None', 'Pure']) && same(check[8]._buffKeys, ['enemy_tjgtsz_erasable']) && same(check[9]._buffKeys, ['enemy_tjgtsz_do_erase']) && check[11]._skillName === 'erase'
    && types(take) === 'Act49SideCheckCharacterTileType,IfNot,Act49SideCheckCharacterTileType,IfNot,Act49SideCheckCharacterTileType,IfNot,Act49SideCheckCharacterTileType,IfNot,Act49SideWriteCharacter,FinishBuffsById,PlayAudio'
    && same(kept(take), ['Carp', 'Empty', 'None', 'Pure']) && take[8]._tileType === 'Empty' && take[9]._buffKey === 'enemy_tjgtsz_erasable'
    && types(end) === 'CheckContainsBuff,IfNot,SwitchMode,CreateBuff' && same(end[0]._buffKeys, ['enemy_tjgtsz_erasable']) && end[2]._modeIndex === 1
    && same(end[3]._buff.attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem]), [['MOVE_SPEED', 'FINAL_SCALER']]) && end[3]._buff.lifeTimeType === 'INFINITY';
}
export const inkEnemyNative = (r, n) => isInkFish(r) ? inkFishNative(r, n) : isInkThief(r) ? inkThiefNative(r, n) : isInkScribe(r) ? inkScribeNative(r, n) : isInkGiver(r) ? inkGiverNative(r, n) : isInkArcher(r) ? inkArcherNative(r, n) : isInkWarden(r) ? inkWardenNative(r, n) : isInkCarrier(r) ? inkCarrierNative(r, n) : isInkWriter(r) ? inkWriterNative(r, n) : isInkCook(r) ? inkCookNative(r, n) : false;
/** The ability a record's talent `1` carries (enemy-features.js sends each record of that shared key to its review). */
export function inkTalentAbility(r) {
  const bb = r.talents.bb;
  if (isInkGiver(r)) return { kind: 'inkGiver', params: () => ({ radius: bb['1.range_radius'], max: bb['1.max_stack_cnt'], atk: bb['1.atk_scale'], def: bb['1.def_scale'], res: bb['1.magic_resistance_scale'], family: [...INK_SOLDIERS] }) };
  if (isInkWarden(r)) return { kind: 'inkWarden', params: () => ({ scale: bb['1.damage_scale'] }) };
  if (isInkCarrier(r)) return { kind: 'inkCarrier', params: () => ({ dp: bb['1.cost'] }) };
  if (isInkFish(r)) return { kind: 'inkFish', params: () => ({ cdNormal: bb['1.cd_normal'], cdPrint: bb['1.cd_print'], interval: r.skills[0].bb['enemy_tjgly_diving.interval'], stun: r.skills[1].bb.stun_duration, ...fishClock(r.prefabKey) }) };
  return null;
}
const part = (match, native, note) => ({ matchesRecord: match, covers: native, note });
export const INK_FEATURES = Object.freeze({
  [`ability:${GIVER_TEXT}`]: { ...part(isInkGiver, inkGiverNative, '操戈: gives another enemy part of its stats and dies (kind inkGiver, on its talent)'), explains: text => text === GIVER_TEXT },
  [`ability:${ARCHER_TEXTS[0]}`]: { ...part(isInkArcher, inkArcherNative, '挽弓: three shots an attack, a unit on a character tile first (kind inkArcher)'), explains: text => ARCHER_TEXTS.includes(text),
    ability: r => ({ kind: 'inkArcher', params: () => ({ clip: 'Attack', ...archerClock(r.prefabKey), speed: 10, mark: 'act49side_on_char_tile' }) }) },
  [`ability:${ARCHER_TEXTS[1]}`]: part(isInkArcher, inkArcherNative, '挽弓: its preference'),
  [`ability:${WARDEN_TEXTS[0]}`]: { ...part(isInkWarden, inkWardenNative, '拔山: takes less from the stamp and keeps its patch of tiles from being printed (kind inkWarden, on its talent)'), explains: text => WARDEN_TEXTS.includes(text) },
  [`ability:${WARDEN_TEXTS[1]}`]: part(isInkWarden, inkWardenNative, '拔山: the print it stops'),
  [`ability:${CARRIER_TEXTS[0]}`]: { ...part(r => isInkCarrier(r) || isInkCook(r), (r, n) => isInkCook(r) ? inkCookNative(r, n) : inkCarrierNative(r, n), '饷事, 炊事: a friendly unit (a neutral unit here); what it gives is on its talent'),
    explains: text => CARRIER_TEXTS.includes(text) || COOK_TEXTS.includes(text), unitProperties: { side: 'neutral' } },
  [`ability:${CARRIER_TEXTS[1]}`]: part(isInkCarrier, inkCarrierNative, '饷事: the DP'),
  [`ability:${COOK_TEXTS[1]}`]: part(isInkCook, inkCookNative, '炊事: the SP'),
  'talent:2': { ...part(isInkCook, inkCookNative, '炊事: gives an operator near it SP and leaves (kind inkCook)'),
    ability: r => ({ kind: 'inkCook', params: () => ({ radius: r.talents.bb['2.range_radius'], sp: r.talents.bb['2.sp'] }) }) },
  [`ability:${WRITER_TEXT}`]: { ...part(isInkWriter, inkWriterNative, '挟潮: writes the Soldier character on the first empty character tile it stands on (kind inkWriter, on its skill)'), explains: text => text === WRITER_TEXT },
  // "无法被传送" is a key other families share: it is explained by the fish's own first line.
  [`ability:${FISH_TEXTS[0]}`]: { ...part(isInkFish, inkFishNative, '浪里玄条: swims between empty character tiles as a character (kind inkFish, on its talent)'), explains: text => FISH_TEXTS.includes(text) },
  [`ability:${FISH_TEXTS[1]}`]: part(isInkFish, inkFishNative, '浪里玄条: printed out, it is stunned and cannot dive for a while'),
  'skill:dive': { ...part(isInkFish, inkFishNative, '浪里玄条: the dive'), nativeClaim: () => ({ wrappers: 1 }) },
  'skill:surface': { ...part(isInkFish, inkFishNative, '浪里玄条: the surfacing'), nativeClaim: () => ({ wrappers: 1 }) },
  // "飞行单位" is a key other families share: here it is explained by the thief's own line (its record's motion is FLY).
  [`ability:${THIEF_TEXTS[1]}`]: { ...part(isInkThief, inkThiefNative, '云中墨贼: a flying unit that takes the first character it flies over, then is slower (kind inkThief, on its skill)'), explains: text => THIEF_TEXTS.includes(text) },
  'skill:erase': { ...part(isInkThief, inkThiefNative, '云中墨贼: the cast that takes the character'), nativeClaim: () => ({ wrappers: 1 }),
    ability: r => ({ kind: 'inkThief', params: () => ({ interval: 1, duration: r.skills[0].bb.duration, at: r.skills[0].bb.interval, speed: 1 + r.skills[0].bb.move_speed }) }) },
  [`ability:${SCRIBE_TEXT}`]: { ...part(isInkScribe, inkScribeNative, '扶潮: writes the Friend character on the first empty character tile it stands on (kind inkWriter, on its skill)'), explains: text => text === SCRIBE_TEXT },
  'skill:write': { ...part(r => isInkWriter(r) || isInkScribe(r), (r, n) => isInkScribe(r) ? inkScribeNative(r, n) : inkWriterNative(r, n), '挟潮, 扶潮: the cast that writes'), nativeClaim: () => ({ wrappers: 1 }),
    ability: r => ({ kind: 'inkWriter', params: () => isInkScribe(r)
      ? { interval: 1, clip: 'Skill', ...writerClock(r.prefabKey, clocks, 'White_Skill'), from: 'Empty', to: 'Anchor', plain: true }
      : { interval: 1, clip: 'Skill', ...writerClock(r.prefabKey), from: 'Empty', to: 'Camp' } }) },
});
