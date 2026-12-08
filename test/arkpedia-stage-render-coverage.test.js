// SPDX-License-Identifier: GPL-3.0-or-later
// Guards the board against showing less than the battle simulates: a tile type
// or a placed device the reader cannot tell from plain terrain.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { PLAIN_TILES, TILE_COLORS, stageTileView } from '../shared/arkpedia/stage-tile-view.js';
import { stageDeviceHasBody, tileDeviceMarker } from '../shared/arkpedia/stage-device-markers.js';
import { stageDeviceSpec } from '../shared/arkpedia/stage-devices.js';
import { briefingMap, fieldNotes } from '../public/arkpedia/mission-picker.js';
import { StandardBattle } from '../server/sim/arkpedia.js';
import { prepareRegularEnemyRuntime } from '../server/sim/content/arkpedia-enemy-runtime.js';
import { prepareRegularDeviceRuntime } from '../server/sim/content/arkpedia-device-runtime.js';
import { prepareRegularOperatorRuntime } from '../server/sim/content/arkpedia-operator-runtime.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { stageUsesFixedSquad } from '../shared/arkpedia/stage-roster.js';
import { stageOperatorIds } from '../shared/arkpedia/operator-library.js';
import { tileDeviceMarkers } from '../shared/arkpedia/stage-device-markers.js';

