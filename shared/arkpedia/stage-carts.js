// SPDX-License-Identifier: GPL-3.0-or-later
// The Self-Driving Carts of "Ideal City: Endless Carnival" (IC): the launchpoint `trap_080_garage` (PRTS 自走车出发点),
// the One-way Traffic `trap_081_turngear` (PRTS 自走车单行道, a card or a device a level places) and the cart
// `enemy_1265_durcar` (PRTS 自走车). Reviewed from their pinned prefabs, templates and records.
// Runtime: server/sim/content/arkpedia-stage-carts.js.
//
// - Launchpoint: an ally-side device on a low tile everything can cross. Skill `sktok_garage_1` (MANUAL, 10 SP at
//   1 SP/s, from 0): for `cost` (3) DP it runs its ability `Launch`, which summons one cart facing the launchpoint's way
//   (`TrapGarageSummonEnemy`, unharmful). Its second skill (a switch that keeps launching) is in no level and not built.
// - One-way Traffic: an ally-side device with the tag `turngear`, placed with a facing, withdrawable. It does nothing
//   itself: the cart's own talent reads it.
// - The cart: an ally-side unit that neither attacks nor can be hurt, selected or blocked (`enemy_durcar_immune`), and
//   whose hits ignore Physical dodge. It drives straight on.
//   - `Suicide`: it is destroyed `Suicide.duration` (60) s after it sets out, or as soon as it overlaps high ground
//     (`EnemyDurcarCheckOverlapWithHighland`, every 0.03 s).
//   - `HitTurngear` (a One-way Traffic within 0.2, once for each): it turns to that device's facing
//     (`enemy_durcar_change_direction`) and its Movement Speed is multiplied by 1 + `HitTurngear.move_speed` for
//     `HitTurngear.duration` s (`enemy_durcar_hit_turngear`).
//   - `HitAlly` (a ground unit of the players' side within 0.2, devices left out, once for each): it turns to that
//     unit's facing. Its other three effects are the event's equipment, off in the database's cart (`enable` 0).
//   - `HitEnemy` (a selectable ground enemy within 0.4, at most once every 2 s for each): `HitEnemy.stun` s of Stun and
//     `HitEnemy.atk_scale` of its ATK as Physical damage. On a Surf Coach (`enemy_1262_durplc`, `_2`) neither: the
//     cart is destroyed instead (`enemy_durcar_hit_blocker`; enemy-cart-interactions.js).
//   - `Boom`: equipment only (`Boom.enable` 0).
//   The three radii are the prefab's trigger colliders (0.2, 0.2, 0.4; PRTS the same). They are not in the native view.
// Readings [inference]:
// - A turn is taken on the centre of the tile of what caused it: the cart drives on to that centre, then goes the new
//   way (IC-6's four devices form a circuit only so). PRTS words it "turns after moving 0.5 tile".
// - A cart already going the way of what it meets does not turn; that unit is used up for it all the same.
// - Only high ground and the edge of the board end its drive: it crosses a hole (IC-P-1) and another launchpoint.
import native from '../../data/arkpedia-device-native-source.json' with { type: 'json' };
import tables from '../../data/arkpedia-device-source.json' with { type: 'json' };
import enemyNative from '../../data/arkpedia-enemy-native-abilities.json' with { type: 'json' };
import records from '../../data/arkpedia-enemy-records.json' with { type: 'json' };
import { CART_STOPPER_PREFABS } from './enemy-cart-interactions.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** The cart's components by object name, with its templates. (enemy-support.js has the general view; importing it here
 * would tie the device runtime's sources to every enemy feature.) */
function nativeComponents(evidence, key) {
  const out = {}, byId = new Map();
  for (const c of evidence?.prefabs?.[`dyn/battle/prefabs/enemies/${key}.prefab`] ?? []) {
    const data = JSON.parse(c.originalJson);
    byId.set(c.pathId, data);
    if (!c.referenced) (out[c.objectName] ??= []).push(data);
  }
  Object.defineProperty(out, '$ref', { value: ref => byId.get(String(ref?.m_PathID ?? ref)) ?? null });
  Object.defineProperty(out, '$template', { value: k => evidence?.templates?.[k] ?? null });
  return out;
}
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
export const CART = 'enemy_1265_durcar', CART_LAUNCHPOINT = 'trap_080_garage', CART_ROAD = 'trap_081_turngear', LAUNCH_SKILL = 'sktok_garage_1';
export const CART_DIRECTIONS = Object.freeze({ UP: [1, 0], RIGHT: [0, 1], DOWN: [-1, 0], LEFT: [0, -1] });
/** The talents of the database's cart: what is on, and every piece of equipment off. */
const CART_BB = Object.freeze({ 'Suicide.duration': 60, 'HitEnemy.stun': 1, 'HitEnemy.atk_scale': 1, 'HitTurngear.move_speed': .5, 'HitTurngear.duration': .5 });

/** One clause for each part, so a failing one names itself. */
export function cartChecks(e = native, t = tables, en = enemyNative, r = records) {
  const rows = key => (e.prefabs?.[key]?.components ?? []).map(c => c.data);
  const garage = rows(CART_LAUNCHPOINT), road = rows(CART_ROAD), skill = rows(LAUNCH_SKILL);
  const gRoot = garage.find(d => '_modes' in d), gMode = garage.find(d => '_tileOptions' in d), summon = garage.find(d => d._actions?.SerializedState);
  const launch = garage.find(d => d._metadata?.namedAsAlias === 'Launch'), rRoot = road.find(d => '_modes' in d);
  const actions = (() => { try { return JSON.parse(summon?._actions?.SerializedState ?? '[]'); } catch { return []; } })();
  const cast = skill.find(d => d._buffs?.[0]?.buffKey === 'garage_s')?._buffs ?? [];
  const gRecord = t.devices?.[CART_LAUNCHPOINT], rRecord = t.devices?.[CART_ROAD], level = t.skills?.[LAUNCH_SKILL]?.levels ?? [];
  const frame = rec => rec?.phases?.[0]?.attributesKeyFrames?.[0]?.data;
  const cart = r.enemies?.[CART]?.levels?.[0], n = nativeComponents(en, CART), T = k => n?.$template?.(k)?.eventToActions;
  const buffs = name => (n?.[name] ?? []).find(c => c._buffs?.length)?._buffs ?? [];
  // A talent's target rule: its own component, or the validator it names.
  const pick = name => (n?.[name] ?? []).find(c => '_targetOptions' in c) ?? n?.$ref?.((n?.[name] ?? []).find(c => c._targetValidator)?._targetValidator);
  const bb = cart?.talents?.bb ?? {}, on = Object.keys(CART_BB), rest = Object.keys(bb).filter(k => !on.includes(k));
  const stunSkip = T('enemy_durcar_stun')?.ON_BUFF_START, hurt = T('enemy_durcar_damage')?.ON_BUFF_START, stop = T('enemy_durcar_hit_blocker')?.ON_BUFF_START?.[0];
  const speed = T('enemy_durcar_hit_turngear')?.ON_BUFF_START?.[0]?._buff, end = T('enemy_durcar_suicide');
  return {
    launchpoint: gRoot?._sideType === 1 && gRoot._category === 4 && gRoot._modes.length === 1 && gRoot._buildCondition?.buildableType === 1 && gRoot._buildCondition.needSpecifyDirection === 1
      && gRoot._rewriteTileOptions === 1 && gMode?._tileOptions.passableMask === 3 && !gMode._tileOptions.heightType && gMode._generalAbilities.length === 1
      && launch?._abilities?.length === 2 && actions.length === 1 && type(actions[0]) === 'TrapGarageSummonEnemy' && actions[0]._enemyKey === CART
      && actions[0]._motionMode === 'WALK' && actions[0]._unharmful === true && actions[0]._endPosOffsetAlongDirection === .5,
    skill: same(cast.map(b => [b.buffKey, b.templateKey, b.blackboard?.[0]?.valueStr]), [['garage_s', 'trigger_ability[onstart]', 'Launch'], ['garage_s[log]', 'garage_s[log]', undefined]])
      && same(gRecord?.skills.map(s => s.skillId), [LAUNCH_SKILL, 'sktok_garage_2']) && level.length === 1 && level[0].skillType === 'MANUAL' && level[0].duration === 0
      && same([level[0].spData.spType, level[0].spData.spCost, level[0].spData.initSp, level[0].spData.increment], ['INCREASE_WITH_TIME', 10, 0, 1])
      && same(level[0].blackboard.map(x => [x.key, x.value]), [['cost', 3]]) && frame(gRecord)?.maxHp === 100 && frame(gRecord).blockCnt === 0,
    road: rRoot?._sideType === 1 && rRoot._category === 2 && rRoot._withdrawable === 1 && same(rRoot._filterTag, ['turngear']) && rRoot._modes.length === 1
      && rRoot._buildCondition?.buildableType === 1 && rRoot._buildCondition.needSpecifyDirection === 1 && !road.some(d => '_tileOptions' in d && d._tileOptions?.passableMask)
      && rRecord?.name === '自走车单行道' && frame(rRecord)?.cost === 5 && frame(rRecord).blockCnt === 0 && frame(rRecord).maxHp === 100,
    cart: cart?.applyWay === 'NONE' && cart.stats.motion === 'WALK' && cart.stats.moveSpeed > 0 && cart.stats.atk > 0 && !cart.skills.length
      && on.every(k => bb[k] === CART_BB[k]) && rest.length > 0 && rest.every(k => bb[k] === 0) && !Object.keys(cart.talents.bbStr ?? {}).length,
    body: same(buffs('Immune').map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.attributes.abnormalFlags]), [['enemy_durcar_immune', 'empty', 2, [5, 9, 15]]])
      && same(buffs('IgnoreEvade').map(b => b.templateKey), ['ignore_evade[physical]'])
      && same(buffs('Suicide').map(b => [b.buffKey, b.lifeTimeType, b.durationKey, b.triggerInterval]), [['enemy_durcar_suicide', 1, 'duration', Math.fround(.03)]])
      && types(end?.ON_BUFF_TRIGGER) === 'EnemyDurcarCheckOverlapWithHighland,InstantKill' && types(end.ON_BUFF_FINISH) === 'InstantKill',
    turns: same(buffs('HitTurngear').map(b => b.buffKey), ['enemy_durcar_change_direction', 'enemy_durcar_hit_turngear']) && (n.HitTurngear ?? []).some(c => c._onlyAddBuffOnceForEachTarget === 1)
      && same(pick('HitTurngear')?._tags, ['turngear']) && pick('HitTurngear')._targetOptions.targetSide === 1
      && buffs('HitAlly')[0]?.buffKey === 'enemy_durcar_change_direction' && (n.HitAlly ?? []).some(c => c._onlyAddBuffOnceForEachTarget === 1)
      && same([pick('HitAlly')?._targetOptions.targetSide, pick('HitAlly')?._targetOptions.targetMotion, pick('HitAlly')?._targetOptions.targetCategory], [1, 1, 1])
      && type(T('enemy_durcar_change_direction')?.ON_BUFF_START?.[0]) === 'SwitchDirection'
      && speed?.buffKey === 'enemy_durcar_speed_up' && speed.lifeTimeType === 'LIMITED' && same(speed.attributes.attributeModifiers.map(m => [m.attributeType, m.formulaItem]), [['MOVE_SPEED', 'MULTIPLIER']]),
    hits: buffs('HitEnemy')[0]?.buffKey === 'enemy_durcar_stun' && buffs('HitEnemy').at(-1)?.buffKey !== undefined && buffs('HitEnemy').some(b => b.buffKey === 'enemy_durcar_damage')
      && pick('HitEnemy')?._cooldown === 2 && same([pick('HitEnemy')._targetOptions.targetSide, pick('HitEnemy')._targetOptions.targetMotion, pick('HitEnemy')._targetOptions.targetCategory], [2, 1, 1])
      && types(stunSkip) === 'CheckEnemyId,IfNot,CreateBuffById' && same(stunSkip[0]._filterIds, CART_STOPPER_PREFABS) && stunSkip[2]._buffKey === 'stun'
      && types(hurt).startsWith('CheckEnemyId,IfNot,AdvancedApplyDamage') && same(hurt[0]._filterIds, CART_STOPPER_PREFABS) && hurt[2]._damageType === 'PHYSICAL' && hurt[2]._atkScaleVar === 'atk_scale'
      && type(stop) === 'IfElse' && same(stop._conditionNode._filterIds, CART_STOPPER_PREFABS)
      && stop._succeedNodes.some(x => type(x) === 'CreateBuff' && x._buff.buffKey === 'enemy_durcar_hit_blocker[suicide]'),
  };
}
export const cartsNativeReviewed = (...a) => Object.values(cartChecks(...a)).every(v => v === true);

