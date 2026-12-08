// SPDX-License-Identifier: GPL-3.0-or-later
// Markup and wording of the squad board and the operator picker on the
// briefing screen. app.js owns the state and the events.
import { escapeHtml as escape } from './mission-picker.js';

/** Every reader-facing string of the squad screen, kept together. */
export const TEXT = {
  squad: 'Your squad',
  stageSquad: 'Stage squad',
  fixedEmpty: 'This stage provides its forces on the field.',
  edit: 'Edit squad',
  done: 'Done',
  clear: 'Clear',
  count: (members, slots) => `${members} / ${slots}`,
  withSupport: '+ support',
  emptySlot: 'Add an operator',
  lockedSlot: 'Not available on this stage',
  supportLabel: 'Support',
  supportEmpty: 'Add support',
  supportHint: 'Fully trained',
  supportLocked: 'No room for a support unit',
  editOperator: name => `Edit ${name}`,
  removeOperator: name => `Remove ${name}`,
  removeSupport: name => `Remove support ${name}`,
  search: 'Find an operator',
  searchPlaceholder: 'Search by name or class',
  classFilter: 'Filter by class',
  rarityFilter: 'Filter by rarity',
  inSquadOnly: 'In squad',
  noMatches: 'No operators match these filters.',
  resetFilters: 'Show all operators',
  inSquad: 'In squad',
  isSupport: 'Support',
  notSelected: 'Not selected',
  quickAdd: name => `Add ${name} to the squad`,
  quickRemove: name => `Remove ${name} from the squad`,
  quickSupport: name => `Use ${name} as support`,
  pickingSupport: 'Choose your support unit. It joins fully trained and does not use a squad slot.',
  cancel: 'Cancel',
  add: 'Add to squad',
  remove: 'Remove from squad',
  moveToSquad: 'Move to squad',
  asSupport: 'Use as support',
  removeSupportButton: 'Remove support',
  supportBuild: 'The support unit always fights at its highest promotion, level, skill rank, potential and trust.',
  supportSelect: 'Support · optional',
  noSupport: 'No support',
  supportSkill: 'Support skill',
  skill: 'Skill',
  skillLocked: (label, elite, level) => `${label} unlocks at Elite ${elite}${level > 1 ? ' level ' + level : ''}`,
  full: slots => `The squad is full (${slots} operators). Remove one to add another.`,
  stageFull: limit => `This stage allows at most ${limit} operators, including support.`,
  noSupportSlot: limit => `This stage allows ${limit} operators in total. Remove one to make room for a support unit.`,
  sameOperator: (name, other) => `${name} is another form of ${other}. Only one of them can join.`,
  limitNote: limit => `This stage allows ${limit} operators, including support.`,
  chooseOne: 'Choose an operator to enter battle.',
  outfit: 'Outfit',
  defaultOutfit: 'Default',
  details: 'Details',
};

export const CLASS_ORDER = ['PIONEER', 'WARRIOR', 'TANK', 'SNIPER', 'CASTER', 'MEDIC', 'SUPPORT', 'SPECIAL'];
export const RARITY_FILTERS = [[6, '6★'], [5, '5★'], [4, '4★'], [3, '1–3★']];

const rarityClass = rarity => 'rarity-' + Math.max(1, Math.min(6, Number(rarity) || 1));
const stars = rarity => '★'.repeat(Math.max(1, Math.min(6, Number(rarity) || 1)));

