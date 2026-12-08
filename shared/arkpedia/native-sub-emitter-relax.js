// SPDX-License-Identifier: GPL-3.0-or-later
// The player dispatches Birth sub-emitters without inheritance only. Inherited
// size/colour is dropped (children keep their own start values); other events
// are removed and their children hidden, empty slots dropped. shortcut: approximation, until the
// player dispatches inheritance and death/collision events.
export function relaxSubEmitters(pack) {
  const target = (record, field) => record.references?.find(r => r.field === field)?.target;
  for (const record of Object.values(pack.records)) {
    const module = record.type === 'ParticleSystem' && record.data.SubModule;
    if (!module?.enabled) continue;
    module.subEmitters = module.subEmitters.filter(slot => {
      if (String(slot.emitter?.m_PathID ?? 0) === '0') return false; // an empty slot emits nothing in Unity
      if (slot.type === 0) { slot.properties = 0; slot.emitProbability = 1; return true; }
      const child = pack.records[(record.references ?? []).find(r => r.field === 'emitter'
        && r.pointer?.m_PathID === slot.emitter?.m_PathID)?.target];
      const go = child && pack.records[target(child, 'm_GameObject')];
      for (const ref of go?.references ?? []) if (ref.field === 'component'
        && pack.records[ref.target]?.type === 'ParticleSystemRenderer') pack.records[ref.target].data.m_Enabled = false;
      return false;
    });
    if (!module.subEmitters.length) module.enabled = false;
  }
  return pack;
}
