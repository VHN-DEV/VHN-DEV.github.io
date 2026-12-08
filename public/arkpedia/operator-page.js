// SPDX-License-Identifier: GPL-3.0-or-later
// Operator page, opened from the squad editor: artwork gallery, animated chibi, stats with
// elite/level/trust/potential controls, skills at any rank, talents and potentials.
// Its controls preview other builds; the squad's own build never changes here.
import { escapeHtml as escape } from './mission-picker.js';
import { availableSkills, recordFor, skillUnlockFor } from '../../shared/arkpedia/loadout.js';
import { skillDescriptionText } from '../../shared/arkpedia/battle-ui.js';

const POTENTIAL_STATS = { MAX_HP: 'Max HP', ATK: 'ATK', DEF: 'DEF', MAGIC_RESISTANCE: 'RES', COST: 'DP cost',
  RESPAWN_TIME: 'Redeploy time', ATTACK_SPEED: 'ASPD' };
const RECOVERY = { INCREASE_WITH_TIME: 'Auto recovery', INCREASE_WHEN_ATTACK: 'Offensive recovery',
  INCREASE_WHEN_TAKEN_DAMAGE: 'Defensive recovery' };
const TRIGGER = { MANUAL: 'Manual trigger', AUTO: 'Auto trigger', PASSIVE: 'Passive' };
const FORMS = { Base: 0, 'Elite 1': 1, 'Elite 2': 2 };
const rankLabel = rank => rank > 7 ? `M${rank - 7}` : `Level ${rank}`;
const stars = rarity => '★'.repeat(Math.max(1, Math.min(6, Number(rarity) || 1)));
const round = value => Math.round(value * 100) / 100;

/** Game rich text as safe HTML: blackboard values filled in, <@ba.x>…</> kept as styled spans. */
export function richText(entry) {
  const marked = (entry.description ?? '').replace(/<[@$]ba\.([\w.]+)>/g, '\u0001$1\u0002').replace(/<\/>/g, '\u0003');
  return escape(skillDescriptionText({ ...entry, description: marked }))
    .replace(/\u0001([\w.]+)\u0002/g, (_, tag) => `<span class="rt-${tag.replace(/\./g, '-')}">`).replace(/\u0003/g, '</span>');
}

export function potentialText(modifiers) {
  return modifiers.length ? modifiers.map(m => `${POTENTIAL_STATS[m.attributeType] ?? m.attributeType} ${m.value > 0 ? '+' : ''}${m.value}`).join(', ')
    : 'Improves a talent';
}

/** A valid build for the previewed elite/level/trust/potential; the skill does not change base stats. */
function previewBuild(op, view) {
  const skill = availableSkills(op, view.elite, view.level)[0];
  return { id: op.id, elite: view.elite, level: view.level, potential: view.potential, trust: view.trust,
    skillId: skill?.id ?? null, skillRank: skill ? 1 : null };
}

/**
 * ctx: { op, build, data, art: [{ name, portrait, icon, outfit }], outfit, classIcon, className,
 *   imageUrl(path), skinUrl(path), skillIcon(skill), rangeHtml(cells), loadPixi(), modelFor(variant, facing), onOutfit(variant) }
 */
