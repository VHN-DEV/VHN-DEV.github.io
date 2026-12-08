// SPDX-License-Identifier: GPL-3.0-or-later
// Self-Driving Carts (Ideal City). Reviewed in shared/arkpedia/stage-carts.js.
// - A launchpoint charges 10 SP at 1 SP/s; its button spends 3 DP and sends one cart the way it faces.
// - A cart is not a unit of the battle: nothing can select, hurt or block it. It is kept here and drawn through the
//   projectile system (`advanceMotion`). It drives straight on, turns on the tile of a One-way Traffic or of a ground
//   unit of the players' side (once for each), stuns and hits ground enemies it touches, and is destroyed by a Surf
//   Coach, by high ground, by the edge of the board, or after its 60 s.
import { cartLaunchpointDefinition, cartRoadDefinition, stageDeviceSpec } from '../../../shared/arkpedia/device-runtime.js';
import { isCartStoppingEnemy } from '../../../shared/arkpedia/enemy-cart-interactions.js';
import { canSpendDp, spendDp } from './arkpedia-dp-budget.js';
import { configureStageSupply } from './arkpedia-stage-supply-account.js';
import { stageDeviceSkillCost } from '../../../shared/arkpedia/stage-card-rules.js';
import { canTargetEnemy } from '../targeting.js';
import { MOVE_SCALE } from '../constants.js';

const CART_DIRECTIONS = Object.freeze({ UP: [1, 0], RIGHT: [0, 1], DOWN: [-1, 0], LEFT: [0, -1] });
const LAUNCH_TEXT = 'Gains 1 SP a second. At 10 SP, spend 3 DP to send a Self-Driving Cart the way it faces. A cart drives straight on, turns where it meets a One-way Traffic or one of your ground units (once for each), and stuns and hits the ground enemies it touches.';
const ROAD_TEXT = 'A Self-Driving Cart that passes over it turns the way it faces and is faster for a moment.';
const live = u => !!u && u.alive && u.deployed !== false && !u.hidden;
const grounded = u => !(u.flying || u.isFlying || u.s?.flags?.flying);
const facing = u => CART_DIRECTIONS[u?.dir] ? u.dir : null;

