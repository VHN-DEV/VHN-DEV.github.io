// SPDX-License-Identifier: GPL-3.0-or-later
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { readOriginalLevel } from './original-level.mjs';
import { withReviewedStageTiming } from './stage-waves.mjs';
import { publishComponentObjects } from './component-store.mjs';
import { writeJSONAtomic } from './write-json.mjs';
import { validateStageLibrary } from '../../shared/arkpedia/stage-library.js';
import reviews from '../../data/arkpedia-stage-action-clock-review.json' with { type: 'json' };

/** Replace only a reviewed clock and its parent graph. Preserve all other
 * components, stage availability and already-open clients' immutable objects. */
export async function refreshStageActionClock(root, id) {
  const manifestPath = join(root, 'data/arkpedia-library.json');
  const original = await readFile(manifestPath, 'utf8');
  const manifest = validateStageLibrary(JSON.parse(original));
  const entry = manifest.stages.find(row => row.id === id && row.availability === 'available');
  if (!entry) throw Error('Expected an available stage identity');
  const component = async hash => {
    const bytes = await readFile(join(root, 'data/arkpedia-stage-library/objects', `${hash}.json`), 'utf8');
    if (createHash('sha256').update(bytes).digest('hex') !== hash) throw Error('Stage component digest mismatch');
    return JSON.parse(bytes);
  };
  const graph = await component(entry.bundle), definition = await component(graph.definition);
  const review = reviews.sources[definition.rules?.source?.gitBlob];
  if (!review) throw Error('No reviewed client action clock for this source');
  const { level } = await readOriginalLevel(root, definition.rules);
  const program = withReviewedStageTiming(level, await component(graph.waveProgram), review);
  const objects = new Map();
  const put = value => {
    const bytes = JSON.stringify(value) + '\n', hash = createHash('sha256').update(bytes).digest('hex');
    objects.set(hash, bytes); return hash;
  };
  const previousBundle = entry.bundle;
  entry.bundle = put({ ...graph, waveProgram: put(program) });
  await publishComponentObjects(objects, root);
  if (await readFile(manifestPath, 'utf8') !== original) throw Error('Stage library changed during clock refresh');
  await writeJSONAtomic(manifestPath, validateStageLibrary(manifest), { space: 0 });
  return { id, previousBundle, bundle: entry.bundle, waveProgram: program };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw Error('Usage: node tools/arkpedia/refresh-stage-action-clock.mjs STAGE_ID');
  const { waveProgram, ...result } = await refreshStageActionClock(fileURLToPath(new URL('../../', import.meta.url)), process.argv[2]);
  console.log(JSON.stringify(result, null, 2));
}
