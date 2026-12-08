// SPDX-License-Identifier: GPL-3.0-or-later
export const FOCUS_SPEED = 0.1;

export function effectiveBattleSpeed({ baseSpeed = 1, paused = false, focused = false } = {}) {
  if (paused) return 0;
  if (focused) return FOCUS_SPEED;
  return baseSpeed;
}

export function isBattleFocused({
  battle,
  selectedEntry,
  selectedToken,
  pending,
  dragging,
  copyActive,
  landscapeRequired,
} = {}) {
  if (!battle || battle.finished || landscapeRequired) return false;
  if (dragging || pending || copyActive || selectedToken) return true;
  if (!selectedEntry) return false;
  if ((selectedEntry.noCard || selectedEntry.removedFromDeck) && !selectedEntry.unit) return false;
  if ((selectedEntry.kind === 'stage-device' || selectedEntry.kind === 'stage-supply') && selectedEntry.state === 'spent') {
    return false;
  }
  return true;
}
