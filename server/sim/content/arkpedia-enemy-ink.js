// SPDX-License-Identifier: GPL-3.0-or-later
// The ink event's enemies (kinds inkGiver, inkArcher, inkWarden, inkCarrier, inkWriter, inkCook, inkThief, inkFish).
// Reviewed in shared/arkpedia/enemy-ink-features.js. The printing itself is arkpedia-stage-ink.js.
//
// An ability's object is also its state: no state field takes the name of a hook or of the engine's skill clock.
import { ordinaryEnemyAttackSequence, validateEnemyAttackAnimation } from './arkpedia-enemy-attack-sequence.js';

const live = u => !!u && u.alive && u.deployed !== false && !u.hidden;
const grounded = u => !(u.flying || u.isFlying || u.s?.flags?.flying);
const BOOST = 'enemy_tjgxb[buff]';

/** 操戈: another enemy within its radius gains a layer of its stats, and it dies. */
export function inkGiver(p) {
  if (!(p?.radius > 0 && Number.isSafeInteger(p.max) && p.max >= 1 && p.atk > 0 && p.def > 0 && p.res > 0 && Array.isArray(p.family))) throw Error('Invalid ink giver parameters');
  // PRTS: a normal or elite enemy that is no 操戈, on the ground.
  const takes = (e, u) => u !== e && live(u) && u.side === 'enemy' && u.kind !== 'device' && grounded(u) && !p.family.includes(u.defId)
    && ['NORMAL', 'ELITE'].includes(u.def?.rank ?? u.def?.raw?.rank ?? 'NORMAL') && (u.mem.inkBoost?.layers ?? 0) < p.max
    && Math.hypot(u.x - e.x, u.y - e.y) <= p.radius + 1e-9;
  return {
    spawn(b, e, a) { a.given = false; },
    tick(b, e, a) {
      if (!e.alive || a.given) return;
      const u = b.enemies.filter(x => takes(e, x)).sort((m, n) => Math.hypot(m.x - e.x, m.y - e.y) - Math.hypot(n.x - e.x, n.y - e.y) || m.spawnSeq - n.spawnSeq)[0];
      if (!u) return;
      // The first layer's numbers are kept: each further layer repeats them, whoever gives it.
      const boost = u.mem.inkBoost ??= { layers: 0, atk: e.s.atk * p.atk, def: e.s.def * p.def, res: e.s.res * p.res };
      boost.layers += 1; a.given = true;
      b.addBuff(u, { key: BOOST, persist: true, visible: true, refresh: 'replace', source: e,
        mods: { atkFlat: boost.atk * boost.layers, defFlat: boost.def * boost.layers, resFlat: boost.res * boost.layers } });
      b.kill(e, null);
    },
  };
}

/** 挽弓: three shots an attack; at equal taunt a unit standing on a character tile goes first. */
export function inkArcher(p) {
  const animation = { clip: p?.clip, duration: p?.duration, releases: p?.releases };
  validateEnemyAttackAnimation(animation);
  if (animation.releases.length !== 3 || !(p.speed > 0)) throw Error('Invalid ink archer parameters');
  // Simplification: each shot lands as it is released (the projectile flies 10 tiles a second over at most its 1.9 range).
  const sequence = ordinaryEnemyAttackSequence(() => animation, (b, e, u, c) =>
    b.dealDamage(e, u, { amount: e.s.atk, type: 'phys', isAttack: true, isSkill: false, attackId: c.attackId, applyWay: 'ranged', tags: ['inkArcher'] }));
  return { ...sequence,
    spawn(b, e, a) {
      sequence.spawn(b, e, a);
      const marked = u => (b.stageInk?.onTile(u) ? 1 : 0);
      e.profile.sameTauntPriority = (x, y) => marked(y) - marked(x);
      e.def = { ...e.def, attackAnim: { dur: animation.duration, hit: animation.releases[0] } };
    } };
}

/** 拔山: the stamp's damage to it is scaled. (That it stops a print is the system's own list.) */
export function inkWarden(p) {
  if (!(p?.scale > 0 && p.scale < 1)) throw Error('Invalid ink warden parameters');
  return { spawn(b, e) { e.mem.inkStampScale = p.scale; } };
}

