// SPDX-License-Identifier: GPL-3.0-or-later
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { modelRevisions } from '../scripts/arkpedia-local-assets.mjs';

const read = file => JSON.parse(readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
const skins = read('data/arkpedia-skins.json'), index = read('data/arkpedia-operators.json');
const component = hash => read(`data/arkpedia-stage-library/objects/${hash}.json`);

test('Outfits use an SD revision pinned by the snapshot, which the loopback server registers', () => {
  assert.equal(skins.schemaVersion, 1);
  assert.ok(modelRevisions(read('data/arkpedia-mvp.json').sd.models).includes(skins.sd.commit));
  assert.equal(skins.skinAssetsCommit, index.common.sources['arkpedia/arkpedia-skin-assets']);
  assert.ok(Object.keys(skins.operators).length > 0);
});

test('Every outfit keeps its default roles, clips and deploy length, so combat is unchanged', () => {
  for (const [id, list] of Object.entries(skins.operators)) {
    assert.ok(index.roster[id], id);
    assert.equal(new Set(list.map(skin => skin.variant)).size, list.length, id);
    const defaults = Object.fromEntries(['front', 'back'].map(facing => [facing, component(index.models[`operator/${id}/default/${facing}`])]));
    for (const skin of list) {
      assert.ok(skin.variant.replace(/^website_/, '').startsWith(`${id}_`) && skin.name, skin.variant);
      for (const facing of ['front', 'back']) {
        const model = skin.models[facing], base = defaults[facing];
        assert.deepEqual([model.kind, model.id, model.variant, model.facing, model.assetsCommit], ['operator', id, skin.variant, facing, skins.sd.commit]);
        assert.ok(model.skeleton.path.startsWith(`models/operator/${id}/${skin.variant}/${facing}/`), model.skeleton.path);
        assert.deepEqual(model.animationRoles, base.animationRoles);
        for (const clip of Object.keys(base.animations)) assert.ok(clip in model.animations, `${skin.variant} ${facing} ${clip}`);
        const deploy = base.animationRoles.deploy;
        if (deploy) assert.equal(model.animations[deploy], base.animations[deploy]);
      }
      for (const path of [skin.portrait, skin.icon])
        if (path !== null) assert.match(path, /^(one|two|three|four|five|six)-star-(skins|icons)\/[^/]+ - [^/]+\.webp$/);
    }
  }
});
