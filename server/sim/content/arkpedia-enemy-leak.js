// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17: the Leak Source (kind leakSource), the Xenofungus that charges Leak Markers (kind chargeRift), and what
// an enemy does when a Leak Source affects it (kinds leakHeal, leakArtsShot). Reviewed in
// shared/arkpedia/enemy-leak-features.js. Where Leak Sources come from is in arkpedia-stage-mainline17.js.
//
// `affectedByLeakSource(b, unit)` is the one entry for "affected by a Leak Source": a ray calls it for the
// non-character unit it stops at.
import { timedEnemyCasts } from './arkpedia-enemy-timed-casts.js';
import { remainingRoute, spawnChildren } from './arkpedia-enemy-spawn.js';
import { evadesGround, airBlockMode, sortAllyTargets } from '../targeting.js';
import { ALLY_COLLIDER_RADIUS } from '../constants.js';
import { segmentCircleEntry } from '../projectile-collision.js';

// An ability's object is also its state, so no state field may take the name of a hook (`blocked`, `taken`, ...) or
// of the engine's skill clock (`cd`, `left`, `fire`).
const live = u => !!u && u.alive && u.deployed !== false;
const ENEMY_BODY = .1; // the chapter's enemies' own CircleCollider2D
const BODY = 'leakSource:body', UNSEEN = 'leakSource:unseen', SHOWN = 'leakSource:shown', HELD = 'leakSource:counter', POLLUTED = 'leakSource:pollution';
const CHARGING = 'xenofungus:charging';
const tileOf = u => u.side === 'ally' && Number.isInteger(u.tileR) ? [u.tileR, u.tileC] : [Math.round(u.y), Math.round(u.x)];
// Profession mask 639: an operator with a class; never a summon or a device.
const character = u => live(u) && !u.hidden && u.kind === 'op';

/** Run the unit's "affected by a Leak Source" ability, if it has one. Returns how many abilities reacted. */
export function affectedByLeakSource(b, unit) {
  if (!live(unit)) return 0;
  let n = 0;
  for (const a of unit.mem?.ab?.list ?? []) if (typeof a.leak === 'function') { a.leak(b, unit, a); n += 1; }
  return n;
}

// enemy_muinf_t: HealViaMaxHpRatio on itself.
export function leakHeal(p) {
  if (!(p?.ratio > 0 && p.ratio <= 1)) throw Error('Invalid Leak Source heal parameters');
  return {
    spawn(b, e, a) { a.leaks = 0; },
    leak(b, e, a) { a.leaks += 1; b.heal(e, e, e.s.maxHp * p.ratio, { tags: ['leakSource:heal'] }); },
  };
}

// enemy_mubow_t / enemy_mubow_switch_back: the next attack deals Arts damage; at that attack it is itself again and the
// attack's cooldown starts over.
export function leakArtsShot() {
  return {
    spawn(b, e, a) { a.leaks = 0; a.arts = false; a.artsShots = 0; },
    leak(b, e, a) { a.leaks += 1; a.arts = true; e.profile.dmgType = 'arts'; },
    attack(c, b, e, a) {
      if (!a.arts) return;
      a.arts = false; a.artsShots += 1;
      delete e.profile.dmgType;
      e.atkCd = e.s.interval;
    },
  };
}

// ----- Leak Pollution (enemy_murad_pollut_buff[ally]) -----
/** By Manhattan distance: how often and how hard the pollution of an unseen ray hurts. */
export function leakPollutionAt(p, distance) {
  if (distance <= p.minDistance) return { every: p.interval, scale: p.maxScale };
  if (distance >= p.maxDistance) return { every: p.maxInterval, scale: p.scale };
  const span = p.maxDistance - p.minDistance, d = distance - p.minDistance;
  return { every: d * p.maxInterval / span, scale: p.maxScale - d * p.maxScale / span };
}
const pollution = b => {
  if (b._leakPollution) return b._leakPollution;
  const dots = b._leakPollution = new Map();
  b.on('tick', ({ dt }) => {
    for (const [u, d] of dots) {
      if (!live(u) || u.deploySeq !== d.life) { dots.delete(u); continue; }
      d.left -= dt; d.t += dt;
      while (d.t + 1e-9 >= d.every && u.alive) {
        d.t -= d.every; d.ticks += 1;
        // CheckBlockMode WALK: an operator blocking the air is spared.
        if (!airBlockMode(u)) b.dealDamage(d.source?.alive ? d.source : null, u, { amount: d.atk * d.scale, type: 'true', canDodge: false, applyWay: 'none',
          ...(d.source?.alive ? {} : { sourceless: true }), tags: ['leakSource', 'leakSource:pollution'] });
      }
      if (d.left <= 1e-9 || !u.alive) { dots.delete(u); if (u.alive) b.removeBuff(u, POLLUTED); }
    }
  });
  return dots;
};
/** One at a time on a unit: a new one replaces the old (maxStackCnt 1). */
const pollute = (b, e, u, p) => {
  const [er, ec] = tileOf(e), [ur, uc] = tileOf(u), at = leakPollutionAt(p, Math.abs(er - ur) + Math.abs(ec - uc));
  pollution(b).set(u, { ...at, left: p.duration, t: 0, ticks: 0, atk: e.s.atk, source: e, life: u.deploySeq });
  b.addBuff(u, { key: POLLUTED, duration: p.duration, refresh: 'replace', visible: true, source: e });
};

