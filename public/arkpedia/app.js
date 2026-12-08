// SPDX-License-Identifier: GPL-3.0-or-later
import {
  catalogueFor,
  defaultBuild,
  recordFor,
  availableSkills,
  skillRankCap,
  skillUnlockFor,
} from "/shared/arkpedia/loadout.js";
import { maxedSupport } from "/shared/arkpedia/squad.js";
import { SAVED_SQUAD_KEY, joinError, operatorSlotCount, parseSavedSquad, rosterMatches, rosterOrder, serializeSquad, squadSlots } from "/shared/arkpedia/squad-setup.js";
import { CLASS_ORDER, TEXT, boardHtml, buildHeadingHtml, editorHtml, rosterHtml, rosterState, skillPickerHtml, skinPickerHtml } from "./squad-view.js";
import { openOperatorPage } from "./operator-page.js";
import { fitStorySquad, queueStorySquad, readStorySquad } from "./story-squad.js";
import { briefingMap, fieldNotes, escapeHtml as escape, missionDirectory, missionPicker } from "./mission-picker.js";
import { absoluteRangeKeys } from "/sim/targeting.js";
import { classNames, skillIconFile, operatorAssetName, skillDescriptionText } from "/shared/arkpedia/battle-ui.js";
import { swipeFacing } from "/shared/arkpedia/placement.js";
import { skillHud, skillSourceFor, ammunitionHud } from "/shared/arkpedia/skill-hud.js";
import { battleHud } from "/shared/arkpedia/battle-hud.js";
import { interfaceAssetUrl } from "/shared/arkpedia/interface-assets.js";
import { modelEntry } from "/shared/arkpedia/model-entry.js";
import { requiresLandscape } from "/shared/arkpedia/viewport.js";
import { flowingShapeDeck, FlowingShapeCopyInteraction } from './muelsyse-copy.js';
import { summonUnitId } from "/shared/arkpedia/summons.js";
import { applyStage, loadStageCatalogue } from "/shared/arkpedia/stages.js";
import { excludedStageOperators, stageSquadLimit, stageUsesFixedSquad } from '/shared/arkpedia/stage-roster.js';
import { stageCardDeploymentBlocked, PROFESSION_BITS } from '/shared/arkpedia/stage-card-rules.js';
import { createBattleMetrics } from '/shared/arkpedia/battle-metrics.js';
import { createDamagePanel } from './damage-panel.js';
import { STAGE_MODE_FIELDS, stageModeDefaults, validateStageModeRules } from '/shared/arkpedia/stage-mode-rules.js';
import { loadOperatorData } from '/shared/arkpedia/operator-library.js';
import { stageOutcomeSummaries } from '/shared/arkpedia/stage-outcomes.js';
import { applyContractsToData } from '/shared/arkpedia/stage-contracts.js';
import { compileStageRules } from '/shared/arkpedia/stage-rules.js';
import { FOCUS_SPEED, effectiveBattleSpeed, isBattleFocused } from '/shared/arkpedia/battle-speed.js';
const app = document.querySelector("#app");
const orientationGate = document.querySelector("#orientation-gate");
let StandardBattle, prepareRegularOperatorRuntime, operatorRuntime, prepareRegularEnemyRuntime, enemyRuntime, prepareRegularDeviceRuntime, deviceRuntime, regularSummonCards, selectedRegularSummon,
  summonPlacementError, deployRegularSummon, retreatRegularSummon;
async function loadBattleRuntime() {
  const [engine, summons, runtime, enemies, devices] = await Promise.all([
    import('/sim/arkpedia.js'), import('/sim/content/arkpedia-summon-deck.js'),
    import('/sim/content/arkpedia-operator-runtime.js'), import('/sim/content/arkpedia-enemy-runtime.js'), import('/sim/content/arkpedia-device-runtime.js'),
  ]);
  ({ StandardBattle } = engine);
  ({ prepareRegularOperatorRuntime } = runtime);
  ({ prepareRegularEnemyRuntime } = enemies);
  ({ prepareRegularDeviceRuntime } = devices);
  ({ regularSummonCards, selectedRegularSummon, summonPlacementError, deployRegularSummon, retreatRegularSummon } = summons);
}
let renderer,
  battle,
  workspace,
  selected,
  selectedToken,
  pending,
  inspectingDeployed = false,
  paused = true,
  speed = 1,
  accumulator = 0,
  last = performance.now(),
  lastHud = 0,
  animationFrame = 0;
let loading = false,
  viewport = "preview",
  battleError = "",
  selection,
  dragging = null,
  aimPointer = null,
  showRoutes = false,
  landscapeRequired = false;
