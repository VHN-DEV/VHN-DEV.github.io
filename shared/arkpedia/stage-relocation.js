// SPDX-License-Identifier: GPL-3.0-or-later
// Levels whose map is two separate arenas side by side, wider than the simulator's board (16-16 and H16-4: 30 columns;
// the game moves the camera from one arena to the other). The second arena is moved, by a pure translation, above the
// first: every coordinate of the level and of its stored geometry goes through the same function, so nothing inside
// an arena changes. The columns between the arenas must be all `tile_forbidden`; they are dropped, and `gap` rows of
// the same tile separate the arenas.
//
// Keyed by the pinned level's git blob, so that a changed level is refused instead of being cut in the wrong place.
export const LEVEL_RELOCATIONS = Object.freeze({
  // 16-16 and its six-star variant: arena 1 columns 0-11, arena 2 columns 17-29.
  '8f0fd655377a32e9ee90b177aff6d20a85ab15b1': Object.freeze({ rows: 8, cols: 30, first: 12, split: 17, gap: 3 }),
  // H16-4: arena 1 columns 0-12, arena 2 columns 17-29 (column 17 is empty, but the boss's Cores fly in from it).
  '5e33ac8b51df7012d59abd8018f3c4afaea6596a': Object.freeze({ rows: 9, cols: 30, first: 13, split: 17, gap: 1 }),
});
const FORBIDDEN = 'tile_forbidden';
export const levelRelocation = blob => LEVEL_RELOCATIONS[blob] ?? null;
/** The relocated size. */
export const relocatedSize = spec => ({ rows: spec.rows * 2 + spec.gap, cols: Math.max(spec.first, spec.cols - spec.split) });
/** Whether an original position is in the second arena. */
export const inSecondArena = (spec, col) => col >= spec.split;
/** One original position (row 0 at the bottom) in the relocated map. A position between the arenas is refused. */
export function relocate(spec, row, col) {
  if (!(Number.isFinite(row) && Number.isFinite(col)) || row < 0 || row > spec.rows - 1 || col < 0 || col > spec.cols - 1) throw Error('Position outside the level');
  if (col > spec.first - 1 && col < spec.split) throw Error('Position between the two arenas');
  return col >= spec.split ? { row: row + spec.rows + spec.gap, col: col - spec.split } : { row, col };
}
// A route that is only a count (no places) has none.
const moved = (spec, p) => p && ({ ...p, ...relocate(spec, p.row, p.col) });
// A checkpoint that is not a place (wait, disappear ...) carries the placeholder 0,0, which stays 0,0.
const route = (spec, r, keys) => r && ({ ...r, [keys[0]]: moved(spec, r[keys[0]]), [keys[1]]: moved(spec, r[keys[1]]),
  checkpoints: r.checkpoints?.map(c => ({ ...c, position: moved(spec, c.position) })) ?? r.checkpoints });
const insts = (spec, list) => list?.map(p => ({ ...p, position: moved(spec, p.position) })) ?? list;
const predefines = (spec, p) => p && ({ ...p, characterInsts: insts(spec, p.characterInsts), tokenInsts: insts(spec, p.tokenInsts) });

/** An original level, relocated. Its map is `map[0]` = the top row, of indices into `tiles`. */
export function relocateLevel(level, spec) {
  const m = level.mapData, { rows, cols } = relocatedSize(spec);
  if (m.map.length !== spec.rows || m.map.some(r => r.length !== spec.cols)) throw Error('Relocated level has another size');
  if (m.blockEdges || m.effects || m.layerRects || m.tags || (level.tilesDisallowToLocate ?? []).length) throw Error('Relocated level has map data that is not moved');
  const at = (row, col) => m.tiles[m.map[spec.rows - 1 - row][col]];
  for (let row = 0; row < spec.rows; row++) for (let col = spec.first; col < spec.split; col++)
    if (at(row, col).tileKey !== FORBIDDEN) throw Error('The columns between the arenas are not empty');
  const filler = structuredClone(at(0, spec.first)), tiles = [], map = [];
  for (let top = 0; top < rows; top++) {
    const line = [];
    for (let col = 0; col < cols; col++) { line.push(tiles.length); tiles.push(structuredClone(filler)); }
    map.push(line);
  }
  for (let row = 0; row < spec.rows; row++) for (let col = 0; col < spec.cols; col++) {
    if (col >= spec.first && col < spec.split) continue;
    const to = relocate(spec, row, col);
    tiles[map[rows - 1 - to.row][to.col]] = structuredClone(at(row, col));
  }
  return { ...level, mapData: { ...m, map, tiles },
    routes: level.routes.map(r => route(spec, r, ['startPosition', 'endPosition'])),
    extraRoutes: level.extraRoutes?.map(r => route(spec, r, ['startPosition', 'endPosition'])) ?? level.extraRoutes,
    predefines: predefines(spec, level.predefines), hardPredefines: predefines(spec, level.hardPredefines) };
}

/** The stored geometry of such a level, relocated. Its grid is `tileGrid[0]` = the bottom row, of legend indices. */
export function relocateGeometry(geometry, spec) {
  const { rows, cols } = relocatedSize(spec), empty = geometry.tileLegend.findIndex(t => t.key === FORBIDDEN);
  if (geometry.rows !== spec.rows || geometry.cols !== spec.cols || empty < 0) throw Error('Relocated geometry has another size');
  for (let row = 0; row < spec.rows; row++) for (let col = spec.first; col < spec.split; col++)
    if (geometry.tileGrid[row][col] !== empty) throw Error('The columns between the arenas are not empty');
  const tileGrid = Array.from({ length: rows }, () => Array(cols).fill(empty));
  for (let row = 0; row < spec.rows; row++) for (let col = 0; col < spec.cols; col++) {
    if (col >= spec.first && col < spec.split) continue;
    const to = relocate(spec, row, col); tileGrid[to.row][to.col] = geometry.tileGrid[row][col];
  }
  const tile = t => ({ ...t, ...relocate(spec, t.row, t.col) });
  return { ...geometry, rows, cols, tileGrid, routes: geometry.routes.map(r => route(spec, r, ['start', 'end'])),
    spawnTiles: geometry.spawnTiles.map(tile), objectiveTiles: geometry.objectiveTiles.map(tile) };
}

/** The viewer's device rows (`stage-devices.json`) of a relocated level: each keeps its place inside its arena. */
export function relocateDevices(devices, spec) {
  return devices.map(d => ({ ...d, ...relocate(spec, d.row, d.col) }));
}
