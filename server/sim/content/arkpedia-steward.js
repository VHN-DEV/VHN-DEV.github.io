// SPDX-License-Identifier: GPL-3.0-or-later
import clock from '../../../data/arkpedia-steward-attack-clock.json' with { type: 'json' };

/** The Arts projectile is created at the animation event. Ordinary projectile travel,
 * target locking and interruption remain in the shared attack pipeline. */
export function customizeStewardKit({ id, kit }) {
  if (id !== 'char_210_stward') return;
  kit.trait = { ...kit.trait,
    windup: (_battle, unit) => clock.releaseFrames / clock.fps / (unit.s.aspd / 100),
  };
}
