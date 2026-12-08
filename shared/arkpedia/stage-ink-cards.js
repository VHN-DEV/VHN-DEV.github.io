// SPDX-License-Identifier: GPL-3.0-or-later
// The ink event's Writing Knife `trap_286_tjgsd` (PRTS 书刀) and its six character cards (PRTS 财字, 食字, 兵字, 山字,
// 友字, 印字). Source review only: the stage compiler (tools/arkpedia/build-stage.mjs) writes what it finds here into
// the stage's tokens, and the battle (arkpedia-stage-ink.js) reads the stage, never this module.
//
// - The Knife is a card of the players' side that is put on a character tile (the special ones too) and cannot be
//   withdrawn. Its passive skill `sktok_tjgsd` (`trap_tjgsd_skill`) starts `trap_tjgsd_skill[core]` for 1 s; when
//   that ends, in this order: a Ridge on its tile is killed; a tile with the character `Carp` (a 浪里玄条 in its
//   character form) is emptied and the Knife leaves; otherwise the tile's character, if it has one that can be
//   taken, is taken (`Act49SideExtractCharacter`), the Knife is shut out of the hand (`ExcludeDeckCardFromBattle`)
//   and leaves; otherwise it just leaves. [PRTS: the character taken comes to the hand as its card; 鱼 and 占 are
//   never taken; killing the tile's 鱼 kills the 浪里玄条 bound to it.]
// - A card is put on an empty character tile (`FilterByTileBlackboard` `zi_tile_type` = `Empty`). Entering, it writes
//   its character on the tile (`Act49SideWriteCharacter`); 0.5 s later it gives the Knife back to the hand
//   (`ExcludeDeckCardFromBattle` without the exclusion) and leaves.
// - Readings from the prefabs' overlap options: an operator may be deployed where the Knife is (`_verifySourceProfessions`
//   639 on the Knife), and the Knife may be deployed where a Ridge is (1023 on the Ridge). Nothing lets the Knife or a
//   card be put where an operator stands.
import deviceNative from '../../data/arkpedia-device-native-source.json' with { type: 'json' };
import deviceTables from '../../data/arkpedia-device-source.json' with { type: 'json' };

export const INK_KNIFE = 'trap_286_tjgsd';
export const INK_KNIFE_RIDGE = 'trap_285_tjggt';
/** Each card and the character it writes. */
export const INK_CARDS = Object.freeze({ trap_289_zicai: 'Fortune', trap_290_zishi: 'Food', trap_291_zibin: 'Camp', trap_292_zishan: 'Highland', trap_294_ziyou: 'Anchor', trap_295_ziyin: 'Trigger' });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
const rows = (e, id) => (e.prefabs?.[id]?.components ?? []).map(c => c.data);
const buffs = (e, id) => rows(e, id).filter(d => d._buffs?.length).flatMap(d => d._buffs);
const frames = (t, id) => t.devices?.[id]?.phases?.[0]?.attributesKeyFrames ?? [];

