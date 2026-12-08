// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16: the pollution ("shadow") system `env_v066_mainline16_ctrl` and the global buff
// `mainline16_enemy_target_free`, which every level of the chapter names together.
// - The system keeps a shadow state for each tile (`in_sight` / `out_sight`) and draws it.
// - The buff checks every enemy each 0.3 s: on a shadowed tile and not blocked it is INVISIBLE
//   (`mainline16_enemy_target_free[core]`); blocked, or off such a tile, the flag goes.
// Tiles are shadowed by the Heavily Polluted Facility and cleared for a while by Miner Guerrillas
// (stage-mainline16-devices.js; runtime arkpedia-stage-mainline16.js). A level is accepted only when every device and
// enemy in it is one whose part in this is built (`mainline16Supported`).
import environments from '../../data/arkpedia-environment-native-source.json' with { type: 'json' };

export const MAINLINE16_SYSTEM = 'env_v066_mainline16_ctrl', MAINLINE16_HIDE = 'mainline16_enemy_target_free';
/** Enemies reviewed to shadow no tile: the Patrol Captains, the Ursus beast, the Ursus Armored Caster, the Imperial
 * Artillery Core Targeteer and Elite Imperial Striker of 16-17, and the Miner Guerrilla (which only clears). */
export const MAINLINE16_PLAIN_ENEMIES = Object.freeze(['enemy_1107_uoffcr', 'enemy_1107_uoffcr_2', 'enemy_1108_uterer', 'enemy_1108_uterer_2', 'enemy_1110_uamord',
  'enemy_1112_emppnt_2', 'enemy_1113_empace_2', 'enemy_3010_mcreep']);

export function mainline16NativeReviewed(e = environments) {
  const rows = (e.envSystems?.[MAINLINE16_SYSTEM] ?? []).map(r => r.data), hide = (e.prefabs?.[MAINLINE16_HIDE] ?? []).map(r => r.data ?? r);
  const draw = rows.find(r => '_tileInside' in r), mark = rows.find(r => '_tileStatusMarkedAsInside' in r), [buff] = hide[0]?._buffs ?? [];
  const tick = e.templates?.['mainline16_enemy_target_free[trigger]']?.eventToActions?.ON_BUFF_TRIGGER?.[0];
  const name = a => a?.$type?.split('+')[1]?.split(',')[0] ?? a?.$type, inShadow = tick?._failNodes?.[0];
  return rows.length === 3 && rows[0]._sideType === 2 && draw?._tileInside === 'in_sight' && draw._tileOutside === 'out_sight'
    && mark?._tileStatusMarkedAsInside === 'in_sight' && mark._tileStatusMarkedAsOutside === 'out_sight'
    && hide.length === 1 && hide[0]._options?.targetSide === 2 && buff?.templateKey === 'mainline16_enemy_target_free[trigger]'
    && Math.abs(buff.triggerInterval - .3) < 1e-6
    && name(tick) === 'IfElse' && name(tick._conditionNode) === 'CheckBlocked'
    && name(inShadow) === 'IfElse' && name(inShadow._conditionNode) === 'Main16CheckTargetInShadowStateTile'
    && JSON.stringify(inShadow._succeedNodes?.at(-1)?._buff?.attributes?.abnormalFlags) === '["INVISIBLE"]';
}

/** The level's two runes carry their identities. The system's may add `is_record_time`: only 16-17 has it, the
 * endurance stage that ends after 7 minutes (the level's own `maxPlayTime`, with the remaining time shown). What the
 * system does with it is compiled game code; it is read as keeping that clock, with no other effect on the battle. */
// 16-16 and H16-4 name the plugins that move the camera between their two arenas. The simulator shows both arenas at
// once instead (stage-relocation.js), so the pair is accepted only for a level that is relocated (`twoArenas`).
const CAMERA_PLUGINS = [['ui_plugin_name', 'common_camera_move_ui_plugin'], ['camera_plugin_name', 'common_camera_move_half_second_plugin']];
export function compileMainline16Rule(rune, key, { twoArenas = false } = {}) {
  const [id, ...rest] = rune?.blackboard ?? [];
  const camera = twoArenas && key === MAINLINE16_SYSTEM && rest.length === 2
    && rest.every((x, i) => x.key === CAMERA_PLUGINS[i][0] && x.valueStr === CAMERA_PLUGINS[i][1] && x.value === 0);
  if (!mainline16NativeReviewed() || id?.key !== 'key' || id.valueStr !== key || id.value !== 0
    || (!camera && (rest.length > (key === MAINLINE16_SYSTEM ? 1 : 0)
      || rest.some(x => x.key !== 'is_record_time' || ![0, 1].includes(x.value) || x.valueStr)))) throw Error('Unsupported chapter 16 pollution rule');
  return true;
}