function memberSlot(card, { support = false, fixed = false } = {}) {
  const name = escape(card.name);
  return `<div class="squad-slot squad-chip filled ${rarityClass(card.rarity)}${support ? ' support-slot' : ''}${card.editing ? ' editing' : ''}" data-member="${escape(card.id)}">
    ${support ? `<span class="slot-tag">${TEXT.supportLabel}</span>` : ''}
    <${fixed ? 'div' : `button type="button" aria-label="${escape(TEXT.editOperator(card.name))}"`} class="slot-main" data-edit="${escape(card.id)}">
      <span class="slot-art"><img src="${escape(card.icon)}" alt="" decoding="async">${card.classIcon ? `<img class="slot-class" src="${escape(card.classIcon)}" alt="">` : ''}${card.skillIcon ? `<img class="slot-skill" src="${escape(card.skillIcon)}" alt="" decoding="async" onerror="this.hidden=true">` : ''}</span>
      <span class="slot-name">${name}</span><span class="slot-build">${card.build.split(' · ').map(part => `<span>${escape(part)}</span>`).join(' ')}</span>
    </${fixed ? 'div' : 'button'}>
    ${fixed ? '' : `<button type="button" class="slot-remove" data-remove="${escape(card.id)}" aria-label="${escape((support ? TEXT.removeSupport : TEXT.removeOperator)(card.name))}"><span aria-hidden="true">×</span></button>`}
  </div>`;
}

/** `slots` comes from squadSlots(); `card(id)` describes one operator. */
export function boardHtml(slots, card, { fixed = false } = {}) {
  if (fixed && !slots.operators.length) return `<p class="squad-empty">${TEXT.fixedEmpty}</p>`;
  const operators = slots.operators.map(slot => slot.id ? memberSlot(card(slot.id), { fixed })
    : slot.locked ? `<div class="squad-slot locked" title="${TEXT.lockedSlot}"><span class="sr-only">${TEXT.lockedSlot}</span></div>`
    : `<button type="button" class="squad-slot empty" data-add-slot aria-label="${TEXT.emptySlot}"><span aria-hidden="true">+</span></button>`).join('');
  const support = !slots.support ? ''
    : slots.support.id ? memberSlot(card(slots.support.id), { support: true })
    : slots.support.locked ? `<div class="squad-slot support-slot locked" title="${TEXT.supportLocked}"><span class="slot-tag">${TEXT.supportLabel}</span><span class="slot-note">${TEXT.supportLocked}</span></div>`
    : `<button type="button" class="squad-slot support-slot empty" data-add-support><span class="slot-tag">${TEXT.supportLabel}</span><span aria-hidden="true">+</span><span class="slot-note">${TEXT.supportEmpty}</span></button>`;
  return `<div class="squad-operators${fixed ? ' fixed' : ''}">${operators}</div>${support ? `<div class="squad-support">${support}</div>` : ''}`;
}

export function editorHtml({ classIcons, classNames, query }) {
  return `<div class="roster-panel">
    <div class="roster-tools">
      <label class="roster-search"><span class="sr-only">${TEXT.search}</span><input id="roster-search" type="search" placeholder="${TEXT.searchPlaceholder}" value="${escape(query)}" autocomplete="off" aria-controls="roster"></label>
      <div class="filter-row" role="group" aria-label="${TEXT.classFilter}">${CLASS_ORDER.map(profession =>
        `<button type="button" class="filter-chip class-chip" data-profession="${profession}" aria-pressed="false" title="${escape(classNames[profession])}"><img src="${escape(classIcons[profession])}" alt="${escape(classNames[profession])}"></button>`).join('')}</div>
      <div class="filter-row" role="group" aria-label="${TEXT.rarityFilter}">${RARITY_FILTERS.map(([rarity, label]) =>
        `<button type="button" class="filter-chip ${rarityClass(rarity)}" data-rarity="${rarity}" aria-pressed="false">${label}</button>`).join('')}<button type="button" class="filter-chip" data-in-squad aria-pressed="false">${TEXT.inSquadOnly}</button></div>
    </div>
    <p class="pick-banner" id="pick-banner" role="status" hidden><span>${TEXT.pickingSupport}</span><button type="button" id="pick-cancel">${TEXT.cancel}</button></p>
    <div class="roster" id="roster" aria-label="Available operators"></div>
  </div>
  <div class="detail-panel">
    <div id="build" class="build-card"></div>
    <div class="support-card"><label class="support">${TEXT.supportSelect}<select id="support"><option value="">${TEXT.noSupport}</option></select></label><div id="support-build"></div><p class="help">${TEXT.supportBuild}</p></div>
  </div>`;
}