// ----- the Leak Source -----
export function leakSource(p) {
  if (!(p?.ray?.speed > 0 && p.ray.radius > 0 && p.ray.count > 0 && p.unseen?.cooldown > 0 && p.shown?.cooldown > 0 && p.reveal?.sp > 0 && p.reveal.duration > 0
    && p.counter?.hold > 0 && p.counter.check > 0 && Array.isArray(p.counter.tiles))) throw Error('Invalid Leak Source parameters');
  const setMode = (b, e, a, mode) => {
    if (a.mode === mode) return;
    a.mode = mode; a.clock = p[mode].init; // the mode starts over (`_restartFSM`) [inference: its rays wait their first cooldown again]
    if (mode === 'unseen') b.addBuff(e, { key: UNSEEN, persist: true, flags: { stealth: true }, data: { stealthRestore: 0 } });
    else b.removeBuff(e, UNSEEN);
    // Its skeleton has Hide (empty) and Idle: unseen it shows nothing, shown it plays Idle (the prefab's Idle_2 key).
    e.mem.regularFormVisual = mode === 'unseen' ? { clip: 'Hide', move: 'Hide', loop: true, speed: 1 } : null;
  };
  /** What a ray may stop at: a ground unit of either side; never a summon, a device or another Leak Source. */
  const stops = (b, e) => {
    const out = [];
    for (const u of b.allyUnits) if (character(u) && !evadesGround(e, u)) out.push({ u, radius: p.ray.radius + ALLY_COLLIDER_RADIUS });
    for (const u of [...b.enemies, ...(b.neutralUnits ?? [])])
      if (u !== e && live(u) && !u.hidden && u.kind !== 'device' && !u.isFlying && !u.mem?.leakSource) out.push({ u, radius: p.ray.radius + ENEMY_BODY });
    return out;
  };
  const hit = (b, e, a, u, shown) => {
    a.rayHits += 1;
    if (u.side !== 'ally') { affectedByLeakSource(b, u); return; }
    if (!shown) { pollute(b, e, u, p.unseen); return; }
    if (!airBlockMode(u)) b.dealDamage(e, u, { amount: e.s.atk * p.shown.scale, type: 'true', canDodge: false, applyWay: 'none', tags: ['leakSource', 'leakSource:ray'] });
  };
  const volley = (b, e, a) => {
    const shown = a.mode === 'shown', life = p[a.mode].life, reach = p.ray.speed * life;
    a.volleys += 1;
    for (let i = 0; i < p.ray.count; i++) {
      // From the left, 45 degrees apart.
      const angle = Math.PI + i * 2 * Math.PI / p.ray.count, dx = Math.cos(angle), dy = Math.sin(angle);
      b.addProjectile({ from: e, source: e, to: { x: e.x + dx * reach, y: e.y + dy * reach }, speed: p.ray.speed, maxAge: life, expireInPlace: true,
        visual: shown ? 'orb' : 'none', data: { leakRay: true },
        onMove({ projectile: shot, previous, x, y }) {
          if (!e.alive) { shot.removed = true; return; } // `_stopWhenSourceInvalid`
          const end = { x, y };
          const first = stops(b, e).flatMap(({ u, radius }) => { const t = segmentCircleEntry(previous, end, u, radius); return t == null ? [] : [{ u, t }]; })
            .sort((m, n) => m.t - n.t || m.u.id - n.u.id)[0];
          if (first) { shot.x = previous.x + (end.x - previous.x) * first.t; shot.y = previous.y + (end.y - previous.y) * first.t; shot.removed = true; hit(b, e, a, first.u, shown); }
          else if (shot.age >= shot.maxAge - 1e-9) shot.removed = true;
        } });
    }
  };
  const holders = (b, e) => {
    const [row, col] = tileOf(e), mine = new Set(p.counter.tiles.map(([r, c]) => `${row + r},${col + c}`));
    return b.allyUnits.filter(u => character(u) && mine.has(tileOf(u).join())).sort((x, y) => x.deploySeq - y.deploySeq);
  };
  const release = (b, e, a) => {
    const c = a.counter; if (!c) return;
    a.counter = null;
    b.removeBuff(c.unit, HELD); // also from a unit that left the field: it must come back free
  };
  return {
    spawn(b, e, a) {
      e.mem.leakSource = true; e.mem.regularHideHp = true; e.profile.noAttack = true; e.profile.holdsBattle = false; e.attackControlEpoch = (e.attackControlEpoch ?? 0) + 1;
      // enemy_murad_passive_buff: it cannot be selected, hurt, blocked or moved.
      b.addBuff(e, { key: BODY, persist: true, flags: { invulnerable: true, untargetable: true, unblockable: true, noMove: true, noDisplace: true, disarm: true, noHeal: true } });
      a.sp = 0; a.revealed = false; a.leaveT = 0; a.counter = null; a.checkT = 0; a.volleys = 0; a.rayHits = 0; a.countered = false; a.mode = null;
      setMode(b, e, a, 'unseen');
    },
    tick(b, e, a, dt) {
      if (!e.alive || b.finished) return;
      // LevelUp: once, at full SP, it shows itself for good, hits harder and leaves when the time is up.
      if (!a.revealed) {
        a.sp = Math.min(p.reveal.sp, a.sp + dt);
        if (a.sp + 1e-9 >= p.reveal.sp) {
          a.revealed = true; a.leaveT = p.reveal.duration;
          b.addBuff(e, { key: SHOWN, persist: true, visible: true, mods: { atkPct: p.reveal.atk } });
          setMode(b, e, a, 'shown');
        }
      } else {
        a.leaveT -= dt;
        if (a.leaveT <= 1e-9) { release(b, e, a); b.kill(e, null); return; }
      }
      // The counter: one operator at a time, the earliest deployed on its tile or the four around it.
      if (a.counter && !(character(a.counter.unit) && a.counter.unit.deploySeq === a.counter.life && holders(b, e).includes(a.counter.unit))) {
        release(b, e, a);
        if (!a.revealed) setMode(b, e, a, 'unseen');
      }
      a.checkT += dt;
      if (a.checkT + 1e-9 >= p.counter.check) {
        a.checkT -= p.counter.check;
        const unit = a.counter ? null : holders(b, e)[0];
        if (unit) {
          a.counter = { unit, life: unit.deploySeq, held: 0, damageT: 0, damage: 0 };
          if (!unit.def?.immune?.has?.('stun')) b.addBuff(unit, { key: HELD, visible: true, flags: { stun: true }, source: e });
          setMode(b, e, a, 'shown');
          return;
        }
      }
      if (a.counter) {
        const c = a.counter;
        c.held += dt; c.damageT += dt;
        if (c.held + 1e-9 >= p.counter.hold && c.unit.alive) {
          // enemy_murad_check_appear fires: SP to every operator with a class, and the Leak Source is gone. It was made
          // before the damage buff, so at the last second it comes first: the hit of that second never lands. [inference]
          a.countered = true;
          for (const u of b.allyUnits) if (character(u)) u.skill?.gainSp(p.counter.sp, 'external');
          release(b, e, a);
          b.emit('leakSourceCountered', { source: e, by: c.unit });
          b.kill(e, null);
          return;
        }
        while (c.damageT + 1e-9 >= p.counter.damageEvery && c.unit.alive) {
          c.damageT -= p.counter.damageEvery; c.damage += 1;
          b.dealDamage(e, c.unit, { amount: e.s.atk * p.counter.scale, type: 'true', canDodge: false, applyWay: 'none', tags: ['leakSource', 'leakSource:counter'] });
        }
        return; // no rays while an operator holds it
      }
      a.clock -= dt;
      if (a.clock <= 1e-9) { a.clock += p[a.mode].cooldown; volley(b, e, a); }
    },
    death(_c, b, e, a) { release(b, e, a); },
  };
}

