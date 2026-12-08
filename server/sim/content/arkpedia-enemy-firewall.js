// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17's firewall bosses (kind firewallBoss): AMa-10 and its two copies. Reviewed in shared/arkpedia/enemy-firewall-features.js.
// The wall itself (its sides, the deploy ban, its holes) is kept by arkpedia-stage-mainline17.js.
//
// An ability's object is also its state: no state field takes the name of a hook (`attack`, `blocked`, `killed`,
// `status`, `before`, `taken`, ...) or of the engine's skill clock (`cd`, `left`, `fire`).
import { timedEnemyCasts } from './arkpedia-enemy-timed-casts.js';
import { blinkToNextCheckpoint } from './arkpedia-enemy-awaken.js';
import { rebirthCleanse } from './arkpedia-enemy-forms.js';
import { evadesGround, airBlockMode, sortAllyTargets } from '../targeting.js';
import { ALLY_COLLIDER_RADIUS } from '../constants.js';
import { segmentCircleEntry } from '../projectile-collision.js';

const live = u => !!u && u.alive && u.deployed !== false;
const BOUND = 'firewallBoss:bound', SAME = 'firewallBoss:sameTarget', FLOOD = 'firewallBoss:flood', FAKE = 'firewallBoss:fakeDeath', BLINKING = 'firewallBoss:blinking';
/** A copy that is being reborn or lies in its fake death (`unit.mem.fakeDeath`). */
export const inFakeDeath = u => !!u?.mem?.fakeDeath;

// ----- Torrent Shock (enemy_muama_line_buff): Stun, and True damage each second, for as long as it lasts -----
const floods = b => {
  if (b._firewallFloods) return b._firewallFloods;
  const held = b._firewallFloods = new Map();
  b.on('tick', ({ dt }) => {
    for (const [u, d] of held) {
      if (!live(u) || u.deploySeq !== d.life) { held.delete(u); continue; }
      d.left -= dt; d.t += dt;
      while (d.t + 1e-9 >= d.every && d.ticks < d.count && u.alive) {
        d.t -= d.every; d.ticks += 1;
        b.dealDamage(d.source?.alive ? d.source : null, u, { amount: d.value, type: 'true', canDodge: false, applyWay: 'none',
          ...(d.source?.alive ? {} : { sourceless: true }), tags: ['firewallBoss', 'firewallBoss:flood'] });
      }
      if (d.left <= 1e-9 || !u.alive) { held.delete(u); if (u.alive) b.removeBuff(u, FLOOD); }
    }
  });
  return held;
};
/** One at a time on a unit; a new one replaces it. The Stun is the engine's own status (immunity and resistance apply,
 * and it never follows a unit off the field). Simplification: the game has one buff for both, so what shortens or
 * refuses its Stun there does the same to its damage; here the damage always runs its full time. */
export function tormentWithFlood(b, e, u, { seconds, value, every }) {
  floods(b).set(u, { left: seconds, t: 0, ticks: 0, count: Math.floor(seconds / every + 1e-9), every, value, source: e, life: u.deploySeq });
  b.addBuff(u, { key: FLOOD, duration: seconds, refresh: 'replace', visible: true, source: e });
  b.applyStatus(u, 'stun', { duration: seconds, source: e });
}

