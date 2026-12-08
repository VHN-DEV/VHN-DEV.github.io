// SPDX-License-Identifier: GPL-3.0-or-later
// Skeleton clip durations and events of 旺财 / 招财 ('Wealth'): the coin shot, the melee attack and the Prey skill.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=new URL('../../',import.meta.url);
execFileSync(process.execPath,[fileURLToPath(new URL('tools/arkpedia/enemy-animation.mjs',root)),
 '--enemies','enemy_10058_cjfrog=9214608490726141488,enemy_10058_cjfrog_2=-1959970165259923459',
 '--bundle','refs/arts/enm_art_1.ab',
 '--out',fileURLToPath(new URL('data/arkpedia-wealth-animations.json',root)),
 ...(process.argv.includes('--write')?[]:['--check'])],{stdio:'inherit'});