// ----- the Xenofungus -----
export function chargeRift(p) {
  if (!(p?.cooldown > 0 && p.init >= 0 && p.duration > 0 && p.sp > 0 && p.every > 0 && p.def > 0 && p.range > 0)) throw Error('Invalid Xenofungus parameters');
  // A Leak Marker in its attack range whose skill is not ready.
  const select = (b, e) => {
    const m = b.stageMainline17;
    return (m?.markers ?? []).filter(d => d.unit.alive && !m.full(d) && Math.hypot(d.col - e.x, d.row - e.y) <= p.range + ALLY_COLLIDER_RADIUS + 1e-9)
      .sort((x, y) => Math.hypot(x.col - e.x, x.row - e.y) - Math.hypot(y.col - e.x, y.row - e.y)).slice(0, 1);
  };
  // The cooldown starts over when the link ends [inference: the levels walk a Xenofungus in loops around a Marker and
  // make one wait beside it, which only matters if it moves on between two links].
  const casts = timedEnemyCasts([{ initial: p.init, cooldown: p.cooldown, cooldownFromEnd: true, clip: 'Skill_Loop', duration: p.duration, release: 0, select, fire() {},
    start(b, e, c, a) {
      c.given = 0; a.casts = (a.casts ?? 0) + 1;
      b.addBuff(e, { key: CHARGING, persist: true, visible: true, mods: { defPct: p.def } });
      if (e.mem.regularFormVisual) e.mem.regularFormVisual.loop = true;
    },
    visual(b, e, c, a) {
      const m = b.stageMainline17, d = c.targets[0];
      // The link ends with a Marker that is gone or full (its skill ready and no tile to put a Leak Source on). [inference]
      if (!d.unit.alive || m.full(d)) { c.elapsed = p.duration; return; }
      while (c.given < Math.floor((c.elapsed + 1e-9) / p.every)) { c.given += 1; a.given = (a.given ?? 0) + p.sp; m.charge(d, p.sp); }
    },
    finish(b, e) { b.removeBuff(e, CHARGING); } }]);
  return casts;
}

