// SPDX-License-Identifier: GPL-3.0-or-later
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = new URL('../../', import.meta.url);
execFileSync(process.execPath, [fileURLToPath(new URL('tools/arkpedia/enemy-animation.mjs', root)),
  '--enemies', 'enemy_1115_embald=6027090197837288914', '--bundle', 'refs/arts/enm_art_6.ab',
  '--out', fileURLToPath(new URL('data/arkpedia-embald-animations.json', root)),
  ...(process.argv.includes('--write') ? [] : ['--check'])], { stdio: 'inherit' });
