// SPDX-License-Identifier: GPL-3.0-or-later
// The ink event's printing (shared/arkpedia/stage-ink.js; runtime server/sim/content/arkpedia-stage-ink.js) and its
// first enemies (shared/arkpedia/enemy-ink-features.js; runtime server/sim/content/arkpedia-enemy-ink.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { INK_SYSTEM, INK_CHARACTERS, INK_FRIEND, INK_COOK, INK_RIDGE, INK_KNIFE, INK_CARD_OF, compileInkRule, inkNativeReviewed, inkSupported, inkSummons, inkTiles } from '../shared/arkpedia/stage-ink.js';
import { ridgeChecks, ridgeDefinition as ridgeSource } from '../shared/arkpedia/stage-ink-ridge.js';
import { ridgeDefinition } from '../shared/arkpedia/device-runtime.js';
import { knifeChecks, cardChecks, inkKnifeDefinition, inkCardDefinition, INK_CARDS } from '../shared/arkpedia/stage-ink-cards.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), environments = await read('../data/arkpedia-environment-native-source.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const OPS = ['char_123_fang', 'char_208_melan', 'char_122_beagle', 'char_124_kroos'];
const GIVER = 'enemy_10164_tjgxb', ARCHER = 'enemy_10165_tjggb', WARDEN = 'enemy_10166_tjgdlb', WRITER = 'enemy_10167_tjgsfj';
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = .06) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
const entryOf = id => manifest.stages.find(s => s.id === id);
let placing = false;
/** An ink stage with everything its waves send removed as it appears. What the test or the printing places stays. */
const field = async (id, change = null) => {
  const stage = clone(await loader.load(entryOf(id))); change?.(stage);
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  b.life = 999; b.autoFinish = false; b.setViewport?.('fullscreen-workspace');
  b.on('enemySpawn', ({ enemy }) => { if (!placing && !enemy.mem.inkSummon && !/^stage-ink:/.test(enemy.tag ?? '')) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && !enemy.mem.inkSummon && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  return { b, ink: b.stageInk, stage };
};
const deploy = (b, key, [row, col], dir = 'RIGHT') => { const u = b._deployOperator(key, row, col, dir, { fromSkill: true }); u.profile.noAttack = true; return u; };
const enemy = (b, key, [row, col], attacks = false) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [row, col], steps: [{ t: 'wait', s: 1e9 }], end: [row, col] } });
  placing = false; e.profile.holdsBattle = false; if (!attacks) e.profile.noAttack = true;
  return e;
};
const summoned = b => [...b.enemies, ...b.neutralUnits].filter(e => e.mem.inkSummon);
/** Steps to the moment the stamps drop for the n-th time. */
const toStamp = (b, n = 1) => until(b, () => b.stageInk.prints >= n, 200);
const dp = b => b.getPlayer('arkpedia').dp;

test('the printing system is reviewed from its pinned source, and a level\'s rune compiles to its clock', async () => {
  assert.equal(inkNativeReviewed(), true);
  assert.deepEqual(INK_CHARACTERS, ['Empty', 'Fortune', 'Camp', 'Trigger', 'Food', 'Highland', 'Anchor']);
  const { stage } = await field('ta-1');
  assert.deepEqual(stage.rules.inkPrint, { initialSp: 35, sp: 40, enemyDamage: 3000, allyDamage: 1000, campEnemy: GIVER, campCount: 2, campInterval: .3,
    fortuneEnemy: INK_FRIEND, fortuneCount: 1, foodEnemy: INK_COOK, foodCount: 1, delay: .3, stampInitialSp: 5, stampSp: 10, triggerCharge: 999 });
  const bb = (o = {}) => [{ key: 'key', value: 0, valueStr: INK_SYSTEM }, { key: 'ui_plugin_name', value: 0, valueStr: 'act49side_battle_ui_plugin' }, { key: 'print_initial_sp', value: 35 }, { key: 'print_sp', value: 40 },
    { key: 'print_dmg_to_enemy', value: 3000 }, { key: 'print_dmg_to_ally', value: 1000 }, { key: 'camp_tile_summon_enemy_id', value: 0, valueStr: GIVER }, { key: 'char_yin_initial_sp', value: 5 }, { key: 'char_yin_sp', value: 10 }]
    .map(x => ({ valueStr: null, ...x, ...(o[x.key] ?? {}) }));
  assert.deepEqual(compileInkRule({ blackboard: bb() }), stage.rules.inkPrint);
  // Anything else in the rune is not this review's.
  assert.throws(() => compileInkRule({ blackboard: [...bb(), { key: 'extra', value: 1, valueStr: null }] }), /Unsupported ink printing rule/);
  assert.throws(() => compileInkRule({ blackboard: bb({ camp_tile_summon_enemy_id: { valueStr: 'enemy_1007_slime' } }) }), /Unsupported ink printing rule/);
  assert.throws(() => compileInkRule({ blackboard: bb({ print_sp: { value: 0 } }) }), /Unsupported ink printing rule/);
  assert.throws(() => compileInkRule({ blackboard: bb({ print_initial_sp: { value: 40 } }) }), /Unsupported ink printing rule/);
  // A changed source closes it.
  const changed = clone(environments); changed.envSystems[INK_SYSTEM][1].data._printFuncDelay = .5;
  assert.equal(inkNativeReviewed(changed), false);
  const charge = clone(environments); charge.envSystems[INK_SYSTEM][1].data._charYinChargeValue = 10;
  assert.equal(inkNativeReviewed(charge), false);
});

