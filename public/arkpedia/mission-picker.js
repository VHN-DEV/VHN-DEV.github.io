// SPDX-License-Identifier: GPL-3.0-or-later
import { stageTileView } from '../../shared/arkpedia/stage-tile-view.js';
import { stageDeviceHasBody } from '../../shared/arkpedia/stage-device-markers.js';
const order = new Intl.Collator('en', { numeric: true });

export const escapeHtml = value => String(value).replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function episode(stage) {
  if (stage.mode && !['main', 'sub'].includes(stage.mode)) return null;
  const match = /^(?:S|H|R|M|JT)?(\d+)-\d+$/i.exec(stage.code);
  return match ? Number(match[1]) : null;
}

function variant(stage) {
  if (stage.id.endsWith('_challenge_mode')) return 'Challenge';
  if (stage.id.endsWith('_adverse_environment')) return 'Adverse';
  if (stage.id.endsWith('_six_star')) return '6-star';
  return '';
}

export function missionDirectory(stages, experimental) {
  const published = stages.filter(stage => experimental || !stage.testOnly);
  const available = stage => stage.availability !== 'blocked';
  const story = published.filter(stage => available(stage) && episode(stage) !== null && !variant(stage))
    .sort((a, b) => episode(a) - episode(b) || order.compare(a.code, b.code));
  const chapters = [...new Set(story.map(episode))];
  const training = published.filter(stage => available(stage) && /^TR-\d+$/i.test(stage.code) && !variant(stage))
    .sort((a, b) => order.compare(a.code, b.code));
  return {
    story, chapters, training, published,
    group(stage) {
      if (story.includes(stage)) return String(episode(stage));
      if (training.includes(stage)) return 'training';
      return 'all';
    },
    list(group, search) {
      const query = search.trim().toLowerCase();
      if (query) {
        const words = query.split(/\s+/);
        return published.filter(stage => {
          const label = [stage.code, stage.name, variant(stage)].join(' ').toLowerCase();
          return words.every(word => label.includes(word));
        });
      }
      if (group === 'all') return published;
      return group === 'training' ? training : story.filter(stage => episode(stage) === Number(group));
    },
    next(stage) {
      const index = story.indexOf(stage);
      return index < 0 ? null : story[index + 1] ?? null;
    },
  };
}

export function missionPicker(host, directory, active, href) {
  const select = host.querySelector('#chapter');
  for (const chapter of directory.chapters) select.add(new Option('Episode ' + String(chapter).padStart(2, '0'), String(chapter)));
  if (directory.training.length) select.add(new Option('Training', 'training'));
  select.add(new Option('All stages', 'all'));
  select.value = directory.group(active);
  const search = host.querySelector('#stage-search'), list = host.querySelector('#missions');
  let group = select.value, limit = 32;
  const render = () => {
    const matches = directory.list(group, search.value);
    const items = matches.slice(0, limit);
    if (!search.value && !items.includes(active) && matches.includes(active)) items.unshift(active);
    list.innerHTML = items.map(s => {
      const detail = [s.name, variant(s), s.testOnly ? 'Test only' : '', s.availability === 'blocked' ? 'Unavailable' : ''].filter(Boolean).join(' · ');
      return '<a class="mission-row" href="' + escapeHtml(href(s)) + '"' + (s.id === active.id ? ' aria-current="page"' : '') + '><b>' +
        escapeHtml(s.code) + '</b><span>' + escapeHtml(detail) + '</span></a>';
    }).join('');
    if (!items.length) list.innerHTML = '<p class="mission-empty">No matching stages.</p>';
    host.querySelector('#more-missions').hidden = matches.length <= limit;
    host.querySelector('#mission-count').textContent = matches.length + (matches.length === 1 ? ' stage' : ' stages');
  };
  select.onchange = () => { group = select.value; search.value = ''; limit = 32; list.scrollTop = 0; render(); };
  search.oninput = () => { select.value = search.value.trim() ? 'all' : group; limit = 32; list.scrollTop = 0; render(); };
  search.onkeydown = e => {
    if (e.key === 'Enter') list.querySelector('a')?.click();
    if (e.key === 'Escape') { search.value = ''; search.oninput(); }
  };
  host.querySelector('#more-missions').onclick = () => {
    const firstNew = Math.min(limit, directory.list(group, search.value).length - 1);
    limit += 32; render(); list.querySelectorAll('a')[firstNew]?.focus();
  };
  render();
}

const MAP_CLASS = { raised: 'raised', ground: 'road', entry: 'road', goal: 'road', 'ground-closed': 'closed', water: 'water' };
const shownDevices = stage => (stage.devices ?? []).filter(d => d.kind === 'device' && !d.hidden && Number.isInteger(d.row) && Number.isInteger(d.col) && stageDeviceHasBody(d));