// ----- the Stonebreaker Grass -----
const SPLITTING = 'leakSplit:cast';
export function leakSplit(p) {
  if (!(typeof p?.child === 'string' && p.windup > 0 && p.duration > p.windup && p.offset >= 0)) throw Error('Invalid Stonebreaker Grass parameters');
  const end = (b, e, a) => {
    if (!a.cast) return;
    e.profile.noAttack = a.cast.previousNoAttack; a.cast = null; e.mem.regularFormVisual = null; b.removeBuff(e, SPLITTING); e.skillAnimUntil = b.time;
  };
  return {
    spawn(b, e, a) { a.leaks = 0; a.split = false; a.cast = null; a.casts = 0; a.children = 0; },
    // enemy_mudia_summon: only one that is neither splitting nor has split; whatever it was doing stops.
    leak(b, e, a) {
      a.leaks += 1;
      if (a.split || a.cast || !e.canAct) return; // a stunned one does nothing; the next Leak Source can still split it [inference]
      a.casts += 1;
      a.cast = { t: 0, fired: false, previousNoAttack: e.profile.noAttack };
      e.profile.noAttack = true; e.attackControlEpoch = (e.attackControlEpoch ?? 0) + 1;
      b.addBuff(e, { key: SPLITTING, flags: { noMove: true } });
      e.mem.regularFormVisual = { clip: 'Skill', loop: false, speed: 1, playId: `leakSplit:${e.id}:${a.casts}` };
      e.skillAnimUntil = b.time + p.duration;
    },
    tick(b, e, a, dt) {
      const c = a.cast; if (!c) return;
      if (!e.canAct) { end(b, e, a); return; } // cut short before the event, it has not split
      c.t += dt;
      if (!c.fired && c.t + 1e-9 >= p.windup) {
        c.fired = true;
        // enemy_mudia_summon_self: one copy on its own route, somewhere within `offset` of it; both then carry the flag.
        const pos = [e.y + b.rng.range(-p.offset, p.offset), e.x + b.rng.range(-p.offset, p.offset)];
        const [child] = spawnChildren(b, e, p.child, 1, { route: remainingRoute(e), pos });
        if (child) {
          const mark = child.mem.ab?.list.find(x => 'split' in x); if (mark) mark.split = true;
          a.split = true; a.children += 1;
        }
      }
      if (c.t + 1e-9 >= p.duration) end(b, e, a);
    },
    death(_c, b, e, a) { end(b, e, a); },
  };
}

// ----- Experimental Sample A-000 -----
const GROWING = 'leakSeeker:cast';
export function leakSeeker(p) {
  if (!(p?.search > 0 && p.reach > 0 && p.growths?.length === 2 && p.growths.every(g => g.windup > 0 && g.duration > g.windup)
    && p.blast?.radius > 0 && p.blast.delay >= 0 && p.blast.scales?.length === 3 && p.blast.scales.every(v => v > 0))) throw Error('Invalid Experimental Sample A-000 parameters');
  const sourcesFor = (b, e, a) => b.enemies.filter(u => u.alive && u.mem?.leakSource && !a.reached.has(u))
    .sort((x, y) => Math.hypot(x.x - e.x, x.y - e.y) - Math.hypot(y.x - e.x, y.y - e.y) || x.id - y.id);
  // The way to a Leak Source is one more leg in front of its own route; its route goes on from wherever it then is.
  const dropTrace = (e, a) => {
    const R = e.route, i = R?.legs?.indexOf(a.leg) ?? -1;
    if (i >= 0) { R.legs.splice(i, 1); if (i < R.legIdx) R.legIdx -= 1; else if (i === R.legIdx) { R.pts = null; R.waitLeft = null; } }
    a.leg = null; a.target = null;
  };
  const trace = (e, a, target) => {
    if (a.target === target && e.route?.legs?.[e.route.legIdx] === a.leg) return;
    dropTrace(e, a);
    const R = e.route; if (!R?.legs) return;
    const now = R.legs[R.legIdx];
    // A wait in progress keeps what is left of it for when it comes back to its route.
    if (now?.t === 'wait' && R.waitLeft != null) now.time = R.waitLeft;
    a.leg = { t: 'move', r: target.y, c: target.x }; a.target = target;
    R.legs.splice(R.legIdx, 0, a.leg); R.pts = null; R.waitLeft = null;
  };
  // Its skeleton's clips are numbered by form (Idle_1 .. Idle_3); it has no plain Idle, Move or Die.
  const form = a => ({ clip: `Idle_${a.mode + 1}`, move: `Move_${a.mode + 1}`, die: `Die_${a.mode + 1}`, loop: true, speed: 1 });
  const end = (b, e, a) => {
    if (!a.cast) return;
    a.cast = null; e.mem.regularFormVisual = form(a);
    b.removeBuff(e, GROWING); e.skillAnimUntil = b.time;
  };
  return {
    // "Bursts when killed" is the handbook's SILENCE line.
    spawn(b, e, a) { a.mode = 0; a.reached = new Set(); a.used = [false, false]; a.cast = null; a.searchT = 0; a.leg = null; a.target = null; a.bursts = 0; e.profile.noAttack = true; e.mem.regularFormVisual = form(a); },
    tick(b, e, a, dt) {
      if (!e.alive) return;
      if (a.cast) {
        // `_immuneStunWhenAffecting`; anything else that stops it loses this growth for good.
        if (e.hidden || e.s.flags.freeze || e.s.flags.sleep || e.mem.regularShift) { end(b, e, a); return; }
        a.cast.t += dt;
        if (!a.cast.fired && a.cast.t + 1e-9 >= a.cast.spec.windup) { a.cast.fired = true; a.mode += 1; }
        if (a.cast.t + 1e-9 >= a.cast.spec.duration) end(b, e, a);
        return;
      }
      if (a.mode >= 2) { if (a.leg) dropTrace(e, a); return; }
      // ReachedAura: every unmarked Leak Source inside the circle is marked; the first makes it grow if it still can.
      for (const u of sourcesFor(b, e, a)) {
        if (Math.hypot(u.x - e.x, u.y - e.y) > p.reach + ENEMY_BODY + 1e-9) continue;
        a.reached.add(u);
        if (a.target === u) dropTrace(e, a);
        if (!a.cast && !a.used[a.mode] && e.canAct) {
          a.used[a.mode] = true; a.cast = { t: 0, fired: false, spec: p.growths[a.mode] };
          b.addBuff(e, { key: GROWING, flags: { noMove: true } });
          e.mem.regularFormVisual = { clip: a.cast.spec.clip, loop: false, speed: 1, playId: `leakSeeker:${e.id}:${a.mode}` };
          e.skillAnimUntil = b.time + a.cast.spec.duration;
        }
      }
      if (a.cast) return;
      if (a.target && (!a.target.alive || a.reached.has(a.target))) dropTrace(e, a);
      a.searchT -= dt;
      if (a.searchT > 1e-9 && a.target) return;
      if (a.searchT <= 1e-9) a.searchT = p.search;
      const [nearest] = sourcesFor(b, e, a);
      if (nearest) trace(e, a, nearest); else if (a.leg) dropTrace(e, a);
    },
    death(c, b, e, a) {
      end(b, e, a);
      if (c.reason !== 'killed' || e.s.flags.silence) return;
      // projectile_enemy_mufly: where it fell, after its flight time, the players' ground units inside the circle.
      const x = e.x, y = e.y, amount = e.s.atk * p.blast.scales[a.mode];
      a.bursts += 1;
      b.after(p.blast.delay, () => {
        b.fx?.('explode', { x, y, r: p.blast.radius, kind: 'leakSeeker', id: e.id });
        for (const u of b.alliesInRadius(x, y, p.blast.radius + ALLY_COLLIDER_RADIUS))
          if (live(u) && !u.hidden && !airBlockMode(u) && !u.s.flags.untargetable) b.dealDamage(e, u, { amount, type: 'phys', isAttack: false, applyWay: 'none', tags: ['leakSeeker', 'splash'] });
      });
    },
  };
}