test('only levels whose characters, enemies and cards are all built are opened', async () => {
  const tile = (valueStr, o = {}) => ({ tileKey: 'tile_character', heightType: 'LOWLAND', buildableType: 'MELEE', passableMask: 'ALL', effects: [], blackboard: [{ key: 'zi_tile_type', value: 0, valueStr }], ...o });
  const level = (o = {}) => ({ mapData: { tiles: [tile('Fortune'), tile('Camp'), tile('Empty')] }, predefines: { tokenCards: [{ initialCnt: 0 }], tokenInsts: [] }, enemyDbRefs: [{ id: GIVER }, { id: 'enemy_1007_slime' }], branches: {}, ...o });
  assert.equal(inkSupported(level()), true);
  assert.equal(inkSupported(level({ mapData: { tiles: [tile('Trigger')] }, enemyDbRefs: [{ id: WRITER }] })), true);
  assert.equal(inkSupported(level({ mapData: { tiles: [tile('Highland'), tile('Food')] } })), true);
  // A character that is not built (Anchor), a card in the hand, a placed device, a branch,
  // another enemy of the event.
  assert.equal(inkSupported(level({ mapData: { tiles: [tile('Anchor')] } })), true);
  for (const c of ['Carp', 'Pure', 'Friend']) assert.equal(inkSupported(level({ mapData: { tiles: [tile(c)] } })), false, c);
  assert.equal(inkSupported(level({ mapData: { tiles: [] } })), false);
  assert.equal(inkSupported(level({ mapData: { tiles: [tile('Fortune', { buildableType: 'NONE' })] } })), false);
  assert.equal(inkSupported(level({ predefines: { tokenCards: [{ initialCnt: 1 }], tokenInsts: [] } })), false);
  // The one card a level hands out is the Writing Knife, one of it.
  const knife = n => ({ predefines: { tokenCards: [{ initialCnt: n, inst: { characterKey: INK_KNIFE } }, { initialCnt: 0, inst: { characterKey: 'trap_289_zicai' } }], tokenInsts: [] } });
  assert.equal(inkSupported(level(knife(1))), true); assert.equal(inkSupported(level(knife(2))), false);
  assert.equal(inkSupported(level({ predefines: { tokenCards: [], tokenInsts: [{}] } })), false);
  assert.equal(inkSupported(level({ branches: { a: {} } })), false);
  assert.equal(inkSupported(level({ enemyDbRefs: [{ id: 'enemy_10169_tjgtsz' }] })), true);
  assert.equal(inkSupported(level({ enemyDbRefs: [{ id: 'enemy_10168_tjgly' }] })), true);
  assert.equal(inkSupported(level({ enemyDbRefs: [{ id: 'enemy_10999_tjgzz' }] })), false);
  // A rewritten record is not this check's any more: the general enemy-parameter check takes or refuses it.
  assert.equal(inkSupported(level({ enemyDbRefs: [{ id: GIVER, overwrittenData: { attributes: { m_defined: true } } }] })), true);
  // The library: these are open, every other level of the event waits for what it needs.
  const open = manifest.stages.filter(s => /^ta-/.test(s.id) && s.availability === 'available').map(s => s.id).sort();
  assert.deepEqual(open, ['ta-1', 'ta-2', 'ta-3', 'ta-6', 'ta-9', 'ta-ex-1', 'ta-ex-1_challenge_mode', 'ta-ex-2', 'ta-ex-2_challenge_mode', 'ta-ex-3', 'ta-ex-3_challenge_mode', 'ta-ex-4', 'ta-ex-4_challenge_mode', 'ta-ex-5', 'ta-mo-1', 'ta-s-1', 'ta-s-1_challenge_mode', 'ta-s-2', 'ta-s-2_challenge_mode', 'ta-s-3', 'ta-s-3_challenge_mode']);
  // What the stage's characters summon is in the stage, though no wave sends it.
  const { stage } = await field('ta-1');
  assert.deepEqual(inkSummons(stage.rules.inkPrint, stage.geometry), [INK_FRIEND]);
  assert.ok(stage.enemies[INK_FRIEND]);
  // A writer can make a Soldier tile where the level wrote none: the soldier's record comes with it.
  assert.deepEqual(inkSummons(stage.rules.inkPrint, stage.geometry, [WRITER]), [INK_FRIEND, GIVER]);
  assert.deepEqual(inkTiles(stage.geometry).map(t => [t.row, t.col, t.character]), [[4, 1, 'Fortune'], [5, 2, 'Fortune'], [5, 3, 'Fortune']]);
});

test('the stamps drop when the clock is full: True damage to whoever stands on a character tile', async () => {
  // TA-1: 35 of 40 SP at the start, so the first stamps drop at 5 s and then every 40 s.
  const { b, ink } = await field('ta-1');
  assert.equal(ink.tileName(5, 2), 'Wealth'); assert.equal(ink.character(2, 2), null);
  const on = enemy(b, ARCHER, [5, 2]), off = enemy(b, ARCHER, [2, 4]), op = deploy(b, 'char_123_fang', [5, 3]);
  const hits = []; b.on('damaged', c => hits.push({ target: c.target, amount: c.amount, type: c.type, time: b.time }));
  assert.equal(ink.onTile(on), true); assert.equal(ink.onTile(off), false); assert.equal(ink.onTile(op), true);
  toStamp(b); near(b.time, 5, 'first stamp');
  assert.deepEqual(hits.map(h => [h.target === on ? 'enemy' : h.target === op ? 'operator' : 'other', h.amount, h.type]).sort(), [['enemy', 3000, 'true'], ['operator', 1000, 'true']]);
  // A friendly walker is a neutral unit: it takes the enemies' 3,000, which is all its HP.
  wait(b, .35); const [carrier] = summoned(b).filter(e => e.alive && Math.round(e.y) === 4);
  assert.equal(carrier.s.maxHp, 3000); carrier.profile.noMove = true; b.addBuff(carrier, { key: 'test:hold', persist: true, flags: { noMove: true } });
  toStamp(b, 2); near(b.time, 45, 'second stamp');
  assert.equal(carrier.alive, false); assert.notEqual(carrier.removeReason, 'leak');
});

test('Wealth: a friendly carrier appears 0.3 s after the stamp, walks to the objective and gives DP there', async () => {
  const { b } = await field('ta-1');
  toStamp(b); const at = b.time;
  assert.equal(summoned(b).length, 0, 'not before the delay');
  until(b, () => summoned(b).length > 0, at + 1); near(b.time, at + .3, 'the delay');
  const list = summoned(b);
  assert.deepEqual(list.map(e => [e.defId, e.side, Math.round(e.y), Math.round(e.x)]).sort(), [[INK_FRIEND, 'neutral', 4, 1], [INK_FRIEND, 'neutral', 5, 2], [INK_FRIEND, 'neutral', 5, 3]]);
  assert.ok(list.every(e => e.profile.neutralExit && e.profile.noAttack && !b.enemies.includes(e)));
  const total = b.total, life = b.life;
  until(b, () => list.every(e => !e.alive), 60);
  assert.ok(list.every(e => e.removeReason === 'leak'));
  assert.equal(b.life, life); assert.equal(b.total, total);
  assert.deepEqual(b.errors, []);
});

test('a carrier\'s DP is exactly its talent\'s, once', async () => {
  const { b } = await field('ta-1');
  b.flags.dpRegenMult = 0; toStamp(b); wait(b, .35);
  const [e] = summoned(b); for (const x of summoned(b)) if (x !== e) b._remove(x, 'withdraw', null, true);
  const p = b.getPlayer('arkpedia'); let last = p.dp, gain = 0;
  while (e.alive && b.time < 60) { b.step(); if (p.dp - last > 3) gain += p.dp - last; last = p.dp; }
  near(gain, 7, 'DP on exit', .2);
  // One that dies on the way gives nothing.
  toStamp(b, 2); wait(b, .35);
  const again = summoned(b).filter(x => x.alive); assert.equal(again.length, 3);
  const d0 = p.dp; for (const x of again) b.kill(x, null);
  wait(b, 1); assert.ok(p.dp - d0 < 3);
});

test('an operator or a 拔山 on a character tile stops the print of its whole patch, and only that patch', async () => {
  // TA-1's patches: (5,2)+(5,3), and (4,1) alone.
  const { b, ink } = await field('ta-1');
  deploy(b, 'char_123_fang', [5, 3]);
  assert.deepEqual([...ink.blocked()].sort(), ['5,2', '5,3']);
  toStamp(b); wait(b, .35);
  assert.deepEqual(summoned(b).map(e => [Math.round(e.y), Math.round(e.x)]), [[4, 1]]);
  // TA-2: (1,2) Empty, (1,3) Soldier, (1,4) Empty are one patch; (3,3)+(4,3) and (3,5)+(4,5) are two more.
  const two = await field('ta-2');
  const warden = enemy(two.b, WARDEN, [1, 4]);
  assert.deepEqual([...two.ink.blocked()].sort(), ['1,2', '1,3', '1,4']);
  const hp = warden.hp;
  toStamp(two.b); near(two.b.time, 10, 'TA-2 starts at 30 of 40');
  // 拔山 takes the stamp scaled by its talent.
  const scale = two.stage.enemies[WARDEN].talents.bb['1.damage_scale'];
  near(hp - warden.hp, 3000 * scale, 'scaled stamp', 1);
  wait(two.b, .7);
  assert.deepEqual(summoned(two.b).map(e => [e.mem.inkSummon, Math.round(e.y)]).sort(), [['Fortune', 3], ['Fortune', 3]]);
  // An ordinary enemy stops nothing.
  const three = await field('ta-2');
  enemy(three.b, ARCHER, [1, 4]);
  assert.deepEqual([...three.ink.blocked()], []);
});

