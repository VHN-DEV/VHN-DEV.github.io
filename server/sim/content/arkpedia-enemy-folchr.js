// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16's last boss, Yurodstvo (kind yurodstvo). Reviewed in shared/arkpedia/enemy-folchr-features.js; every
// number arrives in `p`.
//
// Whole life: cannot be blocked; Toxic Pollution on the tiles around it (StageMainline16.setSource); every
// `miner.interval` each Miner Guerrilla within `miner.radius` that is not waiting in a tunnel walks to its tile.
// Form 1: one shot at a ground unit anywhere on the field (anything before a Miner Guerrilla), +1 SP before each; at
// `weight.sp` SP the shot is Weight of the Spirit instead: a target already in a Domain is knocked out, any other gets
// a Domain on its tile and the four around it. Cocoon of Ignorance when a ground unit is within its radius.
// Knocked out once, it comes back (rebornAbility), then spends `move.duration` moving on: the wave is released, and at
// `move.at` its route becomes the level branch's, its second arena is polluted for good and the field is cleared.
// Form 2: a slower attack of `second.hits` hits, the Cores of the level's sequence branch, and Chaos of Nothingness
// for each `chaos.step` of HP lost.
//
// Simulator choices [inference]:
// - The Domain is kept per battle and outlives the boss's first form; nothing was found that ends it.
// - A Miner Guerrilla is sent to the centre of the boss's tile (the game picks a point within `miner.offset` of it).
// - Clearing the field (PRTS: every unit but enemy bosses is knocked out, operators with 80% less redeployment time)
//   is not in the boss's templates; it is taken from PRTS. Devices leave the field with the units.
// - The Cores it summons, and the attack's five hits, come on the simulation step, not on animation events.
import { ALLY_COLLIDER_RADIUS } from '../constants.js';
import { canTargetAlly, targetableNeutrals, sortAllyTargets } from '../targeting.js';
import { compileRoute } from '../ai.js';
import { rebornAbility } from './arkpedia-enemy-forms.js';
import { holdMinerFear } from './arkpedia-enemy-stupor.js';
import { levelRelocation, relocate } from '../../../shared/arkpedia/stage-relocation.js';

const FREE = 'ab:yurodstvoUnblockable', MOVE = 'ab:yurodstvoMoving', SLOW = 'ab:yurodstvoSecond', DOMAIN = 'ab:yurodstvoDomain', CAST = 'ab:yurodstvoCast';
const LEAVE = 'ab:yurodstvoCleared';
const BODY = .1, REDEPLOY = .2;
const live = u => !!u && u.alive && u.deployed !== false && !u.hidden;
const dist = (a, u) => Math.hypot(u.x - a.x, u.y - a.y);
const tileOf = u => [Math.round(u.y), Math.round(u.x)];
const DOMAINS = new WeakMap();
/** The Domain tiles now on the field, as "row,col" (for tests and the view). */
export const yurodstvoDomains = b => [...(DOMAINS.get(b)?.tiles ?? [])];

function domains(b, p) {
  let d = DOMAINS.get(b);
  if (d) return d;
  DOMAINS.set(b, d = { tiles: new Set() });
  // folchr_m0_s2[atk_speed]: every ally-side unit on a Domain tile, ground or air, selectable or not.
  b.on('tick', () => {
    if (!d.tiles.size) return;
    for (const u of [...b.allyUnits, ...(b.neutralUnits ?? [])]) {
      if (!live(u) || u.kind === 'device' || !d.tiles.has(tileOf(u).join())) continue;
      b.addBuff(u, { key: DOMAIN, duration: p.domain.hold, refresh: 'replace', visible: true, mods: { aspd: p.domain.aspd } });
    }
  }, { priority: 45 });
  return d;
}

