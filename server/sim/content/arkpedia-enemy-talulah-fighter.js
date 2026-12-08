// SPDX-License-Identifier: GPL-3.0-or-later
// Talulah, the Fighter (enemy_3002_ftrtal) and the Patrol Captains' neutral-mark shots (enemy_1107_uoffcr, _2).
// Every number arrives in `p` from the reviewed contract (shared/arkpedia/enemy-talulah-fighter-features.js).
// The Fighter is a neutral unit (the runtime plan's side 'neutral'): operators never select her, she holds neither a
// wave nor the battle, and the generic enemy attack (which looks for operators) is off. She attacks hostile enemies
// herself, exits without cost and takes `lifeOnDeath` life points when killed.
import { canTargetEnemy, canTargetAlly, targetableNeutrals, sortAllyTargets } from '../targeting.js';
import { ALLY_COLLIDER_RADIUS } from '../constants.js';
import { applyBurningBreath, BURNING_BREATH } from './arkpedia-burning-breath.js';

const RAGE = 'ftrtal_t_halfhp[up]', CAST = 'ab:talulahFighterCast', SHOT_CAST = 'ab:neutralShotCast';
const live = u => u?.alive && u.deployed !== false && !u.hidden;
const dist2 = (a, u) => (u.x - a.x) ** 2 + (u.y - a.y) ** 2;
const byDistance = e => (x, y) => dist2(e, x) - dist2(e, y) || String(x.id).localeCompare(String(y.id));

function buildFighter(p, story) {
  validateFighter(p, story);
  // Neutral Fighter selects hostile enemies (excluding stage devices); story enemy selects allies and targetable neutrals.
  const hostiles = (b, e, radius, extra = null) => b.enemiesInRadius(e.x, e.y, radius)
    .filter(u => u !== e && live(u) && u.side === 'enemy' && !u.mem?.stageUnitDevice
      && canTargetEnemy(e, u, { canHitFly: true }) && (!extra || extra(u)))
    .sort(byDistance(e));
  const opposing = (b, e, radius, extra = null) => {
    const ops = sortAllyTargets(e, b.alliesInRadius(e.x, e.y, radius + ALLY_COLLIDER_RADIUS)
      .filter(u => live(u) && canTargetAlly(e, u, true) && (!extra || extra(u))));
    const neutrals = targetableNeutrals(b, e, e.x, e.y, radius)
      .filter(u => !extra || extra(u)).sort(byDistance(e));
    return [...ops, ...neutrals];
  };
  const targetsFor = (b, e, radius, extra = null) => story ? opposing(b, e, radius, extra) : hostiles(b, e, radius, extra);
  const shoot = (b, e, target) => b.addProjectile({ from: e, target, speed: p.shot.speed, visual: 'enemy', source: e, onHit: h => {
    if (h.target?.alive) b.dealDamage(e, h.target, { amount: e.s.atk * p.shot.scale, type: 'arts', isAttack: true,
      applyWay: 'ranged', tags: ['talulahFighterShot'] });
  } });
  const release = (b, e, a) => {
    const { skill: s, target } = a.cast;
    if (s.kind === 'breath') { if (live(target)) applyBurningBreath(b, e, target, s, { tag: 'talulahFighterBreath' }); return; }
    for (const u of targetsFor(b, e, s.radius))
      b.dealDamage(e, u, { amount: e.s.atk * s.scale, type: 'arts', isSkill: true, isSplash: true, applyWay: 'none', tags: ['talulahFighterCorona'] });
  };
  const stand = (b, e, dur) => b.addBuff(e, { key: CAST, duration: dur, refresh: 'replace', flags: { noMove: true } });
  const enrage = (b, e, a) => {
    a.half = true;
    b.addBuff(e, { key: RAGE, persist: true, visible: true, mods: { defPct: p.half.defPct, resPct: p.half.resPct } });
    for (const s of p.skills) if (s.half) a.left[s.key] = s.initial;
  };
  return {
    spawn(b, e, a) {
      a.half = false; a.cast = null; a.shot = null; a.shotCd = 0; a.left = {};
      for (const s of p.skills) if (!s.half) a.left[s.key] = s.initial;
      // Neutral Fighter attacks hostiles, never operators; story enemy has empty attack trigger and combat.
      e.profile.noAttack = true;
      if (!story) {
        e.profile.neutralExit = true;
        // Hostile ranged selectors take her (PRTS: Ursus crossbowmen prefer her at equal taunt; the Targeteers' shells).
        e.profile.enemyTargetable = true;
        e.profile.waitForStaticRoadblocks = true;
        e.base.rangeRadius = p.radius; e.markDirty?.();
      }
      // NeutralTag: mark_neutral[effect] (BLOCK_FREE, sleep immune) and mark_neutral_ftrtal[effect], for life.
      b.addBuff(e, { key: p.mark, persist: true, flags: { unblockable: true } });
      b.addBuff(e, { key: 'mark_neutral_ftrtal[effect]', persist: true });
      e.def = { ...e.def, immune: new Set([...(e.def.immune ?? []), 'sleep']) };
    },
    tick(b, e, a, dt) {
      if (!e.alive) return;
      if (!a.half && e.hp < e.s.maxHp * p.half.ratio) enrage(b, e, a);
      const active = p.skills.filter(s => s.half === a.half);
      for (const s of active) a.left[s.key] -= dt;
      a.shotCd -= dt;
      if (a.cast) {
        a.cast.elapsed += dt * e.s.slowDownRate;
        if (!a.cast.released && a.cast.elapsed + 1e-9 >= a.cast.skill.anim.hit) { a.cast.released = true; release(b, e, a); }
        if (a.cast.elapsed + 1e-9 >= a.cast.skill.anim.dur) { a.cast = null; b.removeBuff(e, CAST); }
        return;
      }
      if (a.shot) {
        a.shot.elapsed += dt * e.s.slowDownRate;
        if (!a.shot.released && a.shot.elapsed + 1e-9 >= p.shot.anim.hit) { a.shot.released = true; if (live(a.shot.target)) shoot(b, e, a.shot.target); }
        if (a.shot.elapsed + 1e-9 >= p.shot.anim.dur) { a.shot = null; b.removeBuff(e, CAST); }
        return;
      }
      if (!e.canAct || e.s.flags.disarm) return;
      // Skills first (highest priority, then list order), each needing its own target.
      for (const s of active.filter(s => a.left[s.key] <= 1e-9).sort((x, y) => y.priority - x.priority)) {
        const radius = s.kind === 'breath' ? (s.radius ?? p.radius) : s.radius;
        const target = s.kind === 'breath' ? targetsFor(b, e, radius, u => !u.findBuff(BURNING_BREATH))[0] ?? null
          : targetsFor(b, e, s.radius).length ? e : null;
        if (!target) continue;
        a.left[s.key] = s.cooldown;
        a.cast = { skill: s, target, elapsed: 0, released: false };
        stand(b, e, s.anim.dur); e.skillAnimUntil = b.time + s.anim.dur;
        return;
      }
      if (!p.shot || a.shotCd > 1e-9) return;
      const target = targetsFor(b, e, p.radius)[0];
      if (!target) return;
      a.shotCd = e.s.interval;
      a.shot = { target, elapsed: 0, released: false };
      b._ev(['atk', e.id, target.id, 'none']);
      stand(b, e, p.shot.anim.dur);
    },
    death(c, b) {
      // upeople_t: ON_OWNER_KILLED → ModifyLifePoint(dead.value). An exit is not a kill.
      if (c.reason === 'killed' && typeof b.life === 'number') b.life += p.lifeOnDeath;
    },
  };
}
export const talulahFighter = p => buildFighter(p, false);
export const talulahFighterStory = p => buildFighter(p, true);

