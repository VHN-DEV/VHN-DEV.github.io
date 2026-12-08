// SPDX-License-Identifier: GPL-3.0-or-later
// Operators' original battle effects, recovered by tools/arkpedia/extract-operator-effects.mjs
// and played by the native effect player: in the operator page viewer at the chibi's
// OnAttack events, and on the stage at each attack. Placement is local: the start
// effect at the operator, the hit effect at the target, a projectile (trail) flying
// between them, all turned towards the target (mirrored when it is to the left).
import * as T from '/vendor/three.module.js';
import {createNativeEffectLibrary} from './native-effect-player.js';
import {createEffectPlacement} from '/shared/arkpedia/native-effect-placement.js';
import {createNativeStageCamera} from './native-stage-camera.js';
import {relaxSubEmitters} from '/shared/arkpedia/native-sub-emitter-relax.js';

const BASE = '/arkpedia-native-effects/', TILT = 28 * Math.PI / 180, HIT_HEIGHT = 0.4, LIFE = 2.5, FLIGHT = 0.25;

let index = null;
export function effectIndex() {
  index ??= fetch(BASE + 'index.json').then(r => r.ok ? r.json() : {operators: {}}).catch(() => ({operators: {}}));
  return index;
}

// One operator's effects: the library, its live instances and their clock (seconds).
async function createEffectPlayer(entry) {
  const dir = BASE + entry.key + '/';
  const get = async file => { const r = await fetch(dir + file); if (!r.ok) throw Error(`${r.status} ${dir + file}`); return r; };
  const pack = relaxSubEmitters(await new Response((await get('native-effects.bin')).body
    .pipeThrough(new DecompressionStream('gzip'))).json());
  const [animations, shaders] = await Promise.all(['native-animations.json', 'native-shaders.json'].map(f => get(f).then(r => r.json())));
  const library = createNativeEffectLibrary({three: T, pack, animations, shaders,
    loadTexture: e => new T.TextureLoader().loadAsync(dir + e.path)});
  const scene = new T.Scene(), live = new Set();
  let closed = false;
  // Roots of one kind for skill N (its clips, or the battle while it is active), else for the
  // first attack. Any prefix and either order (attack_01_hit, attack_hit_01, skill2_hit);
  // facing variants (_up, _down, _back...) only when a root has no plain form.
  function rootsFor(clip, kind, fallback = true) {
    const skill = /skill/i.test(clip ?? '') ? clip.match(/\d/)?.[0] ?? '1' : null;
    const pick = base => {
      const all = entry.roots.filter(r => new RegExp(`(^|_)${base}_${kind}(_\\w+)?$`).test(r));
      const plain = all.filter(r => !/_(up|down|back|front|left|right)(_|$)/.test(r));
      return plain.length ? plain : all;
    };
    const own = skill ? pick(`skill_?0?${skill}`) : [];
    return own.length || !fallback ? own : pick('attack(_01)?');
  }
  async function spawn(root, samples, born) {
    const fx = await library.create(root, {allowBlocked: true});
    if (closed) { fx.dispose(); return; }
    scene.add(fx.group);
    live.add({fx, born, clip: fx.pose.instances[0]?.clip ?? null, placement: createEffectPlacement(samples)});
  }
  const drop = e => { scene.remove(e.fx.group); e.fx.dispose(); live.delete(e); };
  return {
    scene,
    get size() { return live.size; },
    // from/to: source-space points [column, height, row]; now: the caller's clock. Settles once spawned.
    // clips: the clip (skill) naming each kind's roots, {start, trail, hit}, or one for all.
    attack(clips, from, to, now) {
      const named = clips && typeof clips === 'object' ? clips : {start: clips, trail: clips, hit: clips};
      const dx = to[0] - from[0], dz = to[2] - from[2], left = dx < 0;
      const angle = left ? Math.PI - Math.atan2(dz, dx) : -Math.atan2(dz, dx);
      const frame = position => ({position, rotation: [0, Math.sin(angle / 2), 0, Math.cos(angle / 2)], scale: [left ? -1 : 1, 1, 1]});
      const hit = [to[0], to[1] + HIT_HEIGHT, to[2]], spawns = [];
      const play = (kind, samples) => { for (const root of rootsFor(named[kind], kind))
        spawns.push(spawn(root, samples, now).catch(e => console.warn('Original effect unavailable', root, e))); };
      play('start', [{time: 0, ...frame(from)}]);
      play('trail', [{time: 0, ...frame([from[0], from[1] + HIT_HEIGHT, from[2]])}, {time: FLIGHT, ...frame(hit)}]);
      play('hit', [{time: 0, ...frame(hit)}]);
      return Promise.all(spawns);
    },
    // A skill's own start effect at the operator when it activates (nothing for a skill without one).
    cast(clip, at, now) {
      return Promise.all(rootsFor(clip, 'start', false).map(root => spawn(root,
        [{time: 0, position: at, rotation: [0, 0, 0, 1], scale: [1, 1, 1]}], now).catch(e => console.warn('Original effect unavailable', root, e))));
    },
    update(now, camera) {
      for (const e of live) {
        const t = Math.max(0, now - e.born); // a frame can start before a spawn it draws
        if (t > Math.min(LIFE, e.fx.timeWindow)) { drop(e); continue; }
        try { e.fx.update(t, {camera, clip: e.clip, placement: e.placement}); }
        catch (error) { console.warn('Original effect stopped', e.fx.name, error); drop(e); }
      }
    },
    clear() { for (const e of live) drop(e); },
    dispose() { closed = true; this.clear(); library.dispose(); },
  };
}

