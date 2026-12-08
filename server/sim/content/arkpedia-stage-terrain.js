// SPDX-License-Identifier: GPL-3.0-or-later
import { touchInfection } from './terrain-infection.js';

const groundUnitOnBattlefield = unit => unit?.alive && unit.deployed && !unit.hidden && unit.kind !== 'device' && !unit.isFlying;
const battlefieldRow = unit => unit.side === 'enemy' ? Math.round(unit.y) : unit.tileR;
const battlefieldCol = unit => unit.side === 'enemy' ? Math.round(unit.x) : unit.tileC;

/** Explicit level terrain, independent of the full-mode device installation. */
export function installStageTerrain(battle, tiles = []) {
  if (!tiles.length) return;
  const byTile = new Map(tiles.map(tile => [`${tile.row},${tile.col}`, tile]));
  const contact = unit => {
    if (!groundUnitOnBattlefield(unit)) return;
    const tile = byTile.get(`${battlefieldRow(unit)},${battlefieldCol(unit)}`);
    if (tile?.kind === 'infection') touchInfection(battle, { infection: tile }, unit);
  };
  battle.on('deploy', ({ unit }) => contact(unit), { priority: 90 });
  battle.on('enemySpawn', ({ enemy }) => contact(enemy), { priority: 90 });
  battle.on('tick', () => {
    for (const unit of battle.allyUnits) contact(unit);
    for (const enemy of battle.enemies) contact(enemy);
  });
}

function installHeatedPaths(battle, grid, parameters) {
  const delay = ({ min, max }) => min === max ? min : min + battle.rng() * (max - min);
  const paths = [];
  for (const [row, tiles] of grid.entries()) {
    for (const [col, type] of tiles.entries()) {
      const spec = parameters.get(type);
      if (spec) paths.push({ row, col, spec, next: delay(spec) });
    }
  }
  battle.on('tick', () => {
    for (const path of paths) {
      if (battle.time + 1e-9 < path.next) continue;
      path.next = battle.time + delay(path.spec);
      const occupants = [...battle.allyUnits, ...battle.enemies].filter(unit =>
        groundUnitOnBattlefield(unit) && battlefieldRow(unit) === path.row && battlefieldCol(unit) === path.col);
      for (const unit of occupants)
        battle.dealDamage(null, unit, { amount: path.spec.damage, type: 'true', canDodge: false, tags: ['terrain'] });
    }
  });
}

/** Tile effects use the geometry already present in published stage bundles. */
export function installStageTileEffects(battle, geometry) {
  const effectsByType = new Map();
  const heatedPaths = new Map();
  for (const [type, tile] of (geometry?.tileLegend ?? []).entries()) {
    if (tile.key === 'tile_gazebo') {
      const { atk_scale: scale, attack_speed: aspd } = tile.blackboard ?? {};
      if (!Number.isFinite(scale) || scale <= 0 || !Number.isFinite(aspd))
        throw Error('Invalid Anti-Air Rune parameters');
      effectsByType.set(type, { scale, mods: { aspd } });
    }
    if (tile.key === 'tile_healing') {
      const ratio = tile.blackboard?.HP_RECOVERY_PER_SEC_BY_MAX_HP_RATIO;
      if (!Number.isFinite(ratio) || ratio < 0) throw Error('Invalid Medical Rune parameters');
      effectsByType.set(type, { mods: { hpRegenRatio: ratio } });
    }
    if (tile.key === 'tile_defup') {
      const defense = tile.blackboard?.def ?? tile.blackboard?.Def;
      if (!Number.isFinite(defense) || defense < 0) throw Error('Invalid Defense Rune parameters');
      effectsByType.set(type, { mods: { defFlat: defense } });
    }
    if (tile.key === 'tile_grass') effectsByType.set(type, { flags: { camou: true } });
    if (tile.key === 'tile_volcano') {
      const { cd_min: min, cd_max: max, damage } = tile.blackboard ?? {};
      if (!Number.isFinite(min) || min <= 0 || !Number.isFinite(max) || max < min || !Number.isFinite(damage) || damage < 0)
        throw Error('Invalid Heated Path parameters');
      heatedPaths.set(type, { min, max, damage });
    }
  }
  if (heatedPaths.size) installHeatedPaths(battle, geometry.tileGrid, heatedPaths);
  if (!effectsByType.size) return;

  const key = 'terrain:tile-effect';
  const effectUnder = unit => unit.side === 'ally' && unit.alive && unit.deployed && !unit.hidden
    && unit.kind !== 'device' && effectsByType.get(geometry.tileGrid[unit.tileR]?.[unit.tileC]);
  const refresh = unit => {
    const effect = effectUnder(unit);
    const buff = unit.findBuff(key);
    if (effect && buff?.data === effect) return;
    if (buff) battle.removeBuff(unit, buff);
    if (effect) battle.addBuff(unit, { key, ...effect, data: effect });
  };
  battle.on('deploy', ({ unit }) => refresh(unit), { priority: 90 });
  battle.on('tick', () => {
    for (const unit of battle.allyUnits) refresh(unit);
  });
  if (![...effectsByType.values()].some(effect => effect.scale !== undefined)) return;
  battle.on('sourceAtkScale', ctx => {
    if (ctx.target.side !== 'enemy' || !ctx.target.isFlying) return;
    const effect = effectUnder(ctx.source);
    if (effect?.scale !== undefined) ctx.scale *= effect.scale;
  });
}
