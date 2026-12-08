// SPDX-License-Identifier: GPL-3.0-or-later
// 旺财 / 招财 ('Wealth'; kind wealthFrog). Reviewed in shared/arkpedia/enemy-wealth-features.js.
// An ability's object is also its state: no state field takes the name of a hook or of the engine's skill clock.
import { areaSelectable } from '../targeting.js';

const live = u => !!u && u.alive && u.deployed !== false && !u.hidden;
const CAST = 'enemy_cjfrog[cast]';

export function wealthFrog(p) {
  const ok = c => c && typeof c.clip === 'string' && c.duration > c.at && c.at > 0;
  if (!(p?.range > 0 && p.scale > 0 && ok(p.shot) && ok(p.preyClip) && p.prey?.radius > 0 && p.prey.cooldown > 0 && p.prey.initial >= 0 && Array.isArray(p.prey.ids)))
    throw Error('Invalid wealth frog parameters');
  const within = (e, u, r) => Math.hypot(u.x - e.x, u.y - e.y) <= r + 1e-9;
  // A unit of the players' side on the ground, the latest deployed first at equal taunt (an enemy's ordinary order).
  const marks = (b, e) => b.allies(null, { includeTargetableDevices: true }).filter(u => live(u) && areaSelectable(e, u) && !u.isFlying && within(e, u, p.range))
    .sort((m, n) => (n.s.tauntLevel ?? 0) - (m.s.tauntLevel ?? 0) || n.deploySeq - m.deploySeq).slice(0, p.targets ?? 1);
  const food = (b, e) => [...b.enemies, ...(b.neutralUnits ?? [])].filter(u => u !== e && live(u) && p.prey.ids.includes(u.defId) && !u.isFlying && within(e, u, p.prey.radius))
    .sort((m, n) => Math.hypot(m.x - e.x, m.y - e.y) - Math.hypot(n.x - e.x, n.y - e.y))[0] ?? null;
  const start = (b, e, a, kind, target, clip, more = []) => {
    a.cast = { kind, target, life: target.deploySeq ?? target.spawnSeq, t: 0, clip, done: false, more };
    b.addBuff(e, { key: CAST, persist: true, flags: { noMove: true } });
    e.mem.regularFormVisual = { clip: clip.clip, loop: false }; e.skillAnimUntil = b.time + clip.duration;
  };
  const coin = (e, a, has) => { a.coin = has; e.profile.noAttack = has; e.mem.wealthCoin = has; };
  return {
    // A contract (rules.wealthCoins): it starts with that many coins; a Prey still gives back one.
    spawn(b, e, a) { a.cast = null; a.wait = 0; a.preyLeft = p.prey.initial; a.spare = (b.stageCardRules?.wealthCoins?.[e.defId] ?? 1) - 1; coin(e, a, true); },
    tick(b, e, a, dt) {
      if (!e.alive) return;
      a.preyLeft = Math.max(0, a.preyLeft - dt); a.wait = Math.max(0, a.wait - dt);
      const c = a.cast;
      if (c) {
        if (!e.canAct) { a.cast = null; b.removeBuff(e, CAST); return; }
        const before = c.t; c.t += dt;
        if (before < c.clip.at - 1e-9 && c.t >= c.clip.at - 1e-9 && live(c.target) && (c.target.deploySeq ?? c.target.spawnSeq) === c.life) {
          c.done = true;
          // (A contract's second target: the next of the same order when the shot began. [inference])
          if (c.kind === 'shot') for (const u of [c.target, ...c.more.filter(x => live(x.u) && x.u.deploySeq === x.life).map(x => x.u)]) { if (e.alive && live(u)) b.dealDamage(e, u, { amount: e.s.atk * p.scale, type: 'phys', isAttack: true, isSkill: false, applyWay: 'ranged', tags: ['wealthCoin'] }); }
          else b.kill(c.target, null);
          if (!e.alive) return;
        }
        if (c.t < c.clip.duration - 1e-9) return;
        a.cast = null; b.removeBuff(e, CAST);
        // The shot that was fired costs the coin; a Prey that took something gives it back.
        if (c.done && c.kind === 'shot' && a.spare > 0) a.spare -= 1;
        else if (c.done) coin(e, a, c.kind !== 'shot');
        return;
      }
      if (!e.canAct || e.s.flags.disarm) return;
      if (a.coin) {
        if (a.wait > 1e-9) return;
        const [u, ...rest] = marks(b, e); if (!u) return;
        a.wait = e.s.interval; start(b, e, a, 'shot', u, p.shot, rest.map(x => ({ u: x, life: x.deploySeq })));
      } else if (a.preyLeft <= 1e-9) {
        const u = food(b, e); if (!u) return;
        a.preyLeft = p.prey.cooldown; start(b, e, a, 'prey', u, p.preyClip);
      }
    },
  };
}
