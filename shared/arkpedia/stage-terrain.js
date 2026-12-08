// SPDX-License-Identifier: GPL-3.0-or-later
import native from '../../data/arkpedia-device-native-source.json' with { type: 'json' };

const INFECTION_SCRIPT = '8764313853837755128';

/** Verify from retained native prefab + template evidence that `tile_infection`
 * only binds `atk` (1), `attack_speed` (7), and `periodic_damage` (`damage`),
 * with neither the component nor template referencing `cd_min` or `cd_max`. */
export function infectionNativeReviewed(source = native) {
  const comps = source?.prefabs?.tile_infection?.components;
  const tpl = source?.templates?.periodic_damage;
  if (!Array.isArray(comps) || comps.length !== 1 || !tpl) return false;
  const comp = comps[0]?.data;
  const buffs = comp?._buffs;
  const mods = buffs?.[0]?.attributes?.attributeModifiers;
  if (comp?.m_Script?.m_PathID !== INFECTION_SCRIPT || comp?._tileKey !== 'tile_infection') return false;
  if (!Array.isArray(buffs) || buffs.length !== 1 || buffs[0]?.templateKey !== 'periodic_damage') return false;
  if (!Array.isArray(mods) || mods.length !== 2 || mods[0]?.attributeType !== 1 || mods[1]?.attributeType !== 7) return false;
  const text = JSON.stringify({ comp, tpl });
  return !text.includes('cd_min') && !text.includes('cd_max');
}

/** Retain the level's terrain parameters instead of substituting mode defaults. */
export function compileStageTerrain(geometry, { nativeSource = native } = {}) {
  const tiles = [];
  for (const [row, cells] of geometry.tileGrid.entries()) for (const [col, type] of cells.entries()) {
    const tile = geometry.tileLegend[type];
    if (tile?.key !== 'tile_infection') continue;
    const bb = tile.blackboard;
    const keys = bb ? Object.keys(bb).sort().join() : '';
    const standard = keys === 'atk,attack_speed,damage,duration';
    const withDeadCd = keys === 'atk,attack_speed,cd_max,cd_min,damage,duration' && infectionNativeReviewed(nativeSource);
    if ((!standard && !withDeadCd) || !Object.values(bb).every(Number.isFinite) || bb.damage < 0 || bb.duration <= 0)
      throw Error(`Unsupported Active Originium parameters at ${row},${col}`);
    tiles.push({ row, col, kind: 'infection', damage: bb.damage, atk: bb.atk, aspd: bb.attack_speed, duration: bb.duration });
  }
  // The shared contact effect has one value set per unit. Refuse mixed tile
  // strengths until replacement/priority semantics have their own source review.
  if (new Set(tiles.map(({ row, col, ...params }) => JSON.stringify(params))).size > 1)
    throw Error('Unsupported mixed Active Originium strengths');
  return tiles;
}
