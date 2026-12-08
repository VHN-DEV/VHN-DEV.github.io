// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16: a facility a wave action switches on, the system's record-time setting, the endurance stage 16-17 (and
// its six-star variant) and the fixed-squad stage 16-18.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { MINER_GUERRILLA } from '../shared/arkpedia/enemy-miner-guerrilla-features.js';
import { MAINLINE16_SYSTEM, MAINLINE16_HIDE, compileMainline16Rule, mainline16Supported } from '../shared/arkpedia/stage-mainline16.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const load = async id => { const entry = manifest.stages.find(s => s.id === id); assert.equal(entry.availability, 'available', id); return loader.load(entry); };
const battle = stage => new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } },
  { operators: ['char_123_fang'].map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
const rune = (key, ...more) => ({ blackboard: [{ key: 'key', value: 0, valueStr: key }, ...more] });

test("the pollution system's rule may carry is_record_time; nothing else, and not the hide rule", () => {
  assert.equal(compileMainline16Rule(rune(MAINLINE16_SYSTEM), MAINLINE16_SYSTEM), true);
  for (const value of [0, 1]) assert.equal(compileMainline16Rule(rune(MAINLINE16_SYSTEM, { key: 'is_record_time', value, valueStr: null }), MAINLINE16_SYSTEM), true);
  const refused = [
    [rune(MAINLINE16_SYSTEM, { key: 'is_record_time', value: 2, valueStr: null }), MAINLINE16_SYSTEM],
    [rune(MAINLINE16_SYSTEM, { key: 'other', value: 1, valueStr: null }), MAINLINE16_SYSTEM],
    [rune(MAINLINE16_SYSTEM, { key: 'is_record_time', value: 1, valueStr: null }, { key: 'is_record_time', value: 1, valueStr: null }), MAINLINE16_SYSTEM],
    [rune(MAINLINE16_HIDE, { key: 'is_record_time', value: 1, valueStr: null }), MAINLINE16_HIDE],
    [rune('another_system'), MAINLINE16_SYSTEM],
  ];
  for (const [r, key] of refused) assert.throws(() => compileMainline16Rule(r, key), /Unsupported chapter 16 pollution rule/);
  // The camera plugins of the two-arena levels: only that exact pair, and only for a relocated level.
  const ui = { key: 'ui_plugin_name', value: 0, valueStr: 'common_camera_move_ui_plugin' }, cam = { key: 'camera_plugin_name', value: 0, valueStr: 'common_camera_move_half_second_plugin' };
  assert.equal(compileMainline16Rule(rune(MAINLINE16_SYSTEM, ui, cam), MAINLINE16_SYSTEM, { twoArenas: true }), true);
  for (const [r, key, options] of [[rune(MAINLINE16_SYSTEM, ui, cam), MAINLINE16_SYSTEM, {}], [rune(MAINLINE16_SYSTEM, ui), MAINLINE16_SYSTEM, { twoArenas: true }],
    [rune(MAINLINE16_SYSTEM, cam, ui), MAINLINE16_SYSTEM, { twoArenas: true }], [rune(MAINLINE16_SYSTEM, ui, { ...cam, valueStr: 'another_plugin' }), MAINLINE16_SYSTEM, { twoArenas: true }],
    [rune(MAINLINE16_HIDE, ui, cam), MAINLINE16_HIDE, { twoArenas: true }]])
    assert.throws(() => compileMainline16Rule(r, key, options), /Unsupported chapter 16 pollution rule/);
});

test('a hidden facility or tunnel is accepted only with a wave action on its alias; a hidden Rock Wall is not', () => {
  const facility = { inst: { characterKey: 'trap_271_fowstn' }, hidden: true, alias: 'trap_271_fowstn#3' };
  const on = { actionType: 'ACTIVATE_PREDEFINED', key: 'trap_271_fowstn#3' };
  const level = (insts, actions) => ({ enemyDbRefs: [{ id: MINER_GUERRILLA }], waves: [{ fragments: [{ actions }] }], predefines: { tokenInsts: insts }, mapData: { tiles: [{ tileKey: 'tile_road' }] } });
  assert.equal(mainline16Supported(level([facility], [on])), true);
  assert.equal(mainline16Supported(level([facility], [])), false);
  assert.equal(mainline16Supported(level([facility], [{ ...on, key: 'trap_271_fowstn#4' }])), false);
  assert.equal(mainline16Supported(level([{ ...facility, alias: null }], [on])), false);
  const tunnel = { inst: { characterKey: 'trap_270_spawnp' }, hidden: true, alias: 'trap_270_spawnp#3' };
  assert.equal(mainline16Supported(level([tunnel], [{ ...on, key: tunnel.alias }])), true);
  assert.equal(mainline16Supported(level([tunnel], [on])), false);
  assert.equal(mainline16Supported(level([tunnel], [])), false);
  const wall = { inst: { characterKey: 'trap_272_nomstn' }, hidden: true, alias: 'trap_272_nomstn#1' };
  assert.equal(mainline16Supported(level([wall], [{ ...on, key: wall.alias }])), false);
});

test('a tunnel waiting for its wave action is not on the field and gathers nobody until it is switched on', async () => {
  const stage = structuredClone(await load('16-3'));
  const waiting = stage.devices.find(d => d.key === 'trap_270_spawnp');
  Object.assign(waiting, { hidden: true, alias: 'trap_270_spawnp#9', scheduledActivation: true });
  const b = battle(stage), m = b.stageMainline16, others = m.tunnels.length;
  b.life = 999; b.autoFinish = false;
  until(b, () => false, 40);
  assert.deepEqual([m.tunnels.length, b.allyUnits.some(u => u.alive && u.tileR === waiting.row && u.tileC === waiting.col)], [others, false]);
  assert.throws(() => b._deployOperator('char_123_fang', waiting.row, waiting.col, 'RIGHT', { fromSkill: true }), /unavailable|Choose|occupied|Tile/);
  b.activateStagePredefined(waiting.alias);
  assert.equal(m.tunnels.length, others + 1);
  const tunnel = m.tunnels.at(-1);
  assert.deepEqual([tunnel.row, tunnel.col, tunnel.state, m.waiting(tunnel).length], [waiting.row, waiting.col, 'standby', 0]);
  // It gathers from the moment it appears: one Miner Guerrilla every 15 s.
  assert.ok(until(b, () => m.waiting(tunnel).length >= 1, b.time + 17));
  // A repeated action (16-16 sends ten) is taken and changes nothing.
  b.activateStagePredefined(waiting.alias);
  assert.equal(m.tunnels.length, others + 1, 'it is switched on once');
});

test('a facility waiting for its wave action is not on the field and pollutes nothing until it is switched on', async () => {
  const stage = structuredClone(await load('16-3'));
  const waiting = stage.devices.find(d => d.key === 'trap_271_fowstn' && d.col === 8);
  Object.assign(waiting, { hidden: true, scheduledActivation: true });
  const b = battle(stage), m = b.stageMainline16;
  b.step();
  // Only the other facility: its 21 tiles.
  assert.deepEqual([m.facilities.length, m.pollutedTiles().length, m.polluted(4, 9)], [1, 21, false]);
  // Its tile is kept free for it.
  assert.throws(() => b._deployOperator('char_123_fang', waiting.row, waiting.col, 'RIGHT', { fromSkill: true }), /unavailable|Choose/);
  assert.equal(m.reveal('not-a-device'), false);
  // The wave action's own path.
  b.activateStagePredefined(waiting.alias);
  b.step();
  // Both now: two areas of 21 sharing three tiles, as in the stage itself.
  assert.deepEqual([m.facilities.length, m.pollutedTiles().length, m.polluted(4, 9)], [2, 39, true]);
  assert.equal(m.reveal(waiting.alias), true, 'a repeated action is taken');
  assert.equal(m.facilities.length, 2, 'once');
});

test('16-17 is an endurance stage: the wiki\'s 79 enemies and 103 Miner Guerrillas, and it ends at 7 minutes', async () => {
  const stage = await load('16-17'), b = battle(stage), seen = {};
  const life = b.life; b.life = 999;
  b.on('enemySpawn', ({ enemy }) => { seen[enemy.def?.key] = (seen[enemy.def?.key] ?? 0) + 1; });
  until(b, () => b.finished, 500);
  assert.deepEqual([stage.battle.max_play_time, life, b.total, (b.errors ?? []).length, b.finished, b.reason, Math.round(b.time)], [420, 3, 79, 0, true, 'timeout', 420]);
  // PRTS's enemy list for 16-17.
  assert.deepEqual(seen, { enemy_3010_mcreep: 103, enemy_1107_uoffcr_2: 18, enemy_10121_uasnip_2: 15, enemy_1113_empace_2: 9, enemy_10125_uacomd_2: 6,
    enemy_10123_uareap_2: 3, enemy_10120_uaghst: 8, enemy_10124_uashld_2: 15, enemy_1112_emppnt_2: 5 });
  // The stage's own Shieldguards and Crossbowmen walk at 0.5.
  assert.deepEqual([stage.enemies.enemy_10124_uashld_2.stats.moveSpeed, stage.enemies.enemy_10121_uasnip_2.stats.moveSpeed], [.5, .5]);
  // No facility and no tunnel here: seven Rock Walls, and nothing is polluted.
  assert.deepEqual([b.stageMainline16.walls.length, b.stageMainline16.facilities.length, b.stageMainline16.tunnels.length, b.stageMainline16.pollutedTiles().length], [7, 0, 0, 0]);

  const six = await load('16-17_six_star'), hard = battle(six);
  assert.deepEqual([hard.life, six.battle.max_play_time], [1, 420]);
  hard.life = 999; until(hard, () => hard.finished, 500);
  assert.deepEqual([hard.total, (hard.errors ?? []).length, hard.reason], [79, 0, 'timeout']);
});

test('16-18: Mon3tr and Radian are placed at 130 s, the fixed squad is handed over after them, and it runs to the end', async () => {
  const stage = await load('16-18'), b = battle(stage), seen = {};
  const life = b.life;
  b.on('enemySpawn', ({ enemy }) => { seen[enemy.def?.key] = (seen[enemy.def?.key] ?? 0) + 1; });
  const placed = () => b.allyUnits.filter(u => u.alive && u.deployed && u.kind === 'op').map(u => `${u.defId}@${u.tileR},${u.tileC}`).sort();
  until(b, () => b.time >= 129, 130);
  assert.deepEqual(placed(), []);
  assert.throws(() => b._deployOperator('char_017_huang', 5, 2, 'RIGHT', { fromSkill: true }), /not been activated|unavailable/);
  until(b, () => b.time >= 131, 132);
  // With its real life points, nothing is lost before the squad arrives.
  assert.deepEqual([b.life, b.finished], [10, false]);
  b.life = 999;
  assert.deepEqual(placed(), ['char_4179_monstr@6,6', 'char_4195_radian@4,6']);
  // The player's own squad is not used here.
  assert.throws(() => b._deployOperator('char_123_fang', 5, 2, 'RIGHT', { fromSkill: true }), /unavailable/);
  let handed = null;
  until(b, () => { try { b._deployOperator('char_017_huang', 2, 2, 'RIGHT', { fromSkill: true }); handed = b.time; } catch (e) { assert.match(e.message, /not been activated|unavailable/); } return handed !== null; }, 150);
  // Handed over at 136 s.
  assert.ok(handed >= 136 && handed < 136.2, String(handed));
  until(b, () => b.finished, 900);
  // PRTS counts 15: the two Targeteers that only fly over count as defeated from the start and are left out here.
  assert.deepEqual([life, b.total, (b.errors ?? []).length, b.finished, seen.enemy_1112_emppnt_2, seen[MINER_GUERRILLA]], [10, 13, 0, true, 2, 28]);
});
