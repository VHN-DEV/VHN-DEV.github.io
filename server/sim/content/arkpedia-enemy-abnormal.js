// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 16's Abnormal creatures (kind minerBarrier). Every number arrives in `p` from the reviewed contract
// (shared/arkpedia/enemy-abnormal-features.js).
// - It appears with a barrier of `ratio` x max HP. Only a Miner Guerrilla's Physical damage is taken from it; when it
//   is empty the barrier is gone for good.
// - While it holds: taunt +`taunt`, attack speed +`aspd` and the immunities in `immune` (where given), and Physical
//   and Arts damage that does not come from a Miner Guerrilla is reduced by `reduction`.
// - `answer` (the Slug): damage with a source that is a unit, not a placed device, is answered with that much Arts
//   damage to the source. If the source cannot be answered (untargetable or invulnerable), that hit is neither
//   absorbed nor reduced.
// What a Miner Guerrilla's hit would deal is worked out here from its amount and this unit's DEF, the engine's
// ordinary Physical rule, before the barrier takes it.
const BARRIER = 'ab:minerBarrier';

export function minerBarrier(p) {
  if (!(p?.ratio > 0 && p.ratio < 1 && p.reduction > 0 && p.reduction < 1 && p.taunt >= 0)
    || p.answer !== undefined && !(p.answer > 0) || p.aspd !== undefined && !(p.aspd > 0) || p.immune !== undefined && !Array.isArray(p.immune))
    throw Error('Invalid miner barrier parameters');
  const end = (b, e, a, ab) => {
    a.pool = 0; a.broken = true;
    b.removeBuff(e, BARRIER);
    for (const s of a.granted) ab.immune.delete(s);
    b.fx('shieldBreak', { x: e.x, y: e.y, id: e.id });
  };
  return {
    spawn(b, e, a, ab) {
      Object.assign(a, { pool: e.s.maxHp * p.ratio, broken: false, answers: 0, granted: [] });
      b.addBuff(e, { key: BARRIER, persist: true, visible: true, mods: { taunt: p.taunt, ...(p.aspd ? { aspd: p.aspd } : {}) } });
      if (p.immune && ab) { ab.immune ??= new Set(); for (const s of p.immune) if (!ab.immune.has(s)) { ab.immune.add(s); a.granted.push(s); } }
    },
    hitIn(c, b, e, a, ab) {
      if (a.broken || c.dmg.cancel) return false;
      const src = c.source, dmg = c.dmg;
      if (p.answer && src && src !== e && src.kind !== 'device') {
        const f = src.s?.flags ?? {};
        if (!src.alive || f.untargetable || f.invulnerable || f.invincible) return false;
        a.answers += 1;
        b.dealDamage(null, src, { amount: p.answer, type: 'arts', applyWay: 'none', tags: ['barrierAnswer'] });
      }
      if (src?.mem?.minerGuerrilla) {
        if (dmg.type !== 'phys') return false;
        const amount = dmg.amount, due = Math.max(amount - e.s.def, amount * .05) * (dmg.mul ?? 1);
        if (due <= a.pool + 1e-9) { a.pool = Math.max(0, a.pool - due); dmg.cancel = true; }
        else {
          // The rest of the hit goes through: the amount that leaves that much after DEF.
          const rest = (due - a.pool) / (dmg.mul ?? 1);
          dmg.amount = rest + e.s.def; a.pool = 0;
        }
        if (a.pool <= 1e-9) end(b, e, a, ab);
        return false;
      }
      if (dmg.type === 'phys' || dmg.type === 'arts') dmg.mul = (dmg.mul ?? 1) * (1 - p.reduction);
      return false;
    },
  };
}
