// SPDX-License-Identifier: GPL-3.0-or-later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import data from '../data/arkpedia-mvp.json' with { type: 'json' };
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { flowingShapeDeck } from '../public/arkpedia/muelsyse-copy.js';
import { summonUnitId } from '../shared/arkpedia/summons.js';
import { selectedRegularSummon, summonPlacementError, deployRegularSummon } from '../server/sim/content/arkpedia-summons.js';
import { FOCUS_SPEED, effectiveBattleSpeed, isBattleFocused } from '../shared/arkpedia/battle-speed.js';

test('FOCUS_SPEED and effectiveBattleSpeed apply tactical slow-motion across 1x, 2x, and paused states', () => {
  assert.equal(FOCUS_SPEED, 0.1);
  assert.equal(effectiveBattleSpeed(), 1);
  assert.equal(effectiveBattleSpeed({ baseSpeed: 1, paused: false, focused: false }), 1);
  assert.equal(effectiveBattleSpeed({ baseSpeed: 2, paused: false, focused: false }), 2);
  assert.equal(effectiveBattleSpeed({ baseSpeed: 1, paused: false, focused: true }), 0.1);
  assert.equal(effectiveBattleSpeed({ baseSpeed: 2, paused: false, focused: true }), 0.1);
  assert.equal(effectiveBattleSpeed({ baseSpeed: 1, paused: true, focused: false }), 0);
  assert.equal(effectiveBattleSpeed({ baseSpeed: 2, paused: true, focused: true }), 0);
});

test('isBattleFocused tracks every focus state and clears on spent, removed, finished, or portrait-gated states', () => {
  const activeBattle = { finished: false };
  const finishedBattle = { finished: true };

  // Missing, finished, or landscape-gated battles are never focused.
  assert.equal(isBattleFocused({ battle: null, selectedEntry: { kind: 'operator', unit: {} } }), false);
  assert.equal(isBattleFocused({ battle: finishedBattle, selectedEntry: { kind: 'operator', unit: {} }, pending: {}, dragging: {} }), false);
  assert.equal(isBattleFocused({ battle: activeBattle, landscapeRequired: true, selectedEntry: { kind: 'operator', unit: {} }, pending: {} }), false);

  // Active interaction states keep battle focused.
  assert.equal(isBattleFocused({ battle: activeBattle }), false);
  assert.equal(isBattleFocused({ battle: activeBattle, dragging: { id: 1 } }), true);
  assert.equal(isBattleFocused({ battle: activeBattle, pending: { row: 2, col: 7, dir: null } }), true);
  assert.equal(isBattleFocused({ battle: activeBattle, copyActive: true }), true);
  assert.equal(isBattleFocused({ battle: activeBattle, selectedToken: 'trap_001_crate' }), true);

  // Selected operator, summon, stage device, and stage supply entries.
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'operator', unit: null } }), true);
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'operator', unit: { alive: true } } }), true);
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'summon', unit: null } }), true);
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'token', unit: { alive: true } } }), true);
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'stage-device', state: 'ready' } }), true);
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'stage-supply', state: 'active' } }), true);

  // Spent stage devices/supplies and removed/no-card entries without an active unit do not focus.
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'stage-device', state: 'spent' } }), false);
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'stage-supply', state: 'spent' } }), false);
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'operator', noCard: true, unit: null } }), false);
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'operator', removedFromDeck: true, unit: null } }), false);
  assert.equal(isBattleFocused({ battle: activeBattle, selectedEntry: { kind: 'operator', noCard: true, unit: { alive: true } } }), true);
});

test('app.js pick/confirmFacing deploy operator and clear focus, click deployed unit selects, click empty tile clears', () => {
  const app = readFileSync(new URL('../public/arkpedia/app.js', import.meta.url), 'utf8');
  const fn = (name, next) => app.slice(app.indexOf(`function ${name}(`), app.indexOf(`function ${next}(`));
  const source = structuredClone(data);
  source.stage.geometry.waves[0].spawns = [];
  source.stage.battle.dp_per_second = 0;
  const opId = 'char_208_melan';
  const battle = new StandardBattle(source, { operators: [defaultBuild(source.operators[opId])] });
  battle.autoFinish = false;
  battle.setViewport('fullscreen-workspace');
  battle.addDp('arkpedia', 99);

  const context = createContext({
    battle,
    data: source,
    selected: opId,
    selectedToken: null,
    pending: null,
    battleError: '',
    landscapeRequired: false,
    paused: false,
    copyFlow: null,
    flowingShapeDeck,
    drawHud: () => {},
    icon: () => '',
    artwork: () => '',
    summonIcon: () => '',
    summonUnitId,
    selectedRegularSummon,
    summonPlacementError,
    deployRegularSummon,
  });
  runInContext(
    fn('selectedEntry', 'placementError')
      + fn('placementError', 'battleReadouts').split('const statIcon')[0]
      + fn('submitBattleInput', 'summonDetails')
      + fn('confirmFacing', 'layoutFacing'),
    context,
  );

  // Focusing an undeployed operator and picking a valid tile keeps facing pending.
  assert.equal(isBattleFocused({ battle, selectedEntry: runInContext('selectedEntry()', context), pending: context.pending }), true);
  runInContext('pick(2, 7)', context);
  assert.deepEqual({ row: context.pending.row, col: context.pending.col, dir: context.pending.dir }, { row: 2, col: 7, dir: null });
  assert.equal(context.selected, opId);

  // Confirming facing queues deployment for the next battle tick during play.
  runInContext("confirmFacing('RIGHT')", context);
  assert.equal(Boolean(battle.bench[opId].unit?.alive), false);
  assert.equal(context.selected, opId);
  assert.ok(context.pending);
  battle.step();
  const deployed = battle.bench[opId].unit;
  assert.ok(deployed?.alive);
  assert.equal(context.selected, null);
  assert.equal(context.pending, null);
  assert.equal(context.battleError, '');
  assert.equal(isBattleFocused({ battle, selectedEntry: runInContext('selectedEntry()', context), pending: context.pending }), false);

  // Clicking the deployed unit selects it for inspection (slow-mo), and clicking an empty tile clears it.
  runInContext('pick(2, 7)', context);
  assert.equal(context.selected, opId);
  assert.equal(runInContext('selectedEntry()', context)?.unit, deployed);
  assert.equal(isBattleFocused({ battle, selectedEntry: runInContext('selectedEntry()', context), pending: context.pending }), true);

  runInContext('pick(2, 6)', context);
  assert.equal(context.selected, null);
  assert.equal(context.pending, null);
  assert.equal(isBattleFocused({ battle, selectedEntry: runInContext('selectedEntry()', context), pending: context.pending }), false);
});