test('Soldier: two 操戈 appear 0.3 s apart and walk to the objective as enemies', async () => {
  const { b } = await field('ta-2');
  toStamp(b); const at = b.time;
  until(b, () => summoned(b).some(e => e.mem.inkSummon === 'Camp'), at + 1); near(b.time, at + .3, 'first soldier');
  assert.equal(summoned(b).filter(e => e.mem.inkSummon === 'Camp').length, 1);
  until(b, () => summoned(b).filter(e => e.mem.inkSummon === 'Camp').length === 2, at + 2); near(b.time, at + .6, 'second soldier');
  const soldiers = summoned(b).filter(e => e.mem.inkSummon === 'Camp');
  assert.ok(soldiers.every(e => e.defId === GIVER && e.side === 'enemy' && Math.round(e.y) === 1 && b.enemies.includes(e)));
  const total = b.total, life = b.life;
  until(b, () => soldiers.every(e => !e.alive), 80);
  assert.ok(soldiers.every(e => e.removeReason === 'leak'));
  assert.equal(b.total, total, 'not counted among the level\'s enemies');
  assert.equal(b.life, life - 2, 'but each costs a Life Point');
});

test('every Soldier tile of the field summons in one line: tile by tile, 0.3 s between each soldier', async () => {
  const { b, ink } = await field('ta-2');
  // A second Soldier tile left of the level's own: (1,2) comes before (1,3).
  assert.equal(ink.write(1, 2, 'Camp'), true); assert.equal(ink.write(1, 2, 'Camp'), false, 'only an empty tile takes a character');
  assert.equal(ink.write(3, 3, 'Camp'), false); assert.equal(ink.write(0, 0, 'Camp'), false);
  const seen = []; b.on('enemySpawn', ({ enemy }) => { if (/^stage-ink:/.test(enemy.tag ?? '') && enemy.defId === GIVER) seen.push([Math.round(enemy.x), b.time]); });
  toStamp(b); const at = b.time; wait(b, 2);
  assert.deepEqual(seen.map(x => x[0]), [2, 2, 3, 3]);
  seen.forEach(([, t], i) => near(t, at + .3 + i * .3, `soldier ${i + 1}`));
});

test('Soldier tiles on several rows summon bottom row first', async () => {
  // TA-EX-1: the level's Soldier tile is (3,1); (1,1) and (5,1) are empty tiles of the same column. Row 0 is the bottom
  // row of the field (the game's numbering), so row 1 goes first.
  const { b, ink } = await field('ta-ex-1');
  assert.equal(ink.write(1, 1, 'Camp'), true); assert.equal(ink.write(5, 1, 'Camp'), true);
  assert.deepEqual([...ink.tiles.keys()].slice(0, 3), ['1,1', '1,3', '1,8']);
  const seen = []; b.on('enemySpawn', ({ enemy }) => { if (/^stage-ink:/.test(enemy.tag ?? '') && enemy.defId === GIVER + '_2') seen.push([Math.round(enemy.y), b.time]); });
  toStamp(b); const at = b.time; wait(b, 2.5);
  assert.deepEqual(seen.map(x => x[0]), [1, 1, 3, 3, 5, 5]);
  seen.forEach(([, t], i) => near(t, at + .3 + i * .3, `soldier ${i + 1}`));
});

test('Stamp (the Trigger character): a unit on it sets the stamps off at once, on its own clock of 5 of 10', async () => {
  // TA-3: the print starts at 25 of 40 (15 s); the Trigger tile is (6,4).
  const quiet = await field('ta-3');
  assert.equal(quiet.ink.tileName(6, 4), 'Stamp');
  toStamp(quiet.b); near(quiet.b.time, 15, 'nobody on the tile');
  const { b, ink } = await field('ta-3');
  const e = enemy(b, ARCHER, [6, 4]); e.profile.cannotDie = true;
  const keep = b.on('damaged', c => { if (c.target === e) e.hp = e.s.maxHp; });
  assert.equal(ink.triggered(), true);
  toStamp(b); near(b.time, 5, 'the Trigger is ready at 5 s');
  // Its clock starts again: 10 s later the unit, still there, sets the next one off; the print's own 40 s never run out.
  toStamp(b, 2); near(b.time, 15, 'second'); toStamp(b, 3); near(b.time, 25, 'third');
  // With nobody on it the Trigger stays full and the print's clock runs: 40 s after the last stamp.
  b.off(keep); b._remove(e, 'withdraw', null, true);
  toStamp(b, 4); near(b.time, 65, 'the print\'s own clock');
  // It was waiting, full: an operator stepping on sets it off at once. A device does not.
  const op = deploy(b, 'char_123_fang', [6, 4]); wait(b, .1);
  assert.equal(ink.prints, 5);
  assert.deepEqual(b.errors, []);
});

test('挟潮 stops on the first empty character tile and writes the Soldier character there, once', async () => {
  const { b, ink } = await field('ta-3');
  // (2,2) is empty. The check runs each second; the cast is the 1.167 s clip and writes at its event (0.667 s).
  const w = enemy(b, WRITER, [2, 2]);
  assert.equal(ink.character(2, 2), 'Empty');
  until(b, () => ink.character(2, 2) === 'Camp', 5);
  near(b.time, 1 + .6667, 'check at 1 s, written at the event', .08);
  assert.equal(ink.tileName(2, 2), 'Soldier');
  // Written: it never writes again, wherever it stands.
  wait(b, 1.5); w.x = 3; w.y = 2; wait(b, 4);
  assert.equal(ink.character(2, 3), 'Empty');
  // One standing on a tile that already has a character writes nothing and keeps its chance.
  const other = enemy(b, WRITER, [6, 6]); wait(b, 4);
  assert.equal(ink.character(6, 6), 'Fortune');
  other.x = 4; other.y = 2; until(b, () => ink.character(2, 4) === 'Camp', b.time + 4);
  assert.equal(ink.character(2, 4), 'Camp');
  // The new Soldier tiles are printed like any other.
  const seen = []; b.on('enemySpawn', ({ enemy: x }) => { if (/^stage-ink:/.test(x.tag ?? '') && x.defId === GIVER) seen.push(Math.round(x.x)); });
  b._remove(w, 'withdraw', null, true); b._remove(other, 'withdraw', null, true);
  const n = ink.prints; toStamp(b, n + 1); wait(b, 2);
  assert.deepEqual(seen, [2, 2, 4, 4]);
  assert.deepEqual(b.errors, []);
});