export class StageCarts {
  constructor(b, devices) {
    this.battle = b; this.entries = new Map(); this.points = []; this.roads = new Set(); this.carts = []; this.launched = 0;
    const points = devices.filter(d => stageDeviceSpec(d)?.cartLaunchpoint), roads = devices.filter(d => stageDeviceSpec(d)?.cartRoad);
    this.enabled = points.length > 0 || roads.length > 0;
    for (const d of points) {
      if (d.hidden) throw Error('A hidden Self-Driving Cart Launchpoint is not built');
      const spec = cartLaunchpointDefinition(d.instance), id = `stage-device:${d.key}:${d.row}:${d.col}`;
      const unit = b.spawnDevice(d.key, d.row, d.col, { name: d.name, hp: 100, blockCnt: 0, dir: spec.direction, obstacle: false });
      if (!unit) throw Error(`Occupied Self-Driving Cart Launchpoint tile: ${d.row},${d.col}`);
      unit.def.profession = 'TRAP'; unit.deploymentSlotCost = 0; unit.mem.stageDeviceId = id; unit.profile.holdsBattle = false;
      b.addBuff(unit, { key: 'stage:cartLaunchpoint', persist: true, flags: { invulnerable: true, untargetable: true, disarm: true, noMove: true, noDisplace: true, noHeal: true } });
      const cost = spec.spCost * stageDeviceSkillCost(b.stageCardRules, d.key);
      const entry = { id, name: d.name, key: d.key, row: d.row, col: d.col, unit, sp: spec.initSp, launched: 0,
        spec: { ...spec, spCost: cost, description: LAUNCH_TEXT, range: this.line(d.row, d.col, spec.direction).map(([r, c]) => [r - d.row, c - d.col]) } };
      Object.defineProperty(entry.spec, 'statusLabel', { enumerable: true, get: () => `${Math.floor(entry.sp)} / ${cost} SP · ${spec.dpCost} DP a cart` });
      Object.defineProperty(entry.spec, 'actionLabel', { enumerable: true, get: () => 'Send a cart' });
      this.points.push(entry); this.entries.set(id, entry);
    }
    for (const d of roads) {
      if (d.hidden) throw Error('A hidden One-way Traffic is not built');
      const spec = cartRoadDefinition(d.instance), id = `stage-device:${d.key}:${d.row}:${d.col}`;
      const unit = b.spawnDevice(d.key, d.row, d.col, { name: d.name, hp: 100, blockCnt: 0, dir: spec.direction, obstacle: false });
      if (!unit) throw Error(`Occupied One-way Traffic tile: ${d.row},${d.col}`);
      unit.def.profession = 'TRAP'; unit.deploymentSlotCost = 0; unit.mem.stageDeviceId = id; unit.profile.holdsBattle = false;
      b.addBuff(unit, { key: 'stage:cartRoad', persist: true, flags: { invulnerable: true, untargetable: true, disarm: true, noMove: true, noDisplace: true, noHeal: true } });
      this.addRoad(unit, spec.direction);
      this.entries.set(id, { id, name: d.name, key: d.key, row: d.row, col: d.col, unit, spec: { ...spec, passive: true, description: ROAD_TEXT, range: [[0, 0]], statusLabel: `Faces ${spec.direction.toLowerCase()}` } });
    }
    if (this.enabled) b.on('tick', ({ dt }) => this.tick(dt));
  }
  /** A One-way Traffic: one a level placed, or one deployed from its card (StandardBattle.deployToken). */
  addRoad(unit, direction) {
    if (!CART_DIRECTIONS[direction]) throw Error('A One-way Traffic needs a facing');
    unit.mem.cartRoad = direction; unit.tags?.add?.('turngear');
    this.roads.add(unit);
    if (!this.enabled) { this.enabled = true; this.battle.on('tick', ({ dt }) => this.tick(dt)); }
  }
  /** The card's behaviour on deployment (STAGE_TOKEN_UNITS.trap_081_turngear). */
  install(unit, direction, token) {
    // Its card's account: selectable, and withdrawable from its panel.
    configureStageSupply(unit, { ...token, unitId: token.unitId ?? 'trap_081_turngear', name: token.name ?? 'One-way Traffic', description: ROAD_TEXT, range: [[0, 0]] });
    this.battle.addBuff(unit, { key: 'stage:cartRoad', persist: true, flags: { invulnerable: true, untargetable: true, disarm: true, noMove: true, noDisplace: true, noHeal: true } });
    this.addRoad(unit, direction);
  }
  /** The tiles a cart from (row, col) crosses going `direction` with nothing to turn it: up to the high ground or the edge. */
  line(row, col, direction) {
    const g = this.battle.grid, [dr, dc] = CART_DIRECTIONS[direction], out = [];
    for (let k = 1; k < 64; k++) { const r = row + dr * k, c = col + dc * k; if (this.ends(r, c)) break; out.push([r, c]); }
    return [[row, col], ...out].filter(([r, c]) => g.inRect(r, c));
  }
  /** High ground, or off the board. */
  ends(row, col) { const g = this.battle.grid; return !g.inRect(row, col) || g.tile(row, col)?.height === 'HIGH'; }
  error(id) {
    const d = this.entries.get(id), b = this.battle;
    if (!d || d.spec.kind !== 'cart-launchpoint' || !d.unit.alive) return 'This device is no longer available.';
    if (b.finished) return 'The battle has ended.';
    if (d.sp + 1e-9 < d.spec.spCost) return 'The device is charging.';
    if (!canSpendDp(b, 'arkpedia', d.spec.dpCost)) return 'Not enough DP.';
    return null;
  }
  activate(id) {
    const error = this.error(id); if (error) throw Error(error);
    const d = this.entries.get(id), b = this.battle;
    spendDp(b, 'arkpedia', d.spec.dpCost);
    d.sp = 0; d.launched += 1;
    b.fx?.('pulse', { x: d.col, y: d.row, id: d.unit.id, kind: 'cartLaunch' });
    return this.launch(d);
  }
  /** TrapGarageSummonEnemy: one cart on the launchpoint's tile, facing its way. */
  launch(d) {
    const b = this.battle, spec = d.spec.cart;
    const cart = { id: ++this.launched, source: d.unit, x: d.col, y: d.row, dir: d.spec.direction, age: 0, alive: true, spec,
      used: new Set(), hit: new Map(), boost: 0, pending: null, hits: 0, turns: 0, ended: null };
    this.carts.push(cart);
    cart.projectile = b.addProjectile({ from: { x: cart.x, y: cart.y }, to: { x: cart.x, y: cart.y }, source: d.unit, speed: 1, maxAge: spec.life + 5, visual: 'drone',
      data: { stageCart: cart.id, arkpediaTrackedVisual: true },
      advanceMotion: () => ({ x: cart.x, y: cart.y, reached: !cart.alive }) });
    return cart;
  }
  end(cart, reason) {
    if (!cart.alive) return;
    cart.alive = false; cart.ended = reason;
    if (cart.projectile) cart.projectile.removed = true;
    this.battle.fx?.('pulse', { x: cart.x, y: cart.y, kind: 'cartEnd' });
  }
  /** What can turn a cart here: One-way Traffics, and ground units of the players' side that are no devices. */
  turners(cart) {
    const b = this.battle, near = u => Math.hypot(u.x - cart.x, u.y - cart.y) <= cart.spec.turn.radius + 1e-9;
    const roads = [...this.roads].filter(u => live(u) && near(u)).map(u => ({ unit: u, road: true, dir: u.mem.cartRoad }));
    const units = b.allyUnits.filter(u => live(u) && u.kind !== 'device' && grounded(u) && facing(u) && near(u)).map(u => ({ unit: u, road: false, dir: facing(u) }));
    return [...roads, ...units];
  }
  step(cart, dt) {
    const b = this.battle, spec = cart.spec;
    cart.age += dt;
    if (cart.age + 1e-9 >= spec.life) return this.end(cart, 'time');
    cart.boost = Math.max(0, cart.boost - dt);
    for (const [e, left] of cart.hit) { if (left - dt <= 1e-9) cart.hit.delete(e); else cart.hit.set(e, left - dt); }
    // Move, stopping on the centre of the tile where a turn is due.
    let left = spec.moveSpeed * (b.flags.moveScale ?? MOVE_SCALE) * (cart.boost > 0 ? spec.road.speed : 1) * dt;
    while (left > 1e-9 && cart.alive) {
      const [dr, dc] = CART_DIRECTIONS[cart.dir];
      let go = left;
      if (cart.pending) {
        const ahead = (cart.pending.col - cart.x) * dc + (cart.pending.row - cart.y) * dr;
        if (ahead <= left + 1e-9) {
          cart.x = cart.pending.col; cart.y = cart.pending.row; left -= Math.max(0, ahead);
          if (cart.pending.dir !== cart.dir) { cart.dir = cart.pending.dir; cart.turns += 1; }
          cart.pending = null;
          continue;
        }
      }
      cart.x += dc * go; cart.y += dr * go; left -= go;
    }
    // EnemyDurcarCheckOverlapWithHighland: its body on high ground, or over the edge.
    const [dr, dc] = CART_DIRECTIONS[cart.dir];
    if (this.ends(Math.round(cart.y + dr * spec.body), Math.round(cart.x + dc * spec.body))) return this.end(cart, 'ground');
    // HitTurngear, HitAlly: each one once for this cart; the nearest decides the turn.
    for (const t of this.turners(cart).sort((m, n) => Math.hypot(m.unit.x - cart.x, m.unit.y - cart.y) - Math.hypot(n.unit.x - cart.x, n.unit.y - cart.y))) {
      const key = `${t.unit.id}:${t.unit.deploySeq ?? 0}`;
      if (cart.used.has(key)) continue;
      cart.used.add(key);
      if (t.road) cart.boost = spec.road.seconds;
      if (!cart.pending) cart.pending = { row: Math.round(t.unit.y), col: Math.round(t.unit.x), dir: t.dir };
    }
    // HitEnemy: selectable ground enemies it touches; a Surf Coach ends it instead.
    for (const e of [...b.enemies]) {
      if (!cart.alive) break;
      if (!live(e) || e.kind === 'device' || !grounded(e) || Math.hypot(e.x - cart.x, e.y - cart.y) > spec.hit.radius + 1e-9) continue;
      if (!canTargetEnemy(cart.source, e, { canHitFly: false })) continue;
      if (isCartStoppingEnemy(e)) { this.end(cart, 'stopped'); break; }
      if (cart.hit.has(e)) continue;
      cart.hit.set(e, spec.hit.cooldown); cart.hits += 1;
      b.applyStatus(e, 'stun', { duration: spec.hit.stun, source: cart.source });
      if (e.alive) b.dealDamage(cart.source, e, { amount: spec.atk * spec.hit.scale, type: 'phys', canDodge: false, applyWay: 'melee', tags: ['stage:cart'] });
    }
  }
  tick(dt) {
    const b = this.battle;
    if (b.finished) return;
    for (const d of this.points) if (d.unit.alive) d.sp = Math.min(d.spec.spCost, d.sp + d.spec.spPerSecond * dt);
    for (const u of [...this.roads]) if (!live(u)) this.roads.delete(u);
    for (const cart of this.carts) if (cart.alive) this.step(cart, dt);
    this.carts = this.carts.filter(c => c.alive);
  }
}
