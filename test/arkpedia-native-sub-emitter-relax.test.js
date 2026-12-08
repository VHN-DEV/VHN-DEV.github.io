// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import {relaxSubEmitters} from '../shared/arkpedia/native-sub-emitter-relax.js';
import {createSubEmitterGraph} from '../shared/arkpedia/native-sub-emitter-graph.js';
import {createEffectTrail} from '../shared/arkpedia/native-effect-trail.js';

const ptr = id => ({m_FileID: 0, m_PathID: id});
function pack() {
  const ps = (id, go, sub) => ({type: 'ParticleSystem', data: {SubModule: sub}, references: [{field: 'm_GameObject', target: go},
    ...(sub?.subEmitters ?? []).map(s => ({field: 'emitter', pointer: s.emitter, target: 'ps-' + s.emitter.m_PathID}))]});
  return {records: {
    'ps-1': ps('go-1', 'go-1', {enabled: true, subEmitters: [{type: 0, properties: 2, emitProbability: .5, emitter: ptr('2')},
      {type: 2, properties: 0, emitProbability: 1, emitter: ptr('3')}]}),
    'ps-2': ps('ps-2', 'go-2'), 'ps-3': ps('ps-3', 'go-3'),
    'go-3': {type: 'GameObject', data: {}, references: [{field: 'component', target: 'ps-3'}, {field: 'component', target: 'r-3'}]},
    'r-3': {type: 'ParticleSystemRenderer', data: {m_Enabled: true}},
  }};
}

test('relaxed sub-emitters keep Birth links without inheritance and hide the children of other events', () => {
  const relaxed = relaxSubEmitters(pack());
  assert.deepEqual(relaxed.records['ps-1'].data.SubModule.subEmitters, [{type: 0, properties: 0, emitProbability: 1, emitter: ptr('2')}]);
  assert.equal(relaxed.records['r-3'].data.m_Enabled, false);
  assert.deepEqual(createSubEmitterGraph(relaxed).links('ps-1').map(l => l.child), ['ps-2']);
});

test('a parent whose every link is dropped stops being a sub-emitter parent', () => {
  const p = pack();
  p.records['ps-1'].data.SubModule.subEmitters[0].emitter = ptr('0'); // an empty slot
  assert.equal(relaxSubEmitters(p).records['ps-1'].data.SubModule.enabled, false);
});

test('an animated trail width scales the authored width curve', () => {
  const trail = createEffectTrail({m_Enabled: true, m_Emitting: true, m_Autodestruct: false, m_Time: 1, m_MinVertexDistance: .1,
    m_Parameters: {alignment: 0, textureMode: 0, numCapVertices: 0, numCornerVertices: 0, generateLightingData: false, widthMultiplier: 2,
      widthCurve: {m_PreInfinity: 2, m_PostInfinity: 2, m_Curve: [{time: 0, value: 1, inSlope: 0, outSlope: 0, weightedMode: 0}, {time: 1, value: 1, inSlope: 0, outSlope: 0, weightedMode: 0}]},
      colorGradient: {m_Mode: 0, m_NumColorKeys: 2, m_NumAlphaKeys: 2, ctime0: 0, ctime1: 65535, atime0: 0, atime1: 65535, key0: {r: 1, g: 1, b: 1, a: 1}, key1: {r: 1, g: 1, b: 1, a: 1}}}});
  const history = [{time: 0, position: [0, 0, 0]}, {time: .1, position: [1, 0, 0]}];
  assert.deepEqual(trail.sample(.2, history, [0, 0, 5]).widths, [2, 2]);
  assert.deepEqual(trail.sample(.2, history, [0, 0, 5], .5).widths, [.5, .5]);
});
