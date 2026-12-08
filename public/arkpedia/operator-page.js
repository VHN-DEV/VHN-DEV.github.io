// SPDX-License-Identifier: GPL-3.0-or-later
// Operator page, opened from the squad editor. Hero: portrait, identity, outfits, handbook profile,
// physical exam and trait, beside the battle/dorm chibi. Below: stats with elite/level/trust/potential
// controls, and tabs for skills at any rank and for talents and potentials.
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
const EXAM = { Feeble: 1, Flawed: 1, Normal: 2, Standard: 3, Excellent: 4, Outstanding: 5, Exceptional: 5 };
const rankLabel = rank => rank > 7 ? `M${rank - 7}` : String(rank);
const stars = rarity => '★'.repeat(Math.max(1, Math.min(6, Number(rarity) || 1)));
const round = value => Math.round(value * 100) / 100;
const POSITION = { MELEE: 'Melee', RANGED: 'Ranged' };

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

/** Physical exam rating as 0–5 bars; free-text results ("■■", "——", notes) have none. */
export const examLevel = value => EXAM[/^[A-Za-z]+/.exec(value ?? '')?.[0]] ?? 0;

/** Range cells around the operator's tile (row up, column right) as a small grid. */
function rangeGrid(cells) {
  const keys = new Set(cells.map(cell => cell.join(','))), all = [[0, 0], ...cells];
  const rows = all.map(cell => cell[0]), cols = all.map(cell => cell[1]);
  const [minR, maxR, minC, maxC] = [Math.min(...rows), Math.max(...rows), Math.min(...cols), Math.max(...cols)];
  let html = '';
  for (let r = maxR; r >= minR; r--) for (let c = minC; c <= maxC; c++)
    html += `<i class="${r === 0 && c === 0 ? 'origin' : keys.has(`${r},${c}`) ? 'in-range' : ''}"></i>`;
  return `<span class="op-range-grid" style="grid-template-columns:repeat(${maxC - minC + 1},14px)" aria-hidden="true">${html}</span>`;
}

/** A valid build for the previewed elite/level/trust/potential; the skill does not change base stats. */
function previewBuild(op, view) {
  const skill = availableSkills(op, view.elite, view.level)[0];
  return { id: op.id, elite: view.elite, level: view.level, potential: view.potential, trust: view.trust,
    skillId: skill?.id ?? null, skillRank: skill ? 1 : null };
}

/**
 * ctx: { op, build, data, art: [{ name, portrait, icon, outfit }], outfit, classIcon, className, archetype,
 *   profile: { info, exam, language }, skinUrl(path), skillIcon(skill), loadPixi(),
 *   modelFor(variant, facing), dormFor(variant), onOutfit(variant) }
 */
