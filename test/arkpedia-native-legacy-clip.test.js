// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeEffectClip, sampleEffectClip} from '../shared/arkpedia/native-effect-animation.js';

const key = (time, value, slope = 0) => ({time, weightedMode: 0, value,
  inSlope: Object.fromEntries(Object.keys(value).map(k => [k, slope])), outSlope: Object.fromEntries(Object.keys(value).map(k => [k, slope]))});
const legacy = (extra) => ({m_Name: 'fx', m_Legacy: true, m_Compressed: false, m_WrapMode: 0, m_EulerCurves: [], m_CompressedRotationCurves: [],
  m_FloatCurves: [], m_PPtrCurves: [], m_RotationCurves: [], m_PositionCurves: [], m_ScaleCurves: [], ...extra});

test('legacy position, rotation and scale curves decode to Hermite channels that hold outside their keys', () => {
  const clip = decodeEffectClip(legacy({
    m_PositionCurves: [{path: 'a', curve: {m_Curve: [key(.5, {x: 0, y: 0, z: 0}), key(1, {x: 2, y: 0, z: 0})]}}],
    m_RotationCurves: [{path: 'a', curve: {m_Curve: [key(0, {x: 0, y: 0, z: 0, w: 1})]}}],
    m_ScaleCurves: [{path: 'b', curve: {m_Curve: [key(0, {x: 1, y: 1, z: 1}), {...key(.2, {x: 3, y: 3, z: 3}), inSlope: {x: Infinity, y: 0, z: 0}}]}}],
  }));
  assert.equal(clip.format, 'legacy'); assert.equal(clip.loop, false); assert.equal(clip.stop, 1);
  assert.deepEqual(clip.bindings.map(b => [b.path, b.attribute, b.size]), [['a', 1, 3], ['a', 2, 4], ['b', 3, 3]]);
  const at = t => sampleEffectClip(clip, t);
  assert.deepEqual(at(0).slice(0, 3), [0, 0, 0]);          // before the first position key
  assert.equal(at(.75)[0], 1);                              // flat tangents: the Hermite midpoint
  assert.deepEqual(at(5).slice(0, 7), [2, 0, 0, 0, 0, 0, 1]); // clamped clip, held final pose
  assert.equal(at(.1)[7], 1);                               // an infinite tangent is a step
  assert.equal(at(.2)[7], 3);
});

test('legacy Loop clips repeat and unsupported legacy inputs fail explicitly', () => {
  const clip = decodeEffectClip(legacy({m_WrapMode: 2, m_PositionCurves: [{path: '', curve: {m_Curve: [key(0, {x: 0, y: 0, z: 0}), key(1, {x: 1, y: 0, z: 0}, 1)]}}]}));
  assert.equal(clip.loop, true);
  assert.ok(Math.abs(sampleEffectClip(clip, 1.25)[0] - sampleEffectClip(clip, .25)[0]) < 1e-12);
  assert.throws(() => decodeEffectClip(legacy({m_WrapMode: 4, m_PositionCurves: clip.bindings.length ? [{path: '', curve: {m_Curve: [key(0, {x: 0, y: 0, z: 0})]}}] : []})), /wrap mode/);
  assert.throws(() => decodeEffectClip(legacy({m_FloatCurves: [{}], m_PositionCurves: [{path: '', curve: {m_Curve: [key(0, {x: 0, y: 0, z: 0})]}}]})), /m_FloatCurves/);
});

test('a stripped clip without curves animates nothing over its clock', () => {
  const clip = decodeEffectClip({m_Name: 'empty', m_Legacy: false, m_RotationCurves: [], m_CompressedRotationCurves: [], m_EulerCurves: [], m_PositionCurves: [],
    m_ScaleCurves: [], m_FloatCurves: [], m_PPtrCurves: [], m_MuscleClip: {m_StartTime: 0, m_StopTime: 1, m_LoopTime: false, m_Clip: {data: {
      m_StreamedClip: {curveCount: 0, data: []}, m_DenseClip: {m_CurveCount: 0, m_SampleArray: []}, m_ConstantClip: {data: []}}}},
    m_ClipBindingConstant: {genericBindings: [], pptrCurveMapping: []}});
  assert.deepEqual([clip.bindings, clip.channels, clip.stop], [[], [], 1]);
  assert.deepEqual(sampleEffectClip(clip, .5), []);
});
