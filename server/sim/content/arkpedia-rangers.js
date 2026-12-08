// SPDX-License-Identifier: GPL-3.0-or-later
import clock from '../../../data/arkpedia-rangers-attack-clock.json' with { type: 'json' };

/** The arrow is created at the animation event. Ordinary projectile travel,
 * target locking and interruption remain in the shared attack pipeline. */
export function customizeRangersKit({ id, kit }) {
  if (id !== 'char_503_rang') return;
  kit.trait = { ...kit.trait,
    enemyRangeCollisionRadius: .1,
    windup: (_battle, unit) => clock.releaseFrames / clock.fps / (unit.s.aspd / 100),
  };
}
