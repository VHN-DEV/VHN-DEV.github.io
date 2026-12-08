// SPDX-License-Identifier: GPL-3.0-or-later
import { prepareSquad, SQUAD_LIMIT } from '../../shared/arkpedia/squad.js';

const key = 'arkpedia.story.nextSquad';

// Only Next stage creates a transfer. Consuming it keeps a later direct visit
// independent; history state retains the selection when this briefing reloads.
export function queueStorySquad(stageId, selection) {
  try {
    sessionStorage.setItem(key, JSON.stringify({ stageId, operators: selection?.operators, support: selection?.support }));
  } catch { /* Navigation also works when storage is unavailable. */ }
}

export function readStorySquad(stageId) {
  try {
    const queued = sessionStorage.getItem(key);
    if (queued !== null) {
      sessionStorage.removeItem(key);
      const saved = JSON.parse(queued);
      if (saved?.stageId === stageId) {
        history.replaceState({ ...history.state, storySquad: saved }, '');
        return saved;
      }
    }
  } catch { /* Corrupt or unavailable session data leaves the default squad intact. */ }
  return history.state?.storySquad?.stageId === stageId ? history.state.storySquad : null;
}

export function fitStorySquad(saved, catalogue, excluded, limit) {
  if (!Array.isArray(saved?.operators) || saved.operators.length > SQUAD_LIMIT) return null;
  const operators = [];
  for (const build of saved.operators) {
    if (operators.length === limit) break;
    if (excluded.has(build?.id)) continue;
    try {
      // The battle's validator also detects incompatible forms and caps that
      // changed since this squad was prepared.
      const next = prepareSquad({ operators: [...operators, build] }, catalogue);
      operators.push(next.operators.at(-1));
    } catch { /* Keep the other eligible members. */ }
  }
  if (!operators.length) return null;
  let support = null;
  if (saved.support && !excluded.has(saved.support.id) && operators.length < limit) {
    try {
      const validated = prepareSquad({ operators, support: saved.support }, catalogue).support;
      support = { id: validated.id, skillId: validated.skillId };
    } catch { /* A removed skill or conflicting form can invalidate just the support. */ }
  }
  return { operators, support };
}
