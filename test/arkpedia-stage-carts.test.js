// SPDX-License-Identifier: GPL-3.0-or-later
// Ideal City's Self-Driving Carts (shared/arkpedia/stage-carts.js; runtime server/sim/content/arkpedia-stage-carts.js):
// the launchpoint, the One-way Traffic as a placed device and as a card, and the cart.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import mvp from '../data/arkpedia-mvp.json' with { type: 'json' };
import { CART, CART_LAUNCHPOINT, CART_ROAD, cartChecks, cartsNativeReviewed, cartDefinition, cartLaunchpointDefinition, cartRoadDefinition } from '../shared/arkpedia/stage-carts.js';
import { STAGE_DEVICES, STAGE_TOKEN_UNITS } from '../shared/arkpedia/stage-devices.js';
import { CART_STOPPER_PREFABS } from '../shared/arkpedia/enemy-cart-interactions.js';
import { createStageLibraryLoader } from '../shared/arkpedia/stage-library.js';
import { defaultBuild } from '../shared/arkpedia/loadout.js';
import { StandardBattle } from '../server/sim/arkpedia.js';

const read = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
const manifest = await read('../data/arkpedia-library.json'), native = await read('../data/arkpedia-device-native-source.json'), tables = await read('../data/arkpedia-device-source.json');
const enemyNative = await read('../data/arkpedia-enemy-native-abilities.json'), records = await read('../data/arkpedia-enemy-records.json');
const loader = createStageLibraryLoader(async url => new Response(await readFile(new URL(`..${url}`, import.meta.url))));
const clone = v => JSON.parse(JSON.stringify(v));
const OPS = ['char_123_fang', 'char_208_melan', 'char_122_beagle'];
const until = (b, pred, limit) => { while (!b.finished && b.time < limit && !pred()) b.step(); return pred(); };
const wait = (b, s) => { const t = b.time + s; until(b, () => b.time >= t, t + 1); };
const near = (a, b, text, eps = .1) => assert.ok(Math.abs(a - b) < eps, `${text ?? ''} ${a} vs ${b}`);
const entryOf = id => manifest.stages.find(s => s.id === id);
let placing = false;
/** A cart stage with everything its waves send removed as it appears. IC-3: one launchpoint on (2, 1) facing right. */
const field = async (id = 'ic-3') => {
  const stage = await loader.load(entryOf(id));
  const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
  b.life = 999; b.autoFinish = false; b.setViewport?.('fullscreen-workspace');
  b.on('enemySpawn', ({ enemy }) => { if (!placing) { enemy.profile.holdsBattle = false; b.after(0, () => enemy.alive && b._remove(enemy, 'withdraw', null, true)); } });
  b.step();
  return { b, carts: b.stageCarts, p: b.stageCarts.points[0] };
};
const dp = b => b.getPlayer('arkpedia').dp;
/** Tiles a second: its Movement Speed 2 at the stages' scale (0.65). */
const SPEED = 2 * .65;
/** A cart at once: the launchpoint filled and the DP there. */
const send = (b, p) => { p.sp = p.spec.spCost; b.addDp('arkpedia', 10); return b.stageCarts.activate(p.id); };
const deploy = (b, key, [row, col], dir) => {
  const u = b._deployOperator(key, row, col, dir, { fromSkill: true });
  u.profile.noAttack = true;
  return u;
};
const enemy = (b, key, [row, col]) => {
  placing = true;
  const e = b.spawnEnemy(key, { pos: [row, col], countInTotal: false, route: { start: [row, col], steps: [{ t: 'wait', s: 1e9 }], end: [row, col] } });
  placing = false; e.profile.holdsBattle = false; e.profile.noAttack = true;
  return e;
};
/** Where a cart turned, as [row, col, new direction]. */
const drive = (b, cart, limit = 80) => {
  const turns = []; let dir = cart.dir;
  while (cart.alive && b.time < limit) { b.step(); if (cart.dir !== dir) { dir = cart.dir; turns.push([Math.round(cart.y), Math.round(cart.x), dir]); } }
  return turns;
};