// ----- the Three-Lives Flower -----
const STRENGTHENED = 'leakThorns:strengthened';
export function leakThorns(p) {
  if (!(p?.delay > 0 && p.duration > 0 && p.value > 0 && p.high > 0 && p.max >= 1 && p.radius > 0)) throw Error('Invalid Three-Lives Flower parameters');
  return {
    spawn(b, e, a) { a.leaks = 0; a.returns = 0; a.areas = 0; a.late = 0; e.profile.deferHit = true; e.profile.shot = 'none'; },
    // enemy_muveg_t[scale_up]: for `duration`; again, it starts over.
    leak(b, e, a) { a.leaks += 1; b.addBuff(e, { key: STRENGTHENED, duration: p.duration, refresh: 'replace', visible: true }); },
    // muveg_attack_damage: the hit is a buff on the target that goes off after `delay`, with the ATK it had then.
    attack(c, b, e, a) {
      const amount = e.s.atk * (e.profile?.atkScale ?? 1);
      for (const t of c.targets ?? []) {
        const life = t.deploySeq;
        b.after(p.delay, () => {
          if (!live(t) || t.deploySeq !== life) return;
          a.late += 1;
          b.dealDamage(e.alive ? e : null, t, { amount, type: 'phys', isAttack: true, applyWay: 'none', ...(e.alive ? {} : { sourceless: true }), tags: ['leakThorns:attack'] });
        });
      }
    },
    // enemy_muveg_t ON_TAKE_DAMAGE: to the one that hurt it, or around that one while strengthened. Its own answer has
    // no source, so two Flowers never answer each other.
    taken(c, b, e, a) {
      const by = c.source;
      if (!by || by === e || by.side !== 'ally' || !live(by) || !(c.amount > 0)) return;
      if (!e.findBuff(STRENGTHENED)) {
        a.returns += 1;
        b.dealDamage(null, by, { amount: p.value, type: 'phys', sourceless: true, isAttack: false, applyWay: 'none', tags: ['leakThorns', 'leakThorns:single'] });
        return;
      }
      a.areas += 1;
      const hit = b.alliesInRadius(by.x, by.y, p.radius, null, { includeDevices: false }).filter(u => live(u) && !u.hidden)
        .sort((x, y) => Math.hypot(x.x - by.x, x.y - by.y) - Math.hypot(y.x - by.x, y.y - by.y) || x.deploySeq - y.deploySeq).slice(0, p.max);
      for (const u of hit) b.dealDamage(null, u, { amount: p.high, type: 'phys', sourceless: true, isAttack: false, applyWay: 'none', tags: ['leakThorns', 'leakThorns:area', 'splash'] });
    },
  };
}