// Positions in the stage are Cartesian, with row zero along the bottom.
export function briefingMap(stage) {
  const { rows, cols, tileGrid, tileLegend, spawnTiles = [], objectiveTiles = [] } = stage.geometry;
  const points = new Set();
  let cells = '';
  for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) {
    const view = stageTileView(tileLegend[tileGrid[row][col]]), y = rows - 1 - row;
    cells += '<rect x="' + col + '" y="' + y + '" width=".96" height=".96" class="map-' + (MAP_CLASS[view.kind] ?? 'wall') + '"/>';
    if (view.kind === 'ground-closed') cells += '<path class="map-hatch" d="M' + (col + .2) + ' ' + (y + .76) + 'l.56-.56"/>';
    if (view.feature && view.kind !== 'water') cells += '<rect x="' + (col + .1) + '" y="' + (y + .1) + '" width=".76" height=".76" class="map-feature" style="--tone:' +
      view.feature.color + '"><title>' + escapeHtml(view.feature.name) + '</title></rect>';
  }
  // Every device the level places in the open; a hidden one appears only when the stage switches it on.
  const devices = shownDevices(stage).map(d => '<path class="map-device" transform="translate(' + d.col + ' ' + (rows - 1 - d.row) +
    ')" d="M.48 .2 .76 .48 .48 .76 .2 .48z"><title>' + escapeHtml(d.name) + '</title></path>').join('');
  for (const path of Object.values(stage.pathing?.paths ?? {})) {
    let segment = [];
    const gaps = new Set(path.breaks);
    for (const [index, [x, y]] of (path.points ?? []).entries()) {
      if (gaps.has(index) && segment.length) { points.add(segment.join(' ')); segment = []; }
      segment.push((x + .48) + ',' + (rows - y - .52));
    }
    if (segment.length) points.add(segment.join(' '));
  }
  function gates(tiles, type) {
    return tiles.map(({ row, col }) => '<g class="map-' + type + '" transform="translate(' + col + ' ' + (rows - 1 - row) + ')"><rect width=".96" height=".96"/>' +
      (type === 'entry' ? '<path d="m.27 .26 .26 .22-.26 .22m.24-.44.26.22-.26.22"/>' : '<path d="m.48 .19 .27 .1v.22q0 .16-.27.3-.27-.14-.27-.3v-.22z"/>') + '</g>').join('');
  }
  return '<svg class="briefing-map" viewBox="-.17 -.17 ' + (cols + .3) + ' ' + (rows + .3) + '" role="img" aria-label="' +
    escapeHtml(stage.code) + ' terrain, enemy routes, entry and defence tiles">' + cells +
    [...points].map(p => '<polyline class="map-route" points="' + p + '"/>').join('') +
    gates(spawnTiles, 'entry') + gates(objectiveTiles, 'goal') + devices + '</svg>';
}

/** Wording of the briefing's field notes, kept together. */
export const FIELD_TEXT = {
  heading: 'On this field',
  closed: 'Hatched ground',
  closedNote: 'Enemies pass, but no operator can be deployed there.',
  device: (name, count) => count > 1 ? name + ' ×' + count : name,
  deviceNote: 'Stage device, marked with a diamond.',
};

/** What a reader cannot tell from the map alone: closed ground, special tiles and the devices placed on it. */
export function fieldNotes(stage) {
  const { tileGrid, tileLegend } = stage.geometry, notes = [];
  const views = [...new Set(tileGrid.flat())].map(type => stageTileView(tileLegend[type]));
  if (views.some(view => view.kind === 'ground-closed')) notes.push(['closed', '', FIELD_TEXT.closed, FIELD_TEXT.closedNote]);
  const features = new Map(views.filter(view => view.feature).map(view => [view.feature.name + '|' + view.feature.description, view.feature]));
  for (const feature of features.values()) notes.push(['feature', feature.color, feature.name, feature.description]);
  const counts = new Map();
  for (const device of shownDevices(stage)) counts.set(device.name, (counts.get(device.name) ?? 0) + 1);
  for (const [name, count] of counts) notes.push(['device', '', FIELD_TEXT.device(name, count), FIELD_TEXT.deviceNote]);
  if (!notes.length) return '';
  return '<section class="field-notes" aria-label="' + FIELD_TEXT.heading + '"><h3>' + FIELD_TEXT.heading + '</h3><ul>' + notes.map(([type, tone, name, note]) =>
    '<li class="note-' + type + '"' + (tone ? ' style="--tone:' + tone + '"' : '') + '><b>' + escapeHtml(name) + '</b> <span>' + escapeHtml(note) + '</span></li>').join('') + '</ul></section>';
}