test('the launchpoint, the One-way Traffic and the cart are reviewed from their pinned sources', () => {
  assert.deepEqual(cartChecks(), { launchpoint: true, skill: true, road: true, cart: true, body: true, turns: true, hits: true });
  assert.equal(cartsNativeReviewed(), true);
  assert.deepEqual(cartDefinition(), { atk: 500, moveSpeed: 2, life: 60, body: .1, hit: { radius: .4, stun: 1, scale: 1, cooldown: 2 }, turn: { radius: .2 }, road: { speed: 1.5, seconds: .5 } });
  assert.deepEqual(cartLaunchpointDefinition({ level: 1, skillLevel: 1, direction: 'LEFT' }), { kind: 'cart-launchpoint', direction: 'LEFT', spCost: 10, initSp: 0, spPerSecond: 1, dpCost: 3, cart: cartDefinition() });
  assert.deepEqual(cartRoadDefinition({ level: 1, skillLevel: 1, direction: 'UP' }), { kind: 'cart-road', direction: 'UP' });
  // The second skill (a switch that keeps launching) is in no level and not built.
  assert.throws(() => cartLaunchpointDefinition({ level: 1, skillLevel: 2, direction: 'LEFT' }), /Unsupported Self-Driving Cart Launchpoint/);
  assert.throws(() => cartLaunchpointDefinition({ level: 1, skillLevel: 1, direction: 'NORTH' }), /Unsupported Self-Driving Cart Launchpoint/);
  assert.throws(() => cartRoadDefinition({ level: 1, skillLevel: 1 }), /Unsupported One-way Traffic/);
  // A cart with any equipment on, or a changed source, is not this review's.
  const r = clone(records); r.enemies[CART].levels[0].talents.bb['HitEnemy.enemy_durcar_knockback.enable'] = 1;
  assert.equal(cartChecks(native, tables, enemyNative, r).cart, false);
  const t = clone(tables); t.skills.sktok_garage_1.levels[0].blackboard[0].value = 5;
  assert.equal(cartChecks(native, t).skill, false);
  const n = clone(enemyNative); n.templates.enemy_durcar_stun.eventToActions.ON_BUFF_START[0]._filterIds = ['enemy_1262_durplc'];
  assert.equal(cartChecks(native, tables, n).hits, false);
  assert.deepEqual([STAGE_DEVICES['Self-Driving Cart Launchpoint'].keys, STAGE_DEVICES['Self-Driving Cart One-Way Road'].keys], [[CART_LAUNCHPOINT], [CART_ROAD]]);
  assert.deepEqual(STAGE_TOKEN_UNITS[CART_ROAD], { behavior: 'cart-road', obstacle: false, groundBuildOnly: true });
});

test('twenty-seven stages open with them; the scripted lesson stays closed', () => {
  const open = ['ic-3', 'ic-4', 'ic-5', 'ic-6', 'ic-7', 'ic-8', 'ic-ex-1', 'ic-ex-1_challenge_mode', 'ic-ex-2', 'ic-ex-2_challenge_mode', 'ic-ex-3', 'ic-ex-3_challenge_mode',
    'ic-ex-4', 'ic-ex-4_challenge_mode', 'ic-ex-5', 'ic-ex-5_challenge_mode', 'ic-ex-6', 'ic-ex-6_challenge_mode', 'ic-ex-7', 'ic-mo-1', 'ic-p-1', 'ic-p-2', 'ic-s-1', 'ic-s-2',
    'ic-s-2_challenge_mode', 'ic-s-3', 'ic-s-3_challenge_mode'];
  for (const id of open) assert.equal(entryOf(id).availability, 'available', id);
  const lesson = entryOf('ic-tr-1'); assert.equal(lesson.availability, 'blocked');
  assert.ok(lesson.missing.some(i => /Scripted Self-Driving Cart lesson/.test(manifest.capabilities[i].message ?? '')));
});