export function openOperatorPage(ctx) {
  const { op, build, art } = ctx;
  const view = { art: Math.max(0, art.findIndex(entry => ctx.outfit ? entry.outfit === ctx.outfit : entry.name === 'Base')),
    elite: build.elite, level: build.level, trust: build.trust >= 100 ? 100 : 0, potential: build.potential,
    skill: Math.max(0, op.skills.findIndex(skill => skill.id === build.skillId)), tab: 'skills',
    set: 'battle', facing: 'front', clip: null, clips: [] };
  view.rank = op.skills[view.skill] ? (build.skillRank ?? op.skills[view.skill].levels.length) : 1;
  let battleOutfit = ctx.outfit ?? null, pixi = null, actor = null, chibiToken = 0, closed = false, effects = null;
  // Original battle effects, where tools/arkpedia/extract-operator-effects.mjs recovered them.
  const effectEntry = fetch('/arkpedia-native-effects/index.json').then(r => r.ok ? r.json() : null)
    .then(index => index?.operators[op.id] ?? null, () => null);
  const dialog = document.createElement('dialog'), opener = document.activeElement;
  dialog.className = 'operator-page';
  dialog.setAttribute('aria-labelledby', 'op-title');
  dialog.innerHTML = `<div class="op-backdrop" aria-hidden="true"></div>
    <button type="button" class="op-close" aria-label="Close operator page"><span aria-hidden="true">×</span></button>
    <div class="op-shell">
      <header class="op-hero">
        <figure class="op-portrait"></figure>
        <div class="op-info"></div>
        <section class="op-card op-anim" aria-labelledby="op-anim-title">
          <h2 id="op-anim-title">Animations</h2>
          <div class="op-seg op-fill" role="group" aria-label="Animation set">
            <button type="button" data-set="battle">Battle</button><button type="button" data-set="dorm">Dorm</button></div>
          <div class="op-seg op-facing" role="group" aria-label="Facing">
            <button type="button" data-facing="front">Front</button><button type="button" data-facing="back">Back</button></div>
          <button type="button" class="op-stage" data-state="loading" aria-label="Next animation"></button>
          <p class="op-clip" aria-live="polite"></p>
        </section>
      </header>
      <div class="op-body">
        <section class="op-card op-stats" aria-labelledby="op-stats-title"></section>
        <section class="op-card op-detail">
          <div class="op-tabs" role="tablist" aria-label="Operator details">
            <button type="button" role="tab" data-tab="skills" aria-controls="op-panel">Skills</button>
            <button type="button" role="tab" data-tab="talents" aria-controls="op-panel">Talents &amp; Potentials</button></div>
          <div class="op-panel" id="op-panel" role="tabpanel"></div>
        </section>
      </div>
    </div>`;
  const $ = selector => dialog.querySelector(selector);
  const currentArt = () => art[view.art];
  // Base and Elite art use the default model; an outfit without a battle model also shows the default chibi.
  const artOutfit = () => currentArt()?.outfit ?? null;
  const record = () => recordFor(previewBuild(op, view), ctx.data);

  function drawArt() {
    const entry = currentArt(), url = entry ? ctx.skinUrl(entry.portrait) : '';
    $('.op-backdrop').style.backgroundImage = url ? `url("${url}")` : '';
    $('.op-portrait').innerHTML = url ? `<img src="${escape(url)}" alt="${escape(`${op.name}, ${entry.name}`)}" decoding="async">
      <a class="op-expand" href="${escape(url)}" target="_blank" rel="noopener" aria-label="View full art" title="View full art">⤢</a>` : '';
    const usable = entry && (entry.outfit || entry.name in FORMS), chosen = usable && artOutfit() === battleOutfit;
    $('.op-skins').innerHTML = `${art.map((item, index) => `<button type="button" data-art="${index}" aria-pressed="${index === view.art}">${escape(item.name)}</button>`).join('')}`;
    $('.op-outfit').innerHTML = !entry ? '' : !usable ? 'No battle model for this outfit yet.'
      : chosen ? `Used in battle${entry.outfit ? '' : ' (default outfit)'}.`
      : `<button type="button" id="op-use-outfit">Use ${escape(entry.outfit ? entry.name : 'the default outfit')} in battle</button>`;
    for (const button of dialog.querySelectorAll('[data-art]')) button.onclick = () => {
      const before = artOutfit();
      view.art = Number(button.dataset.art);
      drawArt();
      $(`[data-art="${view.art}"]`)?.focus();
      if (artOutfit() !== before) showChibi();
    };
    $('#op-use-outfit')?.addEventListener('click', () => { battleOutfit = artOutfit(); ctx.onOutfit(battleOutfit); drawArt(); });
  }

  function drawInfo() {
    const { info = [], exam = [], language } = ctx.profile ?? {};
    const lang = language ? ` lang="${escape(language)}"` : '';
    $('.op-info').innerHTML = `<p class="op-badges"><span class="op-class">${ctx.classIcon ? `<img src="${escape(ctx.classIcon)}" alt="">` : ''}${escape(ctx.className ?? op.profession)}</span>
        <span class="op-stars rarity-${op.rarity}" aria-label="${op.rarity} stars">${stars(op.rarity)}</span></p>
      <h1 id="op-title">${escape(op.name)}</h1>
      <p class="op-sub">${[ctx.archetype, POSITION[op.position] ?? 'Melee or ranged'].filter(Boolean).map(escape).join(' — ')}</p>
      <div class="op-line"><span class="op-key">Skins</span><div class="op-skins op-pills" role="group" aria-label="Artwork"></div></div>
      <p class="op-outfit"></p>
      ${info.length ? `<dl class="op-profile"${lang}>${info.map(([label, value]) => `<div${label === 'Infection Status' || value.length > 34 ? ' class="wide"' : ''}>
        <dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>` : ''}
      ${exam.length ? `<dl class="op-exam"${lang}>${exam.map(([label, value]) => { const level = examLevel(value), shown = value.split('\n')[0];
        return `<div><dt>${escape(label)}</dt><dd><span class="op-meter" aria-hidden="true">${Array.from({ length: 5 }, (_, i) => `<i${i < level ? ' class="on"' : ''}></i>`).join('')}</span>
          <span class="op-rating" title="${escape(value)}">${escape(shown)}</span></dd></div>`; }).join('')}</dl>` : ''}
      <blockquote class="op-trait"></blockquote>`;
  }

  function drawStats() {
    const current = record(), s = current.stats, bonus = op.favorKeyFrames?.at(-1)?.data ?? {};
    const plus = key => view.trust && bonus[key] ? ` <ins>+${bonus[key]}</ins>` : '';
    $('.op-trait').innerHTML = richText({ ...current.trait, description: current.trait?.overrideDescripton || current.trait?.description || op.description });
    const max = op.phases[view.elite].maxLevel;
    $('.op-stats').innerHTML = `<h2 id="op-stats-title">Stats</h2>
      <dl class="op-rows">${[['HP', Math.round(s.maxHp), 'maxHp'], ['ATK', Math.round(s.atk), 'atk'], ['DEF', Math.round(s.def), 'def'],
        ['Arts resist', round(s.magicResistance), 'magicResistance'], ['Cost / Block', `${Math.round(s.cost)} / ${s.blockCnt}`],
        ['Interval / Redeploy', `${round(s.baseAttackTime * 100 / s.attackSpeed)}s / ${round(s.respawnTime)}s`]]
        .map(([label, value, key]) => `<div><dt>${label}</dt><dd>${escape(String(value))}${key ? plus(key) : ''}</dd></div>`).join('')}</dl>
      ${Array.isArray(current.rangeGrid) ? `<div class="op-range">${rangeGrid(current.rangeGrid)}<div><strong>Attack range</strong>
        <span class="op-legend"><i class="origin"></i>Operator <i class="in-range"></i>Range</span></div></div>` : ''}
      <div class="op-seg" role="group" aria-label="Elite phase">${op.phases.map((_, elite) => `<button type="button" data-elite="${elite}" aria-pressed="${elite === view.elite}">E${elite}</button>`).join('')}</div>
      <label class="op-level"><span>Level</span><input type="range" id="op-level" min="1" max="${max}" value="${view.level}"><output>Lvl ${view.level}</output></label>
      <div class="op-controls"><button type="button" id="op-trust" class="op-toggle" aria-pressed="${view.trust > 0}">Full trust</button>
        <div class="op-seg" role="group" aria-label="Potential">${Array.from({ length: op.potentialRanks.length + 1 }, (_, i) =>
          `<button type="button" data-potential="${i + 1}" aria-pressed="${i + 1 === view.potential}">P${i + 1}</button>`).join('')}</div></div>`;
    for (const button of dialog.querySelectorAll('[data-elite]')) button.onclick = () => {
      view.elite = Number(button.dataset.elite);
      view.level = Math.min(view.level, op.phases[view.elite].maxLevel);
      redraw(); $(`[data-elite="${view.elite}"]`)?.focus();
    };
    const level = $('#op-level');
    level.oninput = () => { level.nextElementSibling.value = `Lvl ${level.value}`; };
    level.onchange = () => { view.level = Number(level.value); redraw(); $('#op-level')?.focus(); };
    $('#op-trust').onclick = () => { view.trust = view.trust ? 0 : 100; drawStats(); $('#op-trust')?.focus(); };
    for (const button of dialog.querySelectorAll('[data-potential]'))
      button.onclick = () => { view.potential = Number(button.dataset.potential); redraw(); $(`[data-potential="${view.potential}"]`)?.focus(); };
  }

  function skillsPanel() {
    if (!op.skills.length) return '<p class="op-text">This operator has no skills.</p>';
    const skill = op.skills[view.skill], level = skill.levels[Math.min(view.rank, skill.levels.length) - 1] ?? skill.levels[0];
    const open = availableSkills(op, view.elite, view.level), unlock = skillUnlockFor(skill), sp = level.spData ?? {};
    const icon = entry => ctx.skillIcon(entry) ? `<img src="${escape(ctx.skillIcon(entry))}" alt="" onerror="this.hidden=true">` : '';
    return `<div class="op-seg op-fill" role="group" aria-label="Skill">${op.skills.map((entry, i) =>
        `<button type="button" data-skill="${i}" aria-pressed="${i === view.skill}" class="${open.includes(entry) ? '' : 'locked'}">${icon(entry)}Skill ${i + 1}</button>`).join('')}</div>
      <article class="op-skill">
        <header>${icon(skill)}<div><h3>${escape(level.name)}</h3>
          <p><span class="op-badge">${TRIGGER[level.skillType] ?? escape(level.skillType ?? '')}</span>${RECOVERY[sp.spType] ? `<span class="op-badge">${RECOVERY[sp.spType]}</span>` : ''}</p></div>
          <label class="op-rank"><span>Level</span><select id="op-rank">${skill.levels.map((_, i) => `<option value="${i + 1}" ${i + 1 === view.rank ? 'selected' : ''}>${rankLabel(i + 1)}</option>`).join('')}</select></label></header>
        <p class="op-sp"><span>Initial SP <b>${sp.initSp ?? 0}</b></span><span>SP cost <b>${sp.spCost ?? 0}</b></span><span>Duration <b>${level.duration > 0 ? `${level.duration}s` : '—'}</b></span></p>
        <p class="op-text">${richText(level)}</p>
        <div class="op-skill-range">${Array.isArray(level.rangeGrid) && level.rangeGrid.length
          ? `${rangeGrid(level.rangeGrid)}<span>Range while active</span>` : 'Uses normal range'}</div>
        ${open.includes(skill) ? '' : `<p class="op-note">Unlocks at Elite ${unlock.elite}${unlock.level > 1 ? ` level ${unlock.level}` : ''}.</p>`}
      </article>`;
  }

  function talentsPanel() {
    const bonus = op.favorKeyFrames?.at(-1)?.data ?? {};
    const talents = record().talents.filter(talent => !talent.isHideTalent);
    const trust = Object.entries({ maxHp: 'Max HP', atk: 'ATK', def: 'DEF', magicResistance: 'RES' }).filter(([key]) => bonus[key]);
    return `<h3 class="op-heading">Talents</h3>${talents.map(talent => `<article class="op-talent"><h4>${escape(talent.name)}</h4><p class="op-text">${richText(talent)}</p></article>`).join('')
        || '<p class="op-note">No talent unlocked at this elite phase, level and potential.</p>'}
      <h3 class="op-heading">Potentials</h3><ol class="op-potentials">${op.potentialRanks.map((modifiers, i) => `<li${i + 2 <= view.potential ? ' class="on"' : ''}>
        <span>P${i + 2}</span> ${escape(potentialText(modifiers))}</li>`).join('')}</ol>
      ${trust.length ? `<h3 class="op-heading">Trust bonus</h3><p class="op-text">${escape(trust.map(([key, label]) => `${label} +${bonus[key]}`).join(', '))} at 100% trust</p>` : ''}`;
  }

  function drawPanel() {
    for (const tab of dialog.querySelectorAll('[data-tab]')) tab.setAttribute('aria-selected', String(tab.dataset.tab === view.tab));
    $('.op-panel').innerHTML = view.tab === 'skills' ? skillsPanel() : talentsPanel();
    for (const tab of dialog.querySelectorAll('[data-skill]')) tab.onclick = () => {
      view.skill = Number(tab.dataset.skill);
      view.rank = Math.min(view.rank, op.skills[view.skill].levels.length);
      drawPanel(); $(`[data-skill="${view.skill}"]`)?.focus();
    };
    $('#op-rank')?.addEventListener('change', event => { view.rank = Number(event.target.value); drawPanel(); $('#op-rank')?.focus(); });
  }

  function redraw() { drawStats(); drawPanel(); }

  function drawAnimControls() {
    const dorm = ctx.dormFor(null) !== null;
    for (const button of dialog.querySelectorAll('[data-set]')) {
      button.setAttribute('aria-pressed', String(button.dataset.set === view.set));
      button.disabled = button.dataset.set === 'dorm' && !dorm;
    }
    $('.op-facing').hidden = view.set !== 'battle';
    for (const button of dialog.querySelectorAll('[data-facing]')) button.setAttribute('aria-pressed', String(button.dataset.facing === view.facing));
    const index = view.clips.indexOf(view.clip);
    $('.op-clip').textContent = index < 0 ? '' : `${view.clip} - ${index + 1} / ${view.clips.length}`;
  }

  async function showChibi() {
    const token = ++chibiToken, stage = $('.op-stage');
    stage.dataset.state = 'loading';
    drawAnimControls();
    try {
      await ctx.loadPixi();
      const P = globalThis.PIXI;
      const entry = view.set === 'dorm' ? ctx.dormFor(artOutfit()) : await ctx.modelFor(artOutfit(), view.facing);
      // Dorm files may contain '#', which the atlas would read as a URL fragment, so the atlas gets its
      // texture here. Built directly: pixi-spine's own `image` option resolves before the atlas exists.
      let atlas = null;
      if (entry.texture) {
        const [text, texture] = await Promise.all([fetch(entry.atlas).then(r => r.ok ? r.text() : Promise.reject(Error(`${r.status} ${entry.atlas}`))),
          P.Assets.load(entry.texture)]);
        atlas = new P.spine.TextureAtlas(text, (_, done) => done(texture.baseTexture));
      }
      const loaded = await P.Assets.load(atlas ? { src: entry.skel, data: { spineAtlas: atlas } } : entry.skel);
      const spineData = loaded?.spineData ?? loaded;
      const fxEntry = view.set === 'battle' ? await effectEntry : null;
      if (fxEntry) effects ??= import('./operator-effects.js').then(m => m.createEffectsOverlay(stage, fxEntry))
        .catch(error => { console.warn('Original effects unavailable', error); return null; });
      const fx = fxEntry ? await effects : null;
      if (token !== chibiToken || closed) return;
      (await effects)?.clear();
      pixi ??= new P.Application({ resizeTo: stage, backgroundAlpha: 0, antialias: true,
        resolution: Math.min(2, globalThis.devicePixelRatio || 1), autoDensity: true });
      if (!pixi.view.isConnected) stage.append(pixi.view);
      pixi.resize();
      actor?.destroy();
      actor = new P.spine.Spine(spineData);
      view.clips = spineData.animations.map(animation => animation.name);
      view.clip = view.clips.includes(view.clip) ? view.clip : ['Idle', 'Relax'].find(name => view.clips.includes(name)) ?? view.clips[0];
      actor.state.setAnimation(0, view.clip, true);
      actor.update(0);
      // Fit the resting pose: feet on the floor line, the whole body visible.
      const bounds = actor.getLocalBounds(), width = pixi.screen.width, height = pixi.screen.height;
      // With effects the operator stands left of its target, at the battle's 400 skeleton units per tile.
      const reach = op.position === 'MELEE' ? 1 : 2;
      const scale = Math.min(1.6, (width * 0.8) / bounds.width, (height * 0.85) / bounds.height, fx ? 0.62 * width / reach / 400 : Infinity);
      actor.scale.set(scale);
      actor.position.set(fx ? Math.max(width * 0.22, 8 - bounds.x * scale) : width / 2 - (bounds.x + bounds.width / 2) * scale, height * 0.92 - (bounds.y + bounds.height) * scale);
      if (fx) {
        fx.place(actor.x, actor.y, scale * 400);
        actor.state.addListener({ event: (_, event) => { if (/^onattack$/i.test(event.data.name)) fx.attack(view.clip, reach); } });
      }
      pixi.stage.addChild(actor);
      stage.dataset.state = 'ready';
    } catch (error) {
      if (token !== chibiToken || closed) return;
      console.warn('Operator page chibi unavailable', error);
      view.clips = [];
      stage.dataset.state = 'error';
    }
    drawAnimControls();
  }

  for (const button of dialog.querySelectorAll('[data-set]'))
    button.onclick = () => { if (view.set !== button.dataset.set) { view.set = button.dataset.set; showChibi(); } };
  for (const button of dialog.querySelectorAll('[data-facing]'))
    button.onclick = () => { if (view.facing !== button.dataset.facing) { view.facing = button.dataset.facing; showChibi(); } };
  $('.op-stage').onclick = () => {
    if (!actor || !view.clips.length) return;
    view.clip = view.clips[(view.clips.indexOf(view.clip) + 1) % view.clips.length];
    actor.state.setAnimation(0, view.clip, true);
    drawAnimControls();
  };
  for (const tab of dialog.querySelectorAll('[data-tab]')) tab.onclick = () => { view.tab = tab.dataset.tab; drawPanel(); tab.focus(); };
  $('.op-close').onclick = () => dialog.close();
  dialog.onclick = event => { if (event.target === dialog) dialog.close(); }; // the backdrop
  dialog.onclose = () => {
    closed = true;
    effects?.then(fx => fx?.dispose());
    pixi?.destroy(true, { children: true });
    dialog.remove();
    opener?.focus?.({ preventScroll: true });
  };
  document.body.append(dialog);
  drawInfo(); drawArt(); redraw();
  dialog.showModal();
  showChibi();
}
