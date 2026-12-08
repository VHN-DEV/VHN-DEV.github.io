// SPDX-License-Identifier: GPL-3.0-or-later
// Loopback development only: read immutable public asset Git blobs, never
// arbitrary checkout files or moving refs. Hosted snapshots keep GitHub URLs.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { MIME } from '../server/index.js';
import path from 'node:path';
const run = promisify(execFile);
const repository = 'arkpedia/arkpedia-sd-assets';
const shaPattern = /^[a-f0-9]{40}$/;
const safeFile = file => /^(models|stages|effects)\/[\w./-]+\.(skel|atlas|png|webp|json|bin)$/.test(file)
  && file.split('/').every(segment => segment && segment !== '.' && segment !== '..');

export function modelRevisions(models) {
  return [...new Set(Object.values(models ?? {}).map(model => model.assetsCommit).filter(Boolean))];
}

export function createLocalAssets(assetRoot) {
  const revisions = new Set();
  let verifiedOrigin;
  const git = async (args, input) => {
    const result = run('git', args, { cwd: assetRoot, encoding: 'buffer', maxBuffer: 16 * 1024 * 1024 });
    result.child.stdin.end(input);
    return (await result).stdout;
  };
  async function verifyOrigin() {
    const origin = (await git(['config', '--get', 'remote.origin.url'])).toString().trim();
    if (!/^git@github\.com:arkpedia\/arkpedia-sd-assets(?:\.git)?$/.test(origin)
      && !/^https:\/\/github\.com\/arkpedia\/arkpedia-sd-assets(?:\.git)?$/.test(origin))
      throw Error('Unexpected local asset repository');
  }
  async function register(commits) {
    verifiedOrigin ??= verifyOrigin();
    await verifiedOrigin;
    const pending = [...new Set(commits)].filter(commit => shaPattern.test(commit) && !revisions.has(commit));
    if (!pending.length) return;
    // Check published revisions in one batch. Resolve the actual blob when it is
    // requested rather than enumerating every file in every historical tree.
    const types = (await git(['cat-file', '--batch-check=%(objecttype)'], pending.join('\n') + '\n')).toString().split('\n');
    pending.forEach((commit, i) => { if (types[i] === 'commit') revisions.add(commit); });
  }
  async function snapshot(data) {
      if (data.sd.repository !== repository) throw Error('Unexpected snapshot asset repository');
      await register([data.sd.commit, ...modelRevisions(data.sd.models)]);
      if (!revisions.has(data.sd.commit)) throw Error('Pinned snapshot revision unavailable');
      const local = structuredClone(data);
      const base = `/arkpedia-assets/${data.sd.commit}/`;
      for (const descriptor of [local.sd, local.stage.art, local.stage.gates, local.skillEffects, ...Object.values(local.nativeEffects ?? {})]) {
        if (descriptor?.repository === repository && descriptor.commit === data.sd.commit)
          descriptor.localBase = base;
      }
      // Additive artwork releases retain their own immutable pins. Never use
      // the main snapshot's local URL for a model from another revision.
      for (const model of Object.values(local.sd.models ?? {})) if (model.assetsCommit) {
        delete model.localBase;
        if (revisions.has(model.assetsCommit)) model.localBase = `/arkpedia-assets/${model.assetsCommit}/`;
      }
      for (const token of Object.values(local.tokens ?? {})) {
        const remote = `https://raw.githubusercontent.com/${repository}/${data.sd.commit}/`;
        if (typeof token.avatar === 'string' && token.avatar.startsWith(remote))
          token.avatar = base + token.avatar.slice(remote.length);
      }
      return local;
  }
  return {
    snapshot,
    async library(index, modelCommits, stageArtCommit = null) {
      // The library's own revision also pins stage art and gates (withLocalArtBase reads these bases).
      const pins = [index.common.sd.commit, ...modelCommits, stageArtCommit].filter(Boolean);
      await register(pins);
      const common = await snapshot({ ...index.common, stage: {} });
      // Transport configuration belongs to the mutable bootstrap. Model
      // components remain byte-identical to their published hashes.
      const localModelBases = Object.fromEntries(pins.filter(commit => revisions.has(commit))
        .map(commit => [commit, `/arkpedia-assets/${commit}/`]));
      delete common.stage;
      common.sd = { ...common.sd, models: {}, localModelBases };
      return { ...index, common };
    },
    async handle(req, res, url) {
      if (!url.pathname.startsWith('/arkpedia-assets/')) return false;
      const parts = url.pathname.slice('/arkpedia-assets/'.length).split('/');
      const commit = parts.shift();
      let file;
      try { file = decodeURIComponent(parts.join('/')); } catch { file = ''; }
      if (!['GET', 'HEAD'].includes(req.method) || !shaPattern.test(commit ?? '') || !safeFile(file)
        || !revisions.has(commit)) {
        res.writeHead(404); res.end('Unknown pinned asset'); return true;
      }
      // Git's immutable tree is the source; modified/untracked working files
      // cannot replace a battle's assets. Avoid retaining the full roster in RAM.
      let bytes;
      try { bytes = await git(['cat-file', 'blob', `${commit}:${file}`]); }
      catch (error) {
        if (error.code !== 128) throw error;
        res.writeHead(404); res.end('Unknown pinned asset'); return true;
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)],
        'Content-Length': bytes.length, 'Cache-Control': 'public, max-age=31536000, immutable' });
      res.end(req.method === 'HEAD' ? undefined : bytes);
      return true;
    },
  };
}
