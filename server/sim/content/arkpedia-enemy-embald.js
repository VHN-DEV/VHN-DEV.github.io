// SPDX-License-Identifier: GPL-3.0-or-later
// The Emperor's Blade in R8-11 (enemy_1115_embald). Numbers arrive in `p` from the reviewed contract
// (shared/arkpedia/enemy-embald-features.js).
const CAST = 'ab:embaldCast';

const liveNeutralGround = (u, mark) => u?.alive && u.deployed !== false && !u.hidden
  && !u.isFlying && !u.s.flags.untargetable && !u.s.flags.targetFree && !u.s.flags.sleep
  && !!u.findBuff(mark);

const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

export function embald(p) {
  validate(p);
  const targets = (b, e) => (b.neutralUnits ?? [])
    .filter(u => liveNeutralGround(u, p.targetMark))
    .sort((a, b) => dist2(e, a) - dist2(e, b));

  const syncInvincible = (b, e) => {
    const silenced = !!e.s.flags.silence;
    const has = !!e.findBuff(p.buffs.invincible);
    if (silenced && has) b.removeBuff(e, p.buffs.invincible);
    else if (!silenced && !has) b.addBuff(e, { key: p.buffs.invincible, persist: true, flags: { invulnerable: true, untargetable: true } });
  };

  const finish = (b, e, a) => {
    a.cast = null;
    e.skillAnimUntil = b.time;
    b.removeBuff(e, CAST);
  };

  return {
    spawn(b, e, a) {
      a.left = p.skill.initial;
      a.cast = null;
      e.profile.noAttack = true;
      e.def = { ...e.def, immune: new Set([...(e.def.immune ?? []), 'sleep']) };
      b.addBuff(e, { key: p.buffs.blockFree, persist: true, flags: { unblockable: true, noDisplace: true } });
      syncInvincible(b, e);
    },
    tick(b, e, a, dt) {
      syncInvincible(b, e);
      a.left -= dt;
      if (a.cast) {
        if (!e.canAct || e.s.flags.silence) { finish(b, e, a); return; }
        const cast = a.cast;
        cast.elapsed += dt * e.s.slowDownRate;
        if (!cast.released && cast.elapsed + 1e-9 >= p.skill.anim.hit) {
          cast.released = true;
          const target = targets(b, e)[0];
          if (target) {
            b.addBuff(target, {
              key: p.buffs.weaken,
              source: e,
              persist: true,
              refresh: 'replace',
              visible: true,
              mods: { defMul: 1 + p.skill.def, resMul: 1 + p.skill.res },
            });
          }
        }
        e.skillAnimUntil = b.time + Math.max(0, p.skill.anim.dur - cast.elapsed) / Math.max(.001, e.s.slowDownRate);
        if (cast.elapsed + 1e-9 >= p.skill.anim.dur) finish(b, e, a);
        return;
      }
      if (a.left > 1e-9 || !e.canAct || e.s.flags.silence || !targets(b, e).length) return;
      a.left = p.skill.cooldown;
      a.cast = { elapsed: 0, released: false };
      e.skillAnimUntil = b.time + p.skill.anim.dur;
      b.addBuff(e, { key: CAST, flags: { noMove: true } });
    },
    status(_c, b, e, a) {
      syncInvincible(b, e);
      if (a.cast && (!e.canAct || e.s.flags.silence)) finish(b, e, a);
    },
  };
}

function validate(p) {
  const pos = v => Number.isFinite(v) && v > 0;
  const nonNeg = v => Number.isFinite(v) && v >= 0;
  if (!p?.skill || !pos(p.skill.cooldown) || !nonNeg(p.skill.initial)
    || !Number.isFinite(p.skill.def) || !Number.isFinite(p.skill.res)
    || !pos(p.skill.anim?.dur) || !pos(p.skill.anim?.hit) || p.skill.anim.hit > p.skill.anim.dur
    || !p.buffs?.blockFree || !p.buffs?.invincible || !p.buffs?.weaken || !p.targetMark) {
    throw Error("Emperor's Blade R8-11 runtime requires validated parameters");
  }
}
