// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16's army soldiers. Every number arrives in `p` from the reviewed contract
// (shared/arkpedia/enemy-army-features.js).
//
// Kind minerEngage (Army Infiltrator, Phantom, Shieldguards):
// - Every `engage.interval` s, while it engages fewer than `engage.count` Miner Guerrillas, the nearest free ground one
//   within `engage.radius` is engaged: both it and the soldier stand (UNMOVABLE) until the Miner Guerrilla is further
//   than `engage.radius + engage.add`, or either is gone.
// - `neutralOnly`: its ordinary attack takes only ground units carrying the neutral mark.
// - `reach` (a melee soldier): blocked, it strikes the operator blocking it; not blocked, it strikes one marked neutral
//   ground unit within `reach`.
// A circle catches a Miner Guerrilla when it touches its collider (MINER_BODY).
//
// Kind orderedProtection (Shieldguards): while it holds the commander's order, Physical and Arts damage it takes is
// reduced by `reduction`.
//
// Kind interferedShot (Crossbowmen): every `interval` s it looks for a player-side unit (operators and placed devices
// alike) or a Miner Guerrilla inside a circle of `radius` (`orderedRadius` under the commander's order). With one
// there it has no ranged attack. Its bolt deals ATK x `shotScale`; blocked, it strikes its blocker at its ATK.
//
// Kind armyCommand (Commanders): while one is alive on the field, every ground army soldier holds the commander's
// order, the buff ARMY_ORDER_BUFF. A soldier is one whose kind here marked it (`mem.fieldArmy`).
//
// Kind burningShell (Artillery): its shell flies to one ground unit and deals its ATK to every ground unit within
// `splash` of it. Where it hits its target it leaves a burning area (`zone`): for `duration` s, a ground unit inside
// takes `damage` Arts every `interval` s it has spent there. Areas stack and outlive the gun. Under the commander's
// order it takes Miner Guerrillas first.
//
// Kind missileBarrage (Fortbreaker): takes `blockWeight` block. Blocked, it strikes its blocker; otherwise it shoots
// one ground unit. Every `cooldown` s (first after `init`), with a ground unit in range, it fires `count` missiles
// (`orderedCount` under the order) `delta` s apart, at different units first; each deals `scale` x ATK to every
// ground unit within `radius` of where it lands.
import { MINER_BODY } from './arkpedia-enemy-miner-guerrilla.js';
import { ALLY_COLLIDER_RADIUS, PROJECTILE_SPEEDS } from '../constants.js';
import { canTargetAlly, areaSelectable, targetableNeutrals, sortAllyTargets } from '../targeting.js';

export const ARMY_ORDER_BUFF = 'ab:armyOrder';
const ordered = e => !!e.findBuff(ARMY_ORDER_BUFF);
const enlist = e => { e.mem.fieldArmy = true; };
/** Ground units of the sides an army soldier fights whose body touches the circle: player units an area effect may
 * select, and Miner Guerrillas. */
/** Ground units of the player's sides and Miner Guerrillas whose body touches the circle. */
export const inCircle = (b, e, x, y, r) => [
  ...b.alliesInRadius(x, y, r + ALLY_COLLIDER_RADIUS, null).filter(u => !u.isFlying && areaSelectable(e, u)),
  ...b.neutralUnits.filter(u => live(u) && u.mem.minerGuerrilla && !u.isFlying && Math.hypot(u.x - x, u.y - y) <= r + MINER_BODY + 1e-9)];

const HELD = 'ab:minerEngaged', SELF = 'ab:minerEngaging';
const live = u => u?.alive && u.deployed !== false && !u.hidden;
const dist = (a, u) => Math.hypot(u.x - a.x, u.y - a.y);