const root = new URL('../', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('data/arkpedia-library.json', root)));
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(String(url).replace(/^\//, ''), root))));
const available = manifest.stages.filter(stage => stage.availability === 'available');
const stage = async id => loader.load(available.find(entry => entry.id === id));

/** Special tiles the game's table does not describe, each with what draws it instead. */
const UNDESCRIBED_TILES = {
  tile_character: 'the ink event overlay colours it by its character (renderer, stageInk)',
  tile_characterf: 'the ink event overlay colours it by its character (renderer, stageInk)',
  tile_wooden_wall: 'plain high ground with a wooden skin in the game',
  tile_pollution_roadf: 'the chapter 16 pollution overlay covers it (renderer, stageMainline16)',
  tile_deepwater: 'drawn in the water colour',
};

test('a tile is coloured by whether it takes an operator, not by its name', () => {
  const colors = Object.values(TILE_COLORS);
  assert.equal(new Set(colors).size, colors.length);
  const road = stageTileView({ key: 'tile_road', height: 'low', walkable: true, deployable: 'melee' });
  const floor = stageTileView({ key: 'tile_floor', height: 'low', walkable: true, deployable: 'none' });
  const closedRoad = stageTileView({ key: 'tile_road', height: 'low', walkable: true, deployable: 'none' });
  assert.equal(road.kind, 'ground'); assert.equal(floor.kind, 'ground-closed');
  assert.equal(closedRoad.kind, 'ground-closed');
  assert.notEqual(road.color, floor.color);
  const wall = stageTileView({ key: 'tile_wall', height: 'high', walkable: false, deployable: 'ranged' });
  const scenery = stageTileView({ key: 'tile_forbidden', height: 'high', walkable: false, deployable: 'none' });
  assert.equal(wall.kind, 'raised'); assert.equal(scenery.kind, 'raised-closed');
  assert.notEqual(wall.color, scenery.color); assert.equal(wall.height, scenery.height);
  assert.equal(stageTileView({ key: 'tile_forbidden', height: 'low', walkable: false, deployable: 'none' }).kind, 'void');
});

test('a special tile carries the name and description the game gives it', () => {
  const tunnel = stageTileView({ key: 'tile_telin', height: 'low', walkable: true, deployable: 'none' });
  assert.equal(tunnel.feature.name, 'Tunnel Entry'); assert.equal(tunnel.feature.tone, 'route');
  assert.equal(stageTileView({ key: 'tile_healing', height: 'high', deployable: 'ranged' }).feature.tone, 'aid');
  assert.equal(stageTileView({ key: 'tile_toxic', height: 'low', walkable: true, deployable: 'none' }).feature.tone, 'hazard');
  assert.equal(stageTileView({ key: 'tile_road', height: 'low', walkable: true, deployable: 'melee' }).feature, null);
  assert.doesNotMatch(tunnel.feature.description, /[<>]/);
});

test('every tile and device of every available stage has something to show', async () => {
  const undrawnTiles = new Map(), unnamed = [];
  for (const entry of available) {
    const loaded = await loader.load(entry);
    const { tileGrid, tileLegend } = loaded.geometry;
    for (const type of new Set(tileGrid.flat())) {
      const tile = tileLegend[type], view = stageTileView(tile);
      assert.ok(TILE_COLORS[view.kind], `${entry.id}: ${tile.key} has no kind`);
      if (!PLAIN_TILES.has(tile.key) && !view.feature && !UNDESCRIBED_TILES[tile.key]) undrawnTiles.set(tile.key, entry.id);
    }
    // A unit or a marker without artwork shows its name; a nameless device would be an anonymous shape.
    for (const device of loaded.devices ?? []) if (device.kind === 'device' && !String(device.name ?? '').trim()) unnamed.push(`${entry.id}: ${device.key}`);
  }
  assert.deepEqual([...undrawnTiles], [], 'a special tile needs an entry in data/arkpedia-tile-source.json or a reason in UNDESCRIBED_TILES');
  assert.deepEqual(unnamed, []);
});

test('7-18 shows its Originium Altar charging and the tiles its pulse reaches', async () => {
  const level = await stage('7-18');
  const altar = level.devices.find(device => device.key === 'trap_011_ore');
  const cost = stageDeviceSpec(altar).pulse.spCost;
  const marker = tileDeviceMarker({ ...altar, sp: cost / 2, active: true });
  assert.equal(marker.name, 'Originium Altar'); assert.equal(marker.tone, 'pulse');
  assert.equal(marker.charge, .5); assert.equal(marker.tiles.length, 13);
  assert.deepEqual([marker.row, marker.col], [altar.row, altar.col]);
  assert.equal(tileDeviceMarker({ ...altar, sp: 0, active: false }), null);
  assert.equal(tileDeviceMarker({ ...altar, sp: 0, active: true, hidden: true }), null);
  assert.ok(tileDeviceMarker({ ...altar, sp: 1, active: true, hidden: true }));
  const map = briefingMap(level), notes = fieldNotes(level);
  assert.match(map, /class="map-device"[^>]*><title>Originium Altar<\/title>/);
  assert.match(map, /class="map-closed"/); assert.match(map, /class="map-hatch"/);
  assert.match(notes, /Originium Altar/); assert.match(notes, /no operator can be deployed/);
});

test('an Ice Crystal is marked as a cold pulse; a controller and a device that is a unit get no marker', async () => {
  const crystal = (await stage('6-12')).devices.find(device => device.key === 'trap_010_frosts' && !device.hidden);
  assert.equal(tileDeviceMarker({ ...crystal, sp: 0, active: true }).tone, 'cold');
  const controller = (await stage('14-10')).devices.find(device => device.key === 'trap_162_lrctrl');
  assert.equal(tileDeviceMarker({ ...controller, sp: 0, active: true }), null);
  assert.equal(stageDeviceHasBody(controller), false);
  assert.doesNotMatch(fieldNotes(await stage('14-10')), /Mechanics Controller/);
  const roadblock = (await stage('bh-3')).devices.find(device => device.key === 'trap_020_roadblock');
  assert.equal(tileDeviceMarker({ ...roadblock, sp: 0, active: true }), null); // the unit layer draws it, with its name
  assert.equal(stageDeviceHasBody(roadblock), true);
});

// The battle decides what a placed device is, so the battle is asked: after a few steps every device the level
// places in the open is a unit on its tile (drawn with its name), a tile-bound marker, or a rule with no body.
// Three stages per device family keep this quick; the same sweep over all stages was clean on 2026-12-07.
test('every device a level places in the open is drawn in a running battle', async () => {
  const mvp = JSON.parse(await readFile(new URL('data/arkpedia-mvp.json', root)));
  const shown = device => device.kind === 'device' && !device.hidden && Number.isInteger(device.row) && Number.isInteger(device.col);
  const byFamily = new Map();
  for (const entry of available) {
    const loaded = await loader.load(entry);
    for (const key of new Set((loaded.devices ?? []).filter(shown).map(device => device.key)))
      byFamily.set(key, [...(byFamily.get(key) ?? []), entry.id]);
  }
  const sample = new Set([...byFamily.values()].flatMap(ids => [ids[0], ids[ids.length >> 1], ids.at(-1)]));
  const runtimes = new Map(), missing = [];
  for (const id of sample) {
    const level = await stage(id);
    const data = { ...structuredClone(mvp), stage: level, enemies: { ...mvp.enemies, ...level.enemies } };
    const enemies = await prepareRegularEnemyRuntime(data.enemies); data.enemies = enemies.records;
    const selection = { operators: stageUsesFixedSquad(level) ? [] : [defaultBuild(data.operators.char_123_fang)] };
    const ids = stageOperatorIds(level, { operators: [defaultBuild(mvp.operators.char_123_fang)] }).join();
    if (!runtimes.has(ids)) runtimes.set(ids, await prepareRegularOperatorRuntime(ids.split(',')));
    const battle = new StandardBattle(data, selection, { nativeCombat: true, operatorRuntime: runtimes.get(ids),
      enemyRuntime: enemies.runtime, deviceRuntime: await prepareRegularDeviceRuntime(level) });
    for (let i = 0; i < 3; i++) battle.step();
    const markers = new Set(tileDeviceMarkers(battle).map(marker => `${marker.row},${marker.col}`));
    for (const device of level.devices.filter(shown)) {
      const unit = battle.units.some(u => u.alive !== false && Math.round(u.y) === device.row && Math.round(u.x) === device.col);
      if (!unit && !markers.has(`${device.row},${device.col}`) && stageDeviceHasBody(device))
        missing.push(`${id}: ${device.name} (${device.key}) at ${device.row},${device.col}`);
    }
  }
  assert.ok(byFamily.size >= 40, `only ${byFamily.size} device families found`);
  assert.deepEqual(missing, [], 'a placed device is neither a unit, a marker (stage-device-markers.js) nor a rule-only controller');
});
