// SPDX-License-Identifier: GPL-3.0-or-later
// The Ridge `trap_285_tjggt` (PRTS 山脊) a Highland tile's print puts down in the ink event (stage-ink.js; runtime
// arkpedia-stage-ink.js). Its review reads the device's pinned prefab and table, so it is compiled into the device
// runtime (tools/arkpedia/device-runtime.mjs) and the battle reads the compiled definition only.
//
// The Ridge is a device of the players' side with block 5 that enemies must break to pass (an obstacle with the
// obstacle's move cost); a ranged operator can be deployed on top of it and is on high ground there, without blocking
// (`highland_common[block]`). Enemies' ranged attacks do not pick it, it cannot be healed, and when it goes the
// operator on it dies [PRTS]. The print puts it at level 1 [inference].
import deviceNative from '../../data/arkpedia-device-native-source.json' with { type: 'json' };
import deviceTables from '../../data/arkpedia-device-source.json' with { type: 'json' };

export const INK_RIDGE = 'trap_285_tjggt';
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** The Ridge's review: one clause for each part, so a failing one names itself. */
export function ridgeChecks(e = deviceNative, t = deviceTables) {
  const rows = (e.prefabs?.[INK_RIDGE]?.components ?? []).map(c => c.data), root = rows.find(d => '_modes' in d), mode = rows.find(d => '_tileOptions' in d);
  const buffs = rows.filter(d => d._buffs?.length).flatMap(d => d._buffs), over = e.templates?.['trap_tjggt[passive]']?.eventToActions?.ON_OWNER_OVERLAPPED ?? [];
  const record = t.devices?.[INK_RIDGE], frames = record?.phases?.[0]?.attributesKeyFrames ?? [];
  return {
    body: root?._sideType === 1 && root._category === 1 && root._withdrawable === 0 && root._modes.length === 1 && root._rewriteTileOptions === 1 && root._ignoreBlockAnyRoutes === 1
      && root._blockRadiusSquare === .5 && root._buildCondition?.tileKey === 'tile_character' && root._buildCondition.overlapOptions?._verifySourceProfessions === 1023,
    // High ground for ranged units only, with the obstacle's move cost for whoever must pass.
    tile: mode?._tileOptions.buildableType === 2 && mode._tileOptions.heightType === 1 && mode._tileOptions.overrideObstacleLikeMoveCost === 1 && mode._rewriteTileHeightType === 1,
    marks: same(buffs.map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.attributes?.abnormalFlags ?? [], b.attributes?.abnormalImmunes ?? []]),
      [['trap_tjggt[mark]', 'empty', 2, [7, 9], [0, 16, 25]], ['trap_tjggt[passive]', 'trap_tjggt[passive]', 2, [], []]]),
    guest: over.length === 1 && over[0]._buff?.buffKey === 'highland_common[block]' && over[0]._buff.templateKey === 'highland_common[block]' && over[0]._buffOwner === 'TARGET',
    record: record?.name === '山脊' && record.profession === 'TRAP' && !(record.skills ?? []).length && record.phases.length === 1 && frames.length === 2
      && same(frames.map(f => [f.level, f.data.maxHp, f.data.def, f.data.magicResistance, f.data.blockCnt, f.data.tauntLevel]), [[1, 4000, 200, 0, 5, 0], [30, 7000, 200, 0, 5, 0]]),
  };
}
/** The Ridge a Highland tile's print puts down: level 1 [inference]. Immunities and what it hides from are PRTS's. */
export function ridgeDefinition(instance) {
  if (instance?.level !== 1 || instance.skillLevel !== 1 || !Object.values(ridgeChecks()).every(Boolean)) throw Error('Unsupported Ridge source');
  const f = deviceTables.devices[INK_RIDGE].phases[0].attributesKeyFrames[0].data;
  return { unitId: `device:${INK_RIDGE}`, name: 'Ridge', hp: f.maxHp, def: f.def, res: f.magicResistance, block: f.blockCnt, taunt: f.tauntLevel, blockRadiusSquare: .5,
    immune: ['stun', 'frozen', 'levitate', 'sleep'] };
}
