#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
// Build data/arkpedia-profiles.json for the operator page: archetype names, the handbook's
// Basic Info and Physical Exam (ArknightsGameData_YoStar, the revision the image repository
// names follow; CN-only operators from ArknightsGameData zh_CN, with the fixed labels and
// ratings in English), and each operator's dorm (base) chibi, default and per outfit, from a
// local clone of isHarryh/Ark-Models (local-assets/Ark-Models).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const GAMEDATA = { repository: 'Kengxxiao/ArknightsGameData_YoStar', commit: '57010cb5b2afea112cae57daa756b58676ba6850', region: 'en_US' };
const GAMEDATA_CN = { repository: 'Kengxxiao/ArknightsGameData', commit: 'a4a8be6de10f69f96490c0d3e7282759b8b0941c', region: 'zh_CN' };
// Archetypes newer than the Global tables, named as the image repository's branch icons (Counsellor from its id).
const NEW_ARCHETYPES = { supportiveranger: 'Supportive Ranger', watchman: 'Watchman', skybreaker: 'Skybreaker', mercenary: 'Mercenary', counsellor: 'Counsellor' };
// Alternate forms read the handbook and dorm model of their base operator.
const FORM_OF = { char_1001_amiya2: 'char_002_amiya', char_1037_amiya3: 'char_002_amiya' };
const CN_STORIES = { 'Basic Info': '基础档案', 'Physical Exam': '综合体检测试' };
const CN_WORDS = { 代号: 'Code Name', 性别: 'Gender', 战斗经验: 'Combat Experience', 出身地: 'Place of Birth', 生日: 'Date of Birth',
  种族: 'Race', 身高: 'Height', 矿石病感染情况: 'Infection Status', 物理强度: 'Physical Strength', 战场机动: 'Mobility',
  生理耐受: 'Physical Resilience', 战术规划: 'Tactical Acumen', 战斗技巧: 'Combat Skill', 源石技艺适应性: 'Originium Arts Assimilation',
  女: 'Female', 男: 'Male', 缺陷: 'Flawed', 普通: 'Normal', 标准: 'Standard', 优良: 'Excellent', 卓越: 'Outstanding' };
const root = new URL('../../', import.meta.url);
const index = JSON.parse(readFileSync(new URL('data/arkpedia-operators.json', root), 'utf8'));

async function table(source, name) {
  const url = `https://raw.githubusercontent.com/${source.repository}/${source.commit}/${source.region}/gamedata/excel/${name}.json`;
  const response = await fetch(url);
  if (!response.ok) throw Error(`${response.status} ${url}`);
  return response.json();
}

/** "[Label] value" (CN: "【Label】value") lines of a handbook story; a value may continue on following lines. */
function handbookFields(text) {
  return [...(text ?? '').matchAll(/[[【]([^\]】\n]+)[\]】]([^]*?)(?=\n[[【]|$)/g)].map(([, label, value]) => [label.trim(), value.trim()]);
}

const [handbook, handbookCn, equip] = await Promise.all([table(GAMEDATA, 'handbook_info_table'),
  table(GAMEDATA_CN, 'handbook_info_table'), table(GAMEDATA, 'uniequip_table')]);
const roster = Object.keys(index.roster);
const archetypes = Object.fromEntries([...new Set(roster.map(id => index.roster[id].subProfessionId))]
  .map(id => [id, equip.subProfDict[id]?.subProfessionName ?? NEW_ARCHETYPES[id]]).filter(([, name]) => name));

const models = fileURLToPath(new URL('local-assets/Ark-Models', root));
if (!existsSync(`${models}/.git`)) throw Error('Missing local clone local-assets/Ark-Models');
const git = (...args) => execFileSync('git', args, { cwd: models, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const dormCommit = git('rev-parse', 'HEAD').trim();
const files = new Set(git('ls-tree', '-r', '-z', '--name-only', dormCommit, 'models/').split('\0'));
const dorm = {}; // operator id -> { default, outfits: { lower-case outfit variant: path without extension } }
const entries = Object.entries(JSON.parse(git('show', `${dormCommit}:models_data.json`)).data)
  .filter(([, entry]) => entry.type === 'Operator' && typeof entry.assetList?.['.skel'] === 'string');
const base = (key, entry) => {
  const path = `models/${key}/${entry.assetList['.skel'].slice(0, -'.skel'.length)}`;
  return ['.skel', '.atlas', '.png'].every(ext => files.has(path + ext)) ? path : null;
};
for (const [key, entry] of entries) if (entry.style === 'BuildingDefault' && index.roster[`char_${key}`] && base(key, entry))
  dorm[`char_${key}`] = { default: base(key, entry), outfits: {} };
for (const [key, entry] of entries) {
  if (entry.style !== 'BuildingSkin' || !base(key, entry)) continue;
  const owner = Object.keys(dorm).filter(id => key.startsWith(`${id.slice(5)}_`)).sort((a, b) => b.length - a.length)[0];
  if (owner) dorm[owner].outfits[`char_${key}`.replace('#', '_').toLowerCase()] = base(key, entry);
}

const operators = {};
for (const id of roster) {
  const source = FORM_OF[id] ?? id, en = handbook.handbookDict[source], cn = !en && handbookCn.handbookDict[source];
  const stories = (en || cn)?.storyTextAudio ?? [];
  const story = title => handbookFields(stories.find(entry => entry.storyTitle === (cn ? CN_STORIES[title] : title))?.stories?.[0]?.storyText)
    .map(([label, value]) => !cn ? [label, value] : CN_WORDS[label] === 'Code Name' ? ['Code Name', index.roster[id].name]
      : [CN_WORDS[label] ?? label, CN_WORDS[value] ?? value]);
  const info = story('Basic Info'), exam = story('Physical Exam'), model = dorm[source];
  if (info.length || exam.length || model) operators[id] = { info, exam, ...(cn ? { language: 'zh' } : {}), ...(model ? { dorm: model } : {}) };
}
writeFileSync(new URL('data/arkpedia-profiles.json', root), `${JSON.stringify({ schemaVersion: 1, gamedata: [GAMEDATA, GAMEDATA_CN],
  dorm: { repository: 'isHarryh/Ark-Models', commit: dormCommit }, archetypes, operators })}\n`);
const count = key => Object.values(operators).filter(entry => entry[key]?.length ?? entry[key]).length;
console.log(`${Object.keys(archetypes).length} archetypes; ${count('info')} profiles, ${count('exam')} exams, ${count('dorm')} dorm models `
  + `(${Object.values(dorm).reduce((sum, entry) => sum + Object.keys(entry.outfits).length, 0)} outfits) for ${roster.length} operators`);