test('a launchpoint charges for 10 s and sends a cart for 3 DP', async () => {
  const { b, carts, p } = await field();
  assert.equal(p.unit.side, 'ally'); assert.ok(p.unit.s.flags.untargetable && p.unit.s.flags.invulnerable);
  assert.equal(b.grid.groundPassable(2, 1), true, 'everything still walks over its tile');
  assert.deepEqual(p.spec.range, [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8]], 'the line its carts take');
  assert.equal(carts.error(p.id), 'The device is charging.'); assert.throws(() => carts.activate(p.id), /charging/);
  until(b, () => carts.error(p.id) !== 'The device is charging.', 12);
  near(b.time, 10, 'ten seconds', .1);
  // Not without the DP.
  b.addDp('arkpedia', -dp(b) + 2); assert.equal(carts.error(p.id), 'Not enough DP.');
  b.addDp('arkpedia', 8); const before = dp(b);
  assert.equal(carts.error(p.id), null);
  const cart = carts.activate(p.id);
  near(before - dp(b), 3, 'three DP', 1e-6); assert.equal(p.sp, 0); assert.equal(p.launched, 1);
  assert.deepEqual([cart.x, cart.y, cart.dir, cart.alive], [1, 2, 'RIGHT', true]);
  assert.equal(carts.error(p.id), 'The device is charging.');
  assert.equal(carts.error('nothing'), 'This device is no longer available.');
  assert.match(p.spec.statusLabel, /^0 \/ 10 SP · 3 DP a cart$/);
  // It is no unit of the battle: nothing can select or hurt it.
  assert.equal(b.enemies.length + b.allyUnits.filter(u => u.kind !== 'device').length, 0);
  assert.deepEqual(b.errors, []);
});

test('a cart drives straight at 1.3 tiles a second and is gone at the edge, on high ground, or after 60 s', async () => {
  let { b, p } = await field();
  let cart = send(b, p); const t0 = b.time;
  wait(b, 3); near(cart.x - 1, 3 * SPEED, 'three seconds', .1); assert.equal(cart.y, 2);
  drive(b, cart);
  // IC-3's line runs to the right edge of the board: nine tiles and a little.
  assert.equal(cart.ended, 'ground'); near(cart.x, 9.4, 'over the edge', .1); near(b.time - t0, 8.4 / SPEED, 'seconds', .15);
  assert.equal(b.stageCarts.carts.length, 0); assert.equal(cart.projectile.removed, true);
  // High ground ends it: IC-4's launchpoint faces a wall one tile on.
  ({ b, p } = await field('ic-4')); cart = send(b, p); drive(b, cart);
  assert.equal(cart.ended, 'ground'); near(Math.hypot(cart.x - p.col, cart.y - p.row), 1.4, 'one tile and a little', .1);
  // And its time: a slow one never gets there.
  ({ b, p } = await field()); p.spec.cart = { ...p.spec.cart, moveSpeed: .01 }; cart = send(b, p); const t1 = b.time; drive(b, cart, 100);
  assert.equal(cart.ended, 'time'); near(b.time - t1, 60, 'sixty seconds', .1);
  assert.deepEqual(b.errors, []);
});

