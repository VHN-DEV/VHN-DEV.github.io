// SPDX-License-Identifier: GPL-3.0-or-later
// Every scene in the stage art table dresses the published stage it names, at the table's own pin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { artBase, withLocalArtBase } from '../shared/arkpedia/stage-art.js';
const read = file => JSON.parse(readFileSync(fileURLToPath(new URL(`../data/${file}`, import.meta.url)), 'utf8'));
test('each exported scene is attached to its library stage with the table pin and the standard boxes', () => {
  const table = read('arkpedia-stage-art.json'), library = read('arkpedia-library.json');
  assert.match(table.commit, /^[a-f0-9]{40}$/);
  for (const [id, row] of Object.entries(table.stages)) {
    const entry = library.stages.find(stage => stage.id === id);
    assert.equal(entry?.availability, 'available', id);
    const bundle = read(`arkpedia-stage-library/objects/${entry.bundle}.json`);
    const definition = read(`arkpedia-stage-library/objects/${bundle.definition}.json`);
    assert.equal(definition.code, row.code);
    assert.deepEqual(definition.art, { repository: table.repository, commit: table.commit, scene: row.scene });
    assert.deepEqual(definition.gates.pack, table.gates);
  }
});
test('a scene of another asset revision is read from the loopback server only where that revision is served', () => {
  const art = { repository: 'arkpedia/arkpedia-sd-assets', commit: 'a'.repeat(40) };
  assert.equal(withLocalArtBase(art, { localModelBases: {} }), art);
  assert.equal(artBase(withLocalArtBase(art, { localModelBases: { [art.commit]: `/arkpedia-assets/${art.commit}/` } })), `/arkpedia-assets/${art.commit}/`);
  assert.equal(withLocalArtBase(null, {}), null);
});