test('操戈 gives a layer of its ATK, DEF and RES to another enemy near it and dies; three layers at most, never to a 操戈', async () => {
  const { b, stage } = await field('ta-2');
  const bb = stage.enemies[GIVER].talents.bb, g = stage.enemies[GIVER].stats;
  const other = enemy(b, GIVER, [5, 6]), near1 = enemy(b, GIVER, [5, 6]);
  wait(b, 1); assert.ok(other.alive && near1.alive, 'two 操戈 give each other nothing');
  b._remove(other, 'withdraw', null, true); b._remove(near1, 'withdraw', null, true);
  const taker = enemy(b, ARCHER, [5, 3]), base = { atk: taker.s.atk, def: taker.s.def, res: taker.s.res };
  const far = enemy(b, GIVER, [5, 3 + Math.ceil(bb['1.range_radius']) + 2]);
  wait(b, 1); assert.ok(far.alive, 'out of its radius');
  b._remove(far, 'withdraw', null, true);
  for (let i = 1; i <= 4; i++) {
    const giver = enemy(b, GIVER, [5, 3]); wait(b, .2);
    const layers = Math.min(i, bb['1.max_stack_cnt']);
    assert.equal(giver.alive, i > bb['1.max_stack_cnt'], `giver ${i}`);
    near(taker.s.atk, base.atk + layers * g.atk * bb['1.atk_scale'], `ATK after ${i}`, .01);
    near(taker.s.def, base.def + layers * g.def * bb['1.def_scale'], `DEF after ${i}`, .01);
    near(taker.s.res, base.res + layers * g.res * bb['1.magic_resistance_scale'], `RES after ${i}`, .01);
    if (giver.alive) b._remove(giver, 'withdraw', null, true);
  }
  assert.equal(bb['1.max_stack_cnt'], 3);
  assert.deepEqual(b.errors, []);
});

test('挽弓 hits three times an attack and picks the unit on a character tile first', async () => {
  const { b } = await field('ta-2');
  // Both in its 1.9 range: one on the Empty tile (1,4), one on plain road (1,6); the archer between them on (1,5).
  const onTile = deploy(b, 'char_123_fang', [1, 4]), plain = deploy(b, 'char_208_melan', [1, 6]);
  const hits = [];
  b.on('damaged', c => { if (c.dmg?.tags?.includes('inkArcher')) hits.push({ t: b.time, target: c.target }); });
  const archer = enemy(b, ARCHER, [1, 5], true);
  until(b, () => hits.length >= 6, 20);
  assert.ok(hits.length >= 6, `hits ${hits.length}`);
  assert.ok(hits.every(h => h.target === onTile), 'the unit on the character tile');
  // Three to an attack, at the clip's three events.
  const first = hits.slice(0, 3), second = hits.slice(3, 6);
  near(first[1].t - first[0].t, .7667 - .7333, 'second shot', .04); near(first[2].t - first[0].t, .8 - .7333, 'third shot', .04);
  assert.ok(second[0].t - first[0].t > 1, 'the next attack is an attack interval later');
  assert.ok(archer.alive && plain.alive);
  // With nobody on a character tile it attacks the other.
  b._remove(onTile, 'withdraw', null, true); hits.length = 0;
  until(b, () => hits.length >= 3, 40);
  assert.ok(hits.length >= 3 && hits.every(h => h.target === plain));
});

test('the Ridge is reviewed from its pinned prefab and table', async () => {
  assert.deepEqual(ridgeChecks(), { body: true, tile: true, marks: true, guest: true, record: true });
  const ridge = { level: 1, skillLevel: 1 };
  assert.deepEqual(ridgeSource(ridge), ridgeDefinition(ridge));
  assert.throws(() => ridgeSource({ level: 30, skillLevel: 1 }), /Unsupported Ridge source/); assert.throws(() => ridgeDefinition({ level: 30, skillLevel: 1 }), /Unsupported device configuration/);
  assert.deepEqual(ridgeDefinition(ridge), { unitId: `device:${INK_RIDGE}`, name: 'Ridge', hp: 4000, def: 200, res: 0, block: 5, taunt: 0, blockRadiusSquare: .5, immune: ['stun', 'frozen', 'levitate', 'sleep'] });
  const native = await read('../data/arkpedia-device-native-source.json'), tables = await read('../data/arkpedia-device-source.json');
  const n = clone(native); n.prefabs[INK_RIDGE].components.find(c => '_tileOptions' in c.data).data._tileOptions.heightType = 0;
  assert.equal(ridgeChecks(n, tables).tile, false);
  const t = clone(tables); t.devices[INK_RIDGE].phases[0].attributesKeyFrames[0].data.blockCnt = 1;
  assert.equal(ridgeChecks(native, t).record, false);
});

test('Highland: the print puts a Ridge on the tile; its tile then is no character tile until the Ridge is gone', async () => {
  // TA-EX-1 (30 of 40: 10 s): Highland tiles on (1,8), (3,8), (5,8), each alone (no character tile beside it).
  const { b, ink } = await field('ta-ex-1');
  assert.equal(ink.tileName(3, 8), 'Mountain');
  assert.deepEqual([...ink.blocked()], []);
  // The level's Soldier tile is in the same lane: its 操戈 would break this Ridge. Kept out of this test.
  b.on('enemySpawn', ({ enemy: x }) => { if (x.mem.inkSummon === 'Camp' || /^stage-ink:/.test(x.tag ?? '')) b.after(0, () => x.alive && x.defId !== INK_COOK && x.defId !== INK_FRIEND && b._remove(x, 'withdraw', null, true)); });
  toStamp(b); wait(b, .35);
  const ridge = ink.ridges.get('3,8');
  assert.ok(ridge?.alive); assert.equal(ridge.kind, 'device'); assert.equal(ridge.side, 'ally');
  assert.deepEqual([ridge.s.maxHp, ridge.s.def, ridge.s.blockCnt], [4000, 200, 5]);
  assert.ok(ridge.s.flags.targetFree && ridge.s.flags.noHeal);
  assert.deepEqual([...ink.ridges.keys()].sort(), ['1,8', '3,8', '5,8']);
  // Its tile is out: no character, nothing standing "on a character tile" there, and it joins nothing.
  assert.equal(ink.character(3, 8), null); assert.equal(ink.valid('3,8'), false); assert.equal(ink.valid('3,10'), true);
  // A ranged operator goes on top, on high ground and without blocking; a melee operator does not.
  assert.match(String(b._placementError('char_123_fang', 3, 8, { fromSkill: true })), /ranged tile|occupied/i);
  assert.equal(b._placementError('char_124_kroos', 3, 8, { fromSkill: true }), null);
  const kroos = b._deployOperator('char_124_kroos', 3, 8, 'LEFT', { fromSkill: true });
  assert.equal(kroos.mem.regularHostedBy, ridge); assert.equal(kroos.ground, false); assert.ok(kroos.s.flags.noBlock);
  // The operator on the Ridge stands on no character tile: it stops no print and takes no stamp.
  assert.equal(ink.onTile(kroos), false); assert.deepEqual([...ink.blocked()], []);
  const hp = kroos.hp, ridgeHp = ridge.hp;
  toStamp(b, 2); wait(b, .35);
  assert.equal(kroos.hp, hp); assert.equal(ridge.hp, ridgeHp, 'the stamps do not fall on a Ridge');
  assert.equal(ink.ridges.get('3,8'), ridge, 'no second Ridge');
  // When the Ridge goes, the operator on it dies, and the tile is a Highland tile again.
  b.kill(ridge, null); wait(b, .05);
  assert.equal(kroos.alive, false);
  assert.equal(ink.character(3, 8), 'Highland');
  toStamp(b, 3); wait(b, .35);
  assert.ok(ink.ridges.get('3,8').alive && ink.ridges.get('3,8') !== ridge);
  assert.deepEqual(b.errors, []);
});