/** Built once per briefing; rosterState() then keeps each cell current. */
export function rosterHtml(operators, icon) {
  return operators.map(op => `<div class="roster-cell ${rarityClass(op.rarity)}" data-cell="${escape(op.id)}">
    <button type="button" class="roster-item" data-id="${escape(op.id)}"><img src="${escape(icon(op))}" alt="" loading="lazy" decoding="async" fetchpriority="low"><span>${escape(op.name)}<br><small></small></span></button>
    <button type="button" class="roster-quick" data-quick="${escape(op.id)}"><span aria-hidden="true"></span></button>
  </div>`).join('') + `<p class="roster-empty" hidden>${TEXT.noMatches} <button type="button" id="reset-filters">${TEXT.resetFilters}</button></p>`;
}

export function rosterState(cell, { name, chosen, support, editing, picking }) {
  const item = cell.querySelector('.roster-item'), quick = cell.querySelector('.roster-quick');
  const state = chosen ? TEXT.inSquad : support ? TEXT.isSupport : TEXT.notSelected;
  cell.classList.toggle('in-squad', chosen);
  cell.classList.toggle('is-support', support);
  item.classList.toggle('chosen', chosen);
  item.classList.toggle('editing', editing);
  item.setAttribute('aria-pressed', String(editing));
  item.setAttribute('aria-label', `${TEXT.editOperator(name)}, ${state.toLowerCase()}`);
  item.querySelector('small').textContent = state;
  const removing = picking ? support : chosen || support;
  quick.setAttribute('aria-label', (removing ? TEXT.quickRemove : picking ? TEXT.quickSupport : TEXT.quickAdd)(name));
  quick.title = quick.getAttribute('aria-label');
  quick.querySelector('span').textContent = removing ? '✓' : '+';
}

export function buildHeadingHtml(op, { icon, className, chosen, support, canSupport }) {
  return `<div class="build-heading ${rarityClass(op.rarity)}"><img src="${escape(icon)}" alt="" decoding="async">
    <div class="build-title"><h3>${escape(op.name)}</h3><p class="build-meta"><span class="build-stars">${stars(op.rarity)}</span> ${escape(className ?? '')}</p></div></div>
  <div class="build-actions"><button type="button" id="toggle" class="${chosen ? '' : 'primary'}">${chosen ? TEXT.remove : support ? TEXT.moveToSquad : TEXT.add}</button>${
    support ? `<button type="button" id="as-support">${TEXT.removeSupportButton}</button>`
      : canSupport ? `<button type="button" id="as-support">${TEXT.asSupport}</button>` : ''}<button type="button" id="details" aria-haspopup="dialog">${TEXT.details}</button></div>`;
}

/** Outfit choice; `skins` lists { variant, name }. An empty value is the default outfit. */
export function skinPickerHtml(skins, selected) {
  if (!skins.length) return '';
  return `<label class="skin-select">${TEXT.outfit}<select id="skin"><option value="">${TEXT.defaultOutfit}</option>${skins.map(skin =>
    `<option value="${escape(skin.variant)}" ${skin.variant === selected ? 'selected' : ''}>${escape(skin.name)}</option>`).join('')}</select></label>`;
}

/** Skill choice as icons. Each entry: { id, label, name, icon, selected, locked }; locked carries the unlock note. */
export function skillPickerHtml(skills, target) {
  if (!skills.length) return '';
  return `<div class="skill-picker" role="group" aria-label="${TEXT.skill}" data-skill-target="${escape(target)}">${skills.map(skill =>
    `<button type="button" class="skill-choice" data-skill="${escape(skill.id)}" aria-pressed="${skill.selected}" ${skill.locked ? 'disabled' : ''} title="${escape(skill.locked || skill.name)}" aria-label="${escape(skill.label + ' · ' + skill.name + (skill.locked ? ' · ' + skill.locked : ''))}">
      <span class="skill-art">${skill.icon ? `<img src="${escape(skill.icon)}" alt="" decoding="async" onerror="this.hidden=true">` : ''}<b>${escape(skill.label)}</b></span><span class="skill-name">${escape(skill.name)}</span></button>`).join('')}</div>`;
}