export function minerEngage(p) {
  const g = p?.engage;
  if (!(typeof p?.mark === 'string' && g?.interval > 0 && g.radius > 0 && g.add >= 0 && Number.isSafeInteger(g.count) && g.count >= 1)
    || p.reach !== undefined && !(p.reach > 0) || p.neutralOnly && p.reach !== undefined)
    throw Error('Invalid Miner Guerrilla engagement parameters');
  const marked = u => u.side === 'neutral' && !u.isFlying && !!u.findBuff?.(p.mark);
  // A melee soldier is an ordinary melee enemy while blocked; otherwise its attack circle takes marked neutral units.
  const stance = e => { e.profile.melee = !!e.blockedBy; };
  const release = (b, e, a, m) => {
    a.held.delete(m);
    if (m.mem.minerEngagedBy === e) { m.mem.minerEngagedBy = null; if (m.alive) b.removeBuff(m, HELD); }
  };
  const sync = (b, e, a) => {
    if (a.held.size && e.alive) { if (!e.findBuff(SELF)) b.addBuff(e, { key: SELF, persist: true, flags: { noMove: true } }); }
    else if (e.findBuff(SELF)) b.removeBuff(e, SELF);
  };
  return {
    spawn(b, e, a) {
      Object.assign(a, { t: 0, held: new Set(), engaged: 0 });
      if (p.soldier !== false) enlist(e);
      if (!p.neutralOnly && !p.reach) return; // its attacks are its own
      e.profile.strikeInReach = true; // neither attack of these soldiers has a projectile
      // Its record names no attack type; the prefab's Attack is a Physical strike on a marked neutral ground unit.
      if (p.neutralOnly) { e.profile.noAttack = false; e.profile.dmgType = 'phys'; e.profile.canTarget = marked; }
      else { e.base.rangeRadius = p.reach; stance(e); e.profile.canTarget = u => e.blockedBy ? u === e.blockedBy : marked(u); }
    },
    ...(p.reach ? { blocked(c, b, e) { stance(e); return false; }, unblocked(c, b, e) { stance(e); return false; } } : {}),
    tick(b, e, a, dt) {
      if (!e.alive) { for (const m of [...a.held]) release(b, e, a, m); return; }
      if (p.reach) stance(e);
      a.t += dt;
      if (a.t + 1e-9 < g.interval) return;
      a.t -= g.interval;
      // block_mcreep[to_mcreep]: the hold ends once the Miner Guerrilla is out of the widened circle.
      for (const m of [...a.held]) if (!live(m) || dist(e, m) > g.radius + g.add + MINER_BODY + 1e-9) release(b, e, a, m);
      if (a.held.size < g.count && live(e)) {
        const m = b.neutralUnits.filter(u => live(u) && u.mem.minerGuerrilla && !u.isFlying && !u.mem.minerEngagedBy
          && dist(e, u) <= g.radius + MINER_BODY + 1e-9).sort((x, y) => dist(e, x) - dist(e, y) || String(x.id).localeCompare(String(y.id)))[0];
        if (m) {
          a.held.add(m); a.engaged += 1; m.mem.minerEngagedBy = e;
          b.addBuff(m, { key: HELD, persist: true, flags: { noMove: true } });
        }
      }
      sync(b, e, a);
    },
    killed(c, b, e, a) { for (const m of [...a.held]) release(b, e, a, m); return false; },
  };
}

const PROTECTED = 'ab:orderedProtection';
export function orderedProtection(p) {
  if (!(typeof p?.order === 'string' && p.reduction > 0 && p.reduction < 1)) throw Error('Invalid ordered protection parameters');
  return {
    spawn(b, e) { enlist(e); },
    tick(b, e) {
      const has = !!e.findBuff(PROTECTED);
      if (ordered(e) && e.alive) { if (!has) b.applyStatus(e, 'sanctuary', { key: PROTECTED, source: e, value: p.reduction }); }
      else if (has) b.removeBuff(e, PROTECTED);
    },
  };
}

