// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17's device, reviewed from its pinned prefab, templates and records. Runtime:
// server/sim/content/arkpedia-stage-mainline17.js. The system it triggers is reviewed in stage-mainline17.js.
//
// Leak Marker `trap_329_rift` (PRTS 泄漏标记; enemy side, obstacle category, its tile fly-only, invincible):
// - Skill sktok_rift (AUTO, 55 SP at 1 SP/s; talent InitSp sets its SP to `sp`, 0, when it appears).
// - Talent SummonMurad `trap_rift_t`, every 0.01 s: without `trap_rift_s_flag` and with the skill ready, it triggers
//   the chapter's system (one Leak Source on one tile the system picks) and, when that put one down, takes
//   `trap_rift_s_flag` for 1 s. The skill's own trigger is "holds `trap_rift_s_flag`": so the SP is spent only when a
//   Leak Source was placed, and with no tile to pick the Marker stays full and tries again.
// - While the skill is ready it holds `trap_rift[sp_full]`; the Xenofungus (`ChargeRift`) passes over such a Marker.
// - `_filterTag` trap_rift: what the Xenofungus looks for.
import native from '../../data/arkpedia-device-native-source.json' with { type: 'json' };
import tables from '../../data/arkpedia-device-source.json' with { type: 'json' };
import { MAINLINE17_SYSTEM } from './stage-mainline17.js';

const f32 = Math.fround;
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const type = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type;
const types = list => (list ?? []).map(type).join();
export const LEAK_MARKER = 'trap_329_rift', LEAK_MARKER_TAG = 'trap_rift', LEAK_MARKER_FULL = 'trap_rift[sp_full]';

export function leakMarkerNativeReviewed(e = native, t = tables) {
  const rows = e.prefabs?.[LEAK_MARKER]?.components ?? [], root = rows.find(c => '_modes' in c.data)?.data;
  const byId = ref => rows.find(c => c.pathId === String(ref?.m_PathID))?.data;
  const buffs = name => rows.filter(c => c.object === name).flatMap(c => c.data._buffs ?? []);
  const modes = (root?._modes ?? []).map(byId), run = e.templates?.trap_rift_t?.eventToActions, [summon, full] = run?.ON_BUFF_TRIGGER ?? [];
  const init = e.templates?.trap_rift_init_sp?.eventToActions, flag = summon?._failNodes?.[2]?._buff;
  const skillRows = (e.prefabs?.sktok_rift?.components ?? []).map(c => c.data), trigger = skillRows.find(d => '_checkContainBuffs' in d);
  const record = t.devices?.[LEAK_MARKER], level = t.skills?.sktok_rift?.levels, frame = record?.phases?.[0]?.attributesKeyFrames?.[0];
  const talent = name => (record?.talents ?? []).map(x => x.candidates?.[0]).find(c => c?.prefabKey === name);
  return root?._sideType === 2 && root._category === 2 && same(root._filterTag, [LEAK_MARKER_TAG]) && modes.length === 1
    && modes[0]?._tileOptions?.passableMask === 2
    && same(buffs('Ability0').map(b => [b.buffKey, b.templateKey, b.attributes?.abnormalFlags]), [['trap_rift_passive_buff', 'empty', [5]]])
    && same(buffs('SummonMurad').map(b => [b.buffKey, b.templateKey, b.lifeTimeType, b.triggerLifeType, b.triggerInterval]), [['trap_rift_t', 'trap_rift_t', 2, 2, f32(.01)]])
    && same(buffs('InitSp').map(b => [b.buffKey, b.templateKey]), [['trap_rift_init_sp', 'trap_rift_init_sp']])
    && same(Object.keys(run ?? {}), ['ON_BUFF_TRIGGER']) && types(run.ON_BUFF_TRIGGER) === 'IfElse,IfElse'
    && type(summon._conditionNode) === 'CheckContainsBuff' && same(summon._conditionNode._buffKeys, ['trap_rift_s_flag']) && !(summon._succeedNodes ?? []).length
    && types(summon._failNodes) === 'CheckCharSkillAvailable,TriggerEnvSystem,CreateBuff,AlwaysNext,CreateEffect,CreateEffect'
    && summon._failNodes[1]._envKey === MAINLINE17_SYSTEM && summon._failNodes[1]._target === 'BUFF_OWNER' && summon._failNodes[1]._readResultFromBlackboard === true
    && flag?.buffKey === 'trap_rift_s_flag' && flag.templateKey === 'empty' && flag.lifeTimeType === 'LIMITED' && flag.lifeTime === 1
    && type(full._conditionNode) === 'CheckCharSkillAvailable' && types(full._succeedNodes) === 'CheckContainsBuff,IfNot,CreateBuff'
    && full._succeedNodes[2]._buff.buffKey === LEAK_MARKER_FULL && types(full._failNodes) === 'FinishDerivedBuff'
    && types(init?.ON_BUFF_START) === 'ModifySp' && init.ON_BUFF_START[0]._spString === 'sp' && init.ON_BUFF_START[0]._targetType === 'BUFF_OWNER'
    && trigger?._checkContainBuffs === 1 && same(trigger._buffKeys, ['trap_rift_s_flag'])
    && record?.name === '泄漏标记' && same(record.skills.map(s => s.skillId), ['sktok_rift'])
    && same([frame?.level, frame?.data.maxHp, frame?.data.blockCnt, frame?.data.spRecoveryPerSec], [1, 100, 0, 1])
    && same((talent('InitSp')?.blackboard ?? []).map(x => [x.key, x.value, x.valueStr]), [['sp', 0, null]]) && talent('SummonMurad')?.blackboard.length === 0
    && level?.length === 1 && level[0].skillType === 'AUTO' && level[0].spData.spType === 'INCREASE_WITH_TIME' && level[0].spData.spCost === 55
    && level[0].spData.initSp === 0 && level[0].spData.increment === 1 && level[0].duration === -1
    && same(level[0].blackboard.map(x => [x.key, x.value, x.valueStr]), [['talent@sp', 0, null]]);
}

/** A Marker as the levels place it: level 1, skill level 1. `initSp` is the SP InitSp gives it when it appears: the
 * level's own `talent@sp` (the skill's 0 without one), never below 0 (PRTS, 17-5: the Marker given -15 starts like any
 * other; the one given 15 starts at 15). The stage build stores it already raised to 0, and refuses one that would start it full. */
export function leakMarkerDefinition(instance) {
  if (!leakMarkerNativeReviewed() || instance?.level !== 1 || instance.skillLevel !== 1 || !Number.isSafeInteger(instance.initSp) || instance.initSp < 0)
    throw Error('Unsupported Leak Marker instance');
  return { spCost: 55, initSp: instance.initSp, spPerSecond: 1, flagSeconds: 1 };
}
