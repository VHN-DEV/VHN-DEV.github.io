// SPDX-License-Identifier: GPL-3.0-or-later
// Rampaging Abnormal Manglerbeast (kind rampagingBeast). Every number arrives in `p` from the reviewed contract
// (shared/arkpedia/enemy-mirbst-features.js). It runs its own attacks; the engine's ordinary enemy attack is off.
//
// Whole life:
// - After it deals damage, that unit takes `mark.scale` x damage from it for `mark.duration` s; the mark is not
//   renewed while it lasts.
// - It records the damage each operator deals to it (for Rockfall).
//
// Form 1 (rage from the start): attack speed +`rage.aspd`, move speed x`rage.move`, Physical and Arts damage taken
// reduced by `rage.reduction`.
// - Attack: two hits of its ATK. Blocked, on its blocker. Not blocked, on one ground unit within `reach`: a player
//   unit, a Miner Guerrilla, or an enemy unit that is not one of its own kind (`enemyScale` x against enemy units).
// - Hunt: when a unit damages it and it hunts nothing, it goes for that unit, stands once the unit is in reach, and
//   keeps to it until the unit is gone from the field. Then it walks its route again.
// - HP lock: damage cannot take it below `lock` x max HP; the first time the lock holds damage back it becomes
//   invulnerable until form 2.
// - Flee: at `flee.hpRatio` x max HP or `flee.after` s after it appeared, the rage ends; it cannot be blocked, does
//   not attack, walks to the nearest of the stage's `holes` and takes the stage's branch route from there (it
//   disappears, waits, and appears again where that route says).
//
// Form 2 (from the moment it appears again, with the HP it had): ATK +`second.atk` and Physical and Arts damage
// taken reduced by `second.reduction` for `second.duration` s.
// - Attack, blocked or not: one hit of its ATK on up to `second.targets` ground player units or Miner Guerrillas
//   within `reach`.
// - Rockfall (first after `stone.init` s, then every `stone.cooldown` s; only with an operator on the field): one
//   operator, the one that has dealt it the most damage, takes `stone.scale` x ATK Physical and is stunned for
//   `stone.stun` s. Blocking does not matter, and the rock lands even if the operator leaves its reach.
//
// Where the stage has no such branch or none of the holes (the record's own defaults on another map), it never
// flees and stays in form 1.
import { ALLY_COLLIDER_RADIUS, PROJECTILE_SPEEDS } from '../constants.js';
import { canTargetAlly, targetableNeutrals, sortAllyTargets } from '../targeting.js';
import { compileRoute } from '../ai.js';

const RAGE = 'ab:beastRage', RAGE2 = 'ab:beastRage2', LOCK = 'ab:beastHpLock', SAFE = 'ab:beastInvulnerable';
const FLEE = 'ab:beastFlee', HOLD = 'ab:beastHunting', SWING = 'ab:beastSwing';
const BODY = .1; // an enemy unit's and a Miner Guerrilla's own collider
const live = u => !!u && u.alive && u.deployed !== false && !u.hidden;
const dist = (a, u) => Math.hypot(u.x - a.x, u.y - a.y);