export function openOperatorPage(ctx) {
  const { op, build, art } = ctx;
  const view = { art: Math.max(0, art.findIndex(entry => ctx.outfit ? entry.outfit === ctx.outfit : entry.name === 'Base')),
    elite: build.elite, level: build.level, trust: build.trust >= 100 ? 100 : 0, potential: build.potential,
    skill: Math.max(0, op.skills.findIndex(skill => skill.id === build.skillId)), facing: 'front', clip: null };
  view.rank = op.skills[view.skill] ? (build.skillRank ?? op.skills[view.skill].levels.length) : 1;
  let battleOutfit = ctx.outfit ?? null, pixi = null, actor = null, chibiToken = 0, closed = false;
  const dialog = document.createElement('dialog'), opener = document.activeElement;
  dialog.className = 'operator-page';
  dialog.setAttribute('aria-labelledby', 'op-title');
  dialog.innerHTML = `<div class="op-backdrop" aria-hidden="true"></div>
    <button type="button" class="op-close" aria-label="Close operator page"><span aria-hidden="true">×</span></button>
    <div class="op-grid">
      <div class="op-left"><section class="op-card op-art-card"></section><section class="op-card op-identity"></section></div>
      <div class="op-right">
        <section class="op-card op-chibi" aria-label="Animations"><div class="op-stage" data-state="loading"></div><div class="op-chibi-controls"></div></section>
        <div class="op-columns"><section class="op-card op-stats" aria-labelledby="op-stats-title"></section><section class="op-card op-skills" aria-labelledby="op-skills-title"></section></div>
        <section class="op-card op-talents"></section>
      </div>
    </div>`;
  const $ = selector => dialog.querySelector(selector);
  const currentArt = () => art[view.art];
  // Base and Elite art use the default model; an outfit without a battle model also shows the default chibi.
  const artOutfit = () => currentArt()?.outfit ?? null;

  function drawArt() {
    const entry = currentArt(), url = entry ? ctx.skinUrl(entry.portrait) : '';
    $('.op-backdrop').style.backgroundImage = url ? `url("${url}")` : '';
    const usable = entry && (entry.outfit || entry.name in FORMS), chosen = usable && artOutfit() === battleOutfit;
    $('.op-art-card').innerHTML = `<figure class="op-art">${url ? `<img src="${escape(url)}" alt="${escape(`${op.name}, ${entry.name}`)}" decoding="async">` : ''}
        ${url ? `<a class="op-full" href="${escape(url)}" target="_blank" rel="noopener">View full art</a>` : ''}</figure>
      <div class="op-gallery" role="group" aria-label="Artwork">${art.map((item, index) => `<button type="button" data-art="${index}" aria-pressed="${index === view.art}" title="${escape(item.name)}">
        <img src="${escape(item.icon ? ctx.imageUrl(item.icon) : ctx.skinUrl(item.portrait))}" alt="" loading="lazy" decoding="async"><span>${escape(item.name)}</span></button>`).join('')}</div>
      <p class="op-outfit">${!entry ? '' : !usable ? 'No battle model for this outfit yet.'
        : chosen ? `Used in battle${entry.outfit ? '' : ' (default outfit)'}.`
        : `<button type="button" id="op-use-outfit">Use ${escape(entry.outfit ? entry.name : 'the default outfit')} in battle</button>`}</p>`;
    for (const button of dialog.querySelectorAll('[data-art]')) button.onclick = () => {
      const before = artOutfit();
      view.art = Number(button.dataset.art);
      drawArt();
      if (artOutfit() !== before) showChibi();
    };
    $('#op-use-outfit')?.addEventListener('click', () => { battleOutfit = artOutfit(); ctx.onOutfit(battleOutfit); drawArt(); });
  }

  function drawBuild() {
    const record = recordFor(previewBuild(op, view), ctx.data), s = record.stats, bonus = op.favorKeyFrames?.at(-1)?.data ?? {};
    const trustBadge = key => view.trust && bonus[key] ? ` <small class="op-bonus">+${bonus[key]}</small>` : '';
    $('.op-identity').innerHTML = `<h2 id="op-title">${escape(op.name)}</h2>
      <p class="op-meta"><span class="op-stars rarity-${op.rarity}">${stars(op.rarity)}</span>
        ${ctx.classIcon ? `<img src="${escape(ctx.classIcon)}" alt="">` : ''}${escape(ctx.className)} · ${op.position === 'MELEE' ? 'Melee' : op.position === 'RANGED' ? 'Ranged' : 'Melee or ranged'}</p>
      <h3>Trait</h3><p class="op-text">${richText({ ...record.trait, description: record.trait?.overrideDescripton || record.trait?.description || op.description })}</p>`;
    $('.op-stats').innerHTML = `<h2 id="op-stats-title">Stats</h2>
      <div class="op-toggles" role="group" aria-label="Elite phase">${op.phases.map((_, elite) => `<button type="button" data-elite="${elite}" aria-pressed="${elite === view.elite}"><img src="${escape(ctx.imageUrl(`essential-icons/Elite ${elite}.webp`))}" alt="">E${elite}</button>`).join('')}</div>
      <label class="op-level">Level <input type="range" id="op-level" min="1" max="${op.phases[view.elite].maxLevel}" value="${view.level}"><output>${view.level}</output></label>
      <div class="op-toggles"><label class="op-check"><input type="checkbox" id="op-trust" ${view.trust ? 'checked' : ''}>Full trust</label></div>
      <div class="op-toggles" role="group" aria-label="Potential">${Array.from({ length: op.potentialRanks.length + 1 }, (_, i) => `<button type="button" data-potential="${i + 1}" aria-pressed="${i + 1 === view.potential}"><img src="${escape(ctx.imageUrl(`essential-icons/Potential ${i + 1}.webp`))}" alt="" onerror="this.hidden=true">P${i + 1}</button>`).join('')}</div>
      <dl class="op-stat-list">${[['Max HP', Math.round(s.maxHp), 'maxHp'], ['ATK', Math.round(s.atk), 'atk'], ['DEF', Math.round(s.def), 'def'],
        ['RES', round(s.magicResistance)], ['DP cost', Math.round(s.cost)], ['Block', s.blockCnt],
        ['Attack interval', `${round(s.baseAttackTime * 100 / s.attackSpeed)}s`], ['Redeploy', `${round(s.respawnTime)}s`]]
        .map(([label, value, key]) => `<div><dt>${label}</dt><dd>${escape(String(value))}${key ? trustBadge(key) : ''}</dd></div>`).join('')}</dl>
      ${Array.isArray(record.rangeGrid) ? ctx.rangeHtml(record.rangeGrid) : ''}`;
    for (const button of dialog.querySelectorAll('[data-elite]')) button.onclick = () => {
      view.elite = Number(button.dataset.elite);
      view.level = Math.min(view.level, op.phases[view.elite].maxLevel);
      drawBuild(); drawSkills();
    };
    const level = $('#op-level');
    level.oninput = () => { level.nextElementSibling.value = level.value; };
    level.onchange = () => { view.level = Number(level.value); drawBuild(); drawSkills(); $('#op-level')?.focus(); };
    $('#op-trust').onchange = event => { view.trust = event.target.checked ? 100 : 0; drawBuild(); $('#op-trust')?.focus(); };
    for (const button of dialog.querySelectorAll('[data-potential]'))
      button.onclick = () => { view.potential = Number(button.dataset.potential); drawBuild(); };
    const talents = record.talents.filter(talent => !talent.isHideTalent);
    $('.op-talents').innerHTML = `<h2>Talents</h2>${talents.map(talent => `<h3>${escape(talent.name)}</h3><p class="op-text">${richText(talent)}</p>`).join('')
      || '<p class="op-text">No talent unlocked at this elite phase, level and potential.</p>'}
      <h2>Potentials</h2><ol class="op-potentials">${op.potentialRanks.map((modifiers, i) => `<li${i + 2 <= view.potential ? ' class="on"' : ''}><img src="${escape(ctx.imageUrl(`essential-icons/Potential ${i + 2}.webp`))}" alt="" onerror="this.hidden=true"><span>P${i + 2}</span> ${escape(potentialText(modifiers))}</li>`).join('')}</ol>
      ${Object.values(bonus).some(value => typeof value === 'number' && value) ? `<h2>Trust bonus</h2><p class="op-text">${escape(Object.entries({ maxHp: 'Max HP', atk: 'ATK', def: 'DEF', magicResistance: 'RES' })
        .filter(([key]) => bonus[key]).map(([key, label]) => `${label} +${bonus[key]}`).join(', '))} at 100% trust</p>` : ''}`;
  }

  function drawSkills() {
    const box = $('.op-skills');
    if (!op.skills.length) { box.innerHTML = '<h2 id="op-skills-title">Skills</h2><p class="op-text">This operator has no skills.</p>'; return; }
    const skill = op.skills[view.skill], level = skill.levels[Math.min(view.rank, skill.levels.length) - 1] ?? skill.levels[0];
    const unlocked = availableSkills(op, view.elite, view.level).includes(skill), unlock = skillUnlockFor(skill), sp = level.spData ?? {};
    box.innerHTML = `<h2 id="op-skills-title">Skills</h2>
      <div class="op-toggles" role="tablist" aria-label="Skill">${op.skills.map((entry, i) => `<button type="button" role="tab" data-skill="${i}" aria-selected="${i === view.skill}" class="${availableSkills(op, view.elite, view.level).includes(entry) ? '' : 'locked'}">${ctx.skillIcon(entry) ? `<img src="${escape(ctx.skillIcon(entry))}" alt="" onerror="this.hidden=true">` : ''}Skill ${i + 1}</button>`).join('')}</div>
      <div class="op-skill-head">${ctx.skillIcon(skill) ? `<img src="${escape(ctx.skillIcon(skill))}" alt="" onerror="this.hidden=true">` : ''}<div><h3>${escape(level.name)}</h3>
        <p><span class="op-badge">${TRIGGER[level.skillType] ?? escape(level.skillType ?? '')}</span>${RECOVERY[sp.spType] ? `<span class="op-badge">${RECOVERY[sp.spType]}</span>` : ''}</p></div></div>
      <label class="op-rank">Level <select id="op-rank">${skill.levels.map((_, i) => `<option value="${i + 1}" ${i + 1 === view.rank ? 'selected' : ''}>${rankLabel(i + 1)}</option>`).join('')}</select></label>
      <dl class="op-stat-list op-sp"><div><dt>Initial SP</dt><dd>${sp.initSp ?? 0}</dd></div><div><dt>SP cost</dt><dd>${sp.spCost ?? 0}</dd></div><div><dt>Duration</dt><dd>${level.duration > 0 ? `${level.duration}s` : '—'}</dd></div></dl>
      <p class="op-text">${richText(level)}</p>
      ${Array.isArray(level.rangeGrid) && level.rangeGrid.length ? `<h3>Range while active</h3>${ctx.rangeHtml(level.rangeGrid)}` : ''}
      ${unlocked ? '' : `<p class="help">Unlocks at Elite ${unlock.elite}${unlock.level > 1 ? ` level ${unlock.level}` : ''}.</p>`}`;
    for (const tab of dialog.querySelectorAll('[data-skill]')) tab.onclick = () => {
      view.skill = Number(tab.dataset.skill);
      view.rank = Math.min(view.rank, op.skills[view.skill].levels.length);
      drawSkills(); $(`[data-skill="${view.skill}"]`)?.focus();
    };
    $('#op-rank').onchange = event => { view.rank = Number(event.target.value); drawSkills(); $('#op-rank')?.focus(); };
  }

  function drawChibiControls(names) {
    $('.op-chibi-controls').innerHTML = `<div class="op-toggles" role="group" aria-label="Facing">${['front', 'back'].map(facing =>
      `<button type="button" data-facing="${facing}" aria-pressed="${facing === view.facing}">${facing === 'front' ? 'Front' : 'Back'}</button>`).join('')}</div>
      <label>Animation <select id="op-clip">${names.map(name => `<option ${name === view.clip ? 'selected' : ''}>${escape(name)}</option>`).join('')}</select></label>`;
    for (const button of dialog.querySelectorAll('[data-facing]'))
      button.onclick = () => { if (view.facing !== button.dataset.facing) { view.facing = button.dataset.facing; showChibi(); } };
    $('#op-clip').onchange = event => { view.clip = event.target.value; actor?.state.setAnimation(0, view.clip, true); };
  }

  async function showChibi() {
    const token = ++chibiToken, stage = $('.op-stage');
    stage.dataset.state = 'loading';
    try {
      await ctx.loadPixi();
      const entry = await ctx.modelFor(artOutfit(), view.facing), P = globalThis.PIXI;
      const loaded = await P.Assets.load(entry.skel), spineData = loaded?.spineData ?? loaded;
      if (token !== chibiToken || closed) return;
      pixi ??= new P.Application({ resizeTo: stage, backgroundAlpha: 0, antialias: true,
        resolution: Math.min(2, globalThis.devicePixelRatio || 1), autoDensity: true });
      if (!pixi.view.isConnected) stage.append(pixi.view);
      pixi.resize();
      actor?.destroy();
      actor = new P.spine.Spine(spineData);
      const names = spineData.animations.map(animation => animation.name);
      view.clip = names.includes(view.clip) ? view.clip : names.includes('Idle') ? 'Idle' : names[0];
      actor.state.setAnimation(0, view.clip, true);
      actor.update(0);
      // Fit the resting pose: feet on the floor line, the whole body visible.
      const bounds = actor.getLocalBounds(), width = pixi.screen.width, height = pixi.screen.height;
      const scale = Math.min(1.6, (width * 0.8) / bounds.width, (height * 0.85) / bounds.height);
      actor.scale.set(scale);
      actor.position.set(width / 2 - (bounds.x + bounds.width / 2) * scale, height * 0.92 - (bounds.y + bounds.height) * scale);
      pixi.stage.addChild(actor);
      drawChibiControls(names);
      stage.dataset.state = 'ready';
    } catch (error) {
      if (token !== chibiToken || closed) return;
      console.warn('Operator page chibi unavailable', error);
      stage.dataset.state = 'error';
    }
  }

  $('.op-close').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); }; // the backdrop
  dialog.onclose = () => {
    closed = true;
    pixi?.destroy(true, { children: true });
    dialog.remove();
    opener?.focus?.({ preventScroll: true });
  };
  document.body.append(dialog);
  drawArt(); drawBuild(); drawSkills();
  dialog.showModal();
  showChibi();
}
