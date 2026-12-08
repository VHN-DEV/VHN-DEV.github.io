// SPDX-License-Identifier: GPL-3.0-or-later
import clock from '../../../data/arkpedia-fang-attack-clock.json' with { type: 'json' };

/** Fang's normal swing releases at its authored hit event, not acquisition.
 * Reuse the ordinary delayed-attack path for target locking, interruption and
 * visual timing. Her instant DP skill leaves an already winding swing intact. */
export function customizeFangKit({ id, kit }) {
  if (id !== 'char_123_fang') return;
  kit.trait = { ...kit.trait,
    windup: (_battle, unit) => clock.releaseFrames / clock.fps / (unit.s.aspd / 100),
  };
}