export function rampagingBeast(p) {
  const ok = n => Number.isFinite(n) && n > 0;
  if (!(ok(p?.reach) && ok(p.rage?.aspd) && ok(p.rage.move) && p.rage.reduction > 0 && p.rage.reduction < 1 && ok(p.enemyScale)
    && ok(p.mark?.scale) && ok(p.mark.duration) && p.lock > 0 && p.lock < 1 && p.flee?.hpRatio > 0 && p.flee.hpRatio < 1 && ok(p.flee.after)
    && Array.isArray(p.flee.holes) && typeof p.flee.branchId === 'string'
    && ok(p.second?.atk) && p.second.reduction > 0 && p.second.reduction < 1 && ok(p.second.duration) && Number.isSafeInteger(p.second.targets) && p.second.targets >= 1
    && ok(p.stone?.cooldown) && p.stone.init >= 0 && ok(p.stone.scale) && ok(p.stone.stun) && ok(p.swing)))
    throw Error('Invalid Rampaging Abnormal Manglerbeast parameters');
  const own = u => !!u.mem?.rampagingBeast;
  const body = u => u.side === 'ally' ? ALLY_COLLIDER_RADIUS : BODY;
  const inReach = (e, u) => dist(e, u) <= p.reach + body(u) + 1e-9;
  /** Ground player units and Miner Guerrillas within reach, the engine's ordinary order first. */
  const opposing = (b, e) => {
    const reach = p.reach + ALLY_COLLIDER_RADIUS;
    const ops = b.alliesInRadius(e.x, e.y, reach, null).filter(u => !u.isFlying && canTargetAlly(e, u, true));
    if (ops.length > 1) sortAllyTargets(e, ops);
    return [...ops, ...targetableNeutrals(b, e, e.x, e.y, p.reach + BODY).filter(u => !u.isFlying)];
  };
  const enemyUnits = (b, e) => b.enemiesInRadius(e.x, e.y, p.reach + BODY)
    .filter(u => u !== e && live(u) && u.side === 'enemy' && u.kind !== 'device' && !u.isFlying && !own(u))
    .sort((x, y) => dist(e, x) - dist(e, y) || String(x.id).localeCompare(String(y.id)));
  const strike = (b, e, target, scale = 1) => {
    if (live(target)) b.dealDamage(e, target, { amount: e.s.atk * scale, type: 'phys', isAttack: true, applyWay: 'melee', tags: ['rampagingBeast:attack'] });
  };
  const swing = (b, e, target) => {
    e.atkCd = e.s.interval;
    b._ev(['atk', e.id, target.id, 'none']);
    // It stands for its swing.
    b.addBuff(e, { key: SWING, duration: Math.min(p.swing, e.s.interval), refresh: 'replace', flags: { noMove: true } });
  };
  const endHunt = (b, e, a) => {
    const R = e.route;
    if (R.legs[R.legIdx]?.hunt) { R.legs.splice(R.legIdx, 1); R.pts = null; R.waitLeft = a.waitLeft ?? null; }
    a.hunt = null; a.waitLeft = null;
    if (e.findBuff(HOLD)) b.removeBuff(e, HOLD);
  };
  /** The walkable tile next to (or under) the hunted unit that is nearest to the beast. */
  const huntTile = (b, e, u) => {
    const r = Math.round(u.y), c = Math.round(u.x);
    return [[r, c], [r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]].filter(([y, x]) => b.grid.walkable(y, x))
      .sort((x, y) => Math.hypot(x[1] - e.x, x[0] - e.y) - Math.hypot(y[1] - e.x, y[0] - e.y) || x[0] - y[0] || x[1] - y[1])[0] ?? null;
  };
  const hunt = (b, e, a) => {
    const u = a.hunt, R = e.route;
    if (!u) return;
    if (!live(u)) { endHunt(b, e, a); return; }
    if (inReach(e, u)) { if (!e.findBuff(HOLD)) b.addBuff(e, { key: HOLD, persist: true, flags: { noMove: true } }); return; }
    if (e.findBuff(HOLD)) b.removeBuff(e, HOLD);
    const tile = huntTile(b, e, u), cur = R.legs[R.legIdx];
    if (!tile) { endHunt(b, e, a); return; }
    if (cur?.hunt && cur.r === tile[0] && cur.c === tile[1]) return;
    if (cur?.hunt) R.legs.splice(R.legIdx, 1);
    else { a.waitLeft = R.waitLeft; R.waitLeft = null; }
    R.legs.splice(R.legIdx, 0, { t: 'move', r: tile[0], c: tile[1], hunt: true });
    R.pts = null;
  };
  /** The branch action whose route it takes from the hole, and the holes this map has, nearest first. */
  const way = b => b.stageBranches?.branches?.[p.flee.branchId]?.spawns?.[0] ?? null;
  const holes = (b, e) => p.flee.holes.filter(([r, c]) => b.grid.inRect(r, c) && b.grid.walkable(r, c))
    .sort((x, y) => Math.hypot(x[1] - e.x, x[0] - e.y) - Math.hypot(y[1] - e.x, y[0] - e.y) || x[0] - y[0] || x[1] - y[1]);
  const flee = (b, e, a) => {
    endHunt(b, e, a);
    a.form = 'flee';
    b.removeBuff(e, RAGE); b.removeBuff(e, SWING);
    b.addBuff(e, { key: FLEE, persist: true, flags: { unblockable: true, disarm: true } });
    if (e.blockedBy) b._unblock(e);
    const hole = holes(b, e)[0], route = b._routeFor(way(b).routeIndex);
    const R = e.route;
    R.legs = [{ t: 'move', r: hole[0], c: hole[1] }, ...compileRoute(route, b.rect, e.routeClock)];
    R.legIdx = 0; R.pts = null; R.waitLeft = null;
  };
  const secondForm = (b, e, a) => {
    a.form = 2; a.stone = p.stone.init; a.rageUntil = b.time + p.second.duration;
    for (const key of [FLEE, LOCK, SAFE]) if (e.findBuff(key)) b.removeBuff(e, key);
    b.addBuff(e, { key: RAGE2, duration: p.second.duration, visible: true, mods: { atkPct: p.second.atk } });
    e.atkCd = 0;
  };
  const throwStone = (b, e, a) => {
    const ops = b.allyUnits.filter(u => live(u) && u.kind === 'op');
    if (!ops.length) return false;
    const target = ops.sort((x, y) => (a.record.get(y) ?? 0) - (a.record.get(x) ?? 0) || (x.deploySeq ?? 0) - (y.deploySeq ?? 0))[0];
    a.stones += 1;
    b.addProjectile({ from: e, target, speed: PROJECTILE_SPEEDS.bomb, visual: 'enemy', source: e, onHit: h => {
      const t = h.target ?? target;
      if (!t?.alive) return;
      b.dealDamage(e, t, { amount: e.s.atk * p.stone.scale, type: 'phys', isSkill: true, applyWay: 'ranged', tags: ['rampagingBeast:rockfall'] });
      if (t.alive) b.applyStatus(t, 'stun', { duration: p.stone.stun, source: e });
    } });
    return true;
  };
  return {
    spawn(b, e, a) {
      Object.assign(a, { form: 1, born: b.time, hunt: null, waitLeft: null, marks: new Map(), record: new Map(), locked: false,
        rageUntil: -Infinity, stone: 0, stones: 0, swings: 0 });
      e.mem.rampagingBeast = true; e.profile.noAttack = true;
      b.addBuff(e, { key: RAGE, persist: true, visible: true, mods: { aspd: p.rage.aspd, moveMul: p.rage.move } });
      b.addBuff(e, { key: LOCK, persist: true, mods: { damageHpFloorRatio: p.lock } });
      // mirbst_m1_t[switch_mode] ON_BEFORE_APPEAR: form 2 begins as it appears again.
      b.on('enemyBeforeAppear', ({ enemy }) => { if (enemy === e && a.form === 'flee') secondForm(b, e, a); }, { owner: e });
    },
    hitIn(c, b, e, a) {
      const raging = a.form === 1 ? p.rage.reduction : a.form === 2 && b.time < a.rageUntil - 1e-9 ? p.second.reduction : 0;
      if (raging && (c.dmg.type === 'phys' || c.dmg.type === 'arts')) c.dmg.mul = (c.dmg.mul ?? 1) * (1 - raging);
      return false;
    },
    hitOut(c, b, e, a) {
      if (c.dmg.type !== 'element' && a.marks.get(c.target) > b.time + 1e-9) c.dmg.mul = (c.dmg.mul ?? 1) * p.mark.scale;
      return false;
    },
    output(c, b, e, a) {
      if (c.target && c.amount > 0 && !(a.marks.get(c.target) > b.time + 1e-9)) a.marks.set(c.target, b.time + p.mark.duration);
      return false;
    },
    taken(c, b, e, a) {
      const src = c.source;
      if (src?.side === 'ally' && src.kind === 'op' && c.amount > 0) a.record.set(src, (a.record.get(src) ?? 0) + c.amount);
      if (a.form === 1 && !a.hunt && src && src !== e && live(src) && !src.isFlying && src.kind !== 'device') a.hunt = src;
      if (!a.locked && a.form !== 2 && c.hpFloor && c.hpFloor.unflooredAmount > c.hpFloor.amount + 1e-9) {
        a.locked = true;
        b.addBuff(e, { key: SAFE, persist: true, visible: true, flags: { invulnerable: true } });
      }
      return false;
    },
    tick(b, e, a, dt) {
      if (!e.alive) return;
      if (a.form === 1) {
        const leaves = (e.hp <= e.s.maxHp * p.flee.hpRatio + 1e-9 || b.time - a.born + 1e-9 >= p.flee.after) && !!way(b) && holes(b, e).length > 0;
        if (leaves) { flee(b, e, a); return; }
        hunt(b, e, a);
        if (!e.canAct || e.s.flags.disarm || e.atkCd > 1e-9) return;
        const blocker = e.blockedBy && live(e.blockedBy) ? e.blockedBy : null;
        const foe = blocker ? null : enemyUnits(b, e)[0] ?? null, unit = blocker ?? opposing(b, e)[0] ?? null;
        // The nearest of the two kinds when not blocked.
        const target = blocker ?? (foe && (!unit || dist(e, foe) < dist(e, unit)) ? foe : unit);
        if (!target) return;
        swing(b, e, target); a.swings += 1;
        const scale = target.side === 'enemy' ? p.enemyScale : 1;
        strike(b, e, target, scale); strike(b, e, target, scale);
        return;
      }
      if (a.form !== 2 || !e.canAct) return;
      if (a.stone > 0) a.stone = Math.max(0, a.stone - dt);
      if (a.stone <= 1e-9 && throwStone(b, e, a)) a.stone = p.stone.cooldown;
      if (e.s.flags.disarm || e.atkCd > 1e-9) return;
      const targets = opposing(b, e);
      if (e.blockedBy && live(e.blockedBy) && !targets.includes(e.blockedBy)) targets.unshift(e.blockedBy);
      if (!targets.length) return;
      swing(b, e, targets[0]); a.swings += 1;
      for (const t of targets.slice(0, p.second.targets)) strike(b, e, t);
    },
    killed(c, b, e, a) { endHunt(b, e, a); return false; },
  };
}