// ----- 'Xixiga' -----
// enemy_mubrut_t / enemy_mubrut_switch_back: its next attack is the three-hit one; when it ends it is itself again and
// the attack's cooldown starts over.
export function leakTripleHit(p) {
  if (!(p?.gaps?.length === 2 && p.gaps[0] > 0 && p.gaps[1] > p.gaps[0] && p.rest >= p.gaps[1])) throw Error("Invalid 'Xixiga' parameters");
  return {
    spawn(b, e, a) { a.leaks = 0; a.triple = false; a.triples = 0; a.extraHits = 0; },
    leak(b, e, a) { a.leaks += 1; a.triple = true; },
    attack(c, b, e, a) {
      if (!a.triple) return;
      a.triple = false; a.triples += 1;
      const targets = [...(c.targets ?? [])], attackId = b._attackSeq;
      e.mem.regularFormVisual = { clip: 'Skill', loop: false, speed: 1, playId: `leakTripleHit:${e.id}:${a.triples}` };
      // When the attack ends it is itself again and its interval starts over in full (PRTS). The engine sets the
      // interval right after this hook, so the restart is done at the end of the clip.
      b.after(p.rest, () => { if (!e.alive) return; if (e.mem.regularFormVisual?.clip === 'Skill') e.mem.regularFormVisual = null; e.atkCd = e.s.interval; }, { owner: e });
      // The two later hits land on what the first was aimed at, if it can still act and they are still there.
      for (const gap of p.gaps) b.after(gap, () => {
        if (!e.alive || !e.canAct) return;
        for (const t of targets) if (live(t)) { a.extraHits += 1; b.dealDamage(e, t, { amount: e.s.atk * (e.profile?.atkScale ?? 1), type: 'phys', isAttack: true, attackId, applyWay: 'melee' }); }
      }, { owner: e });
      e.atkStandUntil = Math.max(e.atkStandUntil ?? 0, b.time + p.rest); // it stands for the rest of the clip
    },
  };
}

// ----- 'Lihuo' -----
// enemy_mucow_t ON_OWNER_KILLED: the chapter's system puts Leak Sources on `count` of the tiles around where it fell.
export function leakOnDeath(p) {
  if (!(Number.isSafeInteger(p?.count) && p.count >= 1 && Array.isArray(p.tiles) && p.tiles.length)) throw Error("Invalid 'Lihuo' parameters");
  return {
    spawn(b, e, a) { a.made = 0; },
    death(c, b, e, a) {
      if (c.reason !== 'killed' || !b.stageMainline17) return;
      const row = Math.round(e.y), col = Math.round(e.x);
      a.made += b.stageMainline17.summonLeakSources(p.tiles.map(([r, k]) => [row + r, col + k]), p.count).length;
    },
  };
}

