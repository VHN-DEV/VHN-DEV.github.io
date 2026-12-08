// SPDX-License-Identifier: GPL-3.0-or-later
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStaticHandler } from "../server/index.js";
import { readFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createLocalAssets, modelRevisions } from './arkpedia-local-assets.mjs';
import { MIME } from '../server/index.js';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const serve = createStaticHandler({
  publicDir: path.join(root, "public"),
  dataDir: path.join(root, "data"),
  sharedDir: path.join(root, "shared"),
});
const host = process.env.HOST || "127.0.0.1",
  port = Number(process.env.PORT || 3182);
const localAssets = ['127.0.0.1', 'localhost', '::1'].includes(host)
  ? createLocalAssets(existsSync(path.join(root, 'local-assets/arkpedia-sd-assets'))
    ? path.join(root, 'local-assets/arkpedia-sd-assets') : path.resolve(root, '../arkpedia-sd-assets')) : null;
// Interface art (portraits, icons, dorm chibis) from local clones of these repos, read
// as Git blobs at the requested pin. A pin missing locally redirects to GitHub.
const INTERFACE_OWNERS = { 'arkpedia-image-assets': 'arkpedia', 'arkpedia-skin-assets': 'arkpedia', 'Ark-Models': 'isHarryh' };
const interfaceRepos = localAssets ? Object.keys(INTERFACE_OWNERS)
  .filter(name => existsSync(path.join(root, 'local-assets', name, '.git'))) : [];
const interfaceLocal = Object.fromEntries(interfaceRepos.map(name => [`${INTERFACE_OWNERS[name]}/${name}`, `/arkpedia-interface/${name}/`]));
const git = promisify(execFile);
async function serveInterfaceAsset(req, res, url) {
  const match = /^\/arkpedia-interface\/([A-Za-z-]+)\/([a-f0-9]{40})\/(.+)$/.exec(url.pathname);
  if (!match || !interfaceRepos.includes(match[1])) return false;
  let file = '';
  try { file = decodeURIComponent(match[3]); } catch { /* rejected below */ }
  if (!['GET', 'HEAD'].includes(req.method) || !MIME[path.extname(file)]
    || file.split('/').some(part => !part || part === '.' || part === '..' || /[\\\u0000-\u001f]/.test(part))) {
    res.writeHead(404); res.end('Unknown interface asset'); return true;
  }
  let bytes;
  try {
    bytes = (await git('git', ['cat-file', 'blob', `${match[2]}:${file}`],
      { cwd: path.join(root, 'local-assets', match[1]), encoding: 'buffer', maxBuffer: 64 * 1024 * 1024 })).stdout;
  } catch {
    res.writeHead(302, { Location: `https://raw.githubusercontent.com/${INTERFACE_OWNERS[match[1]]}/${match[1]}/${match[2]}/${match[3]}` });
    res.end(); return true;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)], 'Content-Length': bytes.length,
    'Cache-Control': 'public, max-age=31536000, immutable' });
  res.end(req.method === 'HEAD' ? undefined : bytes);
  return true;
}
// Original battle effects recovered by tools/arkpedia/extract-operator-effects.mjs.
const NATIVE_EFFECT_TYPES = { '.json': 'application/json', '.webp': 'image/webp', '.bin': 'application/octet-stream' };
async function serveNativeEffect(req, res, url) {
  if (!url.pathname.startsWith('/arkpedia-native-effects/')) return false;
  let file = '';
  try { file = decodeURIComponent(url.pathname.slice('/arkpedia-native-effects/'.length)); } catch { /* rejected below */ }
  if (!['GET', 'HEAD'].includes(req.method) || !NATIVE_EFFECT_TYPES[path.extname(file)]
    || file.split('/').some(part => !part || part === '.' || part === '..' || /[\\\u0000-\u001f]/.test(part))) {
    res.writeHead(404); res.end('Unknown native effect'); return true;
  }
  let bytes;
  try { bytes = await readFile(path.join(root, 'local-assets/native-effects', file)); }
  catch { res.writeHead(404); res.end('Unknown native effect'); return true; }
  res.writeHead(200, { 'Content-Type': NATIVE_EFFECT_TYPES[path.extname(file)], 'Content-Length': bytes.length, 'Cache-Control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : bytes);
  return true;
}
// The legacy snapshot holds the model pins. Cache the compact list, dropping
// the full snapshot after each read and refreshing it after data regeneration.
const snapshotFile = path.join(root, 'data/arkpedia-mvp.json');
let cachedModelPins;
async function readModelPins() {
  const info = await stat(snapshotFile, { bigint: true });
  const version = `${info.ino}:${info.size}:${info.mtimeNs}`;
  if (cachedModelPins?.version !== version) {
    const pins = modelRevisions(JSON.parse(await readFile(snapshotFile, 'utf8')).sd.models);
    cachedModelPins = { version, pins };
  }
  return cachedModelPins.pins;
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/") {
    res.writeHead(302, { Location: "/arkpedia/" });
    res.end();
    return;
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  try {
    // Historical operator reviews proxy this page and supply their own immutable
    // snapshot. Their recorded driver opens the bare URL without a query string.
    if (localAssets && process.argv.includes('--operator-review') && url.pathname === '/arkpedia/' && ['GET', 'HEAD'].includes(req.method)) {
      const html = await readFile(path.join(root, 'public/arkpedia/index.html'), 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : html.replace('<html lang="en">', '<html lang="en" data-operator-review>'));
      return;
    }
    if (localAssets && url.pathname === '/data/arkpedia-mvp.json' && ['GET', 'HEAD'].includes(req.method)) {
      const source = JSON.parse(await readFile(path.join(root, 'data/arkpedia-mvp.json'), 'utf8'));
      let data = source;
      try { data = await localAssets.snapshot(source); } catch { /* No sibling checkout: retain published URLs. */ }
      data.interfaceLocal = interfaceLocal;
      const bytes = JSON.stringify(data);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : bytes);
      return;
    }
    if (localAssets && url.pathname === '/data/arkpedia-operators.json' && ['GET', 'HEAD'].includes(req.method)) {
      const source = JSON.parse(await readFile(path.join(root, 'data/arkpedia-operators.json'), 'utf8'));
      let data = source;
      try {
        data = await localAssets.library(source, await readModelPins(),
          JSON.parse(await readFile(new URL('../data/arkpedia-stage-art.json', import.meta.url), 'utf8')).commit);
      } catch { /* No sibling checkout: retain published URLs. */ }
      data = { ...data, common: { ...data.common, interfaceLocal } };
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(req.method === 'HEAD' ? undefined : JSON.stringify(data));
      return;
    }
    if (localAssets && await localAssets.handle(req, res, url)) return;
    if (await serveInterfaceAsset(req, res, url)) return;
    if (localAssets && await serveNativeEffect(req, res, url)) return;
  } catch (error) {
    console.error('Local asset unavailable', error.message);
    res.writeHead(500); res.end('Pinned local asset unavailable'); return;
  }
  serve(req, res, url.pathname, url.search.slice(1)).catch((e) => {
    console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end("Could not serve simulator");
  });
});
server.listen(port, host, () =>
  console.log(`Arkpedia stage MVP: http://${host}:${port}/arkpedia/`),
);