let operatorTab = "skill";
let copyFlow = null;
let metrics, damagePanel;
const query = new URLSearchParams(location.search);
const operatorReview = document.documentElement.hasAttribute('data-operator-review');
const operatorSnapshot = query.get('snapshot') === '1' || operatorReview;
const [operatorLibrary, stageIndex] = await Promise.all([
  loadOperatorData(fetch, { snapshot: operatorSnapshot }),
  loadStageCatalogue(),
]).catch(error => {
  app.innerHTML = '<div class="frame"><h1>Stage player unavailable</h1><p class="notice">The stage catalogue could not be loaded.</p><button onclick="location.reload()">Retry</button></div>';
  throw error;
});
const data = operatorLibrary.data;
const experimental = query.get("experimental") === "1";
const requested = query.get("stage");
const stageHref = stage => `/arkpedia/?stage=${encodeURIComponent(stage.id)}${experimental ? '&experimental=1' : ''}`;
let activeStage;
try {
  ({ entry: activeStage } = await applyStage(data, stageIndex, requested, fetch, { experimental, embeddedDefault: !requested }));
  document.title = `${data.stage.code} ${data.stage.name} · Arkpedia stage simulator`;
  // A Contingency Contract level: `contracts=` lists the chosen contracts by their rune ids, comma-separated.
  const chosenContracts = (query.get('contracts') ?? '').split(',').map(id => id.trim()).filter(Boolean);
  if (chosenContracts.length) try { applyContractsToData(data, chosenContracts, compileStageRules); }
  catch (error) {
    app.innerHTML = `<div class="frame"><h1>${escape(data.stage.code)}: these contracts cannot be applied</h1><p class="notice">${escape(error.message)}</p><p><a href="${stageHref(activeStage)}">Open the level without contracts</a></p></div>`;
    error.contracts = true; throw error;
  }
} catch (error) {
  if (error.contracts) throw error;
  if (!['STAGE_NOT_FOUND', 'STAGE_TEST_ONLY', 'STAGE_UNSUPPORTED'].includes(error.code)) {
    app.innerHTML = '<div class="frame"><h1>Could not load this stage</h1><p class="notice">Check your connection and retry.</p><button id="reload-stage">Retry</button></div>';
    document.querySelector('#reload-stage').onclick = () => location.reload();
    throw error;
  }
  const available = (error.stages ?? stageIndex.stages.filter(stage => !stage.testOnly) ?? []).slice(0, 12).map(stage =>
    `<a href="${stageHref(stage)}">${escape(stage.code)} ${escape(stage.name)}</a>`).join(', ');
  const hint = error.code === 'STAGE_TEST_ONLY'
    ? `This stage is test-only. <a href="/arkpedia/?experimental=1&stage=${encodeURIComponent(error.stage.id)}">Open it in the developer QA view</a>. `
    : '';
  const missing = [...new Set((error.blockers ?? []).map(b => ({ enemy: 'Enemy behavior', device: b.id,
    mode: 'Special-mode rules', conditional: 'Conditional waves', environment: 'Environment mechanics',
    'stage-rules': 'Stage modifiers', 'device-instance': 'Device activation', 'wave-program': 'Wave scheduling' })[b.kind] ?? 'Stage mechanics'))];
  app.innerHTML = `<div class="frame"><h1>${error.stage ? escape(error.stage.code) + ': ' : ''}Stage not supported yet</h1>${missing.length ? `<p class="notice">Still needed: ${missing.map(escape).join(', ')}.</p>` : ''}<p class="notice">${hint}Available stages: ${available || 'none'}.</p><a href="/arkpedia/">Open ${escape(stageIndex.defaultStage)}</a></div>`;
  throw error;
}
const missions = missionDirectory(stageIndex.stages, experimental);
const catalogue = catalogueFor(data);
const squadLimit = stageSquadLimit(data.stage);
const excludedOperators = excludedStageOperators(data.stage, data.operators);
const ops = Object.values(data.operators).filter(o => !excludedOperators.has(o.id));
const rarityFolder = (op) => ["one", "two", "three", "four", "five", "six"][op.rarity - 1];
const supportPortrait = (op) => {
  const initials = String(op.name).split(/\s+/).map(part => part[0]).join("").slice(0, 2).toUpperCase();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120"><rect width="120" height="120" fill="#2c3440"/><text x="60" y="70" fill="#f3d27a" font-family="sans-serif" font-size="36" text-anchor="middle">${initials}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};
const icon = (op) => op.supportOnly ? supportPortrait(op) :
  interfaceAssetUrl(data,"arkpedia/arkpedia-image-assets",skinFor(op.id)?.icon ?? `${rarityFolder(op)}-star-icons/${operatorAssetName(op.name)} - Base.webp`);
const artwork = (op) => op.supportOnly ? supportPortrait(op) :
  interfaceAssetUrl(data,"arkpedia/arkpedia-skin-assets",skinFor(op.id)?.portrait ?? `${rarityFolder(op)}-star-skins/${operatorAssetName(op.name)} - Base.webp`);
const summonIcon = id => {
  const avatar = data.tokens?.[id]?.avatar;
  if (typeof avatar === 'string' && (avatar.startsWith('https://') ||
    data.sd.localBase && avatar.startsWith(data.sd.localBase))) return avatar;
  if (avatar?.path) return `${data.sd.localBase ?? `https://raw.githubusercontent.com/${data.sd.repository}/${data.sd.commit}/`}${avatar.path}`;
  throw Error('Missing original summon avatar: ' + id);
};
function selectedEntry(id = selected) {
  const device = battle?.manualStageDevices?.entries.get(id) ?? battle?.stageBombLoaders?.entries.get(id) ?? battle?.capturableStageDevices?.entries.get(id) ?? battle?.electricCoils?.entries.get(id) ?? battle?.stageTurrets?.entries.get(id) ?? battle?.stageMagicCircuit?.entries.get(id) ?? battle?.stageFlowGenerators?.entries.get(id) ?? battle?.stageGramophones?.entries.get(id) ?? battle?.stageScenery?.entries.get(id) ?? battle?.stageRevenant?.entries?.get(id) ?? battle?.stageWeakeningNodes?.entries.get(id) ?? battle?.stageMainline16?.entries?.get(id) ?? battle?.stageMainline17?.entries?.get(id) ?? battle?.stageHeatVents?.entries?.get(id) ?? battle?.stageCarts?.entries?.get(id);
  if (device && !device.supplied) return { ...device, kind: 'stage-device', record: { rangeGrid: device.spec.range } };
  const supply = typeof id === 'string' && id.startsWith('stage-supply:')
    ? battle?.units.find(u => u.mem.stageSupplyId === id) : null;
  if (supply) {
    const card = supply.mem.stageSupplyDefinition ?? battle.stage.raw.tokens.find(t => t.unitId === supply.mem.stageSupplyToken);
    return { id, kind: 'stage-supply', name: card.name, unit: supply, state: supply.alive ? 'active' : 'spent',
      record: { rangeGrid: card.range }, spec: { ...card, passive: true,
        description: card.description ?? `Stuns enemies on its tile and four adjacent tiles for ${card.stun} seconds. Consumed on release; retreat cancels it without a refund.` } };
  }
  const entry = battle?.bench[id];
  if (entry) return { ...entry, kind: 'operator', id, record: battle.data.rawChess(id),
    name: data.operators[id].name, icon: icon(data.operators[id]),
    art: artwork(data.operators[id]), unit: entry.unit?.alive ? entry.unit : null };
  const state = battle && selectedRegularSummon(battle, id);
  return state ? { ...state, kind: state.unit ? 'token' : 'summon', id,
    name: state.record.name, icon: summonIcon(state.tokenId), art: summonIcon(state.tokenId) } : null;
}
function placementError(id, row, col) {
  return id?.startsWith('summon:') ? summonPlacementError(battle, id, row, col)
    : battle.placementError(id, row, col);
}
const statIcon = (name) => interfaceAssetUrl(data,"arkpedia/arkpedia-image-assets",`stat-icons/${name}.webp`);
const imageAsset = path => interfaceAssetUrl(data,"arkpedia/arkpedia-image-assets",path);
const classIcon = record => classNames[record.profession] ? imageAsset(`class-icons/${classNames[record.profession]}.webp`) : null;
const classImage = (record, css = '') => classIcon(record) ? `<img class="${css}" src="${classIcon(record)}" alt="">` : '';
function skillIcon(build) {
  const op = data.operators[build.id];
  const skill = op.skills.find(s => s.id === build.skillId);
  if (skill?.assetIcon) return imageAsset(skill.assetIcon);
  const level = skill?.levels[build.skillRank - 1];
  const file = skillIconFile(op.name, level?.name);
  return file ? imageAsset(`skill-icons/${file}`) : null;
}
// Works on roster summaries too: a skill keeps one name and icon across its ranks.
function skillIconOf(op, skill) {
  if (skill?.assetIcon) return imageAsset(skill.assetIcon);
  const file = skillIconFile(op.name, skill?.levels[0]?.name);
  return file ? imageAsset(`skill-icons/${file}`) : null;
}
// Outfits are visual only (portrait, icon, battle chibi), remembered per operator in this browser.
const SKINS_KEY = 'arkpedia.skins.v1';
const chosenSkins = (() => { try { return JSON.parse(localStorage.getItem(SKINS_KEY)) ?? {}; } catch { return {}; } })();
let skinCatalogue = null, skinRequest = null;
function loadSkins() {
  return skinRequest ??= fetch('/data/arkpedia-skins.json').then(r => r.ok ? r.json() : null).catch(() => null)
    .then(catalogue => skinCatalogue = catalogue?.schemaVersion === 1 ? catalogue : null);
}
function skinFor(id) {
  return skinCatalogue?.operators?.[id]?.find(skin => skin.variant === chosenSkins[id]) ?? null;
}
function setSkin(id, variant) {
  if (variant) chosenSkins[id] = variant; else delete chosenSkins[id];
  try { localStorage.setItem(SKINS_KEY, JSON.stringify(chosenSkins)); } catch { /* private mode: keep for this visit */ }
}
// Battle models are read by their default keys, so an outfit replaces those records for this battle.
function applySkins(ids) {
  for (const id of ids) {
    const skin = skinFor(id);
    if (skin) for (const facing of ['front', 'back']) data.sd.models[`operator/${id}/default/${facing}`] = structuredClone(skin.models[facing]);
  }
}
function skillChoices(op, selectedId, unlocked) {
  return op.skills.map((skill, index) => {
    const unlock = skillUnlockFor(skill);
    return { id: skill.id, label: `S${index + 1}`, name: skill.levels[0].name, icon: skillIconOf(op, skill), selected: skill.id === selectedId,
      locked: unlocked.includes(skill) ? '' : TEXT.skillLocked(`S${index + 1}`, unlock.elite, unlock.level) };
  });
}
function battleReadouts() {
  const digits = String(battle.total).length * 2 + 1;
  return `<div class="battle-hud" aria-label="Battle status">
    <div class="battle-status-plate">
      <span class="battle-reading" id="enemy-reading" title="Enemies resolved"><img src="${statIcon("enemies")}" alt=""><span class="sr-only">Enemies resolved </span><strong id="enemy-count" style="min-width:${digits}ch"></strong></span>
      <span class="battle-reading life-reading" title="Life points"><img src="${statIcon("life")}" alt=""><span class="sr-only">Life points </span><strong id="life-count" style="min-width:${String(battle.life).length}ch"></strong></span>
    </div>
    <div class="battle-resources">
      <div class="dp-panel"><div class="dp-reading"><img src="${statIcon("cost")}" alt=""><span class="sr-only">DP </span><strong id="dp-count" style="min-width:${String(battle.flags.dpMax).length}ch"></strong></div>
        <div class="dp-recovery" id="dp-recovery" role="meter" aria-label="DP recovery toward next point" aria-valuemin="0" aria-valuemax="100"><span></span></div>
        <span class="dp-rate" id="dp-rate"></span>
      </div>
      <span class="deployment-limit" id="deployment-limit"></span>
      <span class="fever-reading" id="fever-reading" role="status" hidden></span>
    </div>
  </div>`;
}
function skillDescription(level) {
  return escape(skillDescriptionText(level));
}
const builds = Object.fromEntries(ops.map((o) => [o.id, defaultBuild(o)]));
const supportSkills = Object.fromEntries(ops.map((o) => [o.id, defaultBuild(o).skillId]));
const rankLabel = (rank) => rank > 7 ? `M${rank - 7}` : `Rank ${rank}`;
const hasFixedSquad = stageUsesFixedSquad(data.stage);
const fixedCards = data.stage.waveProgram?.predefined?.entries.filter(e => e.kind === 'card').map(e => e.build.id)
  ?? data.stage.fixedSquad?.map(entry => entry.unit_id) ?? [];
const starterIds = ['char_123_fang', 'char_208_melan', 'char_122_beagle', 'char_124_kroos', 'char_120_hibisc', 'char_210_stward'];
const candidates = [...new Set([...starterIds, ...ops.map(op => op.id)])].filter(id => data.operators[id] && !excludedOperators.has(id));
const incomingSquad = readStorySquad(activeStage.id);
// The last squad the reader built is kept in one local store and offered on
// every stage. Recorded operator reviews always start from the fixture's squad.
const remembersSquad = !hasFixedSquad && !operatorSnapshot;
function savedSquad() {
  if (!remembersSquad) return null;
  try { return parseSavedSquad(localStorage.getItem(SAVED_SQUAD_KEY)); } catch { return null; }
}
const carried = hasFixedSquad ? null : fitStorySquad(incomingSquad ?? savedSquad(), catalogue, excludedOperators, squadLimit);
const chosen = new Set(hasFixedSquad ? fixedCards : carried?.operators.map(op => op.id) ?? candidates.slice(0, Math.min(6, squadLimit)));
for (const build of carried?.operators ?? []) builds[build.id] = { ...build };
if (carried?.support) supportSkills[carried.support.id] = carried.support.skillId;
const rosterOps = rosterOrder(ops);
const operatorSlots = operatorSlotCount(squadLimit);
let editing = ops[0].id,
  supportId = carried?.support?.id ?? "",
  rosterQuery = "",
  editorOpen = false,
  pickingSupport = false;
const rosterFilter = { professions: new Set(), rarities: new Set(), inSquad: false };
function memberCard(id) {
  const op = data.operators[id], support = id === supportId;
  const b = hasFixedSquad ? null : support ? maxedSupport({ id, skillId: supportSkills[id] }, catalogue) : builds[id];
  const skillIndex = b ? op.skills.findIndex(entry => entry.id === b.skillId) : -1;
  return { id, name: op.name, rarity: op.rarity, icon: icon(op), classIcon: classIcon(op), skillIcon: skillIndex >= 0 ? skillIconOf(op, op.skills[skillIndex]) : null, editing: editorOpen && editing === id,
    build: b ? `E${b.elite} Lv${b.level}${skillIndex >= 0 ? ` · S${skillIndex + 1} ${b.skillRank > 7 ? 'M' + (b.skillRank - 7) : 'R' + b.skillRank}` : ''}` : (support ? TEXT.supportHint : '') };
}
function prepMessage(text) {
  const element = document.querySelector('#prep-error');
  if (element) element.textContent = text;
}
function refuse(id, role) {
  const error = joinError({ id, role, chosen, supportId, squadLimit, operators: data.operators });
  if (!error) return false;
  prepMessage(error === 'full' ? (chosen.size >= operatorSlots ? TEXT.full(operatorSlots) : TEXT.stageFull(squadLimit))
    : error === 'no-support-slot' ? TEXT.noSupportSlot(squadLimit)
    : TEXT.sameOperator(data.operators[id].name, data.operators[error.with].name));
  return true;
}
function squadChanged() {
  prepMessage('');
  if (remembersSquad) try { localStorage.setItem(SAVED_SQUAD_KEY, serializeSquad({ chosen, builds, supportId, supportSkills })); }
    catch { /* The squad still works for this visit when storage is unavailable. */ }
  renderPrep();
}
function addOperator(id) {
  if (refuse(id, 'operator')) return renderPrep();
  if (supportId === id) supportId = "";
  chosen.add(id);
  squadChanged();
}
function removeMember(id) {
  chosen.delete(id);
  if (supportId === id) supportId = "";
  squadChanged();
}
function setSupport(id) {
  if (id && refuse(id, 'support')) return renderPrep();
  chosen.delete(id);
  supportId = id;
  pickingSupport = false;
  squadChanged();
}
function setEditor(open, focus) {
  const editor = document.querySelector('#squad-editor'), toggle = document.querySelector('#edit-squad');
  if (!editor) return;
  editorOpen = open;
  // The roster is drawn on first use, so a briefing costs nothing until the squad is edited.
  const roster = editor.querySelector('#roster');
  if (open && !roster.firstChild) roster.innerHTML = rosterHtml(rosterOps, icon);
  if (!open) pickingSupport = false;
  editor.hidden = !open;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.textContent = open ? TEXT.done : TEXT.edit;
  const revision = prepRevision + 1;
  // The selected operator may still be loading; focus its controls once drawn.
  void renderPrep().then(() => {
    if (!open || !focus || revision !== prepRevision) return;
    const target = document.querySelector(focus);
    target?.focus({ preventScroll: true });
    (target?.closest('.roster-panel, .detail-panel') ?? editor).scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
}
function prep() {
  const stage = data.stage, group = missions.group(activeStage);
  const chapter = group === 'training' ? 'Training' : group === 'all' ? 'Operation' : 'Episode ' + group.padStart(2, '0');
  app.innerHTML = `<div class="frame"><header class="topline"><div class="wordmark">ARKPEDIA</div><span class="app-name">Stage simulator</span></header>
  <div class="mission-layout"><nav class="mission-directory" aria-label="Stage selection"><div class="directory-heading"><h2>Missions</h2><span id="mission-count"></span></div>
  <label class="sr-only" for="chapter">Episode or collection</label><select id="chapter"></select><label class="sr-only" for="stage-search">Search all stages</label><input id="stage-search" type="search" placeholder="Search all stages" autocomplete="off">
  <div id="missions" class="mission-list"></div><button id="more-missions" type="button" hidden>Show more stages</button></nav>
  <section class="mission-brief"><div class="brief-title"><div><p class="eyebrow">${escape(chapter)}</p><h1><span>${escape(stage.code)}</span> ${escape(stage.name)}</h1></div><div class="prepare-actions"><button class="primary" id="start">Enter battle <span aria-hidden="true">→</span></button></div></div>
  <p class="mission-description">${escape(stage.description)}</p><div class="operation-facts"><span><b>${stage.geometry.waves.length}</b> wave${stage.geometry.waves.length === 1 ? '' : 's'}</span><span><b>${stage.battle.initial_dp}</b> starting DP</span><span><b>${stage.battle.max_life}</b> life</span></div>
  <div class="map-surface" id="board">${briefingMap(stage)}</div><div class="legend"><span class="spawn">Enemy entry</span><span class="goal">Defence objective</span><span>High ground</span></div>${fieldNotes(stage)}
  ${excludedOperators.size ? `<p class="notice">Unavailable operators: ${[...excludedOperators].map(id => escape(data.operators[id]?.name ?? id)).join(', ')}.</p>` : ''}
  ${stage.rules?.deploymentExcludedProfessionMask ? `<p class="notice">Cannot deploy: ${Object.keys(PROFESSION_BITS).filter(profession => stageCardDeploymentBlocked(stage.rules, { profession })).map(profession => escape(classNames[profession] ?? profession)).join(', ')}.</p>` : ''}
  <details class="field-manual"><summary>Battle controls</summary><p>Tap an operator, choose a tile, then choose a facing direction. Select a deployed operator to use a ready skill or retreat. Use the play button to start the clock.</p></details></section>
  <section class="squad-section" aria-label="${hasFixedSquad ? TEXT.stageSquad : TEXT.squad}"><div class="squad-heading"><h2>${hasFixedSquad ? TEXT.stageSquad : TEXT.squad}</h2><span class="squad-count" id="squad-count"></span>${hasFixedSquad ? '' : `<div class="squad-actions"><button type="button" id="clear-squad">${TEXT.clear}</button><button type="button" id="edit-squad" aria-expanded="false" aria-controls="squad-editor">${TEXT.edit}</button></div>`}</div>
  ${!hasFixedSquad && squadLimit < 13 ? `<p class="help">${escape(TEXT.limitNote(squadLimit))}</p>` : ''}
  <div id="squad-strip" class="squad-board"></div>
  <p class="error" id="prep-error" role="status" aria-live="polite"></p>
  ${hasFixedSquad ? '' : `<section class="squad-editor" id="squad-editor" aria-label="${TEXT.edit}" hidden>${editorHtml({ query: rosterQuery, classNames,
    classIcons: Object.fromEntries(CLASS_ORDER.map(profession => [profession, imageAsset(`class-icons/${classNames[profession]}.webp`)])) })}</section>`}</section></div>
  <footer>Combat engine from Stronghold Protocol · GPL-3.0-or-later. Unofficial fan simulator.<div class="links"><a href="https://github.com/arkpedia/arkpedia-stage-simulator" target="_blank" rel="noreferrer">Simulator source</a><a href="https://github.com/arkpedia/arkpedia-sd-assets" target="_blank" rel="noreferrer">Chibi assets &amp; credits</a></div></footer></div>`;
  missionPicker(app, missions, activeStage, stageHref);
  document.querySelector("#start").addEventListener("click", start);
  if (data.stage.mode) {
    const defaults = stageModeDefaults(data.stage), controls = document.createElement('fieldset');
    controls.id = 'mode-rules';
    controls.innerHTML = `<legend>Individual-stage rules</legend><p class="help">Use the values for your run. Collectibles, squad bonuses and progression are not applied automatically.</p><div class="build-form">${STAGE_MODE_FIELDS.map(f => `<label>${f.label}<input type="number" data-mode-rule="${f.key}" min="${f.min}" max="${f.key === 'initialDp' ? data.stage.battle.max_dp : f.max}" step="${f.step}" value="${defaults[f.key]}" required></label>`).join('')}</div>`;
    document.querySelector('.field-manual').before(controls);
  }
  if (hasFixedSquad) return renderPrep();
  const section = document.querySelector('.squad-section'), roster = document.querySelector('#roster');
  document.querySelector('#edit-squad').onclick = () => setEditor(!editorOpen);
  document.querySelector('#clear-squad').onclick = () => { chosen.clear(); supportId = ""; squadChanged(); };
  document.querySelector('#squad-strip').onclick = (event) => {
    const hit = event.target.closest('[data-remove], [data-edit], [data-add-slot], [data-add-support]');
    if (!hit) return;
    if (hit.dataset.remove) return removeMember(hit.dataset.remove);
    if (hit.dataset.edit) { editing = hit.dataset.edit; pickingSupport = false; return setEditor(true, '#toggle'); }
    pickingSupport = 'addSupport' in hit.dataset;
    setEditor(true, '#roster-search');
  };
  roster.onclick = (event) => {
    const quick = event.target.closest('.roster-quick'), item = event.target.closest('.roster-item');
    if (quick) {
      const id = quick.dataset.quick;
      if (pickingSupport) setSupport(supportId === id ? "" : id);
      else if (chosen.has(id) || supportId === id) removeMember(id);
      else addOperator(id);
    } else if (item) { editing = item.dataset.id; renderPrep(); }
    else if (event.target.closest('#reset-filters')) {
      rosterQuery = document.querySelector('#roster-search').value = '';
      rosterFilter.professions.clear(); rosterFilter.rarities.clear(); rosterFilter.inSquad = false;
      filterRoster();
    }
  };
  section.querySelector('.roster-tools').onclick = (event) => {
    const chip = event.target.closest('.filter-chip');
    if (!chip) return;
    const toggle = (set, value) => set.has(value) ? set.delete(value) : set.add(value);
    if (chip.dataset.profession) toggle(rosterFilter.professions, chip.dataset.profession);
    else if (chip.dataset.rarity) toggle(rosterFilter.rarities, Number(chip.dataset.rarity));
    else rosterFilter.inSquad = !rosterFilter.inSquad;
    filterRoster();
  };
  section.querySelector('.detail-panel').onclick = (event) => {
    const choice = event.target.closest('.skill-choice');
    const select = choice && document.querySelector(choice.parentElement.dataset.skillTarget);
    if (!select || select.value === choice.dataset.skill) return;
    select.value = choice.dataset.skill;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  };
  document.querySelector('#pick-cancel').onclick = () => { pickingSupport = false; renderPrep(); };
  section.onkeydown = (event) => { if (event.key === 'Escape' && pickingSupport) { pickingSupport = false; renderPrep(); } };
  document.querySelector("#support").addEventListener("change", e => setSupport(e.target.value));
  document.querySelector("#roster-search").addEventListener("input", (e) => {
    rosterQuery = e.target.value;
    filterRoster();
  });
  // Operator review snapshots open directly on the supplied roster.
  setEditor(editorOpen || operatorSnapshot);
}
function filterRoster() {
  const filter = { text: rosterQuery, professions: [...rosterFilter.professions], rarities: [...rosterFilter.rarities] };
  let matched = false;
  for (const cell of document.querySelectorAll('#roster .roster-cell')) {
    const op = data.operators[cell.dataset.cell];
    const shown = (!rosterFilter.inSquad || chosen.has(op.id) || supportId === op.id)
      && rosterMatches(op, { ...filter, className: classNames[op.profession] ?? op.profession });
    cell.hidden = cell.firstElementChild.hidden = !shown;
    matched ||= shown;
  }
  document.querySelector('#roster .roster-empty').hidden = matched;
  for (const chip of document.querySelectorAll('.roster-tools .filter-chip'))
    chip.setAttribute('aria-pressed', String(chip.dataset.profession ? rosterFilter.professions.has(chip.dataset.profession)
      : chip.dataset.rarity ? rosterFilter.rarities.has(Number(chip.dataset.rarity)) : rosterFilter.inSquad));
}
// Handbook profile, archetype names and dorm chibis for the operator page (tools/arkpedia/build-profiles.mjs).
let profileCatalogue = null, profileRequest = null;
function loadProfiles() {
  return profileRequest ??= fetch('/data/arkpedia-profiles.json').then(r => r.ok ? r.json() : null).catch(() => null)
    .then(catalogue => profileCatalogue = catalogue?.schemaVersion === 1 ? catalogue : null);
}
// Ark-Models paths contain '#', so they bypass interfaceAssetUrl; same local-or-GitHub rule.
function dormUrl(path) {
  const { repository, commit } = profileCatalogue.dorm, local = data.interfaceLocal?.[repository];
  const base = local === `/arkpedia-interface/${repository.split('/')[1]}/` ? local : `https://raw.githubusercontent.com/${repository}/`;
  return `${base}${commit}/${path.split('/').map(encodeURIComponent).join('/')}`;
}
async function showOperatorPage(op, build) {
  const art = skinCatalogue?.art?.[op.id]
    ?? [{ name: 'Base', portrait: `${rarityFolder(op)}-star-skins/${operatorAssetName(op.name)} - Base.webp`, icon: null, outfit: null }];
  await loadProfiles();
  const profile = profileCatalogue?.operators?.[op.id] ?? null;
  try {
    openOperatorPage({ op, build, data, art, outfit: skinFor(op.id)?.variant ?? null, profile,
      classIcon: classIcon(op), className: classNames[op.profession] ?? op.profession,
      archetype: profileCatalogue?.archetypes?.[op.subProfessionId] ?? null,
      skinUrl: path => interfaceAssetUrl(data, "arkpedia/arkpedia-skin-assets", path),
      skillIcon: skill => skillIconOf(op, skill), loadPixi,
      dormFor(variant) {
        const dorm = profile?.dorm;
        if (!dorm) return null;
        const path = (variant && dorm.outfits[variant.replace(/^website_/, '').toLowerCase()]) || dorm.default;
        return { skel: dormUrl(`${path}.skel`), atlas: dormUrl(`${path}.atlas`), texture: dormUrl(`${path}.png`) };
      },
      async modelFor(variant, facing) {
        const key = `operator/${op.id}/default/${facing}`, outfit = variant && skinCatalogue?.operators?.[op.id]?.find(skin => skin.variant === variant);
        // ensureModels restores the default record a previous battle's outfit may have replaced.
        if (!outfit) await operatorLibrary.ensureModels([op.id]);
        const record = outfit ? outfit.models[facing] : data.sd.models[key];
        if (!record) throw Error(`No ${facing} model for ${op.name}`);
        return modelEntry({ ...data.sd, models: { [key]: record } }, key);
      },
      onOutfit(variant) {
        setSkin(op.id, variant);
        document.querySelector(`[data-cell="${CSS.escape(op.id)}"] .roster-item img`)?.setAttribute("src", icon(op));
        renderPrep();
      } });
  } catch (error) { prepMessage(error.message); }
}
let prepRevision = 0;
async function renderPrep() {
  const revision = ++prepRevision;
  // Draw now; redraw once outfits are known so icons and the outfit picker follow the saved choice.
  if (!skinRequest) loadSkins().then(catalogue => { if (catalogue) renderPrep(); });
  const ids = [...chosen, ...(supportId ? [supportId] : [])];
  const strip = document.querySelector('#squad-strip');
  const held = strip.contains(document.activeElement) ? document.activeElement.dataset : null;
  strip.innerHTML = boardHtml(squadSlots({ chosen: [...chosen].filter(id => data.operators[id]), supportId, squadLimit, fixed: hasFixedSquad }), memberCard, { fixed: hasFixedSquad });
  if (held) (strip.querySelector(held.edit ? `[data-edit="${held.edit}"]` : 'addSupport' in held ? '[data-add-support]' : '[data-add-slot]')
    ?? strip.querySelector('[data-add-slot], [data-edit]') ?? document.querySelector('#edit-squad'))?.focus({ preventScroll: true });
  document.querySelector('#squad-count').textContent = hasFixedSquad ? '' : TEXT.count(chosen.size, operatorSlots) + (supportId ? ' ' + TEXT.withSupport : '');
  const startButton = document.querySelector('#start');
  const overLimit = !hasFixedSquad && ids.length > squadLimit;
  const limitError = TEXT.stageFull(squadLimit);
  const prepError = document.querySelector('#prep-error');
  if (overLimit) prepError.textContent = limitError;
  else if (prepError.textContent === limitError) prepError.textContent = '';
  startButton.disabled = loading || overLimit || (!hasFixedSquad && !chosen.size);
  if (!hasFixedSquad) document.querySelector('#clear-squad').disabled = !ids.length;
  if (!document.querySelector('#squad-editor') || document.querySelector('#squad-editor').hidden) return;
  const focusId = document.activeElement?.id;
  for (const cell of document.querySelectorAll('#roster .roster-cell')) {
    const id = cell.dataset.cell;
    rosterState(cell, { name: data.operators[id].name, chosen: chosen.has(id), support: supportId === id, editing: editing === id, picking: pickingSupport });
  }
  filterRoster();
  document.querySelector('#squad-editor').classList.toggle('picking-support', pickingSupport);
  document.querySelector('#pick-banner').hidden = !pickingSupport;
  const support = document.querySelector("#support");
  support.innerHTML =
    `<option value="">${TEXT.noSupport}</option>` +
    rosterOps
      .filter((o) => !chosen.has(o.id))
      .map(
        (o) => {
          const supportBuild = maxedSupport({ id: o.id, skillId: supportSkills[o.id] }, catalogue);
          const skillIndex = o.skills.findIndex((entry) => entry.id === supportBuild.skillId);
          return `<option value="${o.id}" ${supportId === o.id ? "selected" : ""}>${escape(o.name)} · E${supportBuild.elite} Lv${supportBuild.level} / ${skillIndex >= 0 ? `S${skillIndex + 1} ${rankLabel(supportBuild.skillRank)}` : "No skill"} / Pot${supportBuild.potential} / trust ${supportBuild.trust}%</option>`;
        },
      )
      .join("");
  const supportBuildElement = document.querySelector("#support-build");
  const supportOp = data.operators[supportId];
  supportBuildElement.innerHTML = (supportOp ? skillPickerHtml(skillChoices(supportOp, supportSkills[supportId], supportOp.skills), '#support-skill') : '') + (supportOp?.skills.length > 1
    ? `<label class="support sr-only">${TEXT.supportSkill}<select id="support-skill">${supportOp.skills.map((entry, index) => `<option value="${entry.id}" ${entry.id === supportSkills[supportId] ? "selected" : ""}>S${index + 1} · ${escape(entry.levels[0].name)} · ${rankLabel(skillRankCap(supportOp, entry.id, supportOp.phases.length - 1))}</option>`).join("")}</select></label>` : "");
  supportBuildElement.querySelector("#support-skill")?.addEventListener("change", (e) => {
    supportSkills[supportId] = e.target.value;
    squadChanged();
  });
  if (data.operators[editing].summaryOnly) {
    document.querySelector('#build').textContent = 'Loading operator…';
    try { await operatorLibrary.ensureOperators([editing]); }
    catch (error) {
      if (revision !== prepRevision || !document.querySelector('#build')) return;
      document.querySelector('#prep-error').textContent = `Could not load ${data.operators[editing].name}. Check your connection and retry.`;
      document.querySelector('#build').innerHTML = '<button id="retry-operator">Retry loading operator</button>';
      document.querySelector('#retry-operator').onclick = renderPrep;
      return;
    }
    if (revision !== prepRevision || !document.querySelector('#build')) return;
    const loadError = `Could not load ${data.operators[editing].name}. Check your connection and retry.`;
    if (document.querySelector('#prep-error').textContent === loadError) document.querySelector('#prep-error').textContent = '';
  }
  const op = data.operators[editing], b = builds[editing], isSupport = supportId === editing,
    available = availableSkills(op, b.elite, b.level),
    skill = op.skills.find(entry => entry.id === b.skillId)?.levels[b.skillRank - 1];
  document.querySelector("#build").innerHTML =
    `${buildHeadingHtml(op, { icon: icon(op), className: classNames[op.profession], chosen: chosen.has(editing), support: isSupport, canSupport: true })}${op.sourceChannel === 'cn' ? `<p class="help">CN source · ${escape(op.sourceName)} · Original Chinese skill text</p>` : ''}${skinPickerHtml(skinCatalogue?.operators?.[op.id] ?? [], chosenSkins[op.id])}${isSupport ? '' : `${skillPickerHtml(skillChoices(op, b.skillId, available), '#skillId')}<div class="build-form">
 <label>Elite<select id="elite" ${op.phases.length === 1 ? "disabled" : ""}>${op.phases.map((p, elite) => `<option value="${elite}" ${b.elite === elite ? "selected" : ""}>E${elite}</option>`).join("")}</select></label>
 <label>Level<input id="level" type="number" min="1" max="${op.phases[b.elite].maxLevel}" value="${b.level}"></label>
 <label class="sr-only">Skill<select id="skillId" ${available.length < 2 ? "disabled" : ""}>${available.length ? available.map((entry) => `<option value="${entry.id}" ${entry.id === b.skillId ? "selected" : ""}>S${op.skills.indexOf(entry) + 1} · ${escape(entry.levels[0].name)}</option>`).join("") : '<option value="">No skill</option>'}</select></label>
 <label>Skill rank<select id="skillRank" ${skill ? "" : "disabled"}>${skill ? Array.from({ length: skillRankCap(op, b.skillId, b.elite) }, (_, i) => `<option value="${i + 1}" ${i + 1 === b.skillRank ? "selected" : ""}>${rankLabel(i + 1)}</option>`).join("") : '<option value="">No skill</option>'}</select></label>
 <label>Potential<input id="potential" type="number" min="1" max="${catalogue[op.id].maxPotential}" value="${b.potential}"></label>
 <label>Trust %<input id="trust" type="number" min="0" max="200" value="${b.trust}"></label></div><p class="help" style="margin-top:12px">${skill ? `${escape(skill.name)} · ${skill.skillType === "MANUAL" ? "Manual activation" : skill.skillType === "AUTO" ? "Auto activation" : "Passive"}` : "This operator has no skills."}</p>`}`;
  document.querySelector("#toggle").onclick = () => chosen.has(editing) ? removeMember(editing) : addOperator(editing);
  document.querySelector("#as-support").onclick = () => setSupport(isSupport ? "" : editing);
  document.querySelector("#skin")?.addEventListener("change", (e) => {
    setSkin(op.id, e.target.value);
    document.querySelector(`[data-cell="${CSS.escape(op.id)}"] .roster-item img`)?.setAttribute("src", icon(op));
    renderPrep();
  });
  document.querySelector("#details").onclick = () =>
    showOperatorPage(op, isSupport ? maxedSupport({ id: op.id, skillId: supportSkills[op.id] }, catalogue) : b);
  for (const field of isSupport ? [] : ["elite", "level", "skillId", "skillRank", "potential", "trust"])
    document.querySelector("#" + field).onchange = (e) => {
      const previous = { ...b },
        value = field === "skillId" ? e.target.value : Number(e.target.value);
      b[field] = value;
      if (field === "elite") {
        b.level = Math.min(b.level, op.phases[value]?.maxLevel ?? 1);
      }
      if (["elite", "level", "skillId"].includes(field) && op.skills.length) {
        const unlocked = availableSkills(op, b.elite, b.level);
        if (!unlocked.some((entry) => entry.id === b.skillId)) b.skillId = unlocked[0]?.id ?? null;
        b.skillRank = b.skillId ? Math.min(b.skillRank ?? 1, skillRankCap(op, b.skillId, b.elite)) : null;
      }
      try {
        recordFor(b, data);
        squadChanged();
      } catch (err) {
        Object.assign(b, previous);
        document.querySelector("#prep-error").textContent = err.message;
        renderPrep();
      }
    };
  startButton.disabled = loading || overLimit || (!hasFixedSquad && !chosen.size);
  if (focusId && document.activeElement?.id !== focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
}
let rendererModule;
let pixiReady;
function loadPixi() {
  async function script(src) {
    await new Promise((resolve, reject) => {
      const element = document.createElement('script');
      element.src = src; element.onload = resolve;
      element.onerror = () => { element.remove(); reject(Error('Cannot load battlefield graphics. Retry to reconnect.')); };
      document.head.append(element);
    });
  }
  pixiReady ??= (async () => {
    if (!globalThis.PIXI) await script('/vendor/pixi.min.js');
    if (!globalThis.PIXI.spine) await script('/vendor/pixi-spine.js');
  })().catch(error => { pixiReady = null; throw error; });
  return pixiReady;
}
async function loadRenderer() {
  rendererModule ??= loadPixi().then(() => import('./renderer.js')).then(module => module.StageRenderer)
    .catch(error => { rendererModule = null; throw error; });
  return rendererModule;
}
function needsRotation() {
  return requiresLandscape({ width: window.innerWidth, height: window.innerHeight });
}
async function start() {
  if (loading) return;
  if (needsRotation()) {
    app.inert = true;
    orientationGate.hidden = false;
    orientationGate.querySelector("h2").focus();
    return;
  }
  loading = true;
  const lobby = document.querySelector('.mission-layout');
  lobby.inert = true;
  const startButton = document.querySelector('#start');
  const startLabel = startButton.innerHTML;
  startButton.disabled = true;
  startButton.textContent = 'Opening…';
  const status = document.querySelector("#prep-error");
  status.textContent = "Preparing battlefield…";
  try {
    const [StageRenderer] = await Promise.all([loadRenderer(), loadBattleRuntime()]);
    selection = {
      operators: [...chosen].map((id) => builds[id]),
      support: supportId
        ? { id: supportId, skillId: supportSkills[supportId] }
        : null,
    };
    if (data.stage.mode) selection.modeRules = validateStageModeRules(data.stage, Object.fromEntries(
      [...document.querySelectorAll('[data-mode-rule]')].map(input => [input.dataset.modeRule, input.value === '' ? NaN : Number(input.value)])));
    const [battleIds] = await Promise.all([operatorLibrary.prepareBattle(selection), loadSkins()]);
    const [operators, enemies, devices] = await Promise.all([prepareRegularOperatorRuntime(battleIds), prepareRegularEnemyRuntime(data.enemies), prepareRegularDeviceRuntime(data.stage)]);
    operatorRuntime = operators; enemyRuntime = enemies.runtime; deviceRuntime = devices;
    data.enemies = enemies.records;
    battle = new StandardBattle(data, selection, { nativeCombat: true, seed: Date.now(), operatorRuntime, enemyRuntime, deviceRuntime });
    metrics = createBattleMetrics(battle);
    selected = null;
    selectedToken = null;
    pending = null;
    inspectingDeployed = false;
    speed = 1;
    showRoutes = false;
    workspace = document.createElement("section");
    workspace.className = "workspace";
    workspace.setAttribute("aria-label", "Battle workspace");
    workspace.innerHTML = `<div class="battle-content"><div class="board battle-board" id="battle-board">
      <header class="battle-header">
        <button id="settings" aria-label="Battle settings" aria-expanded="false" aria-controls="battle-settings">⚙</button>
        <div class="battle-settings" id="battle-settings" hidden><p>${escape(data.stage.code)} · ${escape(data.stage.name)}</p><button id="restart">Restart</button><button id="exit">Back to squad</button></div>
        <div class="battle-controls"><button id="routes" aria-pressed="false">Paths</button><button id="damage" aria-expanded="false" aria-controls="damage-panel">Damage</button><button id="speed" aria-label="Battle speed">1×</button><button id="pause" aria-label="Start"><span aria-hidden="true">▶</span></button></div>
      </header>
      ${battleReadouts()}<span class="simulation-label">${escape(data.stage.code)} · <span id="battle-time" aria-label="Battle time"></span><span id="objective-clock" hidden></span><span id="stage-note" hidden></span></span><span class="pause-label" id="paused-label" hidden>Paused</span>
      <aside class="command" id="command" aria-label="Selected operator" hidden></aside>
      <div class="field-command" id="field-command" aria-label="Operator actions" hidden></div>
      <button class="facing-cancel" id="facing-cancel" hidden><span aria-hidden="true">×</span>Cancel</button>
      <span class="aim-hint" id="aim-hint" hidden>Drag back to centre to cancel</span>
      <div class="token-strip" id="token-strip" aria-label="Deployable tokens" hidden></div>
      <div class="deployment-wrap"><button id="shelf-left" aria-label="Scroll operators left">‹</button><div class="deployment" id="deployment"></div><button id="shelf-right" aria-label="Scroll operators right">›</button><div class="shelf-track" aria-hidden="true"><span></span></div></div>
      <p class="status-note" id="battle-message" role="status" aria-live="polite"></p>
      </div></div>`;
    workspace.append(orientationGate);
    document.body.append(workspace);
    const board = workspace.querySelector("#battle-board");
    damagePanel = createDamagePanel(board, Object.fromEntries(ops.map(op => [op.id, op.name])));
    workspace.querySelector('#damage').onclick = event => {
      damagePanel.toggle(event.currentTarget);
      damagePanel.update(metrics.read());
    };
    renderer = new StageRenderer(board, data, pick);
    workspace.querySelector("#battle-settings p").after(renderer.artStatus);
    const loadingRenderer = renderer;
    const modelsReady = operatorLibrary.ensureModels(battleIds).then(() => {
      applySkins(battleIds);
      if (!loadingRenderer.destroyed) return loadingRenderer.preload(battleIds, () => {});
    });
    // Story battles stream chibis behind visible markers. Archived reviews
    // inspect native animations immediately after deployment.
    if (operatorReview) await modelsReady;
    else void modelsReady.catch((error) => console.error('chibi preload failed', error));
    renderer.controls.inert = false;
    const picker = document.createElement("div");
    picker.className = "facing-picker";
    picker.hidden = true;
    picker.innerHTML = `<svg aria-hidden="true" viewBox="-100 -100 200 200"><path class="facing-frame" d="M0 -92L92 0L0 92L-92 0Z"/>${[
      ["UP", "M0 -88L42 -42L0 -22L-42 -42Z"],
      ["RIGHT", "M88 0L42 42L22 0L42 -42Z"],
      ["DOWN", "M0 88L-42 42L0 22L42 42Z"],
      ["LEFT", "M-88 0L-42 -42L-22 0L-42 42Z"],
    ]
      .map(([dir, path]) => `<path data-cone="${dir}" d="${path}"/>`)
      .join("")}</svg>
    ${[
      ["UP", "↑"],
      ["RIGHT", "→"],
      ["DOWN", "↓"],
      ["LEFT", "←"],
    ]
      .map(
        ([dir, glyph]) =>
          `<button data-facing="${dir}" aria-label="Deploy facing ${dir.toLowerCase()}">${glyph}</button>`,
      )
      .join("")}
    <button class="facing-handle" aria-label="Drag from here to choose deployment direction"><span aria-hidden="true">◇</span></button>`;
    board.append(picker);
    for (const button of picker.querySelectorAll("[data-facing]")) {
      button.onfocus = () => {
        if (pending) {
          pending.dir = button.dataset.facing;
          drawHud();
        }
      };
      button.onclick = () => confirmFacing(button.dataset.facing);
    }
    const handle = picker.querySelector(".facing-handle");
    // The portrait drop only opens this picker. A NEW gesture from its centre
    // previews facing, and only its release can confirm deployment.
    handle.onpointerdown = (e) => {
      if (!pending || e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      aimPointer = { id: e.pointerId, x: e.clientX, y: e.clientY };
      pending.dir = null;
      handle.setPointerCapture(e.pointerId);
      drawHud();
    };
    handle.onpointermove = (e) => {
      if (!pending || aimPointer?.id !== e.pointerId) return;
      const dir = swipeFacing({ x: e.clientX, y: e.clientY }, aimPointer);
      if (pending.dir !== dir) {
        pending.dir = dir;
        drawHud();
      }
    };
    handle.onpointerup = (e) => {
      if (aimPointer?.id !== e.pointerId) return;
      e.preventDefault();
      e.stopPropagation();
      const dir = swipeFacing({ x: e.clientX, y: e.clientY }, aimPointer);
      aimPointer = null;
      if (handle.hasPointerCapture(e.pointerId))
        handle.releasePointerCapture(e.pointerId);
      if (dir) confirmFacing(dir);
      else {
        if (pending) pending.dir = null;
        drawHud();
      }
    };
    const cancelAim = () => {
      if (!aimPointer) return;
      aimPointer = null;
      if (pending) pending.dir = null;
      drawHud();
    };
    handle.onpointercancel = handle.onlostpointercapture = cancelAim;
    // Click placement remains available outside the picker; it never confirms facing.
    board.onpointerup = (e) => {
      if (pending || e.target.closest("button, .command, .battle-settings, .deployment-wrap, .damage-panel")) return;
      const tile = renderer.pickAt(e.clientX, e.clientY);
      if (tile) pick(tile.row, tile.col);
    };
    renderer.onLayout = layoutFacing;
    workspace.querySelector("#settings").onclick = e => {
      const menu = workspace.querySelector("#battle-settings");
      menu.hidden = !menu.hidden;
      e.currentTarget.setAttribute("aria-expanded", String(!menu.hidden));
    };
    workspace.querySelector("#facing-cancel").onclick = () => { cancelPlacement(); drawHud(); };
    workspace.querySelector("#deployment").addEventListener("scroll", updateShelfTrack);
    workspace.querySelector("#routes").onclick = (e) => {
      showRoutes = !showRoutes;
      e.currentTarget.setAttribute("aria-pressed", String(showRoutes));
      e.currentTarget.classList.toggle("active", showRoutes);
      drawHud();
    };
    workspace.querySelector("#pause").onclick = () => {
      if (landscapeRequired) return;
      paused = !paused;
      drawHud();
    };
    workspace.querySelector("#speed").onclick = () => {
      speed = speed === 1 ? 2 : 1;
      drawHud();
    };
    workspace.querySelector("#restart").onclick = restart;
    workspace.querySelector("#exit").onclick = exit;
    workspace.querySelector("#shelf-left").onclick = () =>
      workspace
        .querySelector("#deployment")
        .scrollBy({ left: -180, behavior: "smooth" });
    workspace.querySelector("#shelf-right").onclick = () =>
      workspace
        .querySelector("#deployment")
        .scrollBy({ left: 180, behavior: "smooth" });
    viewport = "fullscreen-workspace";
    battle.setViewport(landscapeRequired ? "preview" : viewport);
    paused = true;
    accumulator = 0;
    app.inert = true;
    app.hidden = true;
    // An optional browser fullscreen request may remain pending. The battle
    // workspace is ready now; do not keep preparation locked behind that API.
    if (!needsRotation() && window.matchMedia("(min-width: 761px)").matches && window.self === window.top)
      void requestBattleFullscreen(workspace, battle);
    battle.setViewport(landscapeRequired ? "preview" : viewport);
    syncOrientation();
    renderer.resize();
    last = performance.now();
    drawHud();
    if (!landscapeRequired) {
      animationFrame = requestAnimationFrame(tick);
      workspace.querySelector("#pause").focus();
    }
  } catch (error) {
    cancelAnimationFrame(animationFrame);
    if (workspace) {
      renderer?.destroy(); renderer = null;
      closeOrientationGate();
      landscapeRequired = false;
      workspace.remove(); workspace = null;
      app.hidden = false; app.inert = false;
      battle = null; metrics?.dispose(); metrics = null; damagePanel = null;
    }
    status.textContent = "Could not start: " + error.message;
    status.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    console.error(error);
  } finally {
    loading = false;
    lobby.inert = false;
    startButton.innerHTML = startLabel;
    if (!workspace) startButton.disabled = false;
  }
}
async function requestBattleFullscreen(openedWorkspace, openedBattle) {
  try { await openedWorkspace.requestFullscreen?.(); } catch {}
  // Leaving or restarting while permission is pending invalidates this result.
  if (workspace !== openedWorkspace || battle !== openedBattle) return;
  if (document.fullscreenElement === openedWorkspace) viewport = "native-fullscreen";
  openedBattle.setViewport(landscapeRequired ? "preview" : viewport);
  syncOrientation(); renderer.resize(); drawHud();
}
function restart() {
  workspace.querySelector("#deployment").innerHTML = "";
  damagePanel.close();
  metrics.dispose();
  battle = new StandardBattle(data, selection, { nativeCombat: true, seed: Date.now(), operatorRuntime, enemyRuntime, deviceRuntime });
  metrics = createBattleMetrics(battle);
  battle.setViewport(landscapeRequired ? "preview" : viewport);
  paused = true;
  accumulator = 0;
  cancelPlacement();
  inspectingDeployed = false;
  battleError = "";
  renderer.clear();
  workspace.querySelector(".result")?.remove();
  workspace.querySelector("#battle-settings").hidden = true;
  workspace.querySelector("#settings").setAttribute('aria-expanded', 'false');
  drawHud();
  workspace.querySelector("#pause").focus();
}
async function exit() {
  cancelAnimationFrame(animationFrame);
  paused = true;
  metrics?.dispose();
  battle?.setViewport("preview");
  viewport = "preview";
  if (document.fullscreenElement)
    await document.exitFullscreen().catch(() => {});
  cancelPlacement();
  renderer.destroy();
  renderer = null;
  closeOrientationGate();
  workspace.remove();
  app.inert = false;
  app.hidden = false;
  workspace = null;
  metrics = null;
  damagePanel = null;
  landscapeRequired = false;
  battle = null;
  selected = null;
  selectedToken = null;
  pending = null;
  inspectingDeployed = false;
  prep();
  document.querySelector("#start").focus();
}
// During play, run accepted inputs at the controller's operation phase.
function submitBattleInput(operation) {
  const current = battle;
  const run = () => {
    if (battle !== current || current.finished) return;
    try { operation(current); }
    catch (error) { battleError = error.message; }
    drawHud();
  };
  current.queuePlayerOperation(run);
  if (paused) current.drainPlayerOperations();
}
function pick(row, col) {
  if (!battle || battle.finished || landscapeRequired) return;
  if (copyFlow?.active) return;
  if (selectedToken) {
    const card = battle.stage.raw.tokens.find(t => t.unitId === selectedToken);
    if (card?.chooseFacing) {
      const error = battle.tokenPlacementError(selectedToken, row, col);
      if (error) battleError = error;
      else { pending = { kind: 'stage-supply', tokenId: selectedToken, row, col, dir: null }; battleError = ''; }
      drawHud(); return;
    }
    const token = selectedToken;
    submitBattleInput(current => {
      current.deployToken(token, row, col);
      if (selectedToken === token) { selected = null; selectedToken = null; pending = null; }
      battleError = '';
    });
    drawHud();
    return;
  }
  battleError = "";
  // Owned devices can deliberately use the enemy targeting side (Stainless).
  const selectable = battle.units.filter(u => u.side === 'ally' || u.mem.regularSummonCard || u.mem.stageDeviceId || u.mem.stageSupplyId);
  // A firewall boss is an enemy: it stands where it is now, not on the tile it came in on.
  // The last boss is a giant: any tile of its body selects it.
  const inBody = (u) => { const a = u.hitArea; return !!a && Math.abs(col - (u.x + a.dx)) < a.w / 2 && Math.abs(row - (u.y + a.dy)) < a.h / 2 + .5; };
  const standsOn = (u) => u.mem.firewall ? Math.round(u.y) === row && Math.round(u.x) === col || inBody(u) : u.tileR === row && u.tileC === col;
  const occupied = selectable.find(
    (u) => u.alive && (u.deployed || u.mem.firewall) && standsOn(u),
  );
  // A card that goes onto a deployed operator (SilverAsh the Reignfrost's Eye in S3) is placed, not an inspect.
  const onto = selectedEntry();
  if (occupied && onto?.kind === 'summon' && onto.config.targetsAlly && !onto.unit) {
    const error = placementError(selected, row, col);
    if (error) battleError = error;
    else try {
      deployRegularSummon(battle, selected, row, col);
      selected = null;
    } catch (e) { battleError = e.message; }
    pending = null;
    drawHud();
    return;
  }
  // A legal placement beats an inspect (an operator onto Nasti's platform).
  if (occupied && onto && !onto.unit && onto.kind !== 'summon' && !placementError(selected, row, col)) {
    pending = { row, col, dir: null };
    drawHud();
    return;
  }
  if (occupied) {
    selected = occupied.mem.stageSupplyId ?? occupied.mem.stageDeviceId ?? occupied.mem.stageManualDevice ?? (occupied.kind === 'token' || occupied.kind === 'device' && occupied.mem.regularSummonCard
      ? summonUnitId(occupied) : occupied.defId);
    pending = null;
    drawHud();
    return;
  }
  const entry = selectedEntry();
  if (entry && !entry.unit) {
    const error = placementError(selected, row, col);
    if (error) battleError = error;
    else if (entry.kind === 'summon' && !entry.config.chooseFacing) {
      try {
        deployRegularSummon(battle, selected, row, col);
        selected = null;
      }
      catch (e) { battleError = e.message; }
      pending = null;
    } else pending = { row, col, dir: null };
  } else {
    const unit = selectable.find(
      (u) => u.alive && standsOn(u),
    );
    selected = unit?.mem.stageSupplyId ?? unit?.mem.stageDeviceId ?? unit?.mem.stageManualDevice ?? (unit?.kind === 'token' || unit?.kind === 'device' && unit.mem.regularSummonCard
      ? summonUnitId(unit) : unit?.defId ?? null);
    pending = null;
  }
  drawHud();
}
function summonDetails(entry) {
  const unit = entry.unit, raw = entry.record.stats, stats = unit?.s;
  const slots = unit?.deploymentSlotCost ?? entry.config.deploymentSlotCost;
  const ammunition = ammunitionHud(unit);
  const lifetime = unit?.skill.spec?.formCountdown ? skillHud(unit.skill) : null;
  const hp = unit?.hp ?? raw.maxHp, maxHp = stats?.maxHp ?? raw.maxHp;
  const numbers = [['ATK', stats?.atk ?? raw.atk], ['DEF', stats?.def ?? raw.def],
    ['RES', stats?.res ?? raw.magicResistance], ['Block', stats?.blockCnt ?? raw.blockCnt]];
  const point = unit?.mem.closurPoint;
  const palamute = entry.ownerId === 'char_4215_buddy' && entry.deck?.point?.unit === unit ? entry.deck.point : null;
  const recovery = palamute?.mode === 'rest'
    ? `<p class="sp-readout">Palamute recovering · ${Math.max(0, Math.ceil(palamute.recoverAt - battle.time))}s</p>`
    : palamute?.mode === 'born' ? '<p class="sp-readout">Palamute deploying</p>'
    : point?.mode === 'recharge'
    ? `<p class="sp-readout">Command center recovering · ${Math.max(0, Math.ceil(point.readyAt - battle.time))}s</p>`
    : point?.mode === 'born' ? '<p class="sp-readout">Command center activating</p>'
    : unit?.mem.crabMode && unit.mem.crabMode !== 'active'
    ? `<p class="sp-readout">Reinforcement recovering · ${Math.max(0,Math.ceil(unit.mem.crabReadyAt-battle.time))}s</p>`
    : unit && [0, 'warming'].includes(unit.mem.mitmMode)
      ? `<p class="sp-readout">Cherry-3 recovering · ${Math.max(0,Math.ceil(unit.mem.mitmReadyAt-battle.time))}s</p>` : '';
  const copyDeck = flowingShapeDeck(entry), copyHud = copyDeck && unit ? skillHud(unit.skill) : null;
  const copyDetails = copyHud ? `<section class="operator-skill"><div class="skill-copy"><h3>Copy an operator</h3>
    <div class="skill-tags"><span class="auto">Auto recovery</span><span class="manual">Manual activation</span></div>
    <p class="sp-readout">${escape(copyHud.text)}</p><div class="meter ${copyHud.state}"><span style="width:${copyHud.fraction * 100}%"></span></div>
    <p class="skill-description">Choose an undeployed squad operator, then choose Flowing Shape’s facing. The donor stays in your squad and costs no DP.</p></div></section>` : '';
  return `<p class="operator-build">${escape(data.operators[entry.ownerId].name)} · E${entry.record.arkpedia.elite} · Lv ${entry.record.arkpedia.level}</p>
    <dl class="operator-stats">${numbers.map(([label, value]) => `<div><dt>${label}</dt><dd>${Math.round(value)}</dd></div>`).join('')}</dl>
    <div class="hp-readout"><span>HP</span><strong>${Math.min(Math.ceil(hp), Math.round(maxHp))} / ${Math.round(maxHp)}</strong></div>
    <div class="meter hp"><span style="width:${Math.min(1, Math.max(0, hp / maxHp)) * 100}%"></span></div>
    <p class="sp-readout">${entry.stock} remaining · ${raw.cost} DP · ${slots} deployment slot${slots === 1 ? '' : 's'}</p>
    ${ammunition ? `<p class="sp-readout">${escape(ammunition.text)} collected</p>` : ''}${recovery}${lifetime ? `<p class="sp-readout">${escape(lifetime.text)}</p><div class="meter active"><span style="width:${lifetime.fraction * 100}%"></span></div>` : ''}<p class="skill-description">${entry.ownerId === 'char_003_kalts' ? 'Can be healed only by Kal’tsit. ' : entry.config.healFree ? 'Cannot receive ordinary healing. ' : ''}${entry.config.tacticalPoint ? 'Its tactical point stays in place while the reinforcement recovers. ' : ''}Leaves the field when its summoner is removed.</p>
    ${copyDeck ? copyDetails : unit && skillSourceFor(unit) !== unit
      ? operatorSkillDetails(battle.bench[entry.ownerId].build, skillSourceFor(unit))
      : unit && !unit.skill.noSkill && entry.record.skill ? operatorSkillDetails(battle.bench[entry.ownerId].build, unit,
        data.tokens[entry.record.id].skills.find(s => s.id === entry.record.skill.skillId)
          ?.levels[battle.bench[entry.ownerId].build.skillRank - 1]) : ''}`;
}
function operatorDetails(build, unit) {
  const record = recordFor(build, data);
  const ammunition = ammunitionHud(unit);
  const stats = unit?.s;
  const hp = unit?.hp ?? record.stats.maxHp;
  const maxHp = stats?.maxHp ?? record.stats.maxHp;
  const numbers = [
    ["ATK", stats?.atk ?? record.stats.atk],
    ["DEF", stats?.def ?? record.stats.def],
    ["RES", stats?.res ?? record.stats.magicResistance],
    ["Block", stats?.blockCnt ?? record.stats.blockCnt],
  ];
  return `<p class="operator-build">E${build.elite} · Lv ${build.level}${selection.support?.id === build.id ? " · Support" : ""}</p>
    ${stageCardDeploymentBlocked(data.stage.rules, record) ? '<p class="notice">This operator’s class cannot deploy in this stage.</p>' : ''}
    <dl class="operator-stats">${numbers.map(([label, value]) => `<div><dt>${label}</dt><dd>${Math.round(value)}</dd></div>`).join("")}</dl>
    <div class="hp-readout"><span>HP</span><strong>${Math.min(Math.ceil(hp), Math.round(maxHp))} / ${Math.round(maxHp)}</strong></div>
    <div class="meter hp"><span style="width:${Math.min(1, Math.max(0, hp / maxHp)) * 100}%"></span></div>
    ${ammunition ? `<p class="sp-readout">${escape(ammunition.text)}</p>` : ''}${rangeDiagram(record.rangeGrid)}`;
}
function operatorSkillDetails(build, unit, tokenLevel = null) {
  const mana = battle?.operatorServices.marcilBenchMana(battle, build.id);
  const hud = unit ? skillHud(unit.skill) : mana ? { ...mana, state: 'charging' } : null;
  const level = tokenLevel ?? data.operators[build.id].skills.find((entry) => entry.id === build.skillId)?.levels[build.skillRank - 1];
  const recovery = build.id === 'char_4141_marcil' ? 'Mana' : {
    INCREASE_WITH_TIME: "Auto recovery",
    INCREASE_WHEN_ATTACK: "Offensive recovery",
    INCREASE_WHEN_TAKEN_DAMAGE: "Defensive recovery",
  }[level?.spData.spType] || "Passive";
  return `${level ? `<section class="operator-skill"><img class="skill-icon" src="${skillIcon(build)}" alt=""><div class="skill-copy"><h3>${escape(level.name)} <small>${rankLabel(build.skillRank)}</small></h3>
    <div class="skill-tags">${level.skillType !== "PASSIVE" ? `<span class="${level.spData.spType === "INCREASE_WITH_TIME" ? "auto" : "manual"}">${recovery}</span>` : ""}<span class="${level.skillType === "AUTO" ? "auto" : "manual"}">${level.skillType === "AUTO" ? "Auto activation" : level.skillType === "MANUAL" ? "Manual activation" : "Passive"}</span>${level.duration > 0 ? `<span>${level.duration}s</span>` : ""}</div>
    ${hud || level.skillType !== "PASSIVE" ? `<p class="sp-readout">${hud?.text.replace(/ · (?:Auto|Manual) activation/g, "") || `${level.spData.initSp} / ${level.spData.spCost} SP on deployment`}</p>` : ""}
    ${hud ? `<div class="meter ${hud.state}"><span style="width:${hud.fraction * 100}%"></span></div>` : ""}
    <p class="skill-description">${skillDescription(level)}</p></div></section>` : ""}`;
}
function rangeDiagram(cells) {
  const positions = [[0, 0], ...cells];
  const rows = positions.map(p => p[0]), cols = positions.map(p => p[1]);
  const minR = Math.min(...rows), maxR = Math.max(...rows), minC = Math.min(...cols), maxC = Math.max(...cols);
  const keys = new Set(cells.map(p => p.join(',')));
  let html = '';
  for (let r = maxR; r >= minR; r--) for (let c = minC; c <= maxC; c++)
    html += `<i class="${r === 0 && c === 0 ? 'origin' : keys.has(`${r},${c}`) ? 'in-range' : ''}"></i>`;
  return `<div class="range-preview"><span class="range-grid" style="grid-template-columns:repeat(${maxC-minC+1},8px)" aria-hidden="true">${html}</span><small>Attack range</small></div>`;
}
function operatorTabContent(entry, unit) {
  if (entry.kind !== 'operator') return summonDetails(entry);
  const record = recordFor(entry.build, data);
  if (operatorTab === 'skill') return operatorSkillDetails(entry.build, unit) || '<p>No active skill.</p>';
  if (operatorTab === 'trait') return `<h3>${escape(classNames[record.profession] ?? record.profession)}</h3><p class="skill-description">${skillDescription({ ...record.trait, description: record.trait?.overrideDescripton || record.trait?.description || data.operators[entry.id].description })}</p>`;
  return record.talents.filter(t => !t.isHideTalent).map(t => `<h3>${escape(t.name)}</h3><p class="skill-description">${skillDescription(t)}</p>`).join('') || '<p>No talent unlocked at this build.</p>';
}
function updateShelfTrack() {
  const shelf = workspace?.querySelector('#deployment');
  if (!shelf) return;
  const track = workspace.querySelector('.shelf-track');
  track.hidden = shelf.scrollWidth <= shelf.clientWidth;
  const thumb = track.querySelector('span');
  thumb.style.width = `${100 * shelf.clientWidth / shelf.scrollWidth}%`;
  thumb.style.left = `${100 * shelf.scrollLeft / shelf.scrollWidth}%`;
  workspace.querySelector('#shelf-left').disabled = shelf.scrollLeft <= 1;
  workspace.querySelector('#shelf-right').disabled = shelf.scrollLeft + shelf.clientWidth >= shelf.scrollWidth - 1;
}
function drawHud() {
  if (!workspace || !battle) return;
  damagePanel.update(metrics.read());
  if (copyFlow && !copyFlow.active) {
    const old = selected;
    cancelPlacement();
    if (selectedEntry(old)?.unit) selected = old;
  }
  const reading = battleHud(battle, paused);
  const objectiveClock = workspace.querySelector('#objective-clock');
  objectiveClock.hidden = reading.deadline == null;
  objectiveClock.textContent = reading.deadline == null ? '' : ` · ${reading.deadline} left`;
  objectiveClock.setAttribute('aria-label', reading.deadline == null ? '' : `Defeat all enemies: ${reading.deadline} remaining`);
  // The ink event's printing: how long until the stamps drop.
  const chosen = data.stage.contractsChosen, contractNote = chosen ? `${chosen.ids.length} contract${chosen.ids.length === 1 ? '' : 's'}, risk ${chosen.score}` : null;
  const stageNote = workspace.querySelector('#stage-note'), note = [contractNote, battle.stageInk?.status ?? null].filter(Boolean).join(' · ') || null;
  stageNote.hidden = note == null;
  stageNote.textContent = note == null ? '' : ` · ${note}`;
  for (const [id, value] of Object.entries({
    "enemy-count": reading.enemies,
    "life-count": reading.life,
    "dp-count": reading.dp,
    "dp-rate": reading.recoveryText,
    "battle-time": reading.time,
    "deployment-limit": `Unit Limit: ${reading.slots}`,
  })) workspace.querySelector("#" + id).textContent = value;
  workspace.querySelector("#enemy-reading").title = `Enemies resolved: ${reading.enemies} · ${battle.killed} defeated, ${battle.leakedCount} escaped`;
  // Ave Mujica Fever: shown only once a member has created the battle's gauge.
  const fever = battle._aveMujicaFever, feverReading = workspace.querySelector("#fever-reading");
  feverReading.hidden = !fever;
  if (fever) {
    feverReading.textContent = fever.active ? `FEVER · ${Math.ceil(fever.remaining)}s` : `Fever ${Math.floor(fever.value)}/${fever.need}`;
    feverReading.classList.toggle("active", fever.active); feverReading.classList.toggle("full", fever.full);
    feverReading.title = fever.active ? "Ave Mujica Fever: members keep casting their current skill" : fever.full
      ? "Fever full: an Ave Mujica member's manual skill starts Fever" : "Ave Mujica Fever gauge";
  }
  workspace.querySelector("#deployment-limit").setAttribute("aria-label", `${reading.slots} deployment slots available of ${battle.unitLimit}; ${reading.deployed} deployed`);
  const recovery = workspace.querySelector("#dp-recovery");
  recovery.setAttribute("aria-valuenow", Math.round(reading.recoveryFraction * 100));
  recovery.setAttribute("aria-valuetext", reading.recoveryText);
  recovery.querySelector("span").style.transform = `scaleX(${reading.recoveryFraction})`;
  const pause = workspace.querySelector('#pause');
  const pauseLabel = paused ? battle.time === 0 ? 'Start' : 'Resume' : 'Pause';
  pause.setAttribute('aria-label', pauseLabel);
  pause.title = pauseLabel;
  pause.querySelector('span').textContent = paused ? '▶' : 'Ⅱ';
  workspace.querySelector("#paused-label").hidden = !paused || battle.finished;
  const slowed = !paused && !battle.finished && isFocusActive();
  workspace.querySelector('#battle-board').classList.toggle('slow-motion', slowed);
  const speedButton = workspace.querySelector('#speed');
  speedButton.textContent = `${speed}×`;
  speedButton.classList.toggle('slowed', slowed);
  const speedLabel = slowed
    ? `Battle speed ${speed}× (tactical slow-motion ${FOCUS_SPEED}×)`
    : `Battle speed ${speed}×`;
  speedButton.title = speedLabel;
  speedButton.setAttribute('aria-label', speedLabel);
  const tokenStrip = workspace.querySelector("#token-strip");
  const tokenCards = battle.stage.raw?.tokens ?? [];
  tokenStrip.hidden = tokenCards.length === 0;
  if (tokenCards.length) {
    const signature = tokenCards.map(card => card.unitId).join(",");
    if (tokenStrip.dataset.signature !== signature) {
      tokenStrip.dataset.signature = signature;
      tokenStrip.replaceChildren(...tokenCards.map(card => {
        const button = document.createElement("button");
        button.type = "button"; button.dataset.token = card.unitId;
        button.innerHTML = `<span>${escape(card.name)}</span><b></b>`;
        button.onclick = () => {
          selectedToken = selectedToken === card.unitId ? null : card.unitId;
          selected = null; pending = null; battleError = "";
          drawHud();
        };
        return button;
      }));
    }
    for (const button of tokenStrip.querySelectorAll("button[data-token]")) {
      const card = tokenCards.find(item => item.unitId === button.dataset.token);
      const remaining = battle.mvpStageTokens.get(card.unitId) ?? 0;
      button.querySelector("b").textContent = `×${remaining} · ${card.cost} DP`;
      const cooldown = Math.max(0, (battle.stageTokenReadyAt.get(card.unitId) ?? 0) - battle.time);
      if (cooldown > 0) button.querySelector('b').textContent += ` · ${Math.ceil(cooldown)}s`;
      const active = card.maxActive && battle.allyUnits.filter(u => u.alive && u.mem.stageSupplyToken === card.unitId).length >= card.maxActive;
      if (active) button.querySelector('b').textContent += ' · Deployed';
      // A character card of the ink event is shown only while the Writing Knife's character is in the hand.
      button.hidden = card.behavior === 'ink-card' && remaining <= 0;
      button.disabled = remaining <= 0 || battle.finished || cooldown > 0 || active;
      button.setAttribute("aria-pressed", String(selectedToken === card.unitId));
    }
  }
  const shelf = workspace.querySelector("#deployment");
  const cardIds = [...Object.keys(battle.bench).filter(id => !battle.bench[id].noCard && !battle.bench[id].removedFromDeck), ...regularSummonCards(battle).map(card => card.key)];
  // Append new summon cards without rebuilding existing buttons or losing focus.
  for (const id of cardIds) {
    if ([...shelf.children].some(button => button.dataset.id === id)) continue;
    const entry = selectedEntry(id), button = document.createElement('button');
    button.dataset.id = id; button.setAttribute('aria-pressed', 'false');
    button.innerHTML = `${id === supportId ? '<span class="support-marker" aria-hidden="true">SUP</span>' : ''}<img class="bench-portrait" src="${entry.icon}" alt="" draggable="false">${classImage(entry.record, 'bench-class')}<span class="bench-name">${escape(entry.name)}</span><span class="cost"></span>`;
    shelf.append(button);
      button.onclick = () => {
        if (button.suppressClick) {
          button.suppressClick = false;
          return;
        }
        if (copyFlow?.active) {
          try { pending = copyFlow.choose(button.dataset.id); battleError = ''; }
          catch (e) { battleError = e.message; }
          drawHud(); return;
        }
        selected = selected === button.dataset.id ? null : button.dataset.id;
        selectedToken = null;
        pending = null;
        battleError = "";
        drawHud();
      };
      button.onpointerdown = (e) => {
        // A touch drag may prevent its compatibility click entirely. Clear
        // that old suppression when a new gesture begins, including live ops.
        button.suppressClick = false;
        if (copyFlow?.active) return;
        if (
          e.button !== 0 ||
          battle.finished ||
          battle.deploymentRestrictionError(button.dataset.id) ||
          selectedEntry(button.dataset.id)?.unit?.alive
        )
          return;
        e.preventDefault();
        const wasSelected = selected === button.dataset.id;
        selected = button.dataset.id;
        selectedToken = null;
        pending = null;
        battleError = "";
        dragging = {
          button,
          id: e.pointerId,
          x: e.clientX,
          y: e.clientY,
          moved: false,
          wasSelected,
          over: null,
        };
        button.setPointerCapture(e.pointerId);
        drawHud();
      };
      button.onpointermove = (e) => {
        if (dragging?.id !== e.pointerId) return;
        dragging.moved ||=
          Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) > 6;
        if (!dragging.moved) return;
        const tile = renderer.pickAt(e.clientX, e.clientY);
        dragging.over =
          tile && !placementError(selected, tile.row, tile.col)
            ? tile
            : null;
        showDragGhost(e.clientX, e.clientY);
        drawHud();
      };
      button.onpointerup = (e) => {
        if (dragging?.id !== e.pointerId) return;
        const moved = dragging.moved,
          wasSelected = dragging.wasSelected,
          tile = renderer.pickAt(e.clientX, e.clientY);
        dragging = null;
        workspace.querySelector(".drag-ghost")?.remove();
        button.suppressClick = true;
        if (!moved && wasSelected) {
          selected = null;
          battleError = "";
          drawHud();
        } else if (moved && tile) pick(tile.row, tile.col);
        else drawHud();
      };
      button.onlostpointercapture = (e) => {
        if (dragging?.id === e.pointerId) {
          cancelPlacement();
          drawHud();
        }
      };
      button.onpointercancel = () => {
        cancelPlacement();
        drawHud();
      };
  }
  // An owner may order the deck (SilverAsh the Reignfrost sorts it by cost). Move buttons only when the order
  // changes, so focus and an in-progress drag are kept.
  const order = battle.regularDeckOrder?.();
  if (order) {
    const current = [...shelf.children].map(button => button.dataset.id);
    const wanted = [...order.filter(id => current.includes(id)), ...current.filter(id => !order.includes(id))];
    if (wanted.some((id, i) => current[i] !== id))
      for (const id of wanted) shelf.append([...shelf.children].find(button => button.dataset.id === id));
  }
  for (const button of shelf.querySelectorAll("button")) {
    const id = button.dataset.id, b = selectedEntry(id);
    // Owner-scoped decks unregister on retirement; their old card has no state.
    if (!b || b.removedFromDeck) {
      if (selected === id) cancelPlacement();
      button.remove();
      continue;
    }
    button.hidden = b.hidden === true;
    if (button.hidden && selected === id) cancelPlacement();
    const alive = b.unit?.alive,
      cool = Number.isFinite(b.readyAt) ? Math.max(0, Math.ceil(b.readyAt - battle.time)) : 0;
    const restriction = battle.deploymentRestrictionError(id);
    const cost = restriction ? restriction : b.kind === 'summon'
      ? !b.owner.alive || !b.owner.deployed ? 'Summoner absent'
        : b.stock <= 0 ? b.config.tacticalPoint ? 'Tactical point set' : b.config.deckMarker ? `${b.record.stats.cost} DP · deck marker` : 'None remaining'
        : cool ? `${cool}s · ${b.stock} left` : `${b.record.stats.cost} DP · ${b.stock} left`
      : alive
      ? "Deployed"
      : cool
        ? cool + "s"
        : battle.cost(id) + " DP";
    button.classList.toggle("active", selected === id);
    button.setAttribute("aria-pressed", String(selected === id));
    button.setAttribute("aria-label", `${b.name}, ${cost}${id === supportId ? ', Support' : ''}`);
    button.title = `${b.name}${id === supportId ? ' · Support' : ''}${restriction ? ' · ' + restriction : ''}`;
    button.querySelector(".cost").textContent = restriction ? 'LOCK'
      : alive ? 'IN'
      : cool ? cool + 's'
      : b.kind === 'summon' && b.stock <= 0 ? b.config.tacticalPoint ? 'SET' : b.config.deckMarker ? b.record.stats.cost : '—'
      : b.kind === 'summon' ? b.record.stats.cost : battle.cost(id);
    const mana = battle?.operatorServices.marcilBenchMana(battle, id);
    let manaFrame = button.querySelector('.mana-charge');
    if (mana && !manaFrame) {
      manaFrame = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      manaFrame.setAttribute('class', 'mana-charge'); manaFrame.setAttribute('viewBox', '0 0 100 100');
      manaFrame.setAttribute('preserveAspectRatio', 'none'); manaFrame.setAttribute('aria-hidden', 'true');
      manaFrame.innerHTML = '<path d="M50 99H1V1H50" pathLength="100"/><path d="M50 99H99V1H50" pathLength="100"/>';
      button.append(manaFrame);
    }
    if (manaFrame) {
      manaFrame.style.display = mana ? '' : 'none';
      if (mana) for (const path of manaFrame.querySelectorAll('path')) path.style.strokeDashoffset = 100 * (1 - mana.fraction);
    }
    if (mana) {
      button.setAttribute('aria-label', `${button.getAttribute('aria-label')}, ${mana.text}`);
      button.title += ` · ${mana.text}`;
    }
    const rarity = b.kind === 'operator' ? data.operators[id].rarity : 1;
    button.dataset.rarity = rarity;
    button.classList.toggle('unavailable', !!alive || cool > 0 || (b.kind === 'summon' ? b.record.stats.cost : battle.cost(id)) > battle.dp || b.kind === 'summon' && (!b.owner.alive || b.stock <= 0));
    button.classList.toggle('deployed', !!alive);
    const copying = !!copyFlow?.active, eligible = copying && copyFlow.donorIds.includes(id);
    button.classList.toggle('copy-eligible', eligible);
    button.classList.toggle('copy-unavailable', copying && !eligible);
    if (copying) {
      button.setAttribute('aria-label', `${b.name}, ${eligible ? 'Copy this operator' : 'Unavailable for copying'}${id === supportId ? ', Support' : ''}`);
      button.querySelector('.cost').textContent = eligible ? 'COPY' : '—';
      button.classList.toggle('unavailable', !eligible);
    }
  }
  updateShelfTrack();
  let b = selectedEntry(), unit = b?.unit;
  if (inspectingDeployed && (!unit?.alive || b.state === 'spent')) {
    selected = null;
    inspectingDeployed = false;
    b = null;
    unit = null;
  } else {
    inspectingDeployed = Boolean(selected && unit?.alive);
  }
  let highlights = [];
  const command = workspace.querySelector('#command'), field = workspace.querySelector('#field-command');
  command.hidden = !b || battle.finished || (b.noCard || b.removedFromDeck) && !b.unit;
  command.classList.toggle('placing', !!dragging || !!pending);
  command.inert = !!dragging || !!pending;
  workspace.querySelector('#battle-board').classList.toggle('aiming', !!pending);
  // A firewall boss shows the tiles of its wall that still stand.
  if (unit?.mem.firewall) highlights = b.spec.range.map(([r, c]) => [b.row + r, b.col + c]).filter(([r, c]) => battle.noDeployTiles?.has(`${r},${c}`)).map(([r, c]) => r * 21 + c);
  // A Waste Heat Vent shows the line it blows down.
  else if (b?.spec?.kind === 'heat-vent') highlights = b.tiles.map(([r, c]) => r * 21 + c);
  // A cart launchpoint shows the line its carts take with nothing to turn them.
  else if (b?.spec?.kind === 'cart-launchpoint') highlights = b.spec.range.map(([r, c]) => (b.row + r) * 21 + b.col + c);
  else if (unit) highlights = [...unit.rangeKeys];
  else if (b) for (let r = 0; r < data.stage.geometry.rows; r++)
    for (let c = 0; c < data.stage.geometry.cols; c++)
      if (!placementError(selected, r, c)) highlights.push(r * 21 + c);
  field.hidden = !unit || battle.finished || !!pending;
  if (b?.kind === 'stage-device' || b?.kind === 'stage-supply') {
    field.hidden = true;
    if (command.dataset.selection !== selected) {
      command.innerHTML = `<button class="inspector-close" aria-label="Close device details">×</button>
        <div class="operator-heading"><h2>${escape(b.name)}</h2></div>
        <div class="command-copy"><p class="device-description"></p><p class="device-status sp-readout"></p>
        <button id="device-activate" class="primary">Activate</button></div>`;
      command.dataset.selection = selected; delete command.dataset.alive;
      command.querySelector('.inspector-close').onclick = () => { cancelPlacement(); drawHud(); };
      command.querySelector('#device-activate').onclick = () => {
        try {
          if (selectedEntry()?.kind === 'stage-supply') battle.retreatStageToken(selected);
          else if (selectedEntry()?.spec.kind === 'flow-generator') battle.stageFlowGenerators.retreat(selected);
          else if (selectedEntry()?.spec.kind === 'loader') battle.stageBombLoaders.activate(selected);
          else if (selectedEntry()?.spec.kind === 'core-amplifier') battle.stageRevenant.activate(selected);
          else if (selectedEntry()?.spec.kind === 'weakening-node') battle.stageWeakeningNodes.activate(selected);
          else if (selectedEntry()?.spec.kind === 'hidden-tunnel') battle.stageMainline16.activate(selected);
          else if (selectedEntry()?.spec.kind === 'firewall') battle.stageMainline17.activate(selected);
          else if (selectedEntry()?.spec.kind === 'cart-launchpoint') battle.stageCarts.activate(selected);
          else battle.manualStageDevices.activate(selected);
          selected = null;
          pending = null;
          battleError = '';
        } catch (e) { battleError = e.message; }
        drawHud();
      };
    }
    command.querySelector('.device-description').textContent = b.spec.description;
    const supply = b.kind === 'stage-supply';
    const status = supply ? b.state === 'spent' ? 'Used' : b.spec.destructible ? `${Math.ceil(b.unit.hp)} HP` : b.spec.kind === 'obstacle' ? `${Math.ceil(b.unit.hp)} HP · Blocks ${b.unit.s.blockCnt} enemies` : b.spec.kind === 'electric-coil' ? (battle.electricCoils.entries.get(b.id)?.linked ? 'Linked · firing every 2.3s' : 'Needs another coil in range') : b.spec.kind === 'jammer' ? 'Drone interference active' : b.spec.kind === 'battery' ? `Supplies SP · Facing ${b.unit.dir.toLowerCase()}` : b.spec.spCost ? `${Math.floor(b.unit.skill.sp)} / ${b.spec.spCost} SP · ${b.unit.skill.ready ? 'Armed' : 'Charging'}` : b.spec.behavior === 'cart-road' ? `Faces ${b.unit.mem.cartRoad.toLowerCase()}` : `Releases in ${Math.max(0, b.unit.mem.stageSupplyReleaseAt - battle.time).toFixed(1)}s` : b.spec.passive ? b.state === 'spent' ? 'Unavailable' : b.state === 'rebooting'
      ? `Rebooting · ${Math.max(0, Math.ceil(b.spec.duration - (battle.time - b.activeAt)))}s`
      : b.spec.statusLabel ? b.spec.statusLabel : b.spec.kind === 'gramophone' ? `${Math.floor(b.sp)} / ${b.spec.spCost} SP · ${b.control === 'neutral' ? 'Neutral' : b.control === 'ally' ? 'Allied control' : 'Enemy control'}${b.switching > 0 ? ' · Switching' : ''}`
      : b.spec.resonator ? b.activated ? 'Activated · deploy an ally here to emit Flux' : `${Math.floor(b.sp)} / ${b.spec.spCost} SP · ${b.state === 'charging' ? 'Charging' : 'Needs Realigned Flux'}`
      : b.spec.kind === 'magic-circuit' ? `Emitting ${b.spec.direction.toLowerCase()}`
      : b.spec.kind === 'flow-generator' ? `Flowing ${b.spec.direction.toLowerCase()}`
      : b.spec.kind === 'turret' ? `${Math.floor(b.sp)} / ${b.spec.spCost} SP · Fires ${b.spec.direction.toLowerCase()}`
      : b.spec.kind === 'electric-coil' ? (b.linked ? 'Linked · firing every 2.3s' : 'Needs another coil in range') : `${b.unit.side === 'ally' ? 'Allied' : 'Enemy'} control · Restores SP nearby`
      : b.spec.kind === 'core-amplifier' || b.spec.kind === 'weakening-node' || b.spec.kind === 'hidden-tunnel' || b.spec.kind === 'firewall' ? b.spec.statusLabel
      : b.state === 'spent' ? 'Used' : b.state === 'active'
      ? b.spec.permanent ? 'Active · permanent' : `Active · ${Math.max(0, Math.ceil((b.spec.duration || b.spec.finish) - (battle.time - b.activeAt)))}s`
      : `${Math.floor(b.sp)} / ${b.spec.spCost} SP`;
    command.querySelector('.device-status').textContent = status;
    const retreat = supply ? b.spec.retreatable !== false : b.spec.retreatable;
    const button = command.querySelector('#device-activate'), error = retreat ? b.unit.alive ? null : 'Used' : b.spec.passive ? 'Passive device' : b.spec.kind === 'loader' ? battle.stageBombLoaders.error(selected) : b.spec.kind === 'core-amplifier' ? battle.stageRevenant.error(selected) : b.spec.kind === 'weakening-node' ? battle.stageWeakeningNodes.error(selected) : b.spec.kind === 'hidden-tunnel' ? battle.stageMainline16.error(selected) : b.spec.kind === 'firewall' ? battle.stageMainline17.error(selected) : b.spec.kind === 'cart-launchpoint' ? battle.stageCarts.error(selected) : battle.manualStageDevices.error(selected);
    button.hidden = !retreat && !!b.spec.passive;
    button.disabled = !!error; button.title = error ?? 'Activate device';
    button.textContent = b.state === 'spent' ? 'Used' : retreat ? 'Retreat' : b.spec.dpCost ? `Activate · ${b.spec.dpCost} DP` : b.spec.actionLabel ?? 'Activate';
  } else if (b) {
    const skillUnit = skillSourceFor(unit);
    const hud = skillUnit ? skillHud(skillUnit.skill) : null;
    const canActivate = !!((hud?.canActivate || hud?.canCancel)
      && (skillUnit.canAct || skillUnit.skill?.spec.allowAbnormalCast || (hud?.canCancel && skillUnit.skill?.spec.cancelWhileOwnSleep?.()))
      && !skillUnit.skill.silenceBlocked);
    if (command.dataset.selection !== selected || command.dataset.alive !== String(!!unit)) {
      operatorTab = 'skill';
      command.innerHTML = `<div class="operator-portrait"><img src="${b.art}" alt="${escape(b.name)} ${b.kind === 'operator' ? 'base artwork' : 'original avatar'}" draggable="false"></div>
        <button class="inspector-close" aria-label="Close operator details">×</button>
        <div class="operator-heading">${classImage(b.record)}<h2>${escape(b.name)}</h2></div>
        ${!unit ? '<button type="button" class="operator-details" aria-expanded="false">Details</button>' : ''}
        <div class="command-stats"></div>
        <div class="operator-tabs" role="tablist" aria-label="Operator information">${['skill','trait','talent'].map(tab => `<button role="tab" id="operator-tab-${tab}" aria-controls="operator-tabpanel" data-tab="${tab}" aria-selected="${tab === operatorTab}" tabindex="${tab === operatorTab ? 0 : -1}">${tab[0].toUpperCase()+tab.slice(1)}</button>`).join('')}</div>
        <div class="command-copy" id="operator-tabpanel" role="tabpanel" aria-labelledby="operator-tab-skill" tabindex="0"></div>`;
      command.dataset.selection = selected;
      command.dataset.alive = String(!!unit);
      command.classList.remove('expanded');
      const details = command.querySelector('.operator-details');
      if (details) details.onclick = () => {
        const expanded = command.classList.toggle('expanded');
        details.setAttribute('aria-expanded', String(expanded));
        details.textContent = expanded ? 'Hide details' : 'Details';
      };
      command.querySelector('.inspector-close').onclick = () => { cancelPlacement(); drawHud(); };
      command.querySelector('.operator-tabs').hidden = b.kind !== 'operator';
      const selectTab = tab => {
        operatorTab = tab.dataset.tab;
        for (const button of command.querySelectorAll('[role="tab"]')) {
          button.setAttribute('aria-selected', String(button === tab)); button.tabIndex = button === tab ? 0 : -1;
        }
        command.querySelector('.command-copy').setAttribute('aria-labelledby', tab.id);
        command.querySelector('.command-copy').scrollTop = 0;
        drawHud();
      };
      for (const tab of command.querySelectorAll('[role="tab"]')) {
        tab.onclick = () => selectTab(tab);
        tab.onkeydown = e => {
          const tabs = [...command.querySelectorAll('[role="tab"]')];
          const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (!step && e.key !== 'Home' && e.key !== 'End') return;
          e.preventDefault(); e.stopPropagation();
          const next = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs.at(-1) : tabs[(tabs.indexOf(tab)+step+tabs.length)%tabs.length];
          selectTab(next); next.focus();
        };
      }
      field.innerHTML = unit ? `<svg class="field-frame" aria-hidden="true" viewBox="-100 -100 200 200"><path d="M0 -95L95 0L0 95L-95 0Z"/></svg><button id="retreat" aria-label="Retreat ${escape(b.name)}" title="${unit.s.flags.noRetreat ? 'Cannot retreat' : 'Retreat'}"${unit.s.flags.noRetreat ? ' disabled' : ''}><svg aria-hidden="true" viewBox="0 0 32 32"><circle cx="19" cy="5" r="3"/><path d="M7 12l6-3 5 3 5 3h6M18 12l-5 7 7 3 3 7M13 19l-5 9M4 5h7M4 5l3-3M4 5l3 3"/></svg></button>${!skillUnit.skill.noSkill && skillUnit.skill.kind !== "passive" ? `<button id="skill" aria-label="Activate skill"><img src="${skillIcon(b.kind === 'operator' ? b.build : battle.bench[b.ownerId].build)}" alt=""><span class="field-sp"></span></button>` : ''}${unit.mem?.regularSecondaryAction ? `<button id="secondary" aria-label="${escape(unit.mem.regularSecondaryAction.label)}"><span class="secondary-label">${escape(unit.mem.regularSecondaryAction.label)}</span><span class="field-sp"></span></button>` : ''}` : '';
      field.querySelector('#retreat')?.addEventListener('click', () => {
        const id = selected, life = unit.deploySeq;
        submitBattleInput(current => {
          if (!unit.alive || unit.deploySeq !== life) return;
          if (b.kind === 'token') retreatRegularSummon(current, id);
          else current.retreatOperator(id);
          if (selected === id) { copyFlow?.cancel(); copyFlow = null; selected = pending = null; }
          battleError = '';
        });
      });
      field.querySelector('#secondary')?.addEventListener('click', () => {
        const id = selected, life = unit.deploySeq;
        submitBattleInput(current => {
          if (unit.alive && unit.deploySeq === life && current.secondaryActionOperator(id) && selected === id) {
            selected = pending = null; battleError = '';
          }
        });
      });
      field.querySelector('#skill')?.addEventListener('click', () => {
        if (flowingShapeDeck(b) && skillUnit === unit) {
          if (copyFlow?.active) cancelPlacement();
          else { copyFlow = FlowingShapeCopyInteraction.open(b); pending = null; }
          drawHud(); return;
        }
        const id = selected, life = skillUnit.deploySeq;
        const target = skillUnit === unit && b.kind === 'token' ? summonUnitId(unit) : skillUnit.defId;
        submitBattleInput(current => {
          if (skillUnit.alive && skillUnit.deploySeq === life && current.activateOperator(target) && selected === id) {
            if (!operatorReview) selected = null;
            pending = null;
            battleError = '';
          }
        });
      });
    }
    command.querySelector('.command-stats').innerHTML = b.kind === 'operator' ? operatorDetails(b.build, unit) : '';
    const copy = operatorTabContent(b, skillUnit);
    const panel = command.querySelector('.command-copy');
    if (panel.innerHTML !== copy) {
      const scroll = panel.scrollTop;
      panel.innerHTML = copy;
      panel.scrollTop = scroll;
    }
    const secondaryButton = field.querySelector('#secondary'), secondary = unit?.mem?.regularSecondaryAction;
    if (secondaryButton && secondary) {
      const ready = unit.canAct && !unit.skill.silenceBlocked && secondary.available();
      secondaryButton.disabled = !ready; secondaryButton.classList.toggle('ready', ready);
      const label = `${secondary.label} · ${secondary.cost()} DP`;
      secondaryButton.setAttribute('aria-label', label); secondaryButton.title = label;
      secondaryButton.querySelector('.field-sp').textContent = `${secondary.cost()} DP`;
    }
    const skillButton = field.querySelector('#skill');
    if (skillButton) {
      const copySkill = !!flowingShapeDeck(b) && skillUnit === unit;
      skillButton.disabled = !canActivate && !(copySkill && copyFlow?.active);
      skillButton.classList.toggle('ready', !!hud?.canActivate);
      const label = copySkill && copyFlow?.active ? 'Cancel copy selection' : copySkill && hud?.canActivate
        ? 'Copy an undeployed squad operator' : hud?.canCancel ? hud.cancelText ?? 'Stop skill' : hud?.canActivate ? 'Skill ready · Activate' : hud?.text ?? 'Skill unavailable';
      skillButton.setAttribute('aria-label', label); skillButton.title = label;
      if (copySkill) {
        skillButton.querySelector('img')?.remove();
        if (!skillButton.querySelector('.copy-symbol')) {
          const symbol = document.createElement('span'); symbol.className = 'copy-symbol';
          symbol.textContent = 'COPY'; symbol.setAttribute('aria-hidden', 'true'); skillButton.prepend(symbol);
        }
      }
      skillButton.querySelector('.field-sp').textContent = hud?.statusText ?? (hud?.canActivate ? 'READY' : hud?.text.match(/^\d+ \/ \d+ SP/)?.[0] ?? (hud?.state === 'overloaded' ? 'OVERLOAD' : hud?.state === 'active' ? 'ACTIVE' : 'PASSIVE'));
    }
  }
  const hover = dragging?.over ? { ...dragging.over, dir: "RIGHT" } : null;
  const preview = pending || hover;
  const range = pending?.kind === 'stage-supply' ? absoluteRangeKeys(battle.stage.raw.tokens.find(t => t.unitId === pending.tokenId).range,
    pending.row, pending.col, pending.dir ?? 'RIGHT') : pending?.kind === 'copy' ? absoluteRangeKeys(copyFlow?.rangeGrid ?? [], pending.row, pending.col, pending.dir ?? 'RIGHT') : unit
    ? highlights
    : preview?.dir
      ? absoluteRangeKeys(
          b.record.rangeGrid,
          preview.row,
          preview.col,
          preview.dir,
        )
      : [];
  renderer.highlight({
    available: b && !unit && !pending ? highlights : [],
    range,
    chosen: preview,
    operator: preview && pending?.kind !== 'copy' && pending?.kind !== 'stage-supply' ? b.record.id ?? selected : null,
    routes: showRoutes,
  });
  layoutFacing();
  workspace.querySelector("#battle-message").textContent =
    battleError ||
    (copyFlow?.active && !pending ? 'Choose an undeployed operator to copy.'
      : pending ? 'Choose a facing arrow to confirm.'
      : selected && !unit ? 'Choose a highlighted tile.'
      : paused && battle.time === 0 ? 'Choose an operator or press Play to start.'
      : '');
  if (battle.finished && !workspace.querySelector(".result")) {
    paused = true;
    const result = document.createElement("div");
    result.className = "result";
    result.innerHTML = `<div class="panel"><p class="eyebrow">Operation ${battle.reason === "cleared" ? "complete" : "ended"}</p><h2>${battle.reason === "cleared" ? "Stage cleared" : battle.reason === "defeated" ? "Defence breached" : battle.reason === "deadline" ? "Time expired" : "Simulation stopped"}</h2><p class="help">${battle.killed} enemies defeated · ${battle.leakedCount} escaped${battle.reason === "deadline" ? ` · ${Math.max(0, battle.total - battle.killed - battle.leakedCount)} remaining` : ""}</p><button class="primary" id="again">Try again</button><button id="back">Back to squad</button></div>`;
    workspace.querySelector("#battle-board").append(result);
    for (const text of stageOutcomeSummaries(battle.result().stageOutcomes)) {
      const summary = document.createElement('p');
      summary.className = 'help stage-outcomes';
      summary.textContent = text;
      result.querySelector('.panel').append(summary);
    }
    const next = battle.reason === 'cleared' && missions.next(activeStage);
    if (next) {
      const link = document.createElement('a');
      link.className = 'next-mission'; link.href = stageHref(next);
      link.textContent = 'Next stage · ' + next.code + ' →';
      link.onclick = event => {
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        // Supplied squads apply only for that battle. A player arriving with
        // a custom squad can use it again after a fixed-squad mission.
        queueStorySquad(next.id, hasFixedSquad ? incomingSquad : selection);
      };
      result.querySelector('#again').before(link);
      result.querySelector('#again').classList.remove('primary');
    }
    result.querySelector("#again").onclick = restart;
    result.querySelector("#back").onclick = exit;
    const damage = document.createElement('button');
    damage.textContent = 'View damage';
    damage.setAttribute('aria-expanded', 'false');
    damage.setAttribute('aria-controls', 'damage-panel');
    damage.onclick = () => { damagePanel.toggle(damage); damagePanel.update(metrics.read()); };
    result.querySelector('.panel').append(damage);
    result.querySelector('.next-mission, #again').focus();
  }
}
function cancelPlacement() {
  copyFlow?.cancel();
  copyFlow = null;
  const gesture = dragging;
  dragging = null;
  if (gesture?.button) {
    gesture.button.suppressClick = true;
    if (gesture.button.hasPointerCapture(gesture.id))
      gesture.button.releasePointerCapture(gesture.id);
  }
  battleError = "";
  const aim = aimPointer;
  aimPointer = null;
  const handle = workspace?.querySelector(".facing-handle");
  if (aim && handle?.hasPointerCapture(aim.id))
    handle.releasePointerCapture(aim.id);
  selected = null;
  selectedToken = null;
  pending = null;
  inspectingDeployed = false;
  workspace?.querySelector(".drag-ghost")?.remove();
}
function showDragGhost(x, y) {
  let ghost = workspace.querySelector(".drag-ghost");
  if (!ghost) {
    ghost = document.createElement("div");
    ghost.className = "drag-ghost";
    const entry = selectedEntry();
    ghost.innerHTML = `<img src="${entry.icon}" alt=""><span>${escape(entry.name)}</span>`;
    workspace.append(ghost);
  }
  ghost.classList.toggle("valid", !!dragging.over);
  ghost.style.left = `${x}px`;
  ghost.style.top = `${y}px`;
}
function confirmFacing(dir) {
  if (!pending || landscapeRequired) return;
  const placement = pending, id = selected, flow = copyFlow, summon = selectedEntry()?.kind === 'summon';
  submitBattleInput(current => {
    if (placement.kind === 'copy') {
      if (!flow?.confirm(dir)) throw Error('Copy selection was interrupted.');
      if (copyFlow === flow) copyFlow = null;
    } else if (placement.kind === 'stage-supply') {
      current.deployToken(placement.tokenId, placement.row, placement.col, dir);
    } else if (summon) {
      deployRegularSummon(current, id, placement.row, placement.col, dir);
    } else {
      current.deployOperator(id, placement.row, placement.col, dir);
    }
    if (pending === placement) { selected = null; selectedToken = null; pending = null; }
    battleError = '';
  });
}
function layoutFacing() {
  if (!workspace || !battle) return;
  updateShelfTrack();
  const picker = workspace.querySelector('.facing-picker');
  picker.hidden = !pending || battle.finished;
  picker.querySelector('.facing-handle').setAttribute('aria-label', pending?.kind === 'copy'
    ? 'Drag from here to choose the copy’s direction' : 'Drag from here to choose deployment direction');
  for (const button of picker.querySelectorAll('[data-facing]')) button.setAttribute('aria-label',
    `${pending?.kind === 'copy' ? 'Copy' : 'Deploy'} facing ${button.dataset.facing.toLowerCase()}`);
  const cancel = workspace.querySelector('#facing-cancel'), hint = workspace.querySelector('#aim-hint');
  cancel.hidden = !pending || battle.finished;
  hint.hidden = !aimPointer;
  const entry = selectedEntry(), unit = entry?.unit, board = renderer.host;
  const locate = (row, col) => renderer.projection.project(col, row, renderer.heightAt(row, col));
  const field = workspace.querySelector('#field-command');
  if (unit && !field.hidden) {
    const p = locate(unit.tileR, unit.tileC), size = Math.min(150, Math.max(85, p.s * 1.35));
    field.style.left = `${p.x}px`; field.style.top = `${p.y}px`;
    field.style.width = field.style.height = `${size*2}px`;
    // Anchor actions to the unit, but keep their hit targets above the shelf and inside the board.
    for (const [id, dx, dy] of [['retreat', -size*.55, -size*.55], ['skill', size*.5, size*.5], ['secondary', size*.55, -size*.55]]) {
      const button = field.querySelector('#'+id);
      if (!button) continue;
      const shelfTop = workspace.querySelector('.deployment-wrap').offsetTop;
      button.style.left = `${Math.max(30, Math.min(board.clientWidth-40, p.x+dx))-p.x+size}px`;
      button.style.top = `${Math.max(75, Math.min(shelfTop-42, p.y+dy))-p.y+size}px`;
    }
  }
  if (!pending) return;
  const p = locate(pending.row, pending.col);
  const radius = Math.max(85, Math.min(210, board.clientHeight*.32, p.s*2.15));
  picker.style.left = `${p.x}px`; picker.style.top = `${p.y}px`;
  picker.style.width = picker.style.height = `${radius*2}px`;
  const shelfTop = workspace.querySelector('.deployment-wrap').offsetTop;
  for (const [dir, dx, dy] of [['UP', 0, -.68], ['RIGHT', .68, 0], ['DOWN', 0, .68], ['LEFT', -.68, 0]]) {
    const button = picker.querySelector(`[data-facing="${dir}"]`);
    button.style.left = `${Math.max(24,Math.min(board.clientWidth-24,p.x+radius*dx))-p.x+radius}px`;
    button.style.top = `${Math.max(76,Math.min(shelfTop-26,p.y+radius*dy))-p.y+radius}px`;
  }
  cancel.style.left = `${Math.max(8, Math.min(board.clientWidth-72,p.x-radius*.8-60))}px`;
  cancel.style.top = `${Math.max(80, Math.min(workspace.querySelector('.deployment-wrap').offsetTop-64,p.y-radius*.65-30))}px`;
  hint.style.left = `${Math.max(8,Math.min(board.clientWidth-230,p.x-radius))}px`;
  hint.style.top = `${Math.max(80,p.y-radius*.72)}px`;
  for (const el of picker.querySelectorAll('[data-facing], [data-cone]')) {
    const active = (el.dataset.facing || el.dataset.cone) === pending.dir;
    el.classList.toggle('active', active);
    if (el.tagName === 'BUTTON') el.setAttribute('aria-pressed', String(active));
  }
}
function closeOrientationGate() {
  orientationGate.hidden = true;
  if (orientationGate.parentNode !== document.body) document.body.append(orientationGate);
}
orientationGate.querySelector("#portrait-exit").onclick = () => {
  if (workspace) { void exit(); return; }
  closeOrientationGate();
  app.inert = false;
  document.querySelector("#start").focus();
};
function syncOrientation() {
  const required = needsRotation();
  if (!workspace) {
    // A portrait briefing defers the renderer and combat downloads until rotation.
    if (!orientationGate.hidden && !required) {
      closeOrientationGate();
      app.inert = false;
      void start();
    }
    return;
  }
  if (required === landscapeRequired) return;
  landscapeRequired = required;
  // Rotation cancels any unconfirmed action. Returning to landscape resumes at
  // the same tick, with the player in control of when to restart the clock.
  paused = true;
  accumulator = 0;
  cancelPlacement();
  workspace.querySelector(".battle-content").inert = required;
  orientationGate.hidden = !required;
  renderer.controls.inert = required;
  battle.setViewport(required ? "preview" : viewport);
  if (required) {
    cancelAnimationFrame(animationFrame);
    orientationGate.querySelector("h2").focus();
    return;
  }
  last = performance.now();
  renderer.resize();
  drawHud();
  animationFrame = requestAnimationFrame(tick);
  (workspace.querySelector(".result .next-mission, .result #again") ?? workspace.querySelector("#pause")).focus();
}
window.addEventListener("resize", syncOrientation);
document.addEventListener("fullscreenchange", () => {
  if (
    workspace &&
    viewport === "native-fullscreen" &&
    document.fullscreenElement !== workspace
  ) {
    viewport = "fullscreen-workspace";
    battle.setViewport(landscapeRequired ? "preview" : viewport);
    paused = true;
    cancelPlacement();
    drawHud();
    renderer.resize();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && battle) {
    paused = true;
    accumulator = 0;
    cancelPlacement();
    drawHud();
  }
});
document.addEventListener("keydown", (e) => {
  if (!workspace && orientationGate.hidden && e.key === "/" && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || "")) {
    const search = document.querySelector("#stage-search");
    if (search) { e.preventDefault(); search.focus(); }
  }

  if (
    !workspace ||
    landscapeRequired ||
    ["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)
  )
    return;
  if (e.code === "Space") {
    e.preventDefault();
    paused = !paused;
    drawHud();
  }
  if (
    pending &&
    ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Enter"].includes(e.key)
  ) {
    e.preventDefault();
    if (e.key === "Enter") {
      if (pending.dir) confirmFacing(pending.dir);
    } else {
      pending.dir = {
        ArrowUp: "UP",
        ArrowDown: "DOWN",
        ArrowLeft: "LEFT",
        ArrowRight: "RIGHT",
      }[e.key];
      drawHud();
    }
    return;
  }
  if (e.key === "Escape") {
    cancelPlacement();
    drawHud();
  }
});
function isFocusActive() {
  return isBattleFocused({
    battle,
    selectedEntry: selectedEntry(),
    selectedToken,
    pending,
    dragging,
    copyActive: Boolean(copyFlow?.active),
    landscapeRequired,
  });
}
function tick(now) {
  if (!workspace || !renderer || landscapeRequired) return;
  const real = Math.min(0.1, (now - last) / 1000);
  last = now;
  let dt = 0,
    events = [];
  if (battle && !paused && !landscapeRequired && !battle.finished) {
    const rate = effectiveBattleSpeed({ baseSpeed: speed, paused: false, focused: isFocusActive() });
    accumulator += real * rate;
    while (accumulator >= battle.dt && !battle.finished) {
      battle.step();
      accumulator -= battle.dt;
      dt += battle.dt;
    }
    if (dt > 0 && inspectingDeployed && selected) {
      const b = selectedEntry();
      if (!b?.unit?.alive || b.state === 'spent') {
        selected = null;
        inspectingDeployed = false;
        drawHud();
      }
    }
    events = battle.drainEvents();
  }
  renderer?.render(battle, dt, events, real);
  if (now - lastHud > 180) {
    drawHud();
    lastHud = now;
  }
  animationFrame = requestAnimationFrame(tick);
}
try {
  prep();
} catch (e) {
  app.innerHTML = `<div class="frame"><h1>Cannot open the stage viewer</h1><p class="notice">${escape(e.message)}</p></div>`;
  console.error(e);
}
