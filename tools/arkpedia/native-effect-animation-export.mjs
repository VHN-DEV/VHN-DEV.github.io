// SPDX-License-Identifier: GPL-3.0-or-later
// Prepare original effect channels in the source cache. No public asset or
// operator is enabled by this export.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {decodeEffectClip, sampleEffectClip} from '../../shared/arkpedia/native-effect-animation.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const encode = value => JSON.stringify(value) + '\n';
const assert = (condition, message) => {if (!condition) throw new Error(message);};
const crc32 = text => {
  let crc = 0xffffffff;
  for (const byte of Buffer.from(text, 'utf8')) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
};
export async function decodeNativeEffectAnimations(spec) {
  const directory = path.join(ROOT, '.cache/arkpedia', spec.sourceDirectory, 'effects');
  const raw = await fs.readFile(path.join(directory, 'native-effects.bin'));
  const native = JSON.parse(gunzipSync(raw));
  const source = JSON.parse(await fs.readFile(path.join(ROOT, spec.sourceManifest), 'utf8'));
  assert(sha(raw) === source.pack.sha256 && native.operator === spec.operator && source.operator === spec.operator, 'Source pack differs from audited manifest');
  const records = native.records;
  const refs = (key, field) => (records[key].references ?? []).filter(r => r.field === field).map(r => r.target);
  const one = (key, field) => {
    const found = refs(key, field);
    assert(found.length === 1 && found[0], `Missing/ambiguous ${field} on ${key}`);
    return found[0];
  };
  const components = key => refs(key, 'component');
  const transform = go => {
    const found = components(go).filter(k => records[k]?.type === 'Transform');
    assert(found.length === 1, `Missing/ambiguous transform on ${go}`);
    return found[0];
  };
  const types = {1:'GameObject',4:'Transform',23:'MeshRenderer',96:'TrailRenderer',120:'LineRenderer',199:'ParticleSystemRenderer'};
  const transforms = {1:'m_LocalPosition',2:'m_LocalRotation',3:'m_LocalScale',4:'localEulerAnglesRaw'};
  function materialNames(component) {
    const names = new Set();
    for (const material of refs(component, 'm_Materials')) {
      assert(material && records[material]?.type === 'Material', 'Unresolved animated material');
      const saved = records[material].data.m_SavedProperties;
      for (const table of ['m_Floats', 'm_Colors']) for (const [name] of saved[table]) names.add(name);
      // Native texture scale/offset vectors are exposed as <texture>_ST, while
      // the material serializes them inside that texture's m_TexEnvs entry.
      for (const [name] of saved.m_TexEnvs) names.add(name + '_ST');
    }
    return names;
  }
  function property(component, binding) {
    if (binding.typeID === 4) return transforms[binding.attribute];
    // Legacy float curves name their property (material._TintColor.a, m_IsActive) instead of hashing it.
    if (typeof binding.property === 'string') {
      if (binding.typeID === 1 && binding.property === 'm_IsActive') return 'm_IsActive';
      const name = /^material\.(\w+)(\.[rgbaxyzw])?$/.exec(binding.property)?.[1];
      if (name && materialNames(component).has(name)) return binding.property;
      if (spec.ignoreMissingPaths) return null; // Unity skips a property its materials lack
      throw new Error(`Unresolved legacy animated property ${binding.property} on ${component}`);
    }
    if (binding.typeID === 1 && binding.customType === 0 && binding.attribute === crc32('m_IsActive')) return 'm_IsActive';
    if ((binding.typeID === 120 && binding.customType === 29 || binding.typeID === 96 && binding.customType === 30)
      && binding.attribute === crc32('m_Parameters.widthMultiplier')) {
      assert(records[component]?.type === types[binding.typeID]
        && Number.isFinite(records[component].data.m_Parameters?.widthMultiplier), 'Missing original line width');
      return 'm_Parameters.widthMultiplier';
    }
    assert(binding.customType === 22, `Unsupported native property binding ${binding.typeID}/${binding.customType}/${binding.attribute}`);
    const matches = [...materialNames(component)].filter(n => (crc32(n) & 0x0fffffff) === (binding.attribute & 0x0fffffff));
    if (!matches.length && spec.ignoreMissingPaths) return null; // Unity skips a property its materials lack
    assert(matches.length === 1, `Unresolved/ambiguous animated property ${binding.attribute} on ${component}`);
    const suffix = binding.attribute & 0x80000000 ? '' : '.' +
      (binding.attribute & 0x40000000 ? 'rgba' : 'xyzw')[(binding.attribute >>> 28) & 3];
    return 'material.' + matches[0] + suffix;
  }
  function sourceMaterialSlots(component, name) {
    const seen = new Set(), slots = [];
    refs(component, 'm_Materials').forEach((material, index) => {
      const saved = records[material]?.data.m_SavedProperties;
      assert(saved, 'Unresolved animated material slot');
      if (seen.has(material)) return;
      seen.add(material);
      if (['m_Floats', 'm_Colors'].some(table => saved[table].some(([key]) => key === name))
        || saved.m_TexEnvs.some(([key]) => key + '_ST' === name)) slots.push(index);
    });
    assert(slots.length, 'Missing source material property slot');
    return slots;
  }

  const clips = {}, fixtures = {}, instances = [], unresolvedBindings = [], materialSlotBindings = [], unboundAmbiguousPaths = [];
  for (const [key, record] of Object.entries(records)) {
    if (record.type !== 'AnimationClip') continue;
    const d = record.data, m = d.m_MuscleClip, decodedClip = decodeEffectClip(d);
    const fixture = Object.fromEntries(['m_Name', 'm_RotationCurves', 'm_CompressedRotationCurves',
      'm_EulerCurves', 'm_PositionCurves', 'm_ScaleCurves', 'm_FloatCurves', 'm_PPtrCurves',
      'm_ClipBindingConstant'].map(k => [k,d[k]]));
    fixture.m_MuscleClip = {m_StartTime:m.m_StartTime, m_StopTime:m.m_StopTime,
      m_LoopTime:m.m_LoopTime, m_Clip:m.m_Clip};
    if (decodedClip.channels.some(c => Object.hasOwn(c, 'initialValue')))
      fixture.m_MuscleClip.m_ValueArrayDelta = m.m_ValueArrayDelta;
    if (d.m_Legacy === true) for (const field of ['m_Legacy', 'm_Compressed', 'm_MuscleClipSize', 'm_WrapMode'])
      fixture[field] = d[field];
    fixtures[key] = {sourceSha256:record.serializedSha256, data:fixture};
    clips[key] = {sourceSha256:record.serializedSha256,
      ...decodedClip, events:record.data.m_Events};
  }
  const clipCount = spec.clips ?? Object.keys(clips).length; // discovery kits record no count
  assert(Object.keys(clips).length === clipCount, 'Incomplete native clip inventory');
  for (const [key, record] of Object.entries(records)) {
    if (!['Animator', 'Animation'].includes(record.type)) continue;
    const legacy = record.type === 'Animation', controllers = legacy ? [] : refs(key, 'm_Controller');
    // Preserve animators without a controller in the original source pack.
    if (!legacy && !controllers.length) continue;
    // A legacy Animation without clips animates nothing.
    if (legacy && !refs(key, 'm_Animations').length && !refs(key, 'm_Animation').length) continue;
    const controller = legacy ? null : one(key, 'm_Controller'), go = one(key, 'm_GameObject'), paths = new Map(), literalPaths = new Map();
    function walk(tr, relative, ancestors) {
      assert(!ancestors.has(tr), 'Cyclic animation hierarchy');
      const hash = crc32(relative), childGo = one(tr, 'm_GameObject');
      const node = {path:relative, gameObject:childGo};
      paths.set(hash, [...(paths.get(hash) ?? []), node]);
      literalPaths.set(relative, [...(literalPaths.get(relative) ?? []), node]);
      for (const child of refs(tr, 'm_Children')) {
        const childName = records[one(child, 'm_GameObject')].data.m_Name;
        walk(child, relative ? relative + '/' + childName : childName, new Set([...ancestors, tr]));
      }
    }
    walk(transform(go), '', new Set());
    for (const [path, nodes] of legacy ? literalPaths : paths) if (nodes.length > 1)
      unboundAmbiguousPaths.push({driver:key, path, nodes});
    const clipKeys = legacy ? refs(key, 'm_Animations') : refs(controller, 'm_AnimationClips');
    if (legacy) {
      assert(record.data.m_WrapMode === 0, 'Unsupported legacy driver wrap override');
      assert(typeof record.data.m_PlayAutomatically === 'boolean', 'Missing legacy autoplay flag');
      assert(clipKeys.includes(one(key, 'm_Animation')), 'Missing legacy default clip');
      assert(new Set(clipKeys).size === clipKeys.length, 'Duplicate legacy clip binding');
    }
    for (const clipKey of clipKeys) {
      const clip = clips[clipKey];
      assert(clip, `Missing native clip ${clipKey}`);
      assert(legacy === /^legacy/.test(clip.format ?? ''), 'Mismatched native animation driver');
      const bindings = clip.bindings.map((binding, bindingIndex) => {
        const nodes = (legacy ? literalPaths : paths).get(binding.path);
        assert(!nodes || nodes.length === 1, `Ambiguous bound animation path ${binding.path} in ${key}`);
        const node = nodes?.[0];
        if (!node && spec.missingPaths?.includes(`${key}:${clipKey}:${binding.path}`)) {
          const unresolved = {reason:'missing-original-path', pathHash:binding.path, typeID:binding.typeID,
            attribute:binding.attribute};
          unresolvedBindings.push({animator:key, controller, clip:clipKey, bindingIndex, ...unresolved});
          return {unresolved};
        }
        // Unity animates nothing through a path its hierarchy lacks; discovery kits keep that as a no-op.
        if (!node && spec.ignoreMissingPaths) return {ignored:{reason:'missing-original-path', pathHash:binding.path}};
        assert(node, `Unresolved animation path ${binding.path} in ${key}`);
        const targets = binding.typeID === 1 ? [node.gameObject] :
          components(node.gameObject).filter(k => records[k]?.type === types[binding.typeID]);
        if (!targets.length && spec.ignoreMissingPaths)
          return {ignored:{reason:types[binding.typeID] ? 'missing-component' : 'unsupported-component', typeID:binding.typeID}};
        assert(targets.length === 1, 'Missing/ambiguous animated component');
        const animated = property(targets[0], binding);
        if (animated === null) return {ignored:{reason:'missing-material-property', attribute:binding.attribute}};
        const resolved = {...node, component:targets[0], property:animated};
        if (resolved.property.startsWith('material.')) {
          const slots = sourceMaterialSlots(resolved.component, resolved.property.split('.')[1]);
          if (slots.length !== 1 || slots[0] !== 0) {
            resolved.sourceMaterialSlots = slots;
            materialSlotBindings.push({animator:key, controller, clip:clipKey, bindingIndex,
              component:resolved.component, property:resolved.property, slots});
          }
        }
        return resolved;
      });
      instances.push(legacy ? {animation:key, defaultClip:one(key, 'm_Animation'),
        playAutomatically:record.data.m_PlayAutomatically, enabled:record.data.m_Enabled,
        wrapMode:record.data.m_WrapMode, clip:clipKey, bindings} : {animator:key, controller, clip:clipKey, bindings});
    }
  }
  assert(new Set(instances.map(i => i.clip)).size === clipCount, 'Unbound native animation clip');
  assert(unresolvedBindings.length === (spec.unresolvedBindings ?? 0), 'Changed unresolved animation bindings');
  // Discovery kits (ignoreMissingPaths) record these inventories instead of asserting reviewed counts.
  if (spec.ignoreMissingPaths) spec = {materialSlotBindings:materialSlotBindings.length, unboundAmbiguousPaths:unboundAmbiguousPaths.length, ...spec};
  assert(materialSlotBindings.length === (spec.materialSlotBindings ?? 0),
    `Changed native material slot bindings: recovered ${materialSlotBindings.length}, expected ${spec.materialSlotBindings ?? 0}`);
  assert(unboundAmbiguousPaths.length === (spec.unboundAmbiguousPaths ?? 0),
    `Changed unbound ambiguous paths: recovered ${unboundAmbiguousPaths.length}, expected ${spec.unboundAmbiguousPaths ?? 0}`);
  const decoded = {schemaVersion:1, operator:native.operator, version:native.version,
    sourcePackSha256:sha(raw), coordinates:'original-unity', clips, instances};
  const decodedBytes = encode(decoded);
  await fs.writeFile(path.join(directory, 'native-animations.json'), decodedBytes);
  const fixturePath = spec.fixturePath, fixtureBytes = encode(fixtures);
  await fs.writeFile(path.join(ROOT, fixturePath), fixtureBytes);
  // Independent verifier probes every sparse segment, all keys, and loop seams.
  const samples = Object.fromEntries(Object.entries(clips).map(([key, clip]) => {
    const times = new Set([clip.start - 1, clip.start, clip.stop, clip.stop + .125]);
    for (const channel of clip.channels) {
      if (channel.keys?.length && channel.keys[0].time > clip.start)
        times.add((channel.keys[0].time + clip.start) / 2);
      for (let i = 0; i < (channel.keys?.length ?? 0); i++) {
        const t = channel.keys[i].time;
        times.add(t);
        if (i + 1 < channel.keys.length) for (const fraction of [.25,.5,.75]) {
          times.add(t + (channel.keys[i+1].time - t) * fraction);
        }
      }
    }
    return [key, [...times].sort((a,b) => a-b).flatMap(time => [false,true].map(loop =>
      ({time, loop, values:sampleEffectClip(clip, time, {loop})})))];
  }));
  await fs.writeFile(path.join(directory, 'native-animation-samples.json'), encode(samples));
  const manifest = {schemaVersion:1, operator:native.operator, version:native.version,
    scope:{sourceChannelsOnly:true, rendererVerified:false, compiledFrameParity:false, enabledOperators:[],
      pending:['Animator state/transition dispatch and renderer property application',
        'Native shader, particle and trail execution; unresolved resources; browser review']},
    sourcePackSha256:sha(raw), artifact:{path:'native-animations.json', bytes:Buffer.byteLength(decodedBytes), sha256:sha(decodedBytes)},
    fixture:{path:fixturePath, bytes:Buffer.byteLength(fixtureBytes), sha256:sha(fixtureBytes)},
    counts:{clips:Object.keys(clips).length, instances:instances.length,
      bindings:Object.values(clips).reduce((n,c)=>n+c.bindings.length,0),
      channels:Object.values(clips).reduce((n,c)=>n+c.channels.length,0),
      keys:Object.values(clips).reduce((n,c)=>n+c.channels.reduce((m,t)=>m+(t.keys?.length??0),0),0)},
    clips:Object.fromEntries(Object.entries(clips).map(([key,c]) => [key,
      {name:c.name, sourceSha256:c.sourceSha256, start:c.start, stop:c.stop, loop:c.loop,
        bindings:c.bindings.length, channels:c.channels.length, keys:c.channels.reduce((n,t)=>n+(t.keys?.length??0),0)}])),
    properties:[...new Set(instances.flatMap(i=>i.bindings.filter(b=>!b.unresolved).map(b=>b.property)))].sort(),
    formatReferences:['https://github.com/Perfare/AssetStudio/blob/master/AssetStudio/Classes/AnimationClip.cs',
      'https://github.com/mafaca/UtinyRipper/blob/master/uTinyRipperCore/Converters/Classes/AnimationClip/CustomCurveResolver.cs']};
  if (unresolvedBindings.length) manifest.unresolvedBindings = unresolvedBindings;
  if (materialSlotBindings.length) manifest.materialSlotBindings = materialSlotBindings;
  if (unboundAmbiguousPaths.length) manifest.unboundAmbiguousPaths = unboundAmbiguousPaths;
  if (instances.some(i => i.animation)) {
    manifest.scope.pending[0] = 'Animator/legacy Animation dispatch; renderer geometry and property application';
    manifest.formatReferences.push('https://docs.unity3d.com/2021.3/Documentation/ScriptReference/AnimationClip-wrapMode.html',
      'https://github.com/Unity-Technologies/UnityCsReference/blob/master/Runtime/Transform/ScriptBindings/Transform.bindings.cs',
      'https://docs.unity3d.com/2021.3/Documentation/ScriptReference/LineRenderer-widthMultiplier.html');
  }
  await fs.writeFile(path.join(ROOT, spec.manifestPath), JSON.stringify(manifest,null,2)+'\n');
  console.log(JSON.stringify({counts:manifest.counts, properties:manifest.properties, bytes:manifest.artifact.bytes}));
  return manifest;
}
