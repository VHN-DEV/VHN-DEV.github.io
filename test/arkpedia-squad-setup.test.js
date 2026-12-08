// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { joinError, operatorSlotCount, parseSavedSquad, rosterMatches, rosterOrder, serializeSquad, squadSlots }
  from '../shared/arkpedia/squad-setup.js';

const ids = n => Array.from({ length: n }, (_, i) => 'char_' + i);
const operators = { amiya: { id: 'amiya' }, amiya2: { id: 'amiya2', formOf: 'amiya' } };

test('a full board is twelve regular slots and one support slot', () => {
  const board = squadSlots({ chosen: new Set(ids(6)), supportId: '', squadLimit: 13 });
  assert.equal(board.operators.length, 12);
  assert.equal(board.operators.filter(slot => slot.id).length, 6);
  assert.equal(board.open, 6);
  assert.deepEqual(board.support, { id: null, locked: false });
});

test('a stage limit counts the support unit', () => {
  assert.equal(operatorSlotCount(13), 12);
  assert.equal(operatorSlotCount(4), 4);
  const full = squadSlots({ chosen: new Set(ids(4)), supportId: '', squadLimit: 4 });
  assert.equal(full.operators.length, 4);
  assert.equal(full.support.locked, true);
  const withSupport = squadSlots({ chosen: new Set(ids(2)), supportId: 'char_9', squadLimit: 4 });
  assert.equal(withSupport.open, 1);
  assert.deepEqual(withSupport.operators.map(slot => !!slot.locked), [false, false, false, true]);
});

test('a fixed squad shows only its own cards', () => {
  const board = squadSlots({ chosen: new Set(ids(3)), supportId: '', squadLimit: 13, fixed: true });
  assert.equal(board.operators.length, 3);
  assert.equal(board.support, null);
});

test('a thirteenth regular member is refused, a support unit is not', () => {
  const state = { chosen: new Set(ids(12)), supportId: '', squadLimit: 13, operators };
  assert.equal(joinError({ ...state, id: 'char_99' }), 'full');
  assert.equal(joinError({ ...state, id: 'char_99', role: 'support' }), null);
  assert.equal(joinError({ ...state, id: 'char_99', role: 'support', squadLimit: 12 }), 'no-support-slot');
});

test('moving a member to support, or back, is always allowed', () => {
  const state = { chosen: new Set(ids(12)), supportId: 'char_50', squadLimit: 13, operators };
  assert.equal(joinError({ ...state, id: 'char_3', role: 'support' }), null);
  assert.equal(joinError({ ...state, chosen: new Set(ids(11)), id: 'char_50' }), null);
});

test('two forms of one operator cannot share a squad', () => {
  const state = { chosen: new Set(['amiya']), supportId: '', squadLimit: 13, operators };
  assert.deepEqual(joinError({ ...state, id: 'amiya2' }), { code: 'same-operator', with: 'amiya' });
  assert.deepEqual(joinError({ ...state, id: 'amiya2', role: 'support' }), { code: 'same-operator', with: 'amiya' });
  assert.equal(joinError({ ...state, chosen: new Set(), supportId: 'amiya', id: 'amiya' }), null);
});

test('the roster order and filters do not depend on the squad', () => {
  const roster = [{ name: 'Fang', rarity: 3, profession: 'PIONEER' }, { name: 'Ling', rarity: 6, profession: 'SUPPORT' },
    { name: 'Amiya', rarity: 5, profession: 'CASTER' }, { name: 'Ash', rarity: 6, profession: 'SNIPER' }];
  assert.deepEqual(rosterOrder(roster).map(op => op.name), ['Ash', 'Ling', 'Amiya', 'Fang']);
  assert.equal(rosterMatches(roster[0], { text: 'vang', className: 'Vanguard' }), true);
  assert.equal(rosterMatches(roster[0], { professions: ['CASTER'] }), false);
  assert.equal(rosterMatches(roster[0], { rarities: [3] }), true);
  assert.equal(rosterMatches({ name: 'Lancet-2', rarity: 1, profession: 'MEDIC' }, { rarities: [3] }), true);
  assert.equal(rosterMatches(roster[1], { rarities: [5, 3] }), false);
  assert.equal(rosterMatches(roster[1], { text: 'li sup', className: 'Supporter' }), true);
});

test('a saved squad survives a round trip and bad data is ignored', () => {
  const builds = { a: { id: 'a', elite: 2, level: 90 }, b: { id: 'b', elite: 1, level: 55 } };
  const text = serializeSquad({ chosen: new Set(['a', 'b']), builds, supportId: 'c', supportSkills: { c: 'skill' } });
  assert.deepEqual(parseSavedSquad(text), { operators: [builds.a, builds.b], support: { id: 'c', skillId: 'skill' } });
  for (const bad of [null, '', '{', '[]', '{"operators":[null]}', '{"operators":[{"id":3}]}'])
    assert.equal(parseSavedSquad(bad), null);
  assert.equal(parseSavedSquad('{"operators":[],"support":{"id":7}}').support, null);
});
