// SPDX-License-Identifier: GPL-3.0-or-later
// Skeleton clip durations and events of chapter 17's enemies whose skills run on an animation (the Stonebreaker Grass, Experimental Sample A-000).
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=new URL('../../',import.meta.url);
execFileSync(process.execPath,[fileURLToPath(new URL('tools/arkpedia/enemy-animation.mjs',root)),
 '--enemies','enemy_10204_mudia=-8723405639207393497,enemy_10204_mudia_2=7652405210702750286,enemy_10205_mufly=-6278329116703595403,enemy_10205_mufly_2=7452764613739602912,enemy_10207_mubrut=-400982681495744128,enemy_10210_muwiz=-36026200986724865,enemy_1590_muama=-343429640876940174,enemy_1591_mutwin=-3098666069311251082,enemy_1591_mutwin_2=8003207914118027310,enemy_1593_musnake=-309614481642880546,enemy_10207_mubrut_2=-7756997042288307749','--bundle','refs/arts/enm_art_26.ab',
 '--out',fileURLToPath(new URL('data/arkpedia-leak-animations.json',root)),
 ...(process.argv.includes('--write')?[]:['--check'])],{stdio:'inherit'});