test('an operator on a Highland tile stops its print like any other; an enemy standing there does not', async () => {
  const { b, ink } = await field('ta-ex-1');
  // TA-EX-1's Highland tiles stand alone: the operator on (3,8) stops that tile's print and no other.
  const fang = deploy(b, 'char_123_fang', [3, 8]);
  assert.equal(ink.onTile(fang), true);
  assert.deepEqual([...ink.blocked()], ['3,8']);
  const e = enemy(b, ARCHER + '_2', [5, 8]); e.profile.cannotDie = true;
  const keep = b.on('damaged', c => { if (c.target === e) e.hp = e.s.maxHp; });
  toStamp(b); wait(b, .35);
  assert.deepEqual([...ink.ridges.keys()].sort(), ['1,8', '5,8']);
  assert.equal(ink.character(3, 8), 'Highland'); assert.equal(ink.character(5, 8), null); assert.ok(e.alive);
  assert.deepEqual(b.errors, []);
  b.off(keep);
});

test('Food: a friendly 炊事 appears; the first operator within 1.0 of it gains 20 SP and it leaves', async () => {
  const { b, stage } = await field('ta-ex-1');
  assert.deepEqual(inkSummons(stage.rules.inkPrint, stage.geometry).sort(), [INK_FRIEND, INK_COOK, stage.rules.inkPrint.campEnemy].sort());
  const bb = stage.enemies[INK_COOK].talents.bb; assert.deepEqual([bb['2.range_radius'], bb['2.sp']], [1, 20]);
  // Food tiles on (1,3), (3,3), (5,3). An operator two tiles right of (3,3): the cook walks towards the objective... away or past.
  toStamp(b); wait(b, .35);
  const cooks = summoned(b).filter(e => e.defId === INK_COOK);
  assert.deepEqual(cooks.map(e => [e.side, Math.round(e.y), Math.round(e.x)]).sort(), [['neutral', 1, 3], ['neutral', 3, 3], ['neutral', 5, 3]]);
  assert.ok(cooks.every(e => e.profile.noAttack && e.profile.neutralExit));
  const cook = cooks.find(e => Math.round(e.y) === 3);
  b.addBuff(cook, { key: 'test:hold', persist: true, flags: { noMove: true } });
  // Out of reach: nothing. Within 1.0: the SP, and the cook is gone.
  const far = deploy(b, 'char_208_melan', [3, 5]); wait(b, .5);
  assert.ok(cook.alive);
  const given = []; b.on('spGain', c => { if (c.reason === 'external') given.push([c.unit, c.amount]); });
  const fang = deploy(b, 'char_123_fang', [3, 4]), before = fang.skill.sp, cost = fang.skill.spCost;
  assert.ok(before + 20 >= cost && before < cost, 'the gift fills this skill');
  b.step();
  // The skill's own SP: filled to its cost (6 + 20 of 25), one charge, nothing beyond.
  assert.deepEqual([fang.skill.sp, fang.skill.charges], [cost, 1]);
  assert.equal(cook.alive, false); assert.notEqual(cook.removeReason, 'leak');
  assert.deepEqual(given, [[fang, 20]], 'only the one near it, once');
  // The Ridges the same print put down close all three lanes: the other cooks wait behind them like anything that walks.
  const life = b.life, rest = cooks.filter(e => e !== cook);
  wait(b, 8);
  assert.ok(rest.every(e => e.alive && e.x < 7.6), 'waiting at the Ridge');
  // With the Ridges gone they walk off the field: no Life Point.
  for (const r of b.stageInk.ridges.values()) b.kill(r, null);
  until(b, () => rest.every(e => !e.alive), 45);
  assert.ok(rest.every(e => e.removeReason === 'leak')); assert.equal(b.life, life);
  assert.deepEqual(b.errors, []);
});

const CARD = c => INK_CARD_OF[c];
const stock = (b, id) => b.mvpStageTokens.get(id) ?? 0;
const rich = b => { b.getPlayer('arkpedia').dp = 99; b.flags.dpRegenMult = 0; };

test('the Writing Knife and the six cards are reviewed from their pinned prefabs, templates and table', async () => {
  assert.deepEqual(knifeChecks(), { body: true, marks: true, skill: true, order: true, record: true });
  assert.deepEqual(Object.keys(INK_CARDS).map(id => [id, Object.values(cardChecks(id)).every(Boolean)]), Object.keys(INK_CARDS).map(id => [id, true]));
  assert.deepEqual(Object.fromEntries(Object.entries(INK_CARD_OF).map(([c, id]) => [id, c])), { ...INK_CARDS });
  const { delay, cooldown } = inkKnifeDefinition(); assert.deepEqual([delay, cooldown], [1, 5]);
  const card = inkCardDefinition('trap_292_zishan'); assert.deepEqual([card.character, card.delay, card.cooldown], ['Highland', .5, 1]);
  const native = await read('../data/arkpedia-device-native-source.json'), tables = await read('../data/arkpedia-device-source.json');
  // The order of the Knife's leaving is part of the review: Ridge, fish, character.
  const n = clone(native); n.templates['trap_tjgsd_skill[core]'].eventToActions.ON_BUFF_FINISH[0]._trapId = 'trap_287_baizi';
  assert.equal(knifeChecks(n, tables).order, false);
  const t = clone(tables); t.devices[INK_KNIFE].phases[0].attributesKeyFrames[0].data.respawnTime = 9;
  assert.equal(knifeChecks(native, t).record, false);
  const c = clone(native); c.templates['trap_zishan[write]'].eventToActions.ON_BUFF_START[0]._tileType = 'Camp';
  assert.equal(cardChecks('trap_292_zishan', c, tables).write, false);
  // The stage carries them: the Knife once, each card at none.
  const { stage } = await field('ta-9');
  assert.deepEqual(stage.tokens.map(x => [x.unitId, x.count, x.cost, x.behavior, x.character ?? null, x.delay, x.cooldown]).sort(), [
    [INK_KNIFE, 1, 20, 'ink-knife', null, 1, 5], ...Object.entries(INK_CARDS).map(([id, ch]) => [id, 0, 0, 'ink-card', ch, .5, 1])].sort());
  // A stage without the Knife carries no card.
  assert.deepEqual((await field('ta-ex-1')).stage.tokens, []);
});

