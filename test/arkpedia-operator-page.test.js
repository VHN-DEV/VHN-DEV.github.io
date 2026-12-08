// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { examLevel, potentialText, richText } from '../public/arkpedia/operator-page.js';
import { skinPickerHtml } from '../public/arkpedia/squad-view.js';

test('Outfit picker offers the default and marks the chosen outfit', () => {
  const html = skinPickerHtml([{ variant: 'char_x_winter_1', name: 'Snow <b>' }, { variant: 'char_x_sale_2', name: 'Sale' }], 'char_x_winter_1');
  assert.match(html, /<option value="">Default<\/option>/);
  assert.match(html, /value="char_x_winter_1" selected>Snow &lt;b&gt;</);
  assert.match(html, /value="char_x_sale_2" >Sale</);
  assert.equal(skinPickerHtml([], ''), '');
});

test('Rich text fills blackboard values, keeps game emphasis as spans and escapes everything else', () => {
  const html = richText({ description: 'ATK <@ba.vup>+{atk:0%}</>, <$ba.camou>Camouflage</> & <script>x</script>\nDEF <@ba.vdown>{def}</>',
    blackboard: [{ key: 'atk', value: 0.6 }, { key: 'def', value: -20 }] });
  assert.equal(html, 'ATK <span class="rt-vup">+60%</span>, <span class="rt-camou">Camouflage</span> &amp; x\nDEF <span class="rt-vdown">-20</span>');
});

test('Potentials read as stat changes, or as a talent upgrade when they change no stat', () => {
  assert.equal(potentialText([{ attributeType: 'COST', value: -1 }]), 'DP cost -1');
  assert.equal(potentialText([{ attributeType: 'ATK', value: 30 }, { attributeType: 'MAX_HP', value: 200 }]), 'ATK +30, Max HP +200');
  assert.equal(potentialText([]), 'Improves a talent');
});

test('Physical exam ratings fill up to five bars; free-text results fill none', () => {
  assert.deepEqual(['Flawed', 'Normal', 'Standard', 'Excellent', 'Outstanding', 'Normal/Outstanding', 'Standard\nnote'].map(examLevel), [1, 2, 3, 4, 5, 2, 3]);
  assert.deepEqual(['■■', '——', '24km/h', undefined].map(examLevel), [0, 0, 0, 0]);
});