/** 饷事: a friendly unit; at its route's end it gives DP. */
export function inkCarrier(p) {
  if (!(Number.isSafeInteger(p?.dp) && p.dp > 0)) throw Error('Invalid ink carrier parameters');
  return {
    spawn(b, e, a) {
      e.profile.noAttack = true; e.profile.neutralExit = true; e.profile.holdsBattle = false; e.lpr = 0; a.paid = false;
      // The exit's own event: the listener is taken off once it has fired, or when the unit dies on the way.
      a.off = b.on('enemyLeak', ({ enemy }) => {
        if (enemy !== e || a.paid) return; a.paid = true; b.addDp('arkpedia', p.dp); b.off(a.off);
        // A contract (rules.inkExitBranch): at the exit the level's branch runs once more.
        const branch = b.stageCardRules?.inkExitBranch?.[e.defId];
        if (branch) b.stageBranches.advanceUnmanaged(branch);
      });
    },
    death(c, b, e, a) { if (e.removeReason !== 'leak') b.off(a.off); },
  };
}

/** 挟潮, 扶潮: on the first empty character tile it stands on, it stops and writes its character there. Once.
 * 扶潮 (`plain`) does not write on a special tile. */
export function inkWriter(p) {
  if (!(p?.interval > 0 && p.duration > p.at && p.at > 0 && p.from === 'Empty' && ['Camp', 'Anchor'].includes(p.to) && typeof (p.plain ?? false) === 'boolean')) throw Error('Invalid ink writer parameters');
  const CAST = 'enemy_tjgsfj[write]';
  const here = (b, e) => { const row = Math.round(e.y), col = Math.round(e.x); return b.stageInk?.character(row, col) === p.from && !(p.plain && b.stageInk.special(row, col)) ? [row, col] : null; };
  return {
    spawn(b, e, a) { a.writable = true; a.wait = p.interval; a.cast = null; },
    tick(b, e, a, dt) {
      if (!e.alive || !a.writable) return;
      if (a.cast) {
        const before = a.cast.t; a.cast.t += dt;
        // The clip's event: the tile takes the character if it is still empty, and the writer is done for good.
        if (before < p.at - 1e-9 && a.cast.t >= p.at - 1e-9) { const at = here(b, e); if (at && b.stageInk.write(at[0], at[1], p.to)) a.writable = false; }
        if (a.cast.t >= p.duration - 1e-9) a.cast = null;
        return;
      }
      a.wait -= dt;
      if (a.wait > 1e-9) return;
      a.wait += p.interval;
      if (!here(b, e)) return;
      a.cast = { t: 0 };
      b.addBuff(e, { key: CAST, duration: p.duration, persist: true, flags: { noMove: true, disarm: true } });
      e.mem.regularFormVisual = { clip: p.clip, loop: false };
    },
  };
}

/** 云中墨贼: over the first tile with a character it stops and casts; at `at` the tile is emptied, and when the cast
 * ends it is slower for good. A cast that took nothing leaves it its chance. */
export function inkThief(p) {
  if (!(p?.interval > 0 && p.duration > p.at && p.at > 0 && p.speed > 0 && p.speed < 1)) throw Error('Invalid ink thief parameters');
  const CAST = 'enemy_tjgtsz[erase]', SLOW = 'enemy_tjgtsz_debuff[move_speed]';
  const here = (b, e) => { const row = Math.round(e.y), col = Math.round(e.x); return b.stageInk?.takeable(row, col) ? [row, col] : null; };
  return {
    spawn(b, e, a) { a.erasable = true; a.wait = p.interval; a.cast = null; },
    tick(b, e, a, dt) {
      if (!e.alive) return;
      if (a.cast) {
        const before = a.cast.t; a.cast.t += dt;
        if (before < p.at - 1e-9 && a.cast.t >= p.at - 1e-9) { const at = here(b, e); if (at && b.stageInk.erase(at[0], at[1])) a.erasable = false; }
        if (a.cast.t >= p.duration - 1e-9) {
          a.cast = null;
          if (!a.erasable) {
            b.addBuff(e, { key: SLOW, persist: true, visible: true, mods: { moveMul: p.speed } }); e.mem.regularFormVisual = { clip: 'B_Move', loop: true };
            // A contract (rules.inkThiefAfterSteal): having taken a character it has more ATK, and a longer reach, for
            // good. [inference: at once, where the game looks once a second; the reach is its attack radius.]
            const more = b.stageCardRules?.inkThiefAfterSteal?.[e.defId];
            if (more) { b.addBuff(e, { key: 'crisisv2_tjgtsz_modify_attr', persist: true, visible: true, mods: { atkPct: more.atk } }); e.base.rangeRadius += more.range; }
          }
        }
        return;
      }
      if (!a.erasable) return;
      a.wait -= dt;
      if (a.wait > 1e-9) return;
      a.wait += p.interval;
      if (!here(b, e)) return;
      a.cast = { t: 0 };
      // [inference] it neither moves nor attacks while it casts.
      b.addBuff(e, { key: CAST, duration: p.duration, persist: true, flags: { noMove: true, disarm: true } });
      e.mem.regularFormVisual = { clip: 'A_Skill_Loop', loop: true };
    },
  };
}

