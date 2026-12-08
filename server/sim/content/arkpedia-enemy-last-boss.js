// SPDX-License-Identifier: GPL-3.0-or-later
// Chapter 17's last boss (kind lastBoss). Reviewed in shared/arkpedia/enemy-last-boss-features.js. Its wall and every
// hole (those on its sides and the one above it) are kept by arkpedia-stage-mainline17.js; this file says when they open
// and what breaking one does.
//
// An ability's object is also its state: no state field takes the name of a hook (`attack`, `blocked`, `killed`,
// `status`, `before`, `taken`, ...) or of the engine's skill clock (`cd`, `left`, `fire`).
import { tormentWithFlood } from './arkpedia-enemy-firewall.js';
import { evadesGround, airBlockMode } from '../targeting.js';
import { ALLY_COLLIDER_RADIUS } from '../constants.js';
import { segmentCircleEntry } from '../projectile-collision.js';

const live = u => !!u && u.alive && u.deployed !== false;
const BOUND = 'lastBoss:bound', WAITING = 'lastBoss:waiting';
const clockText = s => { const t = Math.max(0, Math.ceil(s - 1e-9)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };

export function lastBoss(p) {
  const pos = v => Number.isFinite(v) && v > 0;
  if (!(pos(p?.body?.w) && pos(p.body.h) && p.cut > 0 && p.cut < 1 && p.entry?.delay >= 0 && Array.isArray(p.entry.sides)
    && pos(p.flood?.cooldown) && p.flood.init >= 0 && pos(p.flood.stun) && pos(p.flood.value) && pos(p.flood.every) && pos(p.flood.speed) && pos(p.flood.radius) && pos(p.flood.life)
    && Number.isSafeInteger(p.flood.peel) && p.flood.peel >= 0 && pos(p.flood.fire) && p.flood.duration > p.flood.fire
    && p.step?.ratio > 0 && p.step.ratio < 1 && pos(p.step.every) && Number.isSafeInteger(p.step.strikes) && p.step.strikes >= 1 && pos(p.step.seconds) && p.step.heal > 0 && p.step.heal <= 1
    && pos(p.injured?.seconds) && p.injured.damage > 0 && p.injured.damage < 1 && p.end?.delay >= 0 && Number.isSafeInteger(p.end.strikes) && p.end.strikes >= 1 && pos(p.end.seconds)
    && pos(p.timeout?.seconds) && Number.isSafeInteger(p.timeout.life) && p.timeout.life > 0)) throw Error('Invalid last boss parameters');
  // What a shot may stop at: a ground unit of the players' side, whether or not it can be selected.
  const struck = (b, e) => b.allyUnits.filter(u => live(u) && !u.hidden && !airBlockMode(u) && !evadesGround(e, u));
  const ratio = e => e.hp / e.s.maxHp;
  const wait = (b, e) => b.addBuff(e, { key: WAITING, persist: true, visible: true, flags: { invulnerable: true } });
  const visual = (e, a, clip, loop) => { e.mem.regularFormVisual = clip ? { clip, loop, speed: 1, playId: `lastBoss:${e.id}:${++a.plays}` } : null; };
  /** One shot down each column but the board's outermost, from the top row: the first ground unit it meets is held. */
  const flood = (b, e, a) => {
    const R = b.grid.rect, top = R.r1;
    a.floods += 1;
    for (let col = R.c0 + p.flood.peel; col <= R.c1 - p.flood.peel; col++) {
      const from = { x: col, y: top }, to = { x: col, y: top - p.flood.speed * p.flood.life };
      b.addProjectile({ from, source: e, to, speed: p.flood.speed, maxAge: p.flood.life, expireInPlace: true, visual: 'bolt', data: { lastBossShot: true },
        onMove({ projectile: shot, previous, x, y }) {
          const end = { x, y };
          const first = struck(b, e).flatMap(u => { const t = segmentCircleEntry(previous, end, u, p.flood.radius + ALLY_COLLIDER_RADIUS); return t == null ? [] : [{ u, t }]; })
            .sort((m, n) => m.t - n.t || m.u.deploySeq - n.u.deploySeq)[0];
          if (!first) { if (shot.age >= shot.maxAge - 1e-9) shot.removed = true; return; }
          shot.x = previous.x + (end.x - previous.x) * first.t; shot.y = previous.y + (end.y - previous.y) * first.t; shot.removed = true;
          a.shotHits += 1;
          tormentWithFlood(b, e, first.u, { seconds: p.flood.stun, value: p.flood.value, every: p.flood.every });
        } });
    }
  };
  /** enemy_musnake_stun_buff: the hole above it was broken in time. */
  const injure = (b, e, a) => {
    b.removeBuff(e, WAITING); a.open = false; a.injuries += 1;
    a.casting = null; a.injuredLeft = p.injured.seconds;
    visual(e, a, 'Injured_Loop', true);
    b.dealDamage(null, e, { amount: e.s.maxHp * p.injured.damage, type: 'true', canDodge: false, applyWay: 'none', sourceless: true, tags: ['lastBoss', 'lastBoss:injured'] });
  };
  /** enemy_musnake_heal_buff: it was not. */
  const mend = (b, e, a) => {
    b.removeBuff(e, WAITING); a.open = false; a.heals += 1;
    e.hp = Math.min(e.s.maxHp, e.hp + e.s.maxHp * p.step.heal);
  };
  /** enemy_musnake_kill_self_buff: it is killed, and the wave it is in is over. Nothing left holds a last wave. */
  const fall = (b, e, a) => {
    a.final = true; b.removeBuff(e, WAITING);
    const waves = b.stageWaveScheduler, lastWave = !waves || waves.done || waves.wave >= waves.program.waves.length - 1;
    b.kill(e, null);
    waves?.skipCurrentWave?.();
    if (lastWave) for (const u of b.enemies) if (u.alive) u.profile.holdsBattle = false;
  };
  /** enemy_musnake_time_out: it leaves and the Life Points drop. */
  const leave = (b, e, a) => {
    a.final = true; b.removeBuff(e, WAITING);
    e.lpr = p.timeout.life; e.profile.cannotExit = false;
    b.leak(e);
  };
  return {
    killed(c, b, e, a) {
      if (a.final) return false;
      e.hp = Math.max(1, e.hp);
      if (!a.dying) { a.dying = true; a.dyingT = p.end.delay; a.open = false; wait(b, e); }
      return true;
    },
    spawn(b, e, a) {
      a.floodClock = p.flood.init; a.casting = null; a.injuredLeft = 0; a.mark = ratio(e); a.stepT = 0; a.open = false; a.dying = false; a.dyingT = null; a.final = false;
      a.timeLeft = p.timeout.seconds; a.entryT = p.entry.delay; a.floods = 0; a.shotHits = 0; a.steps = 0; a.heals = 0; a.injuries = 0; a.cutHits = 0; a.plays = 0;
      // A giant: it is hit anywhere on its rectangle. It does not attack, and cannot move or be moved.
      e.hitArea = Object.freeze({ w: p.body.w, h: p.body.h, dx: 0, dy: 0 }); e.profile.noAttack = true; e.attackControlEpoch = (e.attackControlEpoch ?? 0) + 1;
      b.addBuff(e, { key: BOUND, persist: true, flags: { noMove: true, noDisplace: true, unblockable: true } });
      const system = b.stageMainline17;
      if (system?.rules?.mainline17Boss === true) {
        const entry = system.registerFirewall(e);
        entry.note = () => `Leaves in ${clockText(a.timeLeft)}`;
      }
      a.offCut = b.on('damageFinal', ctx => {
        if (ctx.target !== e || !ctx.source || !['phys', 'arts'].includes(ctx.dmg?.type)) return;
        if (system?.wallBetween(e, ctx.source)) { ctx.amount *= p.cut; a.cutHits += 1; }
      }, { owner: e });
      // `_immuneStunWhenAffecting`: no Stun while it casts its flood.
      a.offStun = b.on('beforeStatus', c => { if (c.target === e && a.casting && c.status === 'stun') c.cancel = true; }, { owner: e });
    },
    tick(b, e, a, dt) {
      if (!e.alive || a.final) return;
      const system = b.stageMainline17;
      a.timeLeft -= dt;
      if (a.timeLeft <= 1e-9) { leave(b, e, a); return; }
      if (a.entryT != null) { a.entryT -= dt; if (a.entryT <= 1e-9) { a.entryT = null; system?.openSideHoles(e, p.entry.sides); } }
      // Its flood: the clock runs on whatever it is doing; a cast under way goes on.
      a.floodClock -= dt;
      if (a.casting) {
        a.casting.t += dt;
        if (!a.casting.released && a.casting.t + 1e-9 >= p.flood.fire) { a.casting.released = true; flood(b, e, a); }
        if (a.casting && a.casting.t + 1e-9 >= p.flood.duration) { a.casting = null; visual(e, a, null); }
      }
      if (a.dying) {
        if (a.dyingT != null) { a.dyingT -= dt; if (a.dyingT <= 1e-9) { a.dyingT = null;
          if (!system?.openHeadHole(e, { strikes: p.end.strikes, seconds: p.end.seconds, onBreak: () => fall(b, e, a), onExpire: () => fall(b, e, a) })) fall(b, e, a); } }
        return;
      }
      if (a.injuredLeft > 0) { a.injuredLeft -= dt; if (a.injuredLeft <= 1e-9) { a.injuredLeft = 0; visual(e, a, null); } }
      // StepKill: every `every` s, has it lost more than `ratio` of its max HP since the mark?
      a.stepT += dt;
      while (a.stepT + 1e-9 >= p.step.every) {
        a.stepT -= p.step.every;
        if (a.open || a.mark - ratio(e) <= p.step.ratio + 1e-9) continue;
        a.mark = ratio(e); a.steps += 1;
        // Its state first: the hole may be broken before the call returns (the service's `autoBreak`).
        a.open = true; wait(b, e);
        // Outside the boss system nothing can break a hole: it heals at once, as when one runs out.
        if (!system?.openHeadHole(e, { strikes: p.step.strikes, seconds: p.step.seconds, onBreak: () => injure(b, e, a), onExpire: () => mend(b, e, a) })) mend(b, e, a);
      }
      if (!a.casting && !a.open && a.injuredLeft <= 0 && a.floodClock <= 1e-9 && e.canAct) {
        a.casting = { t: 0, released: false }; a.floodClock = p.flood.cooldown;
        visual(e, a, 'Skill_1', false);
      }
    },
    death(c, b, e, a) { b.off(a.offCut); b.off(a.offStun); b.removeBuff(e, WAITING); },
  };
}