/** The Patrol Captain's ranged mode: while unblocked, one ground unit carrying the neutral mark within its radius. */
export function neutralShot(p) {
  validateShot(p);
  return {
    spawn(b, e, a) { a.shot = null; },
    tick(b, e, a, dt) {
      if (!e.alive) return;
      if (a.shot) {
        a.shot.elapsed += dt * e.s.slowDownRate;
        const t = a.shot.target;
        if (!a.shot.released && a.shot.elapsed + 1e-9 >= p.anim.hit) {
          a.shot.released = true;
          if (live(t)) b.addProjectile({ from: e, target: t, speed: p.speed, visual: 'enemy', source: e, onHit: h => {
            if (h.target?.alive) b.dealDamage(e, h.target, { amount: e.s.atk * p.scale, type: 'phys', isAttack: true, applyWay: 'ranged', tags: ['neutralShot'] });
          } });
        }
        if (a.shot.elapsed + 1e-9 >= p.anim.dur) { a.shot = null; b.removeBuff(e, SHOT_CAST); }
        return;
      }
      if (e.blockedBy || !e.canAct || e.s.flags.disarm || e.atkCd > 1e-9) return;
      const target = targetableNeutrals(b, e, e.x, e.y, p.radius)
        .filter(u => !u.isFlying && u.findBuff(p.mark)).sort(byDistance(e))[0];
      if (!target) return;
      e.atkCd = e.s.interval;
      a.shot = { target, elapsed: 0, released: false };
      b._ev(['atk', e.id, target.id, 'none']);
      b.addBuff(e, { key: SHOT_CAST, duration: p.anim.dur, refresh: 'replace', flags: { noMove: true } });
    },
  };
}

/** At equal taunt, a unit carrying the neutral mark goes first (the crossbowmen's secondary filter). */
export function neutralPreference(p) {
  if (typeof p?.mark !== 'string') throw Error('Invalid neutral preference parameters');
  const marked = u => (u.findBuff?.(p.mark) ? 1 : 0);
  return { spawn(b, e) { e.profile.sameTauntPriority = (x, y) => marked(y) - marked(x); } };
}

const pos = v => Number.isFinite(v) && v > 0;
const anim = x => pos(x?.dur) && pos(x.hit) && x.hit <= x.dur;
function validateFighter(p, story = false) {
  const ok = (story ? p?.radius === 0 && p.shot == null : pos(p?.radius) && pos(p.shot?.scale) && pos(p.shot.speed) && anim(p.shot.anim))
    && p.half?.ratio > 0 && p.half.ratio < 1 && Number.isFinite(p.half.defPct) && Number.isFinite(p.half.resPct)
    && Number.isFinite(p.lifeOnDeath) && p.lifeOnDeath < 0 && typeof p.mark === 'string'
    && Array.isArray(p.skills) && p.skills.every(s => typeof s.key === 'string' && Number.isInteger(s.priority) && s.cooldown >= 0 && s.initial >= 0 && anim(s.anim)
      && (s.kind === 'breath' ? pos(s.duration) && s.base >= 0 && s.add >= 0 && pos(s.ramp) && (!story || pos(s.radius)) : s.kind === 'corona' && pos(s.scale) && pos(s.radius)));
  if (!ok) throw Error('Invalid Talulah, the Fighter parameters');
}
function validateShot(p) {
  if (!(pos(p?.radius) && pos(p.scale) && pos(p.speed) && anim(p.anim) && typeof p.mark === 'string')) throw Error('Invalid neutral shot parameters');
}