/** 浪里玄条. As a beast it walks its route; stepping onto an empty character tile it dives (the tile is 占 for the dive,
 * then 鱼) and is in its character form: it cannot be hurt, blocked or moved, and every `interval` it goes one tile
 * on towards its next checkpoint. Onto a tile that is no character tile it surfaces and cannot dive for `cdNormal`.
 * Printed out of its tile it surfaces, is stunned, and cannot dive for `cdPrint`. */
export function inkFish(p) {
  if (!(p?.cdNormal > 0 && p.cdPrint > 0 && p.interval > 0 && p.stun > 0 && p.dive > 0 && p.surface > 0)) throw Error('Invalid ink fish parameters');
  const SHELL = { invulnerable: true, unblockable: true, noMove: true, disarm: true }, DIVE = 'enemy_tjgly_dive', FORM = 'enemy_tjgly_diving', OUT = 'enemy_tjgly_surface';
  const IMMUNE = ['stun', 'cold', 'frozen', 'silence', 'levitate', 'sleep', 'fear', 'palsy'];
  const at = e => [Math.round(e.y), Math.round(e.x)];
  // Left, right, down, up: a stage's row 0 is the bottom row.
  const STEPS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  /** The next MOVE checkpoint; one it already stands on is passed. */
  const goal = (e) => {
    const R = e.route, [r, c] = at(e);
    if (!R || !Array.isArray(R.legs)) return null;
    for (let i = Math.max(0, R.legIdx); i < R.legs.length; i++) {
      const L = R.legs[i];
      if (L.t !== 'move') continue;
      if (L.r === r && L.c === c && !L.final) { R.legIdx = i + 1; R.pts = null; R.waitLeft = null; continue; }
      return [L.r, L.c];
    }
    return null;
  };
  /** Steps to the goal from every ground tile; a tile with a character costs 1,000 [PRTS, the tile's page]. */
  const field = (b, target) => {
    const ink = b.stageInk, g = b.grid, dist = new Map([[`${target[0]},${target[1]}`, 0]]), todo = [[target[0], target[1], 0]];
    const cost = (r, c) => ink.tiles.has(`${r},${c}`) && ink.tiles.get(`${r},${c}`).character !== 'Empty' ? 1000 : 1;
    while (todo.length) {
      todo.sort((m, n) => m[2] - n[2]);
      const [r, c, d] = todo.shift();
      if (d > dist.get(`${r},${c}`)) continue;
      for (const [dr, dc] of STEPS) {
        const nr = r + dr, nc = c + dc, k = `${nr},${nc}`;
        if (!g.inRect(nr, nc) || !g.groundPassable(nr, nc, true)) continue;
        const nd = d + cost(r, c);
        if (nd < (dist.get(k) ?? Infinity)) { dist.set(k, nd); todo.push([nr, nc, nd]); }
      }
    }
    return dist;
  };
  /** The tile it swims to: next to it, a ground tile nothing closes, a character tile only if empty; the shortest
   * way first, then a character tile, then left, right, down, up. None, if no such tile brings it nearer. [inference] */
  const next = (b, e) => {
    const ink = b.stageInk, target = goal(e), [r, c] = at(e);
    if (!target) return null;
    const dist = field(b, target), here = dist.get(`${r},${c}`) ?? Infinity;
    const list = STEPS.map(([dr, dc], order) => ({ row: r + dr, col: c + dc, order })).filter(t => b.grid.inRect(t.row, t.col) && b.grid.groundPassable(t.row, t.col)
      && (!ink.tiles.has(`${t.row},${t.col}`) || ink.character(t.row, t.col) === 'Empty'))
      .map(t => ({ ...t, far: dist.get(`${t.row},${t.col}`) ?? Infinity, tile: ink.tiles.has(`${t.row},${t.col}`) }))
      .filter(t => t.far < here || t.row === target[0] && t.col === target[1]);
    return list.sort((m, n) => m.far - n.far || Number(n.tile) - Number(m.tile) || m.order - n.order)[0] ?? null;
  };
  const surface = (b, e, a) => {
    b.removeBuff(e, DIVE); b.removeBuff(e, FORM);
    if (a.tile) { b.stageInk.swim(a.tile[0], a.tile[1], 'Empty', e); a.tile = null; }
    a.form = 'surfacing'; a.clock = 0;
    b.addBuff(e, { key: OUT, persist: true, flags: SHELL });
    e.mem.regularFormVisual = { clip: 'Skill_End', loop: false };
  };
  return {
    spawn(b, e, a) {
      a.form = 'beast'; a.wait = 0; a.clock = 0; a.tile = null; a.last = at(e).join(); a.swimLeft = 0; a.stunned = false; a.dead = false;
      e.mem.inkFish = {
        printed() { if (a.form !== 'fish') return; a.wait = p.cdPrint; a.stunned = true; surface(b, e, a); },
        cut() { if (a.dead) return; a.dead = true; for (const k of [DIVE, FORM, OUT]) b.removeBuff(e, k); a.tile = null; a.form = 'beast'; b.kill(e, null); },
      };
    },
    tick(b, e, a, dt) {
      if (!e.alive || a.dead || !b.stageInk?.rule) return;
      a.wait = Math.max(0, a.wait - dt);
      if (a.form === 'beast') {
        const [r, c] = at(e), k = `${r},${c}`;
        if (k === a.last) return;
        a.last = k;
        if (a.wait > 1e-9 || !b.stageInk.swim(r, c, 'Pure', e)) return;
        a.form = 'diving'; a.clock = 0; a.tile = [r, c];
        b.addBuff(e, { key: DIVE, persist: true, flags: SHELL });
        e.mem.regularFormVisual = { clip: 'Skill_Begin', loop: false };
      } else if (a.form === 'diving') {
        a.clock += dt;
        if (a.clock < p.dive - 1e-9) return;
        b.removeBuff(e, DIVE);
        e.x = a.tile[1]; e.y = a.tile[0]; if (e.route) e.route.pts = null;
        b.stageInk.swim(a.tile[0], a.tile[1], 'Carp', e);
        a.form = 'fish'; a.swimLeft = p.interval;
        b.addBuff(e, { key: FORM, persist: true, visible: true, flags: SHELL, immune: IMMUNE });
        b.releaseBlocked?.(e);
      } else if (a.form === 'fish') {
        a.swimLeft -= dt;
        if (a.swimLeft > 1e-9) return;
        a.swimLeft += p.interval;
        const to = next(b, e);
        if (!to) return;
        b.stageInk.swim(a.tile[0], a.tile[1], 'Empty', e);
        e.x = to.col; e.y = to.row; if (e.route) e.route.pts = null; a.last = `${to.row},${to.col}`;
        if (to.tile && b.stageInk.swim(to.row, to.col, 'Pure', e) && b.stageInk.swim(to.row, to.col, 'Carp', e)) { a.tile = [to.row, to.col]; return; }
        a.tile = null; a.wait = p.cdNormal; surface(b, e, a);
      } else if (a.form === 'surfacing') {
        a.clock += dt;
        if (a.clock < p.surface - 1e-9) return;
        b.removeBuff(e, OUT); a.form = 'beast'; a.last = at(e).join();
        if (a.stunned) { a.stunned = false; b.applyStatus(e, 'stun', { duration: p.stun, source: null }); }
      }
    },
    death(c, b, e, a) { a.dead = true; if (a.tile) { b.stageInk?.swim(a.tile[0], a.tile[1], 'Empty', e); a.tile = null; } },
  };
}

/** 炊事: a friendly unit; the first operator within its radius gains SP and it leaves. */
export function inkCook(p) {
  if (!(p?.radius > 0 && Number.isSafeInteger(p.sp) && p.sp > 0)) throw Error('Invalid ink cook parameters');
  const near = (e, u) => live(u) && u.kind === 'op' && Math.hypot(u.x - e.x, u.y - e.y) <= p.radius + 1e-9;
  return {
    spawn(b, e) { e.profile.noAttack = true; e.profile.neutralExit = true; e.profile.holdsBattle = false; e.lpr = 0; },
    tick(b, e) {
      if (!e.alive) return;
      const u = b.allyUnits.filter(x => near(e, x)).sort((m, n) => Math.hypot(m.x - e.x, m.y - e.y) - Math.hypot(n.x - e.x, n.y - e.y) || m.deploySeq - n.deploySeq)[0];
      if (!u) return;
      u.skill?.gainSp(p.sp, 'external');
      b.kill(e, null);
    },
  };
}