export function interferedShot(p) {
  if (!(typeof p?.order === 'string' && p.interval > 0 && p.orderedRadius > 0 && p.radius >= p.orderedRadius && p.shotScale > 0))
    throw Error('Invalid interfered shot parameters');
  const near = (b, e, r) => b.alliesInRadius(e.x, e.y, r + ALLY_COLLIDER_RADIUS, null, { includeDevices: true }).length > 0
    || b.neutralUnits.some(u => live(u) && u.mem.minerGuerrilla && dist(e, u) <= r + MINER_BODY + 1e-9);
  // Blocked, it is an ordinary melee enemy at its ATK; otherwise it shoots, when nothing interferes.
  const stance = e => { e.profile.melee = !!e.blockedBy; e.profile.atkScale = e.blockedBy ? 1 : p.shotScale; };
  return {
    spawn(b, e, a) {
      Object.assign(a, { t: 0, able: false }); enlist(e);
      stance(e); e.profile.canTarget = u => e.blockedBy ? u === e.blockedBy : a.able;
    },
    blocked(c, b, e) { stance(e); return false; },
    unblocked(c, b, e) { stance(e); return false; },
    tick(b, e, a, dt) {
      if (!e.alive) return;
      stance(e);
      a.t += dt;
      if (a.t + 1e-9 < p.interval) return;
      a.t -= p.interval;
      a.able = !near(b, e, ordered(e) ? p.orderedRadius : p.radius);
    },
  };
}

const COMMAND = new WeakMap();
export function armyCommand(p) {
  if (!(typeof p?.order === 'string' && typeof p.mark === 'string')) throw Error('Invalid army command parameters');
  return {
    spawn(b, e) {
      let commanders = COMMAND.get(b);
      if (!commanders) {
        COMMAND.set(b, commanders = new Set());
        b.on('tick', () => {
          for (const c of commanders) if (!c.alive) commanders.delete(c);
          const on = commanders.size > 0;
          for (const u of b.enemies) {
            if (!u.alive || !u.mem?.fieldArmy || u.isFlying) continue;
            const has = !!u.findBuff(ARMY_ORDER_BUFF);
            if (on && !has) b.addBuff(u, { key: ARMY_ORDER_BUFF, persist: true });
            else if (!on && has) b.removeBuff(u, ARMY_ORDER_BUFF);
          }
        }, { priority: 60 });
      }
      commanders.add(e);
    },
  };
}

const ZONES = new WeakMap();
function burn(b, zone) {
  let zones = ZONES.get(b);
  if (!zones) {
    ZONES.set(b, zones = []);
    b.on('tick', ({ dt }) => {
      for (const z of zones) {
        const inside = new Set(inCircle(b, z.source, z.x, z.y, z.radius));
        for (const u of [...z.spent.keys()]) if (!inside.has(u)) z.spent.delete(u);
        for (const u of inside) {
          let t = (z.spent.get(u) ?? 0) + dt;
          if (t + 1e-9 >= z.interval) { t -= z.interval; b.dealDamage(z.source, u, { amount: z.damage, type: 'arts', applyWay: 'none', tags: ['burningArea'] }); }
          z.spent.set(u, t);
        }
      }
      for (let i = zones.length - 1; i >= 0; i--) if (b.time + 1e-9 >= zones[i].until) zones.splice(i, 1);
    }, { priority: 40 });
  }
  zones.push({ ...zone, spent: new Map() });
}
/** The burning areas now on the field (for tests and the view). */
export const burningAreas = b => ZONES.get(b) ?? [];

