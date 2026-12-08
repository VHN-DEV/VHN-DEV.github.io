#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Build data/arkpedia-skins.json: outfit (skin) battle models for roster operators,
// read from local clones of arkpedia-sd-assets, arkpedia-skin-assets and
// arkpedia-image-assets (local-assets/<repo> or ../<repo>). Outfits are visual only: each keeps the
// default model's animation roles, so it must contain every default clip.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseSkel } from '../assets/skel.mjs';
import { atlasInfo } from '../assets/atlas.mjs';
import { modelRevisions } from '../../scripts/arkpedia-local-assets.mjs';

const root = new URL('../../', import.meta.url);
const read = file => JSON.parse(readFileSync(new URL(file, root), 'utf8'));
function clone(name) {
  for (const dir of [`local-assets/${name}`, `../${name}`])
    if (existsSync(new URL(`${dir}/.git`, root))) return fileURLToPath(new URL(dir, root));
  throw Error(`Missing local clone of ${name}`);
}
const blob = (cwd, rev) => execFileSync('git', ['cat-file', 'blob', rev], { cwd, maxBuffer: 256 * 1024 * 1024 });

const index = read('data/arkpedia-operators.json');
const sdRoot = clone('arkpedia-sd-assets'), skinRoot = clone('arkpedia-skin-assets');
// Newest SD pin of the snapshot: the loopback server registers every snapshot pin.
const commit = execFileSync('git', ['log', '--no-walk=sorted', '--format=%H', ...modelRevisions(read('data/arkpedia-mvp.json').sd.models)],
  { cwd: sdRoot, encoding: 'utf8' }).split('\n')[0];
const manifest = JSON.parse(blob(sdRoot, `${commit}:manifest.json`));
const skinCommit = index.common.sources['arkpedia/arkpedia-skin-assets'];
const portraits = {}; // source portrait id (char_x_series#n) -> skin-assets path
for (const [file, source] of Object.entries(JSON.parse(blob(skinRoot, `${skinCommit}:asset-source-map.json`)).files)) {
  const match = /^skin\/(.+)b\.png$/.exec(source);
  if (match && file.includes(' - ')) portraits[match[1]] = file;
}
// Outfit icons share the portrait's file name in the image repository.
const icons = new Set(execFileSync('git', ['ls-tree', '-r', '-z', '--name-only', index.common.sources['arkpedia/arkpedia-image-assets']],
  { cwd: clone('arkpedia-image-assets'), encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0'));
const iconFor = portrait => { const icon = portrait.replace('-star-skins/', '-star-icons/'); return icons.has(icon) ? icon : null; };
const artName = portrait => portrait.split('/').at(-1).slice(0, -'.webp'.length).split(' - ').slice(1).join(' - ');
const sourceOutfit = variant => variant.replace(/^website_/, '');
const component = hash => hash && read(`data/arkpedia-stage-library/objects/${hash}.json`);
// Aphrissa's mounts follow named bones of her default skeleton.
const EXCLUDED = new Set(['char_4229_aphris']);

const operators = {};
let considered = 0, rejected = 0;
for (const id of Object.keys(index.roster)) {
  const defaults = ['front', 'back'].map(facing => component(index.models[`operator/${id}/default/${facing}`]));
  if (EXCLUDED.has(id) || defaults.some(model => !model || model.source.facingAlias)) continue;
  const variants = [...new Set(Object.values(manifest.models).filter(model => model.kind === 'operator'
    && model.id === id && model.variant !== 'default' && model.facing === 'front').map(model => model.variant))].sort();
  // Later website imports prefix the source outfit id with "website_"; an unprefixed copy wins.
  for (const variant of variants.filter(v => v === sourceOutfit(v) || !variants.includes(sourceOutfit(v)))) {
    considered++;
    const models = {};
    for (const [i, facing] of ['front', 'back'].entries()) {
      const source = manifest.models[`operator/${id}/${variant}/${facing}`], base = defaults[i];
      if (!source || !/^3\.8\./.test(source.spineVersion)) break;
      const info = parseSkel(blob(sdRoot, `${commit}:${source.skeleton.path}`),
        atlasInfo(blob(sdRoot, `${commit}:${source.atlas.path}`).toString('utf8')).regions);
      if (info.missingRegions.length || Object.keys(base.animations).some(name => !(name in info.durations))) break;
      const { kind, spineVersion, skeleton, atlas, textures, premultipliedAlpha } = source;
      // The battle reads the deploy clip's length for the born state: keep the default's so outfits never change combat.
      const deploy = base.animationRoles.deploy;
      models[facing] = { kind, id, variant, facing, spineVersion, source: source.source, skeleton, atlas, textures,
        premultipliedAlpha, assetsCommit: commit,
        animations: { ...info.durations, ...(deploy ? { [deploy]: base.animations[deploy] } : {}) },
        animationRoles: base.animationRoles, hits: info.hits, bounds: info.bounds };
    }
    if (!models.front || !models.back) { rejected++; continue; }
    const portrait = portraits[sourceOutfit(variant).replace(/_(\d+)$/, '#$1')] ?? null;
    const name = portrait ? artName(portrait) : sourceOutfit(variant).slice(id.length + 1).replace(/_(\d+)$/, ' #$1');
    (operators[id] ??= []).push({ variant, name, portrait, icon: portrait && iconFor(portrait), models });
  }
}
// Every artwork of each operator (Base, Elite 1/2, outfits with or without a battle model), for the operator page.
const art = {}, rank = name => ({ Base: 0, 'Elite 1': 1, 'Elite 2': 2 })[name] ?? 3;
for (const id of Object.keys(index.roster)) {
  const list = Object.entries(portraits).filter(([source]) => source.startsWith(`${id}_`)).map(([source, portrait]) => ({
    name: artName(portrait), portrait, icon: iconFor(portrait),
    outfit: operators[id]?.find(skin => sourceOutfit(skin.variant) === source.replace(/#(\d+)$/, '_$1'))?.variant ?? null }));
  if (list.length) art[id] = list.sort((a, b) => rank(a.name) - rank(b.name));
}
writeFileSync(new URL('data/arkpedia-skins.json', root), JSON.stringify({ schemaVersion: 1,
  sd: { repository: 'arkpedia/arkpedia-sd-assets', commit }, skinAssetsCommit: skinCommit, operators, art }) + '\n');
const count = Object.values(operators).reduce((sum, list) => sum + list.length, 0);
console.log(`Outfits: ${count} for ${Object.keys(operators).length} operators (${rejected} of ${considered} lack default clips or regions) at SD ${commit}`);
console.log(`Artwork: ${Object.values(art).reduce((sum, list) => sum + list.length, 0)} images for ${Object.keys(art).length} operators`);
