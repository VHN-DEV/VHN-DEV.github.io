// SPDX-License-Identifier: GPL-3.0-or-later
// Regular-stage formulas from docs/REA-COMPILED-COMBAT-REVIEW.md.
// Numbers enter at the boundary of the simulator's existing stat pipeline.
const ONE = 1n << 32n;
const SCALE = Number(ONE);
export const COMBAT_STEP_RAW = 143165440;
export const COMBAT_STEP = COMBAT_STEP_RAW / SCALE;
const TIMER_EPSILON = 42950n;

const raw = value => BigInt(Math.trunc(value * SCALE));
const number = bits => Number(bits) / SCALE;
const multiply = (a, b) => BigInt.asIntN(64, a * b >> 32n);
const max = (a, b) => a > b ? a : b;

// All callers supply a positive denominator. Round to nearest raw unit,
// with exact half units rounded away from zero.
function divide(a, b) {
  const magnitude = a < 0n ? -a : a;
  const result = (magnitude * ONE + b / 2n) / b;
  return a < 0n ? -result : result;
}

export function combatAttribute(base, addition, multiplier, finalAddition, finalScaler) {
  if (![base, addition, multiplier, finalAddition, finalScaler].every(Number.isFinite)) return NaN;
  const subtotal = multiply(raw(base) + raw(addition), max(0n, raw(multiplier)));
  return number(multiply(subtotal + raw(finalAddition), raw(finalScaler)));
}

export function roundCombatInt(value) {
  if (!Number.isFinite(value)) return NaN;
  const fixed = raw(value);
  const integral = fixed >> 32n;
  const fraction = fixed - integral * ONE;
  const half = ONE >> 1n;
  return Number(integral + (fraction > half || (fraction === half && (integral & 1n)) ? 1n : 0n));
}

export function attackInterval(baseTime, speed) {
  const speedFactor = divide(raw(Math.min(600, Math.max(10, speed))), 100n * ONE);
  return number(divide(raw(baseTime), speedFactor));
}

export function combatMitigation(amount, type, target, ignore) {
  if (type !== 'phys' && type !== 'arts' && type !== 'elemental') return amount;
  const physical = type === 'phys';
  if (!Number.isFinite(amount)) return 0;
  const attack = raw(amount);
  const minimum = multiply(attack, 214748368n);
  let resistance;
  if (type === 'elemental') {
    resistance = max(0n, raw(ignore.elementalRes ?? 0));
  } else {
    const stat = physical ? target.def : target.res;
    const flat = physical ? ignore.defIgnoreFlat : ignore.resIgnoreFlat;
    const ratio = physical ? ignore.defIgnorePct : ignore.resIgnorePct;
    resistance = multiply(max(0n, raw(stat ?? 0) - raw(flat ?? 0)), ONE - raw(ratio ?? 0));
  }
  const reduced = physical ? attack - resistance
    : multiply(multiply(attack, max(0n, 100n * ONE - resistance)), 42949672n);
  return number(max(minimum, reduced));
}

export class RecoveryTimer {
  period = 0n;
  remaining = 0n;

  update(rate, delta) {
    const rateRaw = Number.isFinite(rate) ? raw(rate) : 0n;
    if (rateRaw <= 0n) {
      this.period = this.remaining = 0n;
      return 0;
    }
    const period = divide(ONE, rateRaw);
    if (period <= 0n) return 0;
    // Keep elapsed time when a continuous rate modifier changes.
    this.remaining += period - this.period;
    this.period = period;
    this.remaining -= raw(delta);
    if (this.remaining >= TIMER_EPSILON) return 0;
    const count = 1n + max(0n, divide(-this.remaining, period) >> 32n);
    this.remaining += count * period;
    return Number(count);
  }
}