test('IC-6: four One-way Traffics turn a cart round a circuit, each one once, and speed it up', async () => {
  const { b, carts, p } = await field('ic-6');
  assert.equal(carts.roads.size, 4); assert.equal(b.grid.groundPassable(4, 1), true);
  const cart = send(b, p), t0 = b.time;
  // Up to (4, 1), right to (4, 10), down to (1, 10), left to (1, 3), then up until the high ground: each turn on the tile's centre.
  const turns = [], at = []; let dir = cart.dir, boosted = 0;
  while (cart.alive && b.time < 60) { b.step(); if (cart.boost > 0) boosted += 1; if (cart.dir !== dir) { dir = cart.dir; turns.push([Math.round(cart.y), Math.round(cart.x), dir]); at.push([cart.y, cart.x]); } }
  assert.deepEqual(turns, [[4, 1, 'RIGHT'], [4, 10, 'DOWN'], [1, 10, 'LEFT'], [1, 3, 'UP']]);
  for (const [y, x] of at) assert.ok(Math.abs(y - Math.round(y)) < .08 && Math.abs(x - Math.round(x)) < .08, `turned near a tile centre: ${y},${x}`);
  assert.equal(cart.turns, 4); assert.equal(cart.ended, 'ground'); assert.equal(Math.round(cart.x), 3);
  // 3 + 9 + 3 + 7 + 3.4 tiles; each device gives 50% more speed for half a second (a quarter of a second saved each).
  near(b.time - t0, 25.4 / SPEED - 4 * .25, 'the whole drive', .3);
  assert.ok(boosted >= 4 * 14 && boosted <= 4 * 17, `${boosted} steps of speed`);
  // A second cart is turned again: "once" is for each cart.
  const next = send(b, p); assert.deepEqual(drive(b, next, 120).length, 4);
  assert.deepEqual(b.errors, []);
});

test('a ground unit of yours turns a cart to its own facing, once; a device does not', async () => {
  const { b, carts, p } = await field();
  // Fang on the line faces up: the cart turns up there. Row 3 above (2, 2) is low ground, row 5 is where it ends.
  const fang = deploy(b, OPS[0], [2, 2], 'UP');
  let cart = send(b, p); let turns = drive(b, cart);
  assert.deepEqual(turns, [[2, 2, 'UP']]); assert.equal(Math.round(cart.x), 2); assert.equal(cart.ended, 'ground');
  // One already going her way is not turned.
  b.retreat(fang, { permanent: true });
  const melan = deploy(b, OPS[1], [2, 3], 'RIGHT');
  cart = send(b, p); turns = drive(b, cart);
  assert.deepEqual(turns, []); assert.ok(cart.used.size === 1, 'she is used up for it all the same');
  // The launchpoint itself and another device on the line turn nothing.
  b.retreat(melan, { permanent: true });
  const crate = b.spawnDevice('device:test', 2, 4, { hp: 100, blockCnt: 0, dir: 'UP', obstacle: false });
  cart = send(b, p); turns = drive(b, cart);
  assert.deepEqual(turns, []); assert.equal(cart.used.size, 0); assert.ok(crate.alive);
  assert.deepEqual(b.errors, []);
});

test('the One-way Traffic card: placed with a facing, it turns carts; withdrawn, it does not', async () => {
  const { b, carts, p } = await field();
  assert.equal(b.mvpStageTokens.get(CART_ROAD), 3);
  assert.throws(() => b.deployToken(CART_ROAD, 0, 0, 'UP'));
  b.addDp('arkpedia', 20); const before = dp(b), slots = b.deployedSlots();
  const road = b.deployToken(CART_ROAD, 2, 3, 'UP');
  near(before - dp(b), 5, 'five DP', 1e-6); assert.equal(b.mvpStageTokens.get(CART_ROAD), 2);
  assert.equal(b.deployedSlots(), slots, 'it takes no deployment slot'); assert.equal(b.grid.groundPassable(2, 3), true, 'enemies walk over it');
  assert.equal(road.mem.cartRoad, 'UP'); assert.ok(carts.roads.has(road)); assert.ok(road.s.flags.untargetable);
  let cart = send(b, p); let turns = drive(b, cart);
  assert.deepEqual(turns, [[2, 3, 'UP']]); assert.equal(cart.ended, 'ground');
  b.retreatStageToken(road.mem.stageSupplyId);
  assert.ok(!road.alive);
  cart = send(b, p); turns = drive(b, cart);
  assert.deepEqual(turns, []); assert.equal(carts.roads.size, 0);
  assert.deepEqual(b.errors, []);
});