// ----- 'Rusalka' -----
const DRINKING = 'leakDrinker:cast', DRUNK = 'leakDrinker:atk';
export function leakDrinker(p) {
  if (!(p?.search > 0 && p.reach > 0 && p.aura?.every > 0 && p.aura.radius > 0 && p.aura.scale > 0 && p.drink?.cooldown > 0 && p.drink.init >= 0
    && p.drink.duration >= p.drink.gain && p.drink.gain > 0 && p.drink.every > 0 && p.drink.atk > 0 && p.drink.max >= 1)) throw Error("Invalid 'Rusalka' parameters");
  const nearest = (b, e) => b.enemies.filter(u => u.alive && u.mem?.leakSource)
    .sort((x, y) => Math.hypot(x.x - e.x, x.y - e.y) - Math.hypot(y.x - e.x, y.y - e.y) || x.id - y.id)[0] ?? null;
  // As for Experimental Sample A-000: the way to a Leak Source is one more leg in front of its own route.
  const drop = (e, a) => {
    const R = e.route, i = R?.legs?.indexOf(a.leg) ?? -1;
    if (i >= 0) { R.legs.splice(i, 1); if (i < R.legIdx) R.legIdx -= 1; else if (i === R.legIdx) { R.pts = null; R.waitLeft = null; } }
    a.leg = null; a.target = null;
  };
  const trace = (e, a, target) => {
    if (a.target === target && e.route?.legs?.[e.route.legIdx] === a.leg) return;
    drop(e, a);
    const R = e.route; if (!R?.legs) return;
    const now = R.legs[R.legIdx];
    if (now?.t === 'wait' && R.waitLeft != null) now.time = R.waitLeft;
    a.leg = { t: 'move', r: target.y, c: target.x }; a.target = target;
    R.legs.splice(R.legIdx, 0, a.leg); R.pts = null; R.waitLeft = null;
  };
  const end = (b, e, a) => {
    if (!a.cast) return;
    a.cast = null; e.mem.regularFormVisual = null; b.removeBuff(e, DRINKING); e.skillAnimUntil = b.time;
  };
  return {
    spawn(b, e, a) { a.auraT = 0; a.auras = 0; a.wait = p.drink.init; a.cast = null; a.stacks = 0; a.drunk = 0; a.searchT = 0; a.leg = null; a.target = null; e.profile.noAttack = true; },
    tick(b, e, a, dt) {
      if (!e.alive) return;
      // enemy_mubag_aoe_damage: a buff with its own clock; neither the skill nor a Stun or Silence stops it.
      a.auraT += dt;
      while (a.auraT + 1e-9 >= p.aura.every) {
        a.auraT -= p.aura.every;
        if (e.hidden) continue;
        a.auras += 1;
        for (const u of b.alliesInRadius(e.x, e.y, p.aura.radius)) if (live(u) && !u.hidden && !u.s.flags.untargetable)
          b.dealDamage(e, u, { amount: e.s.atk * p.aura.scale, type: 'arts', isAttack: false, applyWay: 'none', tags: ['leakDrinker', 'splash'] });
      }
      a.wait -= dt;
      if (a.cast) {
        const c = a.cast;
        // Its skill is an ordinary one (`_ignoreSilence` 0, not immune to Stun while casting): either ends it.
        if (!e.canAct || e.s.flags.silence) { end(b, e, a); return; }
        c.t += dt;
        // enemy_mubag_atk_up: each second of the first 10.5 s, a stack if its Leak Source is still there, else the end.
        while (c.given < Math.floor((Math.min(c.t, p.drink.gain) + 1e-9) / p.drink.every)) {
          c.given += 1;
          if (!c.source.alive) { end(b, e, a); return; }
          if (a.stacks < p.drink.max) { a.stacks += 1; b.addBuff(e, { key: DRUNK, persist: true, visible: true, refresh: 'replace', mods: { atkPct: p.drink.atk * a.stacks } }); }
        }
        if (!c.killed && c.t + 1e-9 >= p.drink.gain) { c.killed = true; if (c.source.alive) { a.drunk += 1; b.kill(c.source, null); } }
        if (c.t + 1e-9 >= p.drink.duration) end(b, e, a);
        return;
      }
      if (!e.canAct) return;
      const source = nearest(b, e);
      if (!source) { if (a.leg) drop(e, a); return; }
      if (Math.hypot(source.x - e.x, source.y - e.y) <= p.reach + ENEMY_BODY + 1e-9) {
        if (a.wait <= 1e-9 && !e.s.flags.silence) {
          drop(e, a);
          a.wait = p.drink.cooldown; a.cast = { t: 0, given: 0, killed: false, source };
          b.addBuff(e, { key: DRINKING, flags: { noMove: true } });
          e.mem.regularFormVisual = { clip: 'Skill_Loop', loop: true, speed: 1, playId: `leakDrinker:${e.id}:${b.time}` };
          e.skillAnimUntil = b.time + p.drink.duration;
        }
        return; // on it and not ready: it stays there
      }
      a.searchT -= dt;
      if (a.searchT > 1e-9 && a.target?.alive) return;
      a.searchT = p.search;
      trace(e, a, source);
    },
    death(_c, b, e, a) { end(b, e, a); },
  };
}

