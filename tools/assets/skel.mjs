// Spine 3.8 skeleton inspection in Node (binary .skel, or the JSON export a few
// bodies ship as), using the same parser
// the client ships (@pixi-spine/runtime-3.8, a dependency of pixi-spine).
//
// We only need metadata: animation names + durations, event names, the times
// of `OnAttack` events per animation (hit timing, research 07 §5.4) and the
// skeleton bounds. Attachments are created without textures, so no atlas or
// canvas is needed; attachment paths are checked against the atlas region names
// to detect mismatched downloads.

import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const require = createRequire(join(root, 'package.json'));

let runtime = null;
/**
 * Lazily load @pixi-spine/runtime-3.8.
 * @returns {any} the runtime module
 * @throws when pixi-spine is not installed (run `npm install`)
 */
function loadRuntime() {
  if (runtime) return runtime;
  runtime = require('@pixi-spine/runtime-3.8');
  return runtime;
}

/**
 * True when the Spine parser can be loaded.
 * @returns {boolean}
 */
export function skelParserAvailable() {
  try { loadRuntime(); return true; } catch { return false; }
}

function makeLoader(r, regions, missing) {
  const check = (path) => { if (regions && !regions.has(path)) missing.add(path); };
  return {
    newRegionAttachment(skin, name, path) { check(path); return new r.RegionAttachment(name); },
    newMeshAttachment(skin, name, path) { check(path); return new r.MeshAttachment(name); },
    newBoundingBoxAttachment(skin, name) { return new r.BoundingBoxAttachment(name); },
    newPathAttachment(skin, name) { return new r.PathAttachment(name); },
    newPointAttachment(skin, name) { return new r.PointAttachment(name); },
    newClippingAttachment(skin, name) { return new r.ClippingAttachment(name); },
  };
}

/** True when skeleton bytes are Spine's JSON export, not the binary format. A binary file starts with a string length. */
export function isJsonSkeleton(bytes) {
  let at = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? 3 : 0;
  while (at < bytes.length && [0x20, 0x09, 0x0a, 0x0d].includes(bytes[at])) at++;
  return bytes[at] === 0x7b;
}

const round3 = (x) => Math.round(Number(x) * 1000) / 1000;

/**
 * @typedef {{ version: string, animations: string[], durations: Record<string, number>,
 *   events: string[], hits: Record<string, number[]>, bounds: {x:number,y:number,width:number,height:number}|null,
 *   missingRegions: string[] }} SkelInfo
 */

/**
 * Parse a Spine 3.8 skeleton, binary or JSON; the format is read from the bytes.
 * @param {Uint8Array} bytes skeleton file contents
 * @param {Set<string>} [atlasRegions] region names of the matching atlas (optional, for validation)
 * @param {{includeEventPayloads?: boolean, includeExactDurations?: boolean, includeAttachmentTimelines?: boolean}} [options] retain original clocks/attachments for source audits
 * @returns {SkelInfo}
 * @throws on malformed data
 */
export function parseSkel(bytes, atlasRegions, { includeEventPayloads = false, includeExactDurations = false, includeAttachmentTimelines = false } = {}) {
  const r = loadRuntime();
  const missing = new Set();
  const attachments = makeLoader(r, atlasRegions, missing);
  // BinaryInput reads its ArrayBuffer from offset zero, ignoring byteOffset.
  // Node file Buffers can share a pool; copy only this exact slice so another
  // pooled file cannot be mistaken for the original skeleton header.
  const data = isJsonSkeleton(bytes)
    ? new r.SkeletonJson(attachments).readSkeletonData(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)))
    : new r.SkeletonBinary(attachments).readSkeletonData(new Uint8Array(bytes));
  const animations = data.animations.map((a) => a.name);
  const durations = {};
  const exactDurations = {};
  const hits = {};
  const eventPayloads = {};
  const attachmentTimelines = {};
  const attachment = (slot, name) => {
    if (name == null) return null;
    const value = data.defaultSkin?.getAttachment(slot, name);
    return { name, type: value instanceof r.RegionAttachment ? 'region' : value instanceof r.MeshAttachment ? 'mesh'
      : value instanceof r.ClippingAttachment ? 'clipping' : value instanceof r.BoundingBoxAttachment ? 'bounding-box'
      : value instanceof r.PointAttachment ? 'point' : value instanceof r.PathAttachment ? 'path' : 'missing' };
  };
  for (const a of data.animations) {
    durations[a.name] = round3(a.duration);
    if (includeExactDurations) exactDurations[a.name] = Number(a.duration);
    if (includeAttachmentTimelines) attachmentTimelines[a.name] = a.timelines
      .filter(t => t instanceof r.AttachmentTimeline).map(t => ({ slot: t.slotIndex, name: data.slots[t.slotIndex].name,
        setup: attachment(t.slotIndex, data.slots[t.slotIndex].attachmentName),
        frames: [...t.frames].map((time, i) => ({ time: Number(time), attachment: attachment(t.slotIndex, t.attachmentNames[i]) })) }));
    for (const t of a.timelines) {
      if (!t || !Array.isArray(t.events)) continue;
      for (const e of t.events) {
        const nm = e?.data?.name;
        if (includeEventPayloads) (eventPayloads[a.name] ||= []).push({ time: e.time,
          name: nm, int: e.intValue, float: e.floatValue, string: e.stringValue });
        if (typeof nm === 'string' && /^onattack$/i.test(nm)) {
          (hits[a.name] ||= []).push(round3(e.time));
        }
      }
    }
    if (hits[a.name]) hits[a.name].sort((x, y) => x - y);
  }
  const w = Number(data.width); const h = Number(data.height);
  const bounds = Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0
    ? { x: round3(data.x), y: round3(data.y), width: round3(w), height: round3(h) }
    : null;
  return {
    version: String(data.version ?? ''),
    animations,
    durations,
    ...(includeExactDurations ? { exactDurations } : {}),
    events: data.events.map((e) => e.name),
    hits,
    ...(includeEventPayloads ? { eventPayloads } : {}),
    ...(includeAttachmentTimelines ? { attachmentTimelines, setupAttachments: data.slots.map((s, slot) => ({ slot, name: s.name, attachment: attachment(slot, s.attachmentName) })) } : {}),
    bounds,
    missingRegions: [...missing].sort(),
  };
}
