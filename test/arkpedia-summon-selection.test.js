// SPDX-License-Identifier: GPL-3.0-or-later
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import data from '../data/arkpedia-mvp.json' with { type: 'json' };
import { StandardBattle } from '../server/sim/arkpedia.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { skillHud, skillSourceFor, ammunitionHud } from '../shared/arkpedia/skill-hud.js';
import { flowingShapeDeck } from '../public/arkpedia/muelsyse-copy.js';
import { summonCardId, summonUnitId } from '../shared/arkpedia/summons.js';
import { selectedRegularSummon, summonPlacementError, deployRegularSummon,
  regularSummonCards, retreatRegularSummon } from '../server/sim/content/arkpedia-summons.js';

// Exercise the actual native UI handlers against a real regular-stage battle.
// Rendering is stubbed so these checks do not depend on WebGL or remote assets.
const app = readFileSync(new URL('../public/arkpedia/app.js', import.meta.url), 'utf8');
function fn(name, next) { return app.slice(app.indexOf(`function ${name}(`), app.indexOf(`function ${next}(`)); }
function make(id) {
  const source = structuredClone(data);
  source.stage.geometry.waves[0].spawns = []; source.stage.battle.dp_per_second = 0;
  const battle = new StandardBattle(source, { operators: [defaultBuild(source.operators[id])] });
  battle.autoFinish = false; battle.setViewport('fullscreen-workspace'); battle.addDp('arkpedia', 99);
  battle.deployOperator(id, id === 'char_484_robrta' ? 2 : 3, id === 'char_484_robrta' ? 7 : id === 'char_1034_jesca2' ? 5 : 2, 'RIGHT');
  const context = createContext({ battle, data: source, selected: summonCardId(id), selectedToken: null, pending: null,
    battleError: '', landscapeRequired: false, paused: true, copyFlow: null, flowingShapeDeck, drawHud: () => {},
    icon: () => '', artwork: () => '', summonIcon: () => '',
    summonUnitId, selectedRegularSummon, summonPlacementError, deployRegularSummon });
  runInContext(fn('selectedEntry', 'placementError') + fn('placementError', 'battleReadouts').split('const statIcon')[0]
    + fn('submitBattleInput', 'summonDetails') + fn('confirmFacing', 'layoutFacing'), context);
  return { battle, context, pick: (row, col) => runInContext(`pick(${row},${col})`, context),
    entry: () => runInContext('selectedEntry()', context) };
}

test('direct Tentacle drop clears selection on deploy, then clicking the occupied tile selects the summon; occupied tiles inspect before placement', () => {
  const { battle, context, pick, entry } = make('char_110_deepcl');
  const dp = battle.dp; pick(3, 3);
  const token = battle.allyUnits.find(u => u.kind === 'token');
  assert.ok(token);
  assert.equal(context.selected, null); assert.equal(entry(), null);
  assert.equal(context.pending, null); assert.equal(battle.dp, dp - 5);
  pick(3, 3);
  assert.equal(context.selected, summonUnitId(token)); assert.equal(entry().kind, 'token');
  assert.equal(entry().unit, token); assert.equal(context.pending, null);
  const stock = regularSummonCards(battle)[0].stock;
  context.selected = summonCardId('char_110_deepcl'); pick(3, 3);
  assert.equal(context.selected, summonUnitId(token)); assert.equal(context.battleError, '');
  assert.equal(regularSummonCards(battle)[0].stock, stock); assert.equal(battle.dp, dp - 5);
  retreatRegularSummon(battle, context.selected); assert.equal(token.alive, false);
  assert.equal(battle.dp, dp - 3); assert.deepEqual(battle.errors, []);
});

test('Modeler drop keeps facing pending, then facing release clears selection until the deployed device is clicked', () => {
  const { battle, context, pick, entry } = make('char_484_robrta');
  const dp = battle.dp; pick(3, 3);
  assert.equal(context.selected, summonCardId('char_484_robrta'));
  assert.equal(context.pending.row, 3); assert.equal(context.pending.col, 3);
  assert.equal(battle.allyUnits.filter(u => u.kind === 'token').length, 0); assert.equal(battle.dp, dp);
  runInContext("confirmFacing('RIGHT')", context);
  const token = battle.allyUnits.find(u => u.kind === 'token');
  assert.ok(token);
  assert.equal(context.selected, null); assert.equal(entry(), null);
  assert.equal(token.dir, 'RIGHT'); assert.equal(context.pending, null); assert.equal(battle.dp, dp - 5);
  pick(3, 3);
  assert.equal(context.selected, summonUnitId(token)); assert.equal(entry().kind, 'token');
  assert.equal(entry().unit, token);
  context.selected = summonCardId('char_484_robrta'); pick(3, 3);
  assert.equal(entry().unit, token); assert.equal(context.battleError, '');
  assert.equal(regularSummonCards(battle)[0].stock, 2); assert.deepEqual(battle.errors, []);
});


test('Mobile Riot Shield selection renders its stats and lifetime without a fictional token skill', () => {
  const { battle, context, pick, entry } = make('char_1034_jesca2');
  pick(3, 4);
  assert.equal(context.selected, null);
  pick(3, 4);
  assert.equal(entry().kind, 'token');
  const token = entry().unit;
  assert.equal(token.defId, 'token_10032_jesca2_jckshd');
  assert.equal(entry().record.skill, null);
  Object.assign(context, { skillSourceFor, skillHud, ammunitionHud, escape: x => String(x),
    operatorSkillDetails: () => { throw Error('Shield has no active skill'); } });
  runInContext(fn('summonDetails', 'operatorDetails'), context);
  const html = runInContext('summonDetails(selectedEntry())', context);
  assert.match(html, /Jessica the Liberated · E2 · Lv 90/);
  assert.match(html, /Shield remaining · 50s/);
  assert.match(html, /0 deployment slots/);
  assert.match(html, /Cannot receive ordinary healing/);
  assert.match(html, /HP/);
  assert.equal(skillHud(token.skill).canActivate, false);
  assert.deepEqual(battle.errors, []);
});