/** Devices and enemies of the chapter whose part in the pollution is built (stage-mainline16-devices.js,
 * enemy-army-features.js). */
export const MAINLINE16_DEVICES = Object.freeze(['trap_270_spawnp', 'trap_271_fowstn', 'trap_272_nomstn']);
export const MAINLINE16_CARDS = Object.freeze(['trap_001_crate']);
export const MAINLINE16_ENEMIES = Object.freeze([...MAINLINE16_PLAIN_ENEMIES, 'enemy_1109_uabone', 'enemy_10120_uaghst', 'enemy_10120_uaghst_2',
  'enemy_10121_uasnip', 'enemy_10121_uasnip_2', 'enemy_10122_uacann', 'enemy_10122_uacann_2', 'enemy_10123_uareap', 'enemy_10123_uareap_2',
  'enemy_10124_uashld', 'enemy_10124_uashld_2', 'enemy_10125_uacomd', 'enemy_10125_uacomd_2',
  'enemy_10126_rkbomb', 'enemy_10126_rkbomb_2', 'enemy_10127_rkmbst', 'enemy_10127_rkmbst_2', 'enemy_1571_mirbst', 'enemy_10128_fearpj', 'enemy_1572_folchr']);
const ORDINARY_TILES = ['tile_forbidden', 'tile_start', 'tile_road', 'tile_floor', 'tile_wall', 'tile_end', 'tile_telin', 'tile_telout', 'tile_fence', 'tile_fence_bound', 'tile_hole', 'tile_empty',
  // The stairs of 16-12 and H16-2: ground nothing is deployed on. The boss leaves the field over them.
  'tile_pollution_roadf'];

/** True when everything in the original level that touches the pollution is built: only the three reviewed devices
 * (none hidden, but a facility a wave action switches on), no supplied card but the Roadblock, only reviewed
 * enemies, and only ordinary tiles. */
export function mainline16Supported(level) {
  const insts = [level.predefines, level.hardPredefines].flatMap(x => x?.tokenInsts ?? []);
  const cards = [level.predefines, level.hardPredefines].flatMap(x => x?.tokenCards ?? []);
  const ids = new Set([...(level.enemyDbRefs ?? []).map(r => r.id), ...(level.waves ?? []).flatMap(w => (w.fragments ?? []).flatMap(f => (f.actions ?? [])
    .filter(a => ['SPAWN', 0].includes(a.actionType)).map(a => a.key))), ...Object.values(level.branches ?? {}).flatMap(br => (br.phases ?? []).flatMap(ph => (ph.actions ?? []).map(a => a.key)))]);
  // A hidden facility or tunnel that a wave action switches on by its alias is built; a hidden Rock Wall is not.
  const actions = (level.waves ?? []).flatMap(w => (w.fragments ?? []).flatMap(f => f.actions ?? []));
  const revealed = p => p.hidden === true && ['trap_271_fowstn', 'trap_270_spawnp'].includes(p.inst?.characterKey) && typeof p.alias === 'string'
    && actions.some(a => ['ACTIVATE_PREDEFINED', 6].includes(a.actionType) && a.key === p.alias);
  // A supplied Roadblock is an ordinary device: the deploy ban covers it, and it does not clear pollution.
  return cards.every(c => MAINLINE16_CARDS.includes(c.inst?.characterKey)) && insts.every(p => MAINLINE16_DEVICES.includes(p.inst?.characterKey) && (p.hidden === false || revealed(p)))
    && [...ids].every(id => MAINLINE16_ENEMIES.includes(id))
    && !(level.mapData?.tiles ?? []).some(t => !ORDINARY_TILES.includes(t.tileKey));
}
