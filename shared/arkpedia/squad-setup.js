// SPDX-License-Identifier: GPL-3.0-or-later
// Squad preparation rules shared by the briefing screen and its tests. The
// battle's own validator (squad.js) stays the authority; these functions keep
// the screen from offering a squad that validator would refuse.
import { SQUAD_LIMIT } from './squad.js';

export const SAVED_SQUAD_KEY = 'arkpedia.simulator.squad';

/** A stage limit counts the support unit; twelve is the most regular members. */
export function operatorSlotCount(squadLimit) {
  return Math.max(1, Math.min(SQUAD_LIMIT, squadLimit));
}

const identity = (operators, id) => operators[id]?.formOf ?? id;

/**
 * Why `id` cannot join as a regular member (`role: 'operator'`) or as the
 * support unit (`role: 'support'`). Returns null when it can.
 */
export function joinError({ id, role = 'operator', chosen, supportId, squadLimit, operators }) {
  const members = [...chosen].filter(member => member !== id);
  const support = supportId && supportId !== id ? supportId : '';
  const total = members.length + (support ? 1 : 0);
  if (role === 'operator' && members.length >= operatorSlotCount(squadLimit)) return 'full';
  if (total + 1 > squadLimit) return role === 'support' && members.length ? 'no-support-slot' : 'full';
  const own = identity(operators, id);
  const clash = [...members, ...(support ? [support] : [])].find(member => identity(operators, member) === own);
  return clash ? { code: 'same-operator', with: clash } : null;
}

/** The board: every regular slot, filled first, then the support slot. */
export function squadSlots({ chosen, supportId, squadLimit, fixed = false }) {
  const members = [...chosen];
  if (fixed) return { operators: members.map(id => ({ id })), support: null, open: 0 };
  const count = Math.max(operatorSlotCount(squadLimit), members.length);
  const total = members.length + (supportId ? 1 : 0);
  const open = Math.max(0, Math.min(operatorSlotCount(squadLimit) - members.length, squadLimit - total));
  const operators = Array.from({ length: count }, (_, index) =>
    index < members.length ? { id: members[index] } : { id: null, locked: index >= members.length + open });
  return { operators, open, support: { id: supportId || null, locked: !supportId && total >= squadLimit } };
}

const order = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** Highest rarity first, then by name: the order never depends on the squad. */
export function rosterOrder(operators) {
  return [...operators].sort((a, b) => b.rarity - a.rarity || order.compare(a.name, b.name));
}

/** `rarities` holds star counts; three stands for every operator of three stars or fewer. */
export function rosterMatches(operator, { text = '', professions = [], rarities = [], className = '' } = {}) {
  if (professions.length && !professions.includes(operator.profession)) return false;
  if (rarities.length && !rarities.includes(Math.max(3, operator.rarity))) return false;
  const words = text.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const label = [operator.name, operator.sourceName, operator.sourceAppellation, className]
    .filter(Boolean).join(' ').toLocaleLowerCase();
  return words.every(word => label.includes(word));
}

export function serializeSquad({ chosen, builds, supportId, supportSkills }) {
  return JSON.stringify({
    operators: [...chosen].map(id => builds[id]),
    support: supportId ? { id: supportId, skillId: supportSkills[supportId] ?? null } : null,
  });
}

/** Unreadable or foreign data means "no saved squad", never an error. */
export function parseSavedSquad(text) {
  try {
    const saved = JSON.parse(text);
    if (!saved || !Array.isArray(saved.operators)) return null;
    if (saved.operators.some(build => !build || typeof build.id !== 'string')) return null;
    const support = saved.support && typeof saved.support.id === 'string' ? saved.support : null;
    return { operators: saved.operators, support };
  } catch { return null; }
}
