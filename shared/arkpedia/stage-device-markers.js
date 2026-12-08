// SPDX-License-Identifier: GPL-3.0-or-later
// What the board shows for a stage device that is bound to its tile and is no
// unit: the Originium Altar, the Ice Crystals, the Londinium artillery. The
// battle (arkpedia.js, _tickMvpStageDevices) owns their state; this only reads it.
import { stageDeviceSpec, pulseTiles } from './stage-devices.js';
import { stageDeviceSkillCost } from './stage-card-rules.js';

/** Marker colours by what the device does when its charge fills. */
export const DEVICE_MARKER_TONES = Object.freeze({ pulse: 0xf08a3c, cold: 0x7fd0ff, artillery: 0xe5574a, device: 0xd1c58c });

/** A device with no body of its own: its effect is drawn on the tiles it rules. */
const isController = spec => !!(spec.environment || spec.mire || spec.unit?.tide || spec.unit?.platformDevice);

/** Whether a placed device is a thing on the board at all, rather than a rule of the stage. */
export function stageDeviceHasBody(device) {
  const spec = stageDeviceSpec(device);
  return !spec || !isController(spec);
}
/** Hidden devices a battle has already started to charge. Keyed by the battle's own device object. */
const revealed = new WeakSet();
/** A device the battle turns into a unit, which the unit layer draws. */
const becomesUnit = spec => !!(spec.unit || spec.prtsStatic || spec.flame || spec.reward);

/**
 * The marker of one tile-bound device, or null when it needs none (switched
 * off, a controller, or drawn as a unit). `charge` runs from 0 to 1, null for a
 * device that does not charge; `tiles` are the tiles its pulse reaches.
 */
export function tileDeviceMarker(device, { cardRules = null } = {}) {
  const spec = stageDeviceSpec(device);
  if (!spec || device.active === false || isController(spec) || becomesUnit(spec)) return null;
  const pulse = spec.pulse ?? spec.statusPulse ?? null;
  const cost = spec.statusPulse ? spec.statusPulse.spCost * stageDeviceSkillCost(cardRules, device.key)
    : spec.pulse?.spCost ?? device.artillery?.spCost ?? null;
  // A hidden device shows once the battle is charging it, never before, and stays shown: a pulse empties its
  // charge to exactly zero for a moment.
  if (device.hidden && !revealed.has(device)) {
    if (!(cost && device.sp > 0)) return null;
    revealed.add(device);
  }
  return {
    id: `${device.key}@${device.row},${device.col}`,
    key: device.key, name: device.name, row: device.row, col: device.col,
    tone: spec.statusPulse ? 'cold' : spec.pulse ? 'pulse' : device.artillery ? 'artillery' : 'device',
    charge: cost ? Math.max(0, Math.min(1, (device.sp ?? 0) / cost)) : null,
    tiles: pulse ? pulseTiles(device.row, device.col) : [],
  };
}

/** Every marker of a battle, in the stage's own device order. */
export function tileDeviceMarkers(battle) {
  return (battle?.mvpStageDevices ?? []).map(device => tileDeviceMarker(device, { cardRules: battle.stageCardRules }))
    .filter(Boolean);
}
