// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16's two levels of two arenas (16-16, H16-4): the second arena is moved above the first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { readFile } from 'node:fs/promises';
import { LEVEL_RELOCATIONS, levelRelocation, relocate, relocatedSize, relocateLevel, relocateGeometry, relocateDevices, inSecondArena } from '../shared/arkpedia/stage-relocation.js';
import { readOriginalLevel } from '../tools/arkpedia/original-level.mjs';
import { loadStageRuleReceipt } from '../tools/arkpedia/stage-rule-storage.mjs';
import { GEO } from '../shared/constants.js';

const root = fileURLToPath(new URL('..', import.meta.url));
const original = async receipt => JSON.parse(await readFile(new URL(`../.cache/arkpedia/original-level-blobs/${receipt.source.gitBlob}.json`, import.meta.url)));
const places = level => [...level.routes, ...(level.extraRoutes ?? [])].filter(Boolean)
  .flatMap(r => [r.startPosition, r.endPosition, ...(r.checkpoints ?? []).filter(c => ['MOVE', 'APPEAR_AT_POS'].includes(c.type)).map(c => c.position)]).filter(Boolean);

test('a position keeps its place inside its arena; one between the arenas or outside the level is refused', () => {
  const spec = levelRelocation('8f0fd655377a32e9ee90b177aff6d20a85ab15b1');
  assert.deepEqual(relocatedSize(spec), { rows: 19, cols: 13 });
  assert.deepEqual([relocate(spec, 0, 0), relocate(spec, 7, 11), relocate(spec, 0, 17), relocate(spec, 7, 29)],
    [{ row: 0, col: 0 }, { row: 7, col: 11 }, { row: 11, col: 0 }, { row: 18, col: 12 }]);
  for (const [row, col] of [[0, 12], [3, 16], [8, 0], [0, 30], [-1, 0]]) assert.throws(() => relocate(spec, row, col), /Position/);
  assert.equal(levelRelocation('0'.repeat(40)), null);
  for (const s of Object.values(LEVEL_RELOCATIONS)) {
    const { rows, cols } = relocatedSize(s);
    assert.ok(rows <= GEO.ROWS && cols <= GEO.COLS, `${rows}x${cols}`);
  }
});

for (const id of ['16-16', 'h16-4']) test(`${id}: every tile, route point and device of the level lands on the same tile, each arena whole`, async () => {
  const { receipt } = await loadStageRuleReceipt(root, id), spec = levelRelocation(receipt.source.gitBlob);
  const { level } = await readOriginalLevel(root, receipt), before = await original(receipt);
  const { rows, cols } = relocatedSize(spec);
  assert.deepEqual([level.mapData.map.length, level.mapData.map[0].length, level.mapData.tiles.length], [rows, cols, rows * cols]);
  const tile = (l, n, row, col) => l.mapData.tiles[l.mapData.map[n - 1 - row][col]];
  // Every tile outside the dropped columns is where the function says, unchanged.
  let kept = 0;
  for (let row = 0; row < spec.rows; row++) for (let col = 0; col < spec.cols; col++) {
    if (col >= spec.first && col < spec.split) { assert.equal(tile(before, spec.rows, row, col).tileKey, 'tile_forbidden'); continue; }
    const to = relocate(spec, row, col);
    assert.deepEqual(tile(level, rows, to.row, to.col), tile(before, spec.rows, row, col)); kept += 1;
  }
  // Everything else is the empty tile, the rows between the arenas among them.
  const walkable = l => l.mapData.tiles.filter(t => t.tileKey !== 'tile_forbidden').length;
  assert.equal(walkable(level), walkable(before));
  for (let row = spec.rows; row < spec.rows + spec.gap; row++) for (let col = 0; col < cols; col++) assert.equal(tile(level, rows, row, col).tileKey, 'tile_forbidden');
  // Route points: the same count, and each on the tile it was on; the second arena's all land above the gap.
  const was = places(before), now = places(level);
  assert.equal(now.length, was.length);
  let second = 0;
  was.forEach((p, i) => {
    assert.deepEqual(now[i], { ...p, ...relocate(spec, p.row, p.col) });
    assert.equal(tile(level, rows, now[i].row, now[i].col).tileKey, tile(before, spec.rows, p.row, p.col).tileKey);
    if (inSecondArena(spec, p.col)) { second += 1; assert.ok(now[i].row >= spec.rows + spec.gap && now[i].col < spec.cols - spec.split); }
    else assert.ok(now[i].row < spec.rows && now[i].col < spec.first);
  });
  assert.ok(second > 0 && second < was.length);
  // No route has places in both arenas (the boss's own second route starts by disappearing).
  for (const r of [...before.routes, ...before.extraRoutes].filter(Boolean)) {
    const sides = new Set((r.checkpoints ?? []).filter(c => ['MOVE', 'APPEAR_AT_POS'].includes(c.type)).map(c => inSecondArena(spec, c.position.col)));
    assert.ok(sides.size <= 1);
  }
  // Devices: both hidden tunnels of the second arena among them.
  const devices = l => l.predefines.tokenInsts.map(p => [p.alias, p.position.row, p.position.col]);
  assert.deepEqual(devices(level), devices(before).map(([alias, row, col]) => { const to = relocate(spec, row, col); return [alias, to.row, to.col]; }));
  assert.ok(before.predefines.tokenInsts.some(p => p.hidden && inSecondArena(spec, p.position.col)));
  // The same level, relocated twice or with another size, is refused.
  assert.throws(() => relocateLevel(level, spec), /another size/);
});