test('a cart stuns and hits the ground enemies it touches, once every 2 s each; a Surf Coach stops it', async () => {
  const { b, carts, p } = await field('ic-6');
  const coach = CART_STOPPER_PREFABS[0], plain = Object.keys(b.stage.enemies ?? {}).find(k => !CART_STOPPER_PREFABS.includes(k)) ?? 'enemy_1258_durman';
  // The launchpoint is on (1, 1) facing up.
  const e = enemy(b, plain, [3, 1]); e.base.maxHp = 1e6; e.base.def = 100; e.markDirty(); void e.s; e.hp = e.s.maxHp;
  const hits = []; b.on('damaged', c => { if (c.target === e) hits.push({ time: b.time, amount: c.amount, type: c.type }); });
  let cart = send(b, p); const t0 = b.time;
  until(b, () => hits.length === 1, t0 + 5);
  near(b.time - t0, 1.6 / SPEED, 'when it is 0.4 away', .1);
  assert.equal(hits[0].type, 'phys'); near(hits[0].amount, 500 - 100, '100% of its ATK against DEF', 1);
  assert.ok(e.s.flags.stun, 'stunned'); wait(b, 1.1); assert.ok(!e.s.flags.stun, 'for one second');
  drive(b, cart, 60);
  assert.equal(hits.length, 1, 'one hit as it passes'); assert.equal(cart.hits, 1);
  // Standing still on it for 2 s and more would hit again: a cart that stays in reach.
  p.spec.cart = { ...p.spec.cart, moveSpeed: .05 }; cart = send(b, p); cart.y = 2.8;
  wait(b, 4.5); assert.equal(hits.length, 1 + 3, 'at 0, 2 and 4 s');
  carts.end(cart, 'test');
  // A Surf Coach is neither stunned nor hurt: the cart is destroyed on it.
  b._remove(e, 'withdraw', null, true);
  p.spec.cart = cartLaunchpointDefinition({ level: 1, skillLevel: 1, direction: 'UP' }).cart;
  const c = enemy(b, coach, [3, 1]), hp = c.hp;
  cart = send(b, p); drive(b, cart, 100);
  assert.equal(cart.ended, 'stopped'); near(cart.y, 2.6, 'as it touches', .1); assert.equal(c.hp, hp); assert.ok(!c.s.flags.stun);
  assert.deepEqual(b.errors, []);
});

test('the two puzzle stages allow no operator and still play: carts are all there is', async () => {
  for (const id of ['ic-p-1', 'ic-p-2']) {
    const stage = await loader.load(entryOf(id));
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
    assert.equal(b.unitLimit, 0, id); assert.ok(b.stageCarts.points.length >= 4, id);
    b.life = 999;
    let sent = 0;
    while (!b.finished && b.time < 600) { b.step(); for (const p of b.stageCarts.points) if (!b.stageCarts.error(p.id)) { b.stageCarts.activate(p.id); sent += 1; } }
    assert.ok(b.finished, `${id} ends`); assert.ok(sent > 5, `${id}: ${sent} carts`); assert.deepEqual(b.errors, [], id);
  }
});

test('the opened stages run to the end with no error', async () => {
  for (const id of ['ic-3', 'ic-6', 'ic-8', 'ic-ex-2', 'ic-ex-4', 'ic-s-2_challenge_mode']) {
    const stage = await loader.load(entryOf(id));
    const b = new StandardBattle({ ...mvp, stage, enemies: { ...mvp.enemies, ...stage.enemies } }, { operators: OPS.map(k => defaultBuild(mvp.operators[k])) }, { seed: 1 });
    b.life = 9999;
    while (!b.finished && b.time < 1500) { b.step(); for (const p of b.stageCarts.points) if (!b.stageCarts.error(p.id)) b.stageCarts.activate(p.id); }
    assert.ok(b.finished, `${id} ends`); assert.deepEqual(b.errors, [], id);
    assert.ok(b.stageCarts.points.some(p => p.launched > 0), `${id}: carts were sent`);
  }
});