// The operator page viewer: its own canvas over the chibi, a battle-tilted orthographic camera.
export async function createEffectsOverlay(stage, entry) {
  const player = await createEffectPlayer(entry);
  const renderer = new T.WebGLRenderer({alpha: true, antialias: true});
  renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
  renderer.setClearColor(0, 0);
  renderer.domElement.style.pointerEvents = 'none';
  stage.append(renderer.domElement);
  // A board-space camera (x column, y row, z height) like the battle's, bridged to effect space.
  const board = new T.OrthographicCamera(), bridge = createNativeStageCamera(T);
  board.up.set(0, Math.cos(TILT), Math.sin(TILT));
  board.position.set(0, -Math.sin(TILT) * 20, Math.cos(TILT) * 20);
  board.lookAt(0, 0, 0);
  board.near = 0.1; board.far = 60;
  let camera = null, raf = 0, closed = false;
  function frame(now) {
    raf = 0;
    if (closed || !camera) return;
    player.update(now / 1000, camera);
    renderer.render(player.scene, camera);
    if (player.size) raf = requestAnimationFrame(frame);
  }
  return {
    // feet: the operator's ground point in stage pixels; unit: pixels per tile.
    place(feetX, feetY, unit) {
      const {width, height} = stage.getBoundingClientRect();
      renderer.setSize(width, height, false);
      Object.assign(board, {left: -feetX / unit, right: (width - feetX) / unit, top: feetY / unit, bottom: -(height - feetY) / unit});
      board.updateProjectionMatrix();
      camera = bridge.sync(board);
    },
    attack(clip, reach) {
      player.attack(clip, [0, 0, 0], [reach, 0, 0], performance.now() / 1000)
        .then(() => { if (!closed) raf ||= requestAnimationFrame(frame); });
    },
    clear() { player.clear(); renderer.clear(); },
    dispose() { closed = true; cancelAnimationFrame(raf); player.dispose(); renderer.dispose(); renderer.domElement.remove(); },
  };
}

// The stage: a native effect pass with the stage camera, timed by the battle clock, on its
// own transparent canvas right above `above` (the units' canvas), so effects cover the units
// as in the game. ids: the squad's operators that have recovered effects.
export async function loadOperatorStageEffects({ids, heightAt, above}) {
  const {operators} = await effectIndex();
  const players = new Map(await Promise.all(ids.map(async id => [id, await createEffectPlayer(operators[id])])));
  const bridge = createNativeStageCamera(T), overlay = new T.WebGLRenderer({alpha: true, antialias: true}), size = new T.Vector2();
  overlay.autoClear = false;
  overlay.setClearColor(0, 0);
  overlay.domElement.setAttribute('aria-hidden', 'true');
  above.after(overlay.domElement);
  let clock = 0, drawn = false;
  const ground = unit => [unit.x, heightAt(Math.round(unit.y), Math.round(unit.x)), unit.y];
  return {
    update(battle) { clock = battle?.time ?? 0; },
    // skill: the number of the operator's active skill, or 0. Its start plays once, at activation.
    attack(unit, target, skill = 0) {
      const clip = skill ? 'Skill_' + skill : null;
      players.get(unit.defId)?.attack({start: null, trail: clip, hit: clip}, ground(unit), ground(target), clock);
    },
    cast(unit, skill) { players.get(unit.defId)?.cast('Skill_' + skill, ground(unit), clock); },
    render(three, stageCamera) {
      const busy = [...players.values()].some(player => player.size);
      if (!busy && !drawn) return;
      if (overlay.getPixelRatio() !== three.getPixelRatio()) overlay.setPixelRatio(three.getPixelRatio());
      three.getSize(size);
      if (!overlay.getSize(new T.Vector2()).equals(size)) overlay.setSize(size.x, size.y, false);
      const camera = bridge.sync(stageCamera);
      overlay.clear();
      for (const player of players.values()) if (player.size) { player.update(clock, camera); overlay.render(player.scene, camera); }
      drawn = busy;
    },
    clear() { for (const player of players.values()) player.clear(); overlay.clear(); drawn = false; },
    dispose() { for (const player of players.values()) player.dispose(); players.clear(); overlay.dispose(); overlay.domElement.remove(); },
  };
}
