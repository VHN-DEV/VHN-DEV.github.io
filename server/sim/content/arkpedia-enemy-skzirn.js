// SPDX-License-Identifier: GPL-3.0-or-later
import { canTargetAlly, enemyStealthed } from '../targeting.js';

const isStunned = e => e.buffs.some(b => b.status === 'stun'
  || b.flags?.stun && !b.flags.freeze && !b.flags.sleep && !b.flags.levitate);
const isControlled = e => isStunned(e) || !!e.s.flags.noMove;

/**
 * Holy Automaton (enemy_2068_skzirn):
 * - Rush: starts skzirn_t[trigger] immediately (`waitFirstTriggerInterval: false`), firing at `interval`
 *   up to `limit` total triggers. Triggers during the initial `predelay` consume attempts without adding
 *   speed stacks; triggers after `predelay` add `increase` MOVE_SPEED multiplier per stack. STUNNED
 *   (excluding freeze, sleep, and levitate) or UNMOVABLE (`noMove`) clears `skzirn_t[trigger]` and all
 *   derived speed stacks; when control ends, `skzirn_t_listener[c]` starts a fresh trigger with full
 *   `limit` attempts.
 * - Boom: on REACH_EXIT (`enemyLeak`), deals `e.s.atk * exitScale` Physical damage (applyWay: none,
 *   attackType: BUFF, noSp: true) to all selectable allied units (`canTargetAlly`) and all other
 *   selectable enemy units (ground and flying) via `JustSelector`.
 */
export function skzirnAutomaton(p) {
  validate(p);
  const stop = (b, e, a) => {
    a.active = false;
    a.stacks = 0;
    a.elapsed = 0;
    a.triggers = 0;
    b.removeBuff(e, 'ab:skzirnRush');
  };
  const stepTrigger = (b, e, a, at) => {
    a.triggers++;
    if (at <= a.readyAt + 1e-9) return;
    a.stacks++;
    b.addBuff(e, { key: 'ab:skzirnRush', mods: { movePct: p.increase * a.stacks }, persist: true });
  };
  const fireExitBoom = (b, e) => {
    const amount = e.s.atk * p.exitScale;
    b.fx?.('explode', { x: e.x, y: e.y, r: 99, kind: 'skzirnBoom', id: e.id });
    if (!(amount > 0)) return;
    const allies = b.allies().filter(u => canTargetAlly(e, u, true));
    const enemies = b.enemies.filter(u => u !== e && u.alive && u.deployed !== false && !u.hidden
      && u.side === 'enemy' && !u.profile?.friendly
      && !u.s.flags.untargetable && !u.s.flags.targetFree && !u.s.flags.sleep
      && !(u.s.flags.stealth && enemyStealthed(u)));
    for (const u of [...allies, ...enemies]) {
      if (!u.alive) continue;
      b.dealDamage(e, u, { amount, type: 'phys', isAttack: false, applyWay: 'none', noSp: true, tags: ['skzirnBoom'] });
    }
  };

  return {
    iv: .1,
    spawn(b, e, a) {
      e.profile.noAttack = true;
      a.active = true;
      a.stacks = 0;
      a.elapsed = 0;
      a.triggers = 0;
      a.readyAt = b.time + p.predelay;
      a.boomed = false;
      // skzirn_t[trigger] has waitFirstTriggerInterval: false, so its first trigger runs at t = 0.
      stepTrigger(b, e, a, b.time);
      a.off = b.on('enemyLeak', ({ enemy }) => {
        if (enemy !== e || a.boomed) return;
        a.boomed = true;
        b.off(a.off);
        fireExitBoom(b, e);
      });
    },
    tick(b, e, a, dt) {
      if (isControlled(e)) {
        if (a.active) stop(b, e, a);
        return;
      }
      if (!a.active) {
        a.active = true;
        a.elapsed = 0;
        a.triggers = 0;
        stepTrigger(b, e, a, b.time);
        return;
      }
      a.elapsed += dt;
      while (a.elapsed + 1e-9 >= p.interval && a.triggers < p.limit) {
        a.elapsed -= p.interval;
        stepTrigger(b, e, a, b.time - a.elapsed);
      }
    },
    death(_c, b, e, a) {
      if (e.removeReason !== 'leak' && a.off) b.off(a.off);
    },
  };
}

function validate(p) {
  const pos = v => Number.isFinite(v) && v > 0;
  const nn = v => Number.isFinite(v) && v >= 0;
  if (!p || !nn(p.predelay) || !pos(p.interval) || !pos(p.increase)
    || !Number.isSafeInteger(p.limit) || p.limit < 1 || p.limit > 1000 || !pos(p.exitScale)) {
    throw Error('Invalid Holy Automaton parameters');
  }
}
skzirnAutomaton.validate = validate;