/** The cart every level sends: the database's, with no equipment. */
export function cartDefinition() {
  if (!cartsNativeReviewed()) throw Error('Unreviewed Self-Driving Cart');
  const cart = records.enemies[CART].levels[0], bb = cart.talents.bb;
  return { atk: cart.stats.atk, moveSpeed: cart.stats.moveSpeed, life: bb['Suicide.duration'], body: .1,
    hit: { radius: .4, stun: bb['HitEnemy.stun'], scale: bb['HitEnemy.atk_scale'], cooldown: 2 },
    turn: { radius: .2 }, road: { speed: 1 + bb['HitTurngear.move_speed'], seconds: bb['HitTurngear.duration'] } };
}
/** A launchpoint as a level places it: its first skill, and the way it faces. */
export function cartLaunchpointDefinition(instance) {
  if (!cartsNativeReviewed() || !Number.isSafeInteger(instance?.level) || instance.level < 1 || instance.level > 30 || instance.skillLevel !== 1 || !CART_DIRECTIONS[instance.direction])
    throw Error('Unsupported Self-Driving Cart Launchpoint instance');
  const level = tables.skills[LAUNCH_SKILL].levels[0];
  return { kind: 'cart-launchpoint', direction: instance.direction, spCost: level.spData.spCost, initSp: level.spData.initSp, spPerSecond: level.spData.increment,
    dpCost: level.blackboard.find(x => x.key === 'cost').value, cart: cartDefinition() };
}
/** A One-way Traffic a level places. (As a card its numbers are the token table's.) */
export function cartRoadDefinition(instance) {
  if (!cartsNativeReviewed() || !Number.isSafeInteger(instance?.level) || instance.level < 1 || instance.level > 30 || instance.skillLevel !== 1 || !CART_DIRECTIONS[instance.direction])
    throw Error('Unsupported One-way Traffic instance');
  return { kind: 'cart-road', direction: instance.direction };
}
