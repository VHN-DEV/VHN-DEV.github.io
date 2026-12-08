// SPDX-License-Identifier: GPL-3.0-or-later
// The contracts of the Contingency Contract levels the simulator opens, kept in this repository as their own content
// source: data/arkpedia-ccb-contracts.json.
//
// The contracts are server data. The site keeps them in arkpedia-data `source/data/ccb/archive.json` (taken from the
// public pfyy/OpenBachelorS `data/crisisV2`). That file is not on arkpedia-data `main` yet, so it cannot be read
// through the stage library's data pin: this tool copies one level's slice from a named commit of the branch that
// has it, and records where it came from. The commit is pushed and immutable, but a rebase of its branch could leave
// it unreachable. When the archive reaches `main`, read it from the main pin instead and drop the copy.
//
//   node tools/arkpedia/ccb-contracts.mjs --write   (needs the commit in ../arkpedia-data's object store)
//   node tools/arkpedia/ccb-contracts.mjs --check   (compares when the commit is there; otherwise checks the file's own digest)
import { readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { writeJSONAtomic } from './write-json.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url)), OUT = `${root}data/arkpedia-ccb-contracts.json`;
export const CCB_ARCHIVE = Object.freeze({ repository: 'arkpedia/arkpedia-data', commit: '3b6473b5b0', branch: 'feat/ccb-helper-season5', path: 'source/data/ccb/archive.json' });
export const CCB_LEVELS = Object.freeze({ 'level_crisis_v2_05-01': 'crisis_v2_05-01' });
const sha = text => createHash('sha256').update(text).digest('hex');
const digest = levels => sha(JSON.stringify(levels));

function archive() {
  const dir = `${root}../arkpedia-data`;
  const commit = execFileSync('git', ['-C', dir, 'rev-parse', '--verify', `${CCB_ARCHIVE.commit}^{commit}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const text = execFileSync('git', ['-C', dir, 'show', `${commit}:${CCB_ARCHIVE.path}`], { encoding: 'utf8', maxBuffer: 64 << 20 });
  return { commit, text, data: JSON.parse(text) };
}
export function buildContracts() {
  const { commit, text, data } = archive(), levels = {};
  if (data.schema !== 1) throw Error('Unsupported contract archive schema');
  for (const [level, id] of Object.entries(CCB_LEVELS)) {
    const found = data.seasons.flatMap(season => season.maps.filter(map => map.id === id).map(map => ({ season, map })));
    if (found.length !== 1 || found[0].map.stage !== level) throw Error(`Missing or ambiguous contract map: ${id}`);
    const { season, map } = found[0];
    // The runes as the archive has them; the page layout (x, y, adjacent, icon) is the site's and is left out.
    levels[level] = { season: { id: season.id, name: season.name, number: season.number }, map: { id: map.id, name: map.name, originalName: map.originalName },
      groups: map.groups.map(g => ({ id: g.id, name: g.name, originalName: g.originalName, bonus: g.bonus,
        contracts: g.contracts.map(c => ({ id: c.id, runeId: c.runeId, name: c.name, description: c.description, score: c.score, group: c.group, exclusion: c.exclusion, effects: c.effects })) })) };
  }
  return { schemaVersion: 1, source: { ...CCB_ARCHIVE, commit, sha256: sha(text), upstream: data.source, locale: data.locale }, digest: digest(levels), levels };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  if (process.argv.includes('--write')) { const data = buildContracts(); await writeJSONAtomic(OUT, data, { space: 1 }); console.log(JSON.stringify({ levels: Object.keys(data.levels), contracts: Object.values(data.levels).map(l => l.groups.reduce((n, g) => n + g.contracts.length, 0)), digest: data.digest })); }
  else {
    const actual = JSON.parse(await readFile(OUT));
    if (actual.digest !== digest(actual.levels)) throw Error('Contract source was edited: its digest does not match');
    let expected = null; try { expected = buildContracts(); } catch { expected = null; }
    if (expected && JSON.stringify(expected) !== JSON.stringify(actual)) throw Error('Stale contract source: run node tools/arkpedia/ccb-contracts.mjs --write');
    console.log(expected ? 'Contract source matches its archive commit' : 'Contract source digest verified (archive commit not available here)');
  }
}