export function firewallBoss(p) {
  if (!(p?.sameTarget?.atk > 0 && p.sameTarget.max >= 1 && p.cut > 0 && p.cut < 1 && p.shot?.speed > 0 && p.shot.radius > 0 && p.shot.life > 0 && p.shot.every > 0
    && p.shot.fire > 0 && p.shot.duration > p.shot.fire && [p.rows, p.columns].every(s => s?.cooldown > 0 && s.init >= 0 && s.stun > 0 && s.value > 0)
    && p.blink?.cooldown > 0 && p.blink.init >= 0 && p.blink.before > 0 && p.blink.after > 0 && p.blink.reset >= 0
    && (p.twin == null || typeof p.twin.other === 'string' && p.twin.delay > 0 && p.twin.hp > 0 && p.twin.hp < 1 && p.twin.heal > 0 && p.twin.full > 0 && p.twin.full <= 1 && p.twin.every > 0))) throw Error('Invalid firewall boss parameters');
  // What a shot may stop at: a ground unit of the players' side, whether or not it can be selected.
  const struck = (b, e) => b.allyUnits.filter(u => live(u) && !u.hidden && !airBlockMode(u) && !evadesGround(e, u));
  // A ground unit of the players' side inside its three rows (columns), anywhere along them.
  const inBand = (b, e, vertical) => sortAllyTargets(e, struck(b, e).filter(u => !u.s.flags.untargetable && Math.abs((vertical ? u.x - e.x : u.y - e.y)) <= 1.5 + 1e-9));
  const volley = (b, e, a, spec, vertical, target) => {
    const toward = Math.sign(vertical ? target.y - e.y : target.x - e.x) || 1, reach = p.shot.speed * p.shot.life, attackId = ++b._attackSeq, amount = e.s.atk;
    a.volleys += 1;
    for (const k of [-1, 0, 1]) {
      const from = vertical ? { x: e.x + k, y: e.y } : { x: e.x, y: e.y + k };
      const to = vertical ? { x: from.x, y: from.y + toward * reach } : { x: from.x + toward * reach, y: from.y };
      b.addProjectile({ from, source: e, to, speed: p.shot.speed, maxAge: p.shot.life, expireInPlace: true, visual: 'bolt', data: { firewallShot: true },
        onMove({ projectile: shot, previous, x, y }) {
          const end = { x, y };
          const first = struck(b, e).flatMap(u => { const t = segmentCircleEntry(previous, end, u, p.shot.radius + ALLY_COLLIDER_RADIUS); return t == null ? [] : [{ u, t }]; })
            .sort((m, n) => m.t - n.t || m.u.deploySeq - n.u.deploySeq)[0];
          if (!first) { if (shot.age >= shot.maxAge - 1e-9) shot.removed = true; return; }
          shot.x = previous.x + (end.x - previous.x) * first.t; shot.y = previous.y + (end.y - previous.y) * first.t; shot.removed = true;
          a.shotHits += 1;
          b.dealDamage(e.alive ? e : null, first.u, { amount, type: 'phys', isAttack: true, attackId, applyWay: 'ranged', ...(e.alive ? {} : { sourceless: true }), tags: ['firewallBoss', 'firewallBoss:shot'] });
          if (live(first.u)) tormentWithFlood(b, e, first.u, { seconds: spec.stun, value: spec.value, every: p.shot.every });
        } });
    }
  };
  const lineCast = (spec, vertical) => ({ initial: spec.init, cooldown: spec.cooldown, clip: 'Skill_Begin', duration: p.shot.duration, release: p.shot.fire,
    select: (b, e) => inBand(b, e, vertical).slice(0, 1),
    fire(b, e, targets) { const a = e.mem.ab.list.find(x => 'volleys' in x), t = targets[0]; if (a && t) volley(b, e, a, spec, vertical, t); } });
  const casts = timedEnemyCasts([lineCast(p.rows, false), lineCast(p.columns, true),
    // Blink: to the next checkpoint of its route, never to its end; with none left it stays (`_toEndIfNoCheckpoint` false).
    // Silence does not stop it (`_ignoreSilence`).
    { silenceable: false, initial: p.blink.init, cooldown: p.blink.cooldown, clip: 'Move', duration: p.blink.before + p.blink.after, release: p.blink.before,
      select: (b, e) => e.route?.legs?.slice(Math.max(0, e.route.legIdx)).some(l => l.t === 'move' && !l.final) ? [e] : [],
      // PRTS: the blink protects it for the whole 3.5 s: invincible, unblockable, not to be moved (it never is).
      start(b, e, c, a) { a.blinks += 1; b.addBuff(e, { key: BLINKING, visible: true, flags: { invulnerable: true, unblockable: true } }); },
      fire(b, e) {
        const a = e.mem.ab.list.find(x => 'volleys' in x);
        if (!blinkToNextCheckpoint(e)) return;
        // The levels put its last checkpoint on its route's end: there it has arrived, and leaves when the blink is over. [inference]
        const next = e.route.legs[e.route.legIdx];
        a.arrived = !!next?.final && Math.abs(next.c - e.x) < 1e-6 && Math.abs(next.r - e.y) < 1e-6;
        if (e.blockedBy) b._unblock(e);
        if (e.mem.regularFormVisual) e.mem.regularFormVisual = { clip: 'Start', loop: false, speed: 1, playId: `firewallBoss:${e.id}:${a.blinks}` };
        // enemy_muama_blink: its tile changed, so 0.1 s later its wall is whole again around it.
        b.after(p.blink.reset, () => { if (e.alive) b.stageMainline17?.resetFirewall(e); }, { owner: e });
      },
      finish(b, e) { b.removeBuff(e, BLINKING); } }],
  { silenceable: true, canCast: (b, e) => !inFakeDeath(e) });
  // ----- the copies' fake death -----
  const gone = (b, e, a) => {
    a.ended = true; e.mem.fakeDeath = null; e.mem.regularHideHp = false; e.mem.regularFormVisual = null;
    b.removeBuff(e, FAKE); b.kill(e, null);
  };
  const rise = (b, e, a, d) => {
    e.mem.fakeDeath = null; e.mem.regularHideHp = false; e.mem.regularFormVisual = null; a.rises += 1;
    b.removeBuff(e, FAKE); e.profile.noAttack = d.noAttack; e.atkCd = 0;
  };
  const lieDown = (b, e, a, dt) => {
    const d = e.mem.fakeDeath, max = e.s.maxHp;
    d.t += dt;
    if (d.phase === 'reborn') {
      if (d.t + 1e-9 < p.twin.delay) return;
      d.phase = 'fake'; d.t -= p.twin.delay; e.hp = Math.max(1, max * p.twin.hp);
      // enemy_mutin_mark_alive: its mark on the other copy gives it `ally_alive` unless that one is itself being reborn.
      const other = b.enemies.find(x => x !== e && x.alive && x.deployed !== false && x.defId === p.twin.other);
      d.other = other && !inFakeDeath(other) ? other : null;
      return;
    }
    // The mark ends when the other copy is knocked out or leaves: a marker in its fake death is killed for good.
    if (d.other && (!d.other.alive || d.other.deployed === false || inFakeDeath(d.other))) { gone(b, e, a); return; }
    while (d.t + 1e-9 >= p.twin.every) {
      d.t -= p.twin.every;
      if (!d.other) { gone(b, e, a); return; }
      e.hp = Math.min(max, e.hp + max * p.twin.heal);
      if (e.hp + 1e-6 >= max * p.twin.full) { rise(b, e, a, d); return; }
    }
  };
  return {
    ...(p.twin ? { killed(c, b, e, a) {
      if (a.ended) return false;
      // In its fake death nothing but the link ends it.
      if (inFakeDeath(e)) { e.hp = Math.max(1, e.hp); return true; }
      a.falls += 1;
      e.mem.fakeDeath = { phase: 'reborn', t: 0, other: null, noAttack: e.profile.noAttack };
      rebirthCleanse(b, e);
      e.hp = 1; e.profile.noAttack = true;
      if (e.blockedBy) b._unblock(e);
      // Mode 1's flags: invincible, unblockable, bound (it is bound already). Its wall and its same-target ATK stay.
      b.addBuff(e, { key: FAKE, persist: true, visible: true, flags: { invulnerable: true, unblockable: true } });
      e.mem.regularHideHp = true; e.mem.regularFormVisual = { clip: 'Stun_Loop', loop: true, speed: 1, playId: `firewallBoss:fake:${e.id}:${a.falls}` };
      return true;
    } } : {}),
    spawn(b, e, a) {
      casts.spawn(b, e, a);
      a.volleys = 0; a.shotHits = 0; a.blinks = 0; a.stacks = 0; a.lastTarget = null; a.cutHits = 0; a.falls = 0; a.rises = 0; a.ended = false; a.arrived = false;
      // It cannot move or be moved.
      b.addBuff(e, { key: BOUND, persist: true, flags: { noMove: true, noDisplace: true } });
      // Outside the chapter's boss system it has no wall (a plain battle that only sends it).
      if (b.stageMainline17?.rules?.mainline17Boss === true) b.stageMainline17.registerFirewall(e);
      // enemy_muama_t[damage_resistance]: Physical or Arts damage whose source stands behind a standing wall is cut.
      a.offCut = b.on('damageFinal', ctx => {
        if (ctx.target !== e || !ctx.source || !['phys', 'arts'].includes(ctx.dmg?.type)) return;
        if (b.stageMainline17?.wallBetween(e, ctx.source)) { ctx.amount *= p.cut; a.cutHits += 1; }
      }, { owner: e });
      // SameTargetAtkUp: each attack on the target of the one before adds one; an attack on another loses them all.
      // (The class is code, not a template: that the first attack on a target is a plain one is PRTS's "each attack".)
      a.offBefore = b.on('beforeAttack', ctx => {
        if (ctx.attacker !== e || ctx.isSkill) return;
        const t = ctx.targets?.[0] ?? null;
        a.stacks = t && t === a.lastTarget ? Math.min(p.sameTarget.max, a.stacks + 1) : 0; a.lastTarget = t;
        if (a.stacks) b.addBuff(e, { key: SAME, persist: true, visible: true, refresh: 'replace', mods: { atkFlat: p.sameTarget.atk * a.stacks } });
        else b.removeBuff(e, SAME);
      }, { owner: e });
    },
    tick(b, e, a, dt) {
      // Its skills' clocks run on in its fake death (the helper only refuses to start one). [inference]
      casts.tick(b, e, a, dt);
      if (inFakeDeath(e) && e.alive) lieDown(b, e, a, dt);
      else if (a.arrived && !a.cast && e.alive) b.leak(e);
    },
    status(c, b, e, a) { casts.status(c, b, e, a); },
    death(c, b, e, a) { casts.death(c, b, e, a); b.off(a.offCut); b.off(a.offBefore); b.removeBuff(e, BLINKING); },
  };
}