test('the Knife takes a tile\'s character into the hand after 1 s; its card writes it on an empty tile and gives the Knife back', async () => {
  // TA-9 (30 of 40: 10 s): Wealth on (2,3); empty tiles on (1,1), (1,4); Mountain on (3,4); plain road on (1,2).
  const { b, ink } = await field('ta-9'); rich(b);
  assert.match(b.tokenPlacementError(INK_KNIFE, 1, 2), /character tile/); assert.match(b.tokenPlacementError(INK_KNIFE, 0, 0), /character tile/);
  assert.equal(b.tokenPlacementError(INK_KNIFE, 2, 3), '');
  assert.match(b.tokenPlacementError(CARD('Fortune'), 1, 1), /No tokens remaining/);
  const t0 = b.time, mark = b.deployToken(INK_KNIFE, 2, 3);
  assert.equal(dp(b), 79); assert.equal(stock(b, INK_KNIFE), 0); assert.deepEqual(ink.marks, [mark]);
  assert.equal(b.allyUnits.filter(u => u.alive).length, 0, 'no body on the field');
  until(b, () => ink.character(2, 3) === 'Empty', t0 + 3); near(b.time, t0 + 1, 'the Knife leaves after 1 s');
  assert.equal(ink.held, 'Fortune'); assert.equal(stock(b, CARD('Fortune')), 1); assert.equal(stock(b, INK_KNIFE), 0); assert.deepEqual(ink.marks, []);
  assert.match(ink.status, /holding Wealth/);
  // No second character while one is held.
  assert.match(b.tokenPlacementError(INK_KNIFE, 3, 4), /Place the character you hold first/);
  // The card: an empty character tile only.
  assert.match(b.tokenPlacementError(CARD('Fortune'), 3, 4), /empty character tile/); assert.match(b.tokenPlacementError(CARD('Fortune'), 1, 2), /character tile/);
  const t1 = b.time, d1 = dp(b); b.deployToken(CARD('Fortune'), 1, 1);
  assert.equal(ink.character(1, 1), 'Fortune', 'written as it enters'); assert.equal(dp(b), d1, 'a card costs nothing'); assert.equal(stock(b, CARD('Fortune')), 0);
  assert.equal(stock(b, INK_KNIFE), 0);
  until(b, () => stock(b, INK_KNIFE) === 1, t1 + 2); near(b.time, t1 + .5, 'the card leaves after 0.5 s');
  assert.equal(ink.held, null); assert.doesNotMatch(ink.status, /holding/);
  // The Knife's own 5 s run from its leaving.
  assert.match(b.tokenPlacementError(INK_KNIFE, 3, 4), /recharging/);
  until(b, () => b.tokenPlacementError(INK_KNIFE, 3, 4) === '', t0 + 10); near(b.time, t0 + 1 + 5, 'ready 5 s after it left');
  // The print follows the characters where they are now.
  toStamp(b); wait(b, .35);
  assert.deepEqual(summoned(b).filter(e => e.defId === INK_FRIEND).map(e => [Math.round(e.y), Math.round(e.x)]), [[1, 1]]);
  assert.deepEqual(b.errors, []);
});

test('the Knife on an empty tile takes nothing and comes back; nothing of it is stamped or stops a print', async () => {
  const { b, ink } = await field('ta-9'); rich(b);
  // (4,3) is empty and joined to nothing with a character; (2,3) Wealth is alone.
  while (b.time < 9.5) b.step();
  b.deployToken(INK_KNIFE, 2, 3);
  assert.deepEqual([...ink.blocked()], [], 'the Knife stops no print');
  toStamp(b); near(b.time, 10, 'stamp');
  wait(b, .35);
  assert.equal(summoned(b).filter(e => e.defId === INK_FRIEND).length, 1, 'the tile it stands on is printed');
  wait(b, .3); assert.equal(ink.held, 'Fortune');
  b.deployToken(CARD('Fortune'), 2, 3); wait(b, .6);
  until(b, () => b.tokenPlacementError(INK_KNIFE, 4, 3) === '', 30);
  const before = dp(b); b.deployToken(INK_KNIFE, 4, 3); assert.equal(dp(b), before - 20, 'it still costs its DP');
  wait(b, 1.1);
  assert.equal(ink.held, null); assert.equal(stock(b, INK_KNIFE), 1);
  assert.equal(ink.character(4, 3), 'Empty');
  assert.deepEqual(b.errors, []);
});

test('the Knife breaks the Ridge on its tile and takes the Mountain character in the same use', async () => {
  // TA-9: Mountain on (1,6), (3,4), (3,6), (5,1). After the first print each has its Ridge.
  const { b, ink } = await field('ta-9'); rich(b);
  b.on('enemySpawn', ({ enemy: x }) => { if (/^stage-ink:/.test(x.tag ?? '') && x.defId !== INK_FRIEND) b.after(0, () => x.alive && b._remove(x, 'withdraw', null, true)); });
  toStamp(b); wait(b, .35);
  assert.deepEqual([...ink.ridges.keys()].sort(), ['1,6', '3,4', '3,6', '5,1']);
  // An operator on a Ridge: the Knife does not go where a unit of the players' side stands, nor does a card.
  const kroos = b._deployOperator('char_124_kroos', 3, 6, 'LEFT', { fromSkill: true });
  assert.match(b.tokenPlacementError(INK_KNIFE, 3, 6), /occupied/);
  const fang = deploy(b, 'char_123_fang', [1, 4]);
  assert.match(b.tokenPlacementError(INK_KNIFE, 1, 4), /occupied/);
  // On a Ridge with nobody on it: allowed, though the tile is the Ridge's.
  const ridge = ink.ridges.get('3,4');
  assert.equal(b.tokenPlacementError(INK_KNIFE, 3, 4), '');
  b.deployToken(INK_KNIFE, 3, 4);
  assert.match(b.tokenPlacementError(INK_KNIFE, 5, 1), /No tokens remaining/);
  wait(b, .5); assert.ok(ridge.alive, 'not before its second is over');
  wait(b, .6);
  assert.equal(ridge.alive, false); assert.equal(ink.held, 'Highland'); assert.equal(ink.character(3, 4), 'Empty'); assert.equal(stock(b, CARD('Highland')), 1);
  assert.ok(kroos.alive && fang.alive);
  // The card on another empty tile: the next print puts the Ridge there, and none where it was.
  b.deployToken(CARD('Highland'), 4, 3); wait(b, .6);
  assert.equal(ink.tileName(4, 3), 'Mountain');
  toStamp(b, 2); wait(b, .35);
  assert.ok(ink.ridges.get('4,3')?.alive); assert.equal(ink.ridges.get('3,4').alive, false);
  // An operator may be deployed where the Knife is; the Knife's second runs on.
  until(b, () => b.tokenPlacementError(INK_KNIFE, 5, 4) === '', b.time + 10);
  b.deployToken(INK_KNIFE, 5, 4);
  assert.equal(b._placementError('char_208_melan', 5, 4, { fromSkill: true }), null);
  deploy(b, 'char_208_melan', [5, 4]); wait(b, 1.1);
  assert.equal(stock(b, INK_KNIFE), 1); assert.equal(ink.held, null);
  assert.deepEqual(b.errors, []);
});

test('a special character tile takes the Knife and the cards, and no operator', async () => {
  // No level open so far has one: TA-9 with its empty tiles made special.
  const { b, ink } = await field('ta-9', stage => { for (const l of stage.geometry.tileLegend) if (l.key === 'tile_character' && l.blackboard?.zi_tile_type === 'Empty') l.key = 'tile_characterf'; }); rich(b);
  assert.equal(ink.tiles.get('1,1').special, true); assert.equal(ink.tiles.get('2,3').special, false);
  assert.match(String(b._placementError('char_123_fang', 1, 1, { fromSkill: true })), /unavailable/);
  assert.equal(b._placementError('char_123_fang', 2, 3, { fromSkill: true }), null);
  b.deployToken(INK_KNIFE, 2, 3); wait(b, 1.1);
  assert.equal(b.tokenPlacementError(CARD('Fortune'), 1, 1), '');
  b.deployToken(CARD('Fortune'), 1, 1); wait(b, .6);
  assert.equal(ink.character(1, 1), 'Fortune');
  until(b, () => b.tokenPlacementError(INK_KNIFE, 1, 1) === '', 20);
  assert.equal(b.tokenPlacementError(INK_KNIFE, 1, 1), '');
  // It is stamped and printed like any other.
  toStamp(b); wait(b, .35);
  assert.deepEqual(summoned(b).filter(e => e.defId === INK_FRIEND).map(e => [Math.round(e.y), Math.round(e.x)]), [[1, 1]]);
});