export function burningShell(p) {
  const z = p?.zone;
  if (!(typeof p?.order === 'string' && p.splash > 0 && z?.radius > 0 && z.duration > 0 && z.interval > 0 && z.damage > 0))
    throw Error('Invalid burning shell parameters');
  const miner = u => !!u.mem?.minerGuerrilla;
  const land = (b, e, t, attackId) => {
    if (!t?.alive) return;
    const x = t.x, y = t.y;
    b.fx('explode', { x, y, r: p.splash, kind: 'enemyArea' });
    for (const u of new Set([t, ...inCircle(b, e, x, y, p.splash)]))
      b.dealDamage(e, u, { amount: e.s.atk, type: 'phys', isAttack: true, attackId, applyWay: 'ranged', isSplash: u !== t });
    burn(b, { source: e, x, y, radius: z.radius, interval: z.interval, damage: z.damage, until: b.time + z.duration });
  };
  return {
    spawn(b, e, a) {
      enlist(e); Object.assign(a, { prefer: false, at: -1 });
      e.profile.deferHit = true; e.profile.shot = 'none';
      // The ordered trigger comes first: with a Miner Guerrilla in range, only those are taken. Asked once a tick.
      const prefer = () => {
        if (a.at !== b.time) {
          a.at = b.time;
          a.prefer = ordered(e) && targetableNeutrals(b, e, e.x, e.y, e.base.rangeRadius + ALLY_COLLIDER_RADIUS).some(u => miner(u) && !u.isFlying);
        }
        return a.prefer;
      };
      e.profile.canTarget = u => !u.isFlying && (!prefer() || miner(u));
    },
    attack(c, b, e) {
      const attackId = c.attackId ?? b._attackSeq;
      for (const target of c.targets) if (target?.alive)
        b.addProjectile({ from: e, target, speed: PROJECTILE_SPEEDS.bomb, visual: 'enemy', source: e, onHit: h => land(b, e, h.target ?? target, attackId) });
    },
  };
}

export function missileBarrage(p) {
  if (!(typeof p?.order === 'string' && Number.isSafeInteger(p.blockWeight) && p.blockWeight >= 1 && p.cooldown > 0 && p.init >= 0 && p.scale > 0 && p.radius > 0
    && Number.isSafeInteger(p.count) && p.count >= 1 && Number.isSafeInteger(p.orderedCount) && p.orderedCount >= p.count && p.delta >= 0))
    throw Error('Invalid missile barrage parameters');
  const stance = e => { e.profile.melee = !!e.blockedBy; };
  const inRange = (b, e) => {
    const reach = e.base.rangeRadius + ALLY_COLLIDER_RADIUS;
    const ops = b.alliesInRadius(e.x, e.y, reach, null).filter(u => !u.isFlying && canTargetAlly(e, u, true));
    if (ops.length > 1) sortAllyTargets(e, ops);
    return [...ops, ...targetableNeutrals(b, e, e.x, e.y, reach).filter(u => !u.isFlying)];
  };
  const blast = (b, e, x, y) => {
    b.fx('explode', { x, y, r: p.radius, kind: 'enemyArea' });
    for (const u of inCircle(b, e, x, y, p.radius))
      b.dealDamage(e, u, { amount: e.s.atk * p.scale, type: 'phys', isSkill: true, applyWay: 'ranged', tags: ['missileBarrage'] });
  };
  return {
    spawn(b, e, a) {
      enlist(e); Object.assign(a, { cd: p.init, queue: [], volleys: 0 });
      e.blockWeight = p.blockWeight; stance(e);
      e.profile.canTarget = u => e.blockedBy ? u === e.blockedBy : !u.isFlying;
    },
    blocked(c, b, e) { stance(e); return false; },
    unblocked(c, b, e) { stance(e); return false; },
    tick(b, e, a, dt) {
      if (!e.alive) { a.queue.length = 0; return; }
      stance(e);
      while (a.queue.length && a.queue[0].at <= b.time + 1e-9) {
        const { target } = a.queue.shift();
        if (!target?.alive) continue;
        // Aimed where the unit stands when the missile leaves.
        const x = target.x, y = target.y;
        b.addProjectile({ from: e, to: { x, y }, speed: PROJECTILE_SPEEDS.enemy, visual: 'enemy', source: e, onHit: () => blast(b, e, x, y) });
      }
      if (!e.canAct) return;
      if (a.cd > 0) a.cd = Math.max(0, a.cd - dt);
      if (a.cd > 0) return;
      const targets = inRange(b, e);
      if (!targets.length) return;
      const n = ordered(e) ? p.orderedCount : p.count;
      for (let i = 0; i < n; i++) a.queue.push({ at: b.time + i * p.delta, target: targets[i % targets.length] });
      a.cd = p.cooldown; a.volleys += 1;
    },
  };
}