// ----- the Ursus War Sorcerer -----
const WAR_SHIELD = 'warSorcerer:shield', RENEWING = 'warSorcerer:cast', STOLEN = 'warSorcerer:stolen', TAKEN = 'warSorcerer:taken';
export function warSorcerer(p) {
  if (!(p?.attack?.speed > 0 && p.attack.radius > 0 && p.shield?.threshold > 0 && p.renew?.windup > 0 && p.renew.duration > p.renew.windup
    && p.lock?.cooldown > 0 && p.lock.init >= 0 && p.lock.duration > 0 && p.lock.every > 0 && p.lock.scale > 0 && p.lock.range > 0 && p.lock.steal > 0 && p.lock.max >= p.lock.steal))
    throw Error('Invalid Ursus War Sorcerer parameters');
  const shieldOn = (b, e, a) => { a.shield = true; b.addBuff(e, { key: WAR_SHIELD, persist: true, visible: true, mods: { defPct: p.shield.def, resFlat: p.shield.res } }); };
  const shieldOff = (b, e, a) => { a.shield = false; a.broken += 1; b.removeBuff(e, WAR_SHIELD); };
  const endRenew = (b, e, a) => {
    if (!a.renew) return;
    e.profile.noAttack = a.renew.previousNoAttack; a.renew = null; e.mem.regularFormVisual = null; b.removeBuff(e, RENEWING); e.skillAnimUntil = b.time;
  };
  /** StealAtk: what it has taken stays its own until it falls; a target that leaves the field has its ATK back. */
  const steal = (b, e, a, t) => {
    const amount = Math.max(0, Math.min(p.lock.steal, t.s.atk - 1, p.lock.max - a.stolen));
    if (!(amount > 0)) return;
    a.stolen += amount;
    const had = a.from.get(t) ?? { life: t.deploySeq, amount: 0 };
    if (had.life !== t.deploySeq) had.amount = 0;
    had.life = t.deploySeq; had.amount += amount; a.from.set(t, had);
    b.addBuff(t, { key: `${TAKEN}:${e.id}`, visible: true, refresh: 'replace', mods: { atkFinalFlat: -had.amount }, source: e });
    b.addBuff(e, { key: STOLEN, persist: true, visible: true, refresh: 'replace', mods: { atkFinalFlat: a.stolen } });
  };
  // LockDamage: one ground unit of the players' side in its attack range, blocked or not; not once it has its limit.
  const select = (b, e, a) => a.stolen + 1e-9 >= p.lock.max || a.renew ? []
    : sortAllyTargets(e, b.alliesInRadius(e.x, e.y, p.lock.range + ALLY_COLLIDER_RADIUS).filter(u => live(u) && !u.hidden && !u.s.flags.untargetable && !airBlockMode(u) && !evadesGround(e, u))).slice(0, 1);
  const casts = timedEnemyCasts([{ initial: p.lock.init, cooldown: p.lock.cooldown, cooldownFromEnd: true, clip: 'Skill_2_Loop', duration: p.lock.duration, release: 0,
    select: (b, e) => select(b, e, e.mem.ab.list.find(x => 'stolen' in x)), fire() {},
    start(b, e, c, a) { c.given = 0; a.locks += 1; if (e.mem.regularFormVisual) e.mem.regularFormVisual.loop = true; },
    visual(b, e, c, a) {
      const t = c.targets[0];
      if (!live(t) || t.hidden) { c.elapsed = p.lock.duration; return; }
      while (c.given < Math.floor((c.elapsed + 1e-9) / p.lock.every)) {
        c.given += 1;
        const dealt = b.dealDamage(e, t, { amount: e.s.atk * p.lock.scale, type: 'arts', isAttack: false, applyWay: 'none', tags: ['warSorcerer:lock', 'dot'] });
        if (dealt > 0 && live(t)) steal(b, e, a, t);
        if (!live(t)) { c.elapsed = p.lock.duration; return; }
      }
    } }]);
  return {
    spawn(b, e, a) {
      casts.spawn(b, e, a);
      a.broken = 0; a.cancelled = 0; a.renew = null; a.renews = 0; a.stolen = 0; a.locks = 0; a.leaks = 0; a.from = new Map(); a.splashes = 0;
      shieldOn(b, e, a);
      e.profile.deferHit = true; e.profile.shot = 'enemy';
      // enemy_muwiz_t[shield] ON_TAKE_DAMAGE, on the damage as it would land: below the threshold it is cancelled; at or
      // above it the hit goes through and the shield is off.
      a.offShield = b.on('damageFinal', ctx => {
        if (ctx.target !== e || !a.shield || !['phys', 'arts'].includes(ctx.dmg?.type)) return;
        if (ctx.amount + 1e-9 >= p.shield.threshold) shieldOff(b, e, a); else { ctx.cancel = true; a.cancelled += 1; }
      }, { owner: e });
    },
    // enemy_muwiz_t: with the shield off and no skill running, it is made to cast GetShield.
    leak(b, e, a) {
      a.leaks += 1;
      if (a.shield || a.renew || a.cast || !e.canAct) return;
      a.renews += 1;
      a.renew = { t: 0, fired: false, previousNoAttack: e.profile.noAttack };
      e.profile.noAttack = true; e.attackControlEpoch = (e.attackControlEpoch ?? 0) + 1;
      b.addBuff(e, { key: RENEWING, flags: { noMove: true } });
      e.mem.regularFormVisual = { clip: 'Skill', loop: false, speed: 1, playId: `warSorcerer:${e.id}:${a.renews}` };
      e.skillAnimUntil = b.time + p.renew.duration;
    },
    // Its attack: a shot to the target; where it lands, everyone of the players' side within the radius.
    attack(c, b, e, a) {
      const amount = e.s.atk * (e.profile?.atkScale ?? 1), attackId = b._attackSeq;
      for (const t of c.targets ?? []) b.addProjectile({ from: e, target: t, speed: p.attack.speed, visual: 'orb', source: e, hitDead: true, onHit: ({ x, y, target }) => {
        const at = target?.alive ? target : { x, y };
        a.splashes += 1;
        for (const u of b.alliesInRadius(at.x, at.y, p.attack.radius)) if (live(u) && !u.hidden && !u.s.flags.untargetable)
          b.dealDamage(e.alive ? e : null, u, { amount, type: 'arts', isAttack: true, attackId, applyWay: 'ranged', ...(u === target ? {} : { isSplash: true }), ...(e.alive ? {} : { sourceless: true }), tags: ['warSorcerer:attack'] });
      } });
    },
    tick(b, e, a, dt) {
      for (const [t, had] of a.from) if (!live(t) || t.deploySeq !== had.life) a.from.delete(t);
      if (a.renew) {
        if (!e.canAct) { endRenew(b, e, a); return; }
        a.renew.t += dt;
        if (!a.renew.fired && a.renew.t + 1e-9 >= p.renew.windup) { a.renew.fired = true; shieldOn(b, e, a); }
        if (a.renew.t + 1e-9 >= p.renew.duration) endRenew(b, e, a);
        return;
      }
      casts.tick(b, e, a, dt);
    },
    status(c, b, e, a) { casts.status(c, b, e, a); },
    death(c, b, e, a) {
      endRenew(b, e, a); casts.death(c, b, e, a); b.off(a.offShield);
      for (const [t] of a.from) if (t.alive) b.removeBuff(t, `${TAKEN}:${e.id}`);
      a.from.clear();
    },
  };
}