const SCRIBE = 'enemy_10173_tjgbsf_2';
test('扶潮 writes the Friend character on the first empty character tile it stands on, once, and never on a special tile', async () => {
  // TA-EX-3: (2,2) and (2,3) are empty character tiles.
  const { b, ink } = await field('ta-ex-3');
  const w = enemy(b, SCRIBE, [2, 2]);
  until(b, () => ink.character(2, 2) === 'Anchor', 5);
  near(b.time, 1 + .6667, 'check at 1 s, written at the clip\'s event', .08);
  assert.equal(ink.tileName(2, 2), 'Friend');
  wait(b, 1.5); w.x = 3; w.y = 2; wait(b, 4);
  assert.equal(ink.character(2, 3), 'Empty', 'once in its life');
  // The Knife takes it like any other character.
  rich(b); b._remove(w, 'withdraw', null, true);
  b.deployToken(INK_KNIFE, 2, 2); wait(b, 1.1);
  assert.equal(ink.held, 'Anchor'); assert.match(ink.status, /holding Friend/); assert.equal(stock(b, CARD('Anchor')), 1);
  // With the empty tiles special, it writes nothing.
  const other = await field('ta-ex-3', stage => { for (const l of stage.geometry.tileLegend) if (l.key === 'tile_character' && l.blackboard?.zi_tile_type === 'Empty') l.key = 'tile_characterf'; });
  enemy(other.b, SCRIBE, [2, 2]); wait(other.b, 6);
  assert.equal(other.ink.character(2, 2), 'Empty'); assert.equal(other.ink.special(2, 2), true);
  assert.deepEqual(b.errors, []); assert.deepEqual(other.b.errors, []);
});

test('Friend (the Anchor character): the print deploys the nearest operator on a ground tile anew on the tile', async () => {
  // TA-EX-3 (30 of 40: 10 s). (6,3) to (6,5) are one patch of empty tiles; (3,3) and (2,6) are empty tiles of two other
  // patches (3 and 5 tiles away); (1,5) is high ground.
  const { b, ink } = await field('ta-ex-3');
  assert.equal(ink.write(6, 3, 'Anchor'), true);
  const far = deploy(b, 'char_123_fang', [2, 6]), nearOp = deploy(b, 'char_208_melan', [3, 3]), high = b._deployOperator('char_124_kroos', 1, 5, 'DOWN', { fromSkill: true });
  const seq = nearOp.deploySeq, moves = []; b.on('deploy', c => { if (c.move) moves.push(c.unit); });
  toStamp(b); assert.deepEqual([nearOp.tileR, nearOp.tileC], [3, 3], 'not before the delay');
  const hp = nearOp.hp; assert.equal(hp, nearOp.s.maxHp - 1000, 'stamped where it stood');
  wait(b, .35);
  assert.deepEqual([nearOp.tileR, nearOp.tileC, nearOp.x, nearOp.y], [6, 3, 3, 6]); assert.deepEqual(moves, [nearOp]);
  assert.equal(nearOp.hp, hp, 'it keeps its HP'); assert.ok(nearOp.deploySeq > seq, 'a new deployment'); assert.ok(nearOp.alive);
  assert.deepEqual([far.tileR, far.tileC, high.tileR, high.tileC], [2, 6, 1, 5]);
  assert.equal(ink.character(6, 3), 'Anchor', 'the character stays');
  // It now stands on the tile: the next print of that patch is stopped, and nobody else is moved.
  assert.deepEqual([...ink.blocked()].filter(k => k.startsWith('6,')).sort(), ['6,3', '6,4', '6,5']);
  toStamp(b, 2); wait(b, .35);
  assert.deepEqual([far.tileR, far.tileC], [2, 6]); assert.equal(moves.length, 1);
  // Without it, the next nearest on the ground goes: never the one on high ground.
  b._remove(nearOp, 'withdraw', null, true); b._remove(far, 'withdraw', null, true);
  toStamp(b, 3); wait(b, .35);
  assert.deepEqual([high.tileR, high.tileC], [1, 5]); assert.equal(moves.length, 1);
  assert.deepEqual(b.errors, []);
});

const THIEF = 'enemy_10169_tjgtsz';
test('云中墨贼 stops over the first tile with a character, empties it 3.5 s into its 5 s cast, and is slower for good', async () => {
  // TA-6: Wealth on (3,2) and (4,2) (special tiles, which it takes like any other); (5,2) is plain road.
  const { b, ink, stage } = await field('ta-6');
  const bb = stage.enemies[THIEF].skills[0].bb; assert.deepEqual([bb.duration, bb.interval, bb.move_speed], [5, 3.5, -.6]);
  assert.equal(ink.special(3, 2), true); assert.equal(ink.takeable(3, 2), true); assert.equal(ink.takeable(5, 2), false);
  const e = enemy(b, THIEF, [3, 2]), speed = e.s.moveSpeed;
  assert.equal(e.isFlying ?? e.flying ?? e.s.flags.flying, true);
  wait(b, .9); assert.ok(!e.s.flags.noMove, 'the check runs each second');
  wait(b, .2); assert.ok(e.s.flags.noMove && e.s.flags.disarm, 'casting from 1 s');
  until(b, () => ink.character(3, 2) === 'Empty', 10); near(b.time, 1 + 3.5, 'taken at 3.5 s of the cast', .08);
  near(e.s.moveSpeed, speed, 'not slower before the cast ends', 1e-6);
  until(b, () => !e.s.flags.noMove, 10); near(b.time, 1 + 5, 'the cast is 5 s', .08);
  near(e.s.moveSpeed, speed * .4, 'x0.4 for good', 1e-6);
  // Done: over another character it does nothing more.
  e.x = 2; e.y = 4; wait(b, 8);
  assert.equal(ink.character(4, 2), 'Fortune'); near(e.s.moveSpeed, speed * .4, 'still', 1e-6);
  // A cast that finds the character gone takes nothing, leaves it its speed and its chance.
  const other = enemy(b, THIEF, [4, 2]);
  until(b, () => other.s.flags.noMove, b.time + 2); const t0 = b.time;
  wait(b, 1); ink.tiles.get('4,2').character = 'Empty';
  until(b, () => !other.s.flags.noMove, t0 + 6); near(b.time, t0 + 5, 'the cast still runs its 5 s', .08);
  near(other.s.moveSpeed, speed, 'no slow', 1e-6);
  ink.tiles.get('4,2').character = 'Camp';
  until(b, () => ink.character(4, 2) === 'Empty', b.time + 6);
  assert.equal(ink.character(4, 2), 'Empty');
  // Never an empty tile, and nothing outside the character tiles.
  const idle = enemy(b, THIEF, [3, 2]); wait(b, 3); assert.ok(!idle.s.flags.noMove);
  assert.deepEqual(b.errors, []);
});

const FISH = 'enemy_10168_tjgly_2';
/** An enemy that walks from one tile to another. */
const walker = (b, key, from, to) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: from, countInTotal: false, route: { start: from, steps: [{ t: 'move', p: to }, { t: 'wait', s: 1e9 }], end: to } });
  placing = false; e.profile.holdsBattle = false; e.profile.noAttack = true;
  return e;
};
const tileNow = e => [Math.round(e.y), Math.round(e.x)];

