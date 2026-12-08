// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16, the 'Core of Stupor' (kind stuporCore). Reviewed in shared/arkpedia/enemy-stupor-features.js.
import { PROJECTILE_SPEEDS } from '../constants.js';
import { inCircle } from './arkpedia-enemy-army.js';

const FEAR = 'ab:stuporFear', DISARM = 'ab:stuporDisarm';
const HELD = new WeakMap();
const release = (b, u) => { b.removeBuff(u, FEAR); b.removeBuff(u, DISARM); };
/** The Miner Guerrillas now held by a Core's fear (for tests and the view). */
export const stuporHeld = b => [...(HELD.get(b)?.keys() ?? [])];

// feawpj_a[mcreep_fear] on a Miner Guerrilla: Fear and DISARMED with no time limit; every `check` seconds it ends when
// the unit is at full HP. It belongs to the unit, not to the Core, which is dead by then.
export function holdMinerFear(b, u, source, check) {
  let held = HELD.get(b);
  if (!held) {
    HELD.set(b, held = new Map());
    b.on('tick', ({ dt }) => {
      for (const [unit, state] of held) {
        if (!unit.alive) { held.delete(unit); continue; }
        state.t += dt;
        if (state.t + 1e-9 < state.check) continue;
        state.t -= state.check;
        if (unit.hp >= unit.s.maxHp - 1e-9) { release(b, unit); held.delete(unit); }
      }
    }, { priority: 40 });
  }
  // One at a time: a second hit while it holds changes nothing.
  if (held.has(u)) return;
  held.set(u, { t: 0, check });
  // A unit immune to Fear is still disarmed until it is at full HP.
  b.applyStatus(u, 'fear', { key: FEAR, source, duration: Infinity });
  b.addBuff(u, { key: DISARM, persist: true, flags: { disarm: true } });
}

export function stuporCore(p) {
  if (!(p?.radius > 0 && p.speed > 0 && p.check > 0)) throw Error("Invalid 'Core of Stupor' parameters");
  const land = (b, e, t, at, atk, attackId) => {
    // Where the unit it aimed at is when the shot arrives; if that unit is gone, where it was.
    const x = t?.alive ? t.x : at.x, y = t?.alive ? t.y : at.y;
    b.fx('explode', { x, y, r: p.radius, kind: 'enemyArea' });
    for (const u of new Set([...(t?.alive ? [t] : []), ...inCircle(b, e, x, y, p.radius)])) {
      b.dealDamage(e, u, { amount: atk, type: 'arts', isAttack: true, attackId, applyWay: 'ranged', isSplash: u !== t, tags: ['stuporCore'] });
      if (u.alive && u.mem?.minerGuerrilla) holdMinerFear(b, u, e, p.check);
    }
  };
  return {
    spawn(b, e, a) {
      Object.assign(a, { shots: 0, ending: false });
      e.profile.deferHit = true; e.profile.shot = 'none';
      e.profile.canTarget = u => !u.isFlying;
    },
    attack(c, b, e, a) {
      const atk = e.s.atk, attackId = c.attackId ?? b._attackSeq;
      for (const target of c.targets) if (target?.alive)
        b.addProjectile({ from: e, target, speed: p.speed, visual: 'enemy', source: e,
          onHit: h => land(b, e, h.target ?? target, { x: target.x, y: target.y }, atk, attackId) });
      a.shots += 1; a.ending = true;
    },
    tick(b, e, a) {
      // fearpj_m0_t[switch_to_die], when the attack ends: it dies unless it is levitated, frozen, stunned or asleep.
      if (!a.ending || !e.alive) return;
      a.ending = false;
      const f = e.s.flags;
      if (!(f.levitate || f.freeze || f.stun || f.sleep)) b.kill(e, null);
    },
  };
}
