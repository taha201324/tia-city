// Loader for self-contained graphics modules. See src/gfx/README.md.
// A module that fails to load or throws is removed; the game keeps running.
import * as THREE from 'three';
import { ENABLED } from './enabled.js';

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGfx({ scene, camera, city, names = ENABLED }) {
  const root = new THREE.Group();
  root.name = 'gfx';
  root.visible = false;
  scene.add(root);
  const modules = [];
  const errors = [];
  let loading = null;
  let elapsed = 0;

  const fail = (name, error) => {
    errors.push(name + ': ' + (error?.message || error));
    console.warn('gfx module disabled:', name, error);
  };

  async function load() {
    // fetch all files together (one by one, each would wait for a frame), then build in order
    const files = names.map((name) => import('./' + name + '.js'));
    files.forEach((file) => file.catch(() => {}));
    for (const [index, name] of names.entries()) {
      const group = new THREE.Group();
      group.name = 'gfx-' + name;
      try {
        const module = await files[index];
        const instance = module.create({ THREE, group, city, camera, random: seeded(1000 + index) }) || {};
        root.add(group);
        modules.push({ name, group, instance });
      } catch (error) {
        fail(name, error);
      }
    }
  }

  return {
    errors,
    modules,
    get ready() { return loading; },
    update(delta, state) {
      // Economy stays light and visual tests keep their baseline: modules are not even built there.
      const show = state.quality > 0 && !state.indoors && !window.__TIA_CAPTURE_MODE;
      root.visible = show;
      if (!show) return;
      if (!loading) loading = load();
      elapsed += delta;
      for (let i = modules.length - 1; i >= 0; i--) {
        const { name, group, instance } = modules[i];
        try {
          instance.update?.(delta, { ...state, elapsed, camera });
        } catch (error) {
          root.remove(group);
          modules.splice(i, 1);
          fail(name, error);
        }
      }
    }
  };
}