test('浪里玄条 dives into the first empty character tile it steps on and swims a tile every 4 s towards its checkpoint', async () => {
  // TA-EX-4, row 5: (5,2) road, (5,3) to (5,6) empty character tiles; (4,6) empty; (3,6) road. Row 0 is the bottom row.
  const { b, ink, stage } = await field('ta-ex-4'); ink.sp = 0;
  const r = stage.enemies[FISH]; assert.deepEqual([r.talents.bb['1.cd_normal'], r.talents.bb['1.cd_print'], r.skills[0].bb['enemy_tjgly_diving.interval'], r.skills[1].bb.stun_duration], [1, 40, 4, 10]);
  const e = walker(b, FISH, [5, 2], [3, 6]);
  until(b, () => ink.tiles.get('5,3').character === 'Pure', 5);
  const t0 = b.time; assert.equal(ink.tileName(5, 3), 'Taken'); assert.ok(e.s.flags.invulnerable && e.s.flags.noMove, 'diving');
  until(b, () => ink.character(5, 3) === 'Carp', t0 + 1); near(b.time, t0 + .2667, 'the dive is its clip', .05);
  const t1 = b.time; assert.deepEqual([e.y, e.x], [5, 3], 'on the tile\'s centre'); assert.equal(ink.tileName(5, 3), 'Fish'); assert.equal(ink.fish.get('5,3'), e);
  // Its character form: nothing hurts it, nothing blocks it, and it stops no print.
  const hp = e.hp; b.dealDamage(null, e, { amount: 9999, type: 'true', sourceless: true }); assert.equal(e.hp, hp);
  assert.ok(e.s.flags.unblockable); assert.deepEqual([...ink.blocked()], []);
  // Neither the thief nor a card nor a writer has anything to do with its tile.
  assert.equal(ink.takeable(5, 3), false); assert.equal(ink.write(5, 3, 'Camp'), false);
  // Right before down at equal distance; the tile it leaves is empty again.
  const seen = [];
  for (const [i, want] of [[5, 4], [5, 5], [5, 6], [4, 6]].entries()) {
    until(b, () => tileNow(e).join() === want.join(), t1 + 30); near(b.time, t1 + 4 * (i + 1), `swim ${i + 1}`, .08);
    seen.push(tileNow(e)); assert.equal(ink.character(...want), 'Carp');
  }
  assert.deepEqual(['5,3', '5,4', '5,5', '5,6'].map(k => ink.tiles.get(k).character), ['Empty', 'Empty', 'Empty', 'Empty']);
  // Onto a tile that is no character tile: it surfaces there.
  until(b, () => tileNow(e).join() === '3,6', t1 + 30); near(b.time, t1 + 20, 'last swim', .08);
  assert.equal(ink.character(4, 6), 'Empty'); assert.equal(ink.fish.size, 0); assert.ok(e.s.flags.invulnerable, 'surfacing');
  until(b, () => !e.s.flags.invulnerable, b.time + 2); near(b.time, t1 + 20 + .5667, 'the surfacing is its clip', .05);
  assert.ok(!e.s.flags.stun, 'no stun when it leaves by itself'); assert.ok(e.alive);
  assert.deepEqual(b.errors, []);
});

test('浪里玄条 printed out of its tile is stunned 10 s and cannot dive for 40 s; an operator on the patch stops that print', async () => {
  const { b, ink } = await field('ta-ex-4'); ink.sp = 0;
  const e = walker(b, FISH, [5, 2], [5, 6]);
  until(b, () => ink.character(5, 3) === 'Carp', 5);
  // With an operator on the patch the stamps print nothing: it stays in its tile.
  const fang = deploy(b, 'char_123_fang', [3, 3]);
  ink.sp = ink.rule.sp - .5; toStamp(b); wait(b, .4);
  assert.equal(ink.fish.size, 1); assert.ok(e.s.flags.invulnerable);
  b._remove(fang, 'withdraw', null, true);
  const n = ink.prints; ink.sp = ink.rule.sp - .5; toStamp(b, n + 1); const at = b.time, hp = e.hp;
  wait(b, .25); assert.equal(ink.fish.size, 1, 'not before the delay');
  wait(b, .1); assert.equal(ink.fish.size, 0); assert.equal(e.hp, hp, 'the stamp does not hurt the character');
  assert.ok(['5,3', '5,4', '5,5', '5,6'].every(k => ink.tiles.get(k).character === 'Empty'));
  until(b, () => e.s.flags.stun, at + 2); near(b.time, at + .3 + .5667, 'stunned once it is out', .08);
  const s0 = b.time; until(b, () => !e.s.flags.stun, s0 + 12); near(b.time, s0 + 10, 'stun', .1);
  // It walks on over empty tiles and does not dive: 40 s from the print.
  const there = tileNow(e); until(b, () => tileNow(e).join() !== there.join(), b.time + 5);
  assert.equal(ink.fish.size, 0); assert.ok(!e.s.flags.invulnerable);
  // As a beast on a character tile it takes the stamp like any enemy.
  e.x = 4; e.y = 5; e.route.pts = null; b.addBuff(e, { key: 'test:hold', persist: true, flags: { noMove: true } });
  const m = ink.prints; ink.sp = ink.rule.sp - .2; toStamp(b, m + 1);
  assert.equal(e.hp, hp - 3000); assert.equal(ink.fish.size, 0);
  b.removeBuff(e, 'test:hold');
  // After the 40 s the next empty tile it steps on takes it again.
  // Still within the 40 s: another empty tile under it does nothing.
  ink.sp = 0; e.x = 5; e.y = 5; wait(b, .5);
  assert.equal(ink.fish.size, 0); assert.equal(ink.character(5, 5), 'Empty');
  // After the 40 s the next empty tile it steps on takes it again.
  until(b, () => b.time >= at + .3 + 40.1, at + 45);
  e.x = 4; e.y = 5; wait(b, .5);
  assert.equal(ink.fish.size, 1); assert.equal(ink.character(5, 4), 'Carp');
  assert.deepEqual(b.errors, []);
});

test('the Knife on a 鱼 tile kills the 浪里玄条 in it, empties the tile and comes back', async () => {
  const { b, ink } = await field('ta-ex-4'); ink.sp = 0; rich(b);
  const e = walker(b, FISH, [5, 2], [5, 6]);
  until(b, () => ink.character(5, 3) === 'Carp', 5);
  assert.match(b.tokenPlacementError(INK_KNIFE, 5, 4), /^$/);
  assert.equal(b.tokenPlacementError(INK_KNIFE, 5, 3), '');
  const total = b.killed ?? 0;
  b.deployToken(INK_KNIFE, 5, 3); wait(b, .9); assert.ok(e.alive);
  wait(b, .2);
  assert.equal(e.alive, false); assert.notEqual(e.removeReason, 'leak'); assert.equal(ink.character(5, 3), 'Empty'); assert.equal(ink.fish.size, 0);
  assert.equal(ink.held, null); assert.equal(stock(b, INK_KNIFE), 1);
  // A fish that swam on in that second is not there to be cut: the Knife finds an empty tile.
  const other = walker(b, FISH, [5, 2], [5, 6]);
  until(b, () => ink.character(5, 3) === 'Carp', b.time + 5);
  until(b, () => ink.character(5, 4) === 'Carp', b.time + 5);
  until(b, () => b.tokenPlacementError(INK_KNIFE, 5, 3) === '', b.time + 6);
  b.deployToken(INK_KNIFE, 5, 3); wait(b, 1.1);
  assert.ok(other.alive); assert.equal(stock(b, INK_KNIFE), 1);
  assert.deepEqual(b.errors, []);
});