export function yurodstvo(p) {
  const ok = n => Number.isFinite(n) && n > 0;
  if (!(ok(p?.shotSpeed) && ok(p.miner?.radius) && ok(p.miner.interval) && Array.isArray(p.pollution) && p.domain?.aspd < 0 && ok(p.domain.hold)
    && Array.isArray(p.domain.tiles) && ok(p.fearCheck) && ok(p.cocoon?.cooldown) && p.cocoon.init >= 0 && ok(p.cocoon.scale) && ok(p.cocoon.radius)
    && Number.isSafeInteger(p.weight?.sp) && p.weight.sp > 0 && ok(p.weight.scale) && ok(p.reborn?.duration) && ok(p.reborn.hpRatio)
    && ok(p.move?.duration) && ok(p.move.at) && p.move.at < p.move.duration && typeof p.move.branchId === 'string'
    && ok(p.second?.bat) && ok(p.second.scale) && Number.isSafeInteger(p.second.hits) && p.second.hits >= 1 && ok(p.second.gap) && ok(p.second.reach)
    && ok(p.summon?.cooldown) && p.summon.init >= 0 && typeof p.summon.branchId === 'string' && p.chaos?.step > 0 && p.chaos.step < 1
    && ok(p.chaos.scale) && ok(p.chaos.radius))) throw Error('Invalid Yurodstvo parameters');
  const miner = u => !!u.mem?.minerGuerrilla;
  const source = e => `yurodstvo:${e.id}`;
  /** Ground units it may strike within `reach` (Infinity: the whole field): player units in the engine's order, then
   * Miner Guerrillas. */
  const targets = (b, e, reach) => {
    const ops = b.allyUnits.filter(u => live(u) && !u.isFlying && canTargetAlly(e, u, true) && dist(e, u) <= reach + ALLY_COLLIDER_RADIUS + 1e-9);
    if (ops.length > 1) sortAllyTargets(e, ops);
    const far = Number.isFinite(reach) ? reach + BODY : 1e6;
    const others = targetableNeutrals(b, e, e.x, e.y, far).filter(u => !u.isFlying);
    return [...ops.filter(u => !miner(u)), ...others.filter(u => !miner(u)), ...ops.filter(miner), ...others.filter(miner)];
  };
  const arts = (b, e, u, scale, tag, way = 'ranged') => {
    if (live(u)) b.dealDamage(e, u, { amount: e.s.atk * scale, type: 'arts', isAttack: true, applyWay: way, tags: [`yurodstvo:${tag}`] });
  };
  /** RangeAttack / M2AOE: every ground unit within `radius`; a Miner Guerrilla hit is held by fear. */
  const burst = (b, e, scale, radius, tag) => {
    b.fx('explode', { x: e.x, y: e.y, r: radius, kind: 'enemyArea' });
    for (const u of targets(b, e, radius)) {
      arts(b, e, u, scale, tag, 'melee');
      if (u.alive && miner(u)) holdMinerFear(b, u, e, p.fearCheck);
    }
  };
  const stand = (b, e, seconds) => b.addBuff(e, { key: CAST, duration: seconds, refresh: 'replace', flags: { noMove: true } });
  const makeDomain = (b, row, col) => {
    const d = domains(b, p);
    for (const [dr, dc] of p.domain.tiles) if (b.grid.inRect(row + dr, col + dc)) d.tiles.add(`${row + dr},${col + dc}`);
    b.fx?.('pulse', { x: col, y: row, kind: 'yurodstvoDomain' });
  };
  const shoot = (b, e, a) => {
    const target = targets(b, e, Infinity)[0];
    if (!target) return false;
    const weight = a.sp >= p.weight.sp;
    // folchr_m0_atk[add_sp]: 1 SP before each attack; the weighted one spends them.
    a.sp = weight ? 0 : a.sp + 1;
    e.atkCd = e.s.interval; a.shots += 1;
    b._ev(['atk', e.id, target.id, 'none']);
    stand(b, e, Math.min(1, e.s.interval));
    b.addProjectile({ from: e, target, speed: p.shotSpeed, visual: 'enemy', source: e, onHit: h => {
      const t = h.target ?? target;
      if (!live(t)) return;
      arts(b, e, t, weight ? p.weight.scale : 1, weight ? 'weight' : 'attack');
      if (!weight || !t.alive) return;
      a.weights += 1;
      if (t.findBuff(DOMAIN)) { a.felled += 1; b.kill(t, e); } else makeDomain(b, ...tileOf(t));
    } });
    return true;
  };
  /** The area of `move.area` (the level's own coordinates) on this board. */
  const arena = b => {
    const spec = levelRelocation(b.stageMainline16?.levelBlob), out = [];
    for (let row = p.move.area.rows[0]; row <= p.move.area.rows[1]; row++) for (let col = p.move.area.cols[0]; col <= p.move.area.cols[1]; col++) {
      if (spec && (col < spec.split || row >= spec.rows)) continue;
      const to = spec ? relocate(spec, row, col) : { row, col };
      if (b.grid.inRect(to.row, to.col)) out.push([to.row, to.col]);
    }
    return out;
  };
  const clearField = (b, e) => {
    for (const u of [...b.enemies]) if (u !== e && u.alive && u.def?.rank !== 'BOSS' && u.kind !== 'device') b.kill(u, null);
    for (const u of [...(b.neutralUnits ?? [])]) if (u.alive) b.kill(u, null);
    for (const u of [...b.allyUnits]) {
      if (!u.alive || u.deployed === false) continue;
      if (u.kind === 'device') { b._remove(u, 'withdraw', null, true); continue; }
      b.addBuff(u, { key: LEAVE, persist: true, mods: { redeployMul: REDEPLOY } });
      b.kill(u, null);
    }
    for (const u of [...b.enemies]) if (u !== e && u.alive && u.kind === 'device') b._remove(u, 'withdraw', null, true);
  };
  const moveOn = (b, e, a) => {
    a.moved = true;
    const way = b.stageBranches?.branches?.[p.move.branchId]?.spawns?.[0];
    if (way && e.route) {
      e.route.legs = compileRoute(b._routeFor(way.routeIndex), b.rect, e.routeClock);
      e.route.legIdx = 0; e.route.pts = null; e.route.waitLeft = null;
    }
    b.stageMainline16?.setSource(`${source(e)}:arena`, arena(b));
    clearField(b, e);
  };
  const second = (b, e, a) => {
    a.form = 2; a.summon = p.summon.init; a.hits = null;
    b.removeBuff(e, MOVE);
    b.addBuff(e, { key: SLOW, persist: true, mods: { batFlat: p.second.bat } });
    // M1's recovery: 100% of max HP per second for its second.
    e.hp = e.s.maxHp; a.mark = 1; a.steps = 0;
    e.atkCd = 0;
  };
  const rebirth = rebornAbility({ dur: p.reborn.duration, hpRatio: p.reborn.hpRatio, key: 'ab:yurodstvoReborn',
    onReborn(b, e, a) {
      a.form = 'move'; a.moveT = 0; a.moved = false;
      e.profile.noAttack = true;
      b.addBuff(e, { key: MOVE, persist: true, visible: true, flags: { invulnerable: true, unblockable: true, noMove: true, noDisplace: true, disarm: true } });
      // folchr_m1[revive] ON_BUFF_START: FinishCurrentWave, with no tracking at the next wave.
      b.stageWaveScheduler?.releaseCurrentWave(e);
    } });
  return {
    ...rebirth,
    spawn(b, e, a) {
      Object.assign(a, { form: 1, sp: 0, shots: 0, weights: 0, felled: 0, cocoon: p.cocoon.init, cocoons: 0, attractT: 0, tile: null, moved: false,
        summons: 0, chaos: 0, hits: null });
      e.mem.yurodstvo = true; e.profile.noAttack = true;
      b.addBuff(e, { key: FREE, persist: true, flags: { unblockable: true } });
    },
    tick(b, e, a, dt) {
      if (!e.alive) return;
      // folchr_m0_t[shadow_tile]
      const tile = tileOf(e);
      if (b.stageMainline16 && (!a.tile || a.tile[0] !== tile[0] || a.tile[1] !== tile[1])) {
        a.tile = tile;
        b.stageMainline16.setSource(source(e), p.pollution.map(([dr, dc]) => [tile[0] + dr, tile[1] + dc]));
      }
      // folchr_t[attract_mcreep]
      a.attractT += dt;
      if (a.attractT + 1e-9 >= p.miner.interval) {
        a.attractT -= p.miner.interval;
        for (const m of b.neutralUnits ?? []) {
          if (!live(m) || !miner(m) || m.mem.minerStandby || dist(e, m) > p.miner.radius + BODY + 1e-9 || !m.route || !b.grid.walkable(tile[0], tile[1])) continue;
          m.route.legs = [{ t: 'move', r: tile[0], c: tile[1] }]; m.route.legIdx = 0; m.route.pts = null; m.route.waitLeft = null;
        }
      }
      if (a.state === 'reborn') return;
      if (a.form === 'move') {
        a.moveT += dt;
        if (!a.moved && a.moveT + 1e-9 >= p.move.at) moveOn(b, e, a);
        if (a.moveT + 1e-9 >= p.move.duration) second(b, e, a);
        return;
      }
      if (!e.canAct || e.hidden) return;
      if (a.form === 1) {
        if (a.cocoon > 0) a.cocoon = Math.max(0, a.cocoon - dt);
        if (a.cocoon <= 1e-9 && targets(b, e, p.cocoon.radius).length) {
          a.cocoon = p.cocoon.cooldown; a.cocoons += 1;
          stand(b, e, 1); burst(b, e, p.cocoon.scale, p.cocoon.radius, 'cocoon');
          return;
        }
        if (!e.s.flags.disarm && e.atkCd <= 1e-9) shoot(b, e, a);
        return;
      }
      // Form 2. Chaos of Nothingness interrupts whatever it is doing.
      while (e.alive && a.mark - e.hp / e.s.maxHp + 1e-9 >= p.chaos.step * (a.steps + 1)) {
        a.steps += 1; a.chaos += 1; a.hits = null;
        burst(b, e, p.chaos.scale, p.chaos.radius, 'chaos');
      }
      if (a.summon > 0) a.summon = Math.max(0, a.summon - dt);
      if (a.summon <= 1e-9 && b.stageBranches?.branches?.[p.summon.branchId]?.sequencePhases?.length) {
        a.summon = p.summon.cooldown; a.summons += 1;
        stand(b, e, 1);
        b.stageBranches.advanceSpawns(p.summon.branchId, { loop: true });
      }
      if (a.hits) {
        a.hits.t += dt;
        while (a.hits && a.hits.t + 1e-9 >= p.second.gap) {
          a.hits.t -= p.second.gap;
          // The selector is cleared between hits: a unit not yet hit comes first.
          const list = targets(b, e, p.second.reach), next = list.find(u => !a.hits.hit.has(u)) ?? list[0];
          if (next) { a.hits.hit.add(next); arts(b, e, next, p.second.scale, 'attack2', 'melee'); }
          if (--a.hits.left <= 0) a.hits = null;
        }
        return;
      }
      if (e.s.flags.disarm || e.atkCd > 1e-9) return;
      const first = targets(b, e, p.second.reach)[0];
      if (!first) return;
      e.atkCd = e.s.interval; a.shots += 1;
      b._ev(['atk', e.id, first.id, 'none']);
      stand(b, e, Math.min(e.s.interval, p.second.gap * p.second.hits));
      arts(b, e, first, p.second.scale, 'attack2', 'melee');
      a.hits = p.second.hits > 1 ? { left: p.second.hits - 1, t: 0, hit: new Set([first]) } : null;
    },
    killed(c, b, e, a) {
      if (rebirth.killed(c, b, e, a)) return true;
      // Its real death: the pollution around it ends; the arena's stays.
      b.stageMainline16?.setSource(source(e), []);
      return false;
    },
  };
}