test('the stored geometry moves the same way', () => {
  const spec = { rows: 2, cols: 6, first: 2, split: 4, gap: 1 };
  const geometry = { rows: 2, cols: 6, tileLegend: [{ key: 'tile_forbidden' }, { key: 'tile_road' }, { key: 'tile_start' }, { key: 'tile_end' }],
    tileGrid: [[2, 1, 0, 0, 2, 3], [1, 3, 0, 0, 1, 1]],
    routes: [{ motion: 'walk', start: { row: 0, col: 0 }, end: { row: 1, col: 1 }, checkpoints: [{ type: 'move', position: { row: 1, col: 0 } }], waits: [] }, null,
      { motion: 'walk', start: { row: 0, col: 4 }, end: { row: 0, col: 5 }, checkpoints: [{ type: 'move', position: { row: 1, col: 4 } }, { type: 'move', position: { row: 1, col: 5 } }], waits: [] }],
    spawnTiles: [{ key: 'tile_start', row: 0, col: 0, routes: [0] }, { key: 'tile_start', row: 0, col: 4, routes: [2] }],
    objectiveTiles: [{ key: 'tile_end', row: 1, col: 1, routes: [0] }, { key: 'tile_end', row: 0, col: 5, routes: [2] }], other: 'kept' };
  const out = relocateGeometry(geometry, spec);
  assert.deepEqual([out.rows, out.cols, out.other], [5, 2, 'kept']);
  assert.deepEqual(out.tileGrid, [[2, 1], [1, 3], [0, 0], [2, 3], [1, 1]]);
  assert.deepEqual(out.routes[2], { motion: 'walk', start: { row: 3, col: 0 }, end: { row: 3, col: 1 },
    checkpoints: [{ type: 'move', position: { row: 4, col: 0 } }, { type: 'move', position: { row: 4, col: 1 } }], waits: [] });
  assert.deepEqual([out.routes[0], out.routes[1]], [geometry.routes[0], null]);
  assert.deepEqual(out.spawnTiles.map(t => [t.row, t.col]), [[0, 0], [3, 0]]);
  assert.deepEqual(out.objectiveTiles.map(t => [t.row, t.col]), [[1, 1], [3, 1]]);
  assert.throws(() => relocateGeometry({ ...geometry, tileGrid: [[2, 1, 1, 0, 2, 3], [1, 3, 0, 0, 1, 1]] }, spec), /not empty/);
  assert.throws(() => relocateGeometry(out, spec), /another size/);
});

test('the device rows move with the map: each hidden tunnel lands on its level instance', async () => {
  for (const id of ['16-16', 'h16-4']) {
    const { receipt } = await loadStageRuleReceipt(root, id), spec = levelRelocation(receipt.source.gitBlob);
    const { level } = await readOriginalLevel(root, receipt);
    // The viewer's rows carry the level's own positions (the content repository is not here in CI): rebuilt from the
    // original level.
    const table = (await original(receipt)).predefines.tokenInsts.map(p => ({ key: p.inst.characterKey, row: p.position.row, col: p.position.col, hidden: p.hidden }));
    const moved = relocateDevices(table, spec), insts = level.predefines.tokenInsts;
    assert.equal(moved.length, table.length, id);
    const place = list => list.map(d => `${d.key}:${d.row}:${d.col}:${d.hidden}`).sort();
    assert.deepEqual(place(moved), place(insts.map(p => ({ key: p.inst.characterKey, row: p.position.row, col: p.position.col, hidden: p.hidden }))), id);
    assert.ok(moved.some(d => d.hidden && d.row >= spec.rows), id);
    assert.equal(moved.every(d => d.row < GEO.ROWS && d.col < GEO.COLS), true, id);
  }
});
