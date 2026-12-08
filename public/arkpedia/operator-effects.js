// SPDX-License-Identifier: GPL-3.0-or-later
// Original battle effects in the operator page viewer. Recovered by
// tools/arkpedia/extract-operator-effects.mjs and played by the native effect
// player at the chibi's OnAttack events. Placement is local: the start effect at
// the operator, the hit effect one tile (melee) or two (ranged) ahead, and a
// projectile (trail) between them.
import * as T from '/vendor/three.module.js';
import {createNativeEffectLibrary} from './native-effect-player.js';
import {createEffectTrajectory} from '/shared/arkpedia/native-effect-trail.js';
import {createNativeStageCamera} from './native-stage-camera.js';
import {relaxSubEmitters} from '/shared/arkpedia/native-sub-emitter-relax.js';

const BASE = '/arkpedia-native-effects/', TILT = 28 * Math.PI / 180, HIT_HEIGHT = 0.4, LIFE = 2.5, FLIGHT = 0.25;

export async function createEffectsOverlay(stage, entry) {
  const dir = BASE + entry.key + '/';
  const get = async file => { const r = await fetch(dir + file); if (!r.ok) throw Error(`${r.status} ${dir + file}`); return r; };
  const pack = relaxSubEmitters(await new Response((await get('native-effects.bin')).body
    .pipeThrough(new DecompressionStream('gzip'))).json());
  const [animations, shaders] = await Promise.all(['native-animations.json', 'native-shaders.json'].map(f => get(f).then(r => r.json())));
  const library = createNativeEffectLibrary({three: T, pack, animations, shaders,
    loadTexture: e => new T.TextureLoader().loadAsync(dir + e.path)});
  const renderer = new T.WebGLRenderer({alpha: true, antialias: true});
  renderer.setPixelRatio(Math.min(2, globalThis.devicePixelRatio || 1));
  renderer.setClearColor(0, 0);
  renderer.domElement.style.pointerEvents = 'none';
  stage.append(renderer.domElement);
  // A board-space camera (x column, y row, z height) like the battle's, bridged to effect space.
  const board = new T.OrthographicCamera(), bridge = createNativeStageCamera(T), scene = new T.Scene(), live = new Set();
  board.up.set(0, Math.cos(TILT), Math.sin(TILT));
  board.position.set(0, -Math.sin(TILT) * 20, Math.cos(TILT) * 20);
  board.lookAt(0, 0, 0);
  board.near = 0.1; board.far = 60;
  let camera = null, raf = 0, closed = false;

  function frame(now) {
    raf = 0;
    if (closed || !camera) return;
    for (const e of live) {
      const t = Math.max(0, now - e.born) / 1000; // a frame can start before a spawn it draws
      if (t > Math.min(LIFE, e.fx.timeWindow)) { scene.remove(e.fx.group); e.fx.dispose(); live.delete(e); continue; }
      try { e.fx.update(t, {camera, clip: e.clip, trajectory: e.trajectory}); }
      catch (error) { console.warn('Original effect stopped', e.fx.name, error); scene.remove(e.fx.group); e.fx.dispose(); live.delete(e); }
    }
    renderer.render(scene, camera);
    if (live.size) raf = requestAnimationFrame(frame);
  }
  async function spawn(root, samples) {
    const fx = await library.create(root, {allowBlocked: true});
    if (closed) { fx.dispose(); return; }
    scene.add(fx.group);
    live.add({fx, clip: fx.pose.instances[0]?.clip ?? null, born: performance.now(),
      trajectory: createEffectTrajectory(samples)});
    raf ||= requestAnimationFrame(frame);
  }
  // Roots for the playing clip: skill N's start/hit effects in its skill clips, attack 1's otherwise.
  function rootsFor(clip, kind) {
    const skill = /skill/i.test(clip) ? clip.match(/\d/)?.[0] ?? '1' : null;
    const pick = base => entry.roots.filter(r => new RegExp(`^${entry.key}_${base}_${kind}(_\\w+)?$`).test(r));
    return (skill && pick(`skill_0${skill}`).length ? pick(`skill_0${skill}`) : pick('attack_01'));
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
      const play = (kind, samples) => { for (const root of rootsFor(clip, kind)) spawn(root, samples).catch(e => console.warn('Original effect unavailable', root, e)); };
      play('start', [{time: 0, position: [0, 0, 0]}]);
      // Projectiles (trail roots) fly from the operator to the target.
      play('trail', [{time: 0, position: [0, HIT_HEIGHT, 0]}, {time: FLIGHT, position: [reach, HIT_HEIGHT, 0]}]);
      play('hit', [{time: 0, position: [reach, HIT_HEIGHT, 0]}]);
    },
    clear() { for (const e of live) { scene.remove(e.fx.group); e.fx.dispose(); } live.clear(); renderer.clear(); },
    dispose() { closed = true; cancelAnimationFrame(raf); this.clear(); library.dispose(); renderer.dispose(); renderer.domElement.remove(); },
  };
}