/** The Knife's review: one clause for each part, so a failing one names itself. */
export function knifeChecks(e = deviceNative, t = deviceTables) {
  const root = rows(e, INK_KNIFE).find(d => '_modes' in d), bc = root?._buildCondition, record = t.devices?.[INK_KNIFE], skill = t.skills?.sktok_tjgsd?.levels ?? [];
  const start = e.templates?.trap_tjgsd_skill?.eventToActions?.ON_BUFF_START ?? [], core = e.templates?.['trap_tjgsd_skill[core]']?.eventToActions?.ON_BUFF_FINISH ?? [];
  const fish = core[2]?._succeedNodes, rest = core[2]?._failNodes, take = rest?.[0];
  return {
    body: root?._sideType === 1 && root._category === 2 && root._cardPolicy === 1 && root._isInfinity === 1 && root._withdrawable === 0
      && bc?.buildableType === 3 && bc.tileKey === 'tile_character' && bc.extraBuildConditionArray?.SerializedState === '[]' && bc._excludeOccupiedByWalkEnemy === 0
      && bc.overlapOptions?._verifySourceProfessions === 639,
    marks: same(buffs(e, INK_KNIFE).map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.attributes?.abnormalFlags ?? [], b.attributes?.abnormalImmunes ?? []]),
      [['trap_tjgsd[mark]', 'trap_tjgsd[mark]', 2, [5, 3], [0, 23, 16, 11]], ['trap_tjgsd[passive]', 'empty', 2, [5, 3], []]])
      && types(e.templates?.['trap_tjgsd[mark]']?.eventToActions?.ON_BUFF_START) === 'LogExtraBattleInfo',
    skill: same((record?.skills ?? []).map(s => s.skillId), ['sktok_tjgsd']) && skill.length === 1 && skill[0].skillType === 'PASSIVE' && skill[0].spData.spCost === 0 && !skill[0].blackboard.length
      && types(start) === 'CreateBuff' && start[0]._buff?.templateKey === 'trap_tjgsd_skill[core]' && start[0]._buff.lifeTimeType === 'LIMITED' && start[0]._buff.lifeTime === 1 && start[0]._buffOwner === 'BUFF_OWNER',
    // Ridge first, then the fish, then the character.
    order: types(core) === 'Act49sideKillTrapOnTileIfExists,AlwaysNext,IfElse' && core[0]._trapId === INK_KNIFE_RIDGE
      && type(core[2]._conditionNode) === 'Act49SideCheckCharacterTileType' && core[2]._conditionNode._tileType === 'Carp'
      && types(fish) === 'Act49SideDestroyCarpTile,AlwaysNext,InstantKill' && fish[0]._tileType === 'Carp' && fish[0]._targetTileType === 'Empty'
      && types(rest) === 'IfElse' && type(take._conditionNode) === 'Act49SideExtractCharacter'
      && types(take._succeedNodes) === 'ExcludeDeckCardFromBattle,InstantKill' && take._succeedNodes[0]._cardId === INK_KNIFE && take._succeedNodes[0]._excludeFromBattle === true
      && types(take._failNodes) === 'InstantKill',
    record: record?.name === '书刀' && record.profession === 'TRAP' && frames(t, INK_KNIFE).length === 2
      && frames(t, INK_KNIFE).every(f => f.data.maxHp === 100 && f.data.cost === 20 && f.data.respawnTime === 5 && f.data.blockCnt === 0 && f.data.maxDeployCount === 1),
  };
}
/** The Knife as the stage carries it: how long it stays, and how long until it can be used again. */
export function inkKnifeDefinition() {
  if (!Object.values(knifeChecks()).every(Boolean)) throw Error('Unsupported Writing Knife source');
  return { delay: deviceNative.templates.trap_tjgsd_skill.eventToActions.ON_BUFF_START[0]._buff.lifeTime, cooldown: frames(deviceTables, INK_KNIFE)[0].data.respawnTime, range: [[0, 0]],
    description: 'Put it on a character tile: after 1 s it takes the tile\'s character into your hand as a card, breaks a Ridge standing there, and removes a 浪里玄条 swimming there. It cannot be used again until the card it took is placed.' };
}

/** One card's review. */
export function cardChecks(id, e = deviceNative, t = deviceTables) {
  const character = INK_CARDS[id], root = rows(e, id).find(d => '_modes' in d), bc = root?._buildCondition, record = t.devices?.[id], key = `trap_${id.split('_')[2]}[write]`;
  const on = e.templates?.[key]?.eventToActions?.ON_BUFF_START ?? [], off = e.templates?.[key]?.eventToActions?.ON_BUFF_FINISH ?? [];
  let extra = []; try { extra = JSON.parse(bc?.extraBuildConditionArray?.SerializedState ?? '[]'); } catch { extra = []; }
  return {
    body: !!character && root?._sideType === 1 && root._category === 2 && bc?.buildableType === 3 && bc.tileKey === 'tile_character' && bc.overlapOptions?._verifySourceProfessions === 0
      && extra.length === 1 && extra[0]._blackboardKey === 'zi_tile_type' && extra[0]._value === 'Empty' && /FilterByTileBlackboard$/.test(extra[0].$type ?? ''),
    write: same(buffs(e, id).map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.lifeTime, b.attributes?.abnormalFlags ?? []]), [[key, key, 1, .5, [5]]])
      && types(on) === 'Act49SideWriteCharacter,AlwaysNext,ModifyCharacterSpineColor' && on[0]._tileType === character && on[0]._targetType === 'BUFF_OWNER',
    back: types(off) === 'ExcludeDeckCardFromBattle,AlwaysNext,ModifyCharacterSpineColor,InstantKill' && off[0]._cardId === INK_KNIFE && !off[0]._excludeFromBattle,
    record: record?.profession === 'TRAP' && !(record.skills ?? []).length && frames(t, id).length === 2
      && frames(t, id).every(f => f.data.maxHp === 100 && f.data.cost === 0 && f.data.respawnTime === 1 && f.data.blockCnt === 0),
  };
}
const CARD_NAMES = { Fortune: 'Wealth', Food: 'Food', Camp: 'Soldier', Highland: 'Highland', Anchor: 'Friend', Trigger: 'Stamp' };
/** A card as the stage carries it: the character it writes, how long it stays, and its own redeployment time. */
export function inkCardDefinition(id) {
  if (!Object.values(cardChecks(id)).every(Boolean)) throw Error(`Unsupported character card source: ${id}`);
  return { character: INK_CARDS[id], delay: buffs(deviceNative, id)[0].lifeTime, cooldown: frames(deviceTables, id)[0].data.respawnTime, range: [[0, 0]],
    description: `Put it on an empty character tile: the tile becomes a ${CARD_NAMES[INK_CARDS[id]]} tile, and the Writing Knife comes back to your hand.` };
}
