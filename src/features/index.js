// Loader for self-contained game features. See src/features/README.md.
// A feature that fails to load or throws is removed; the game keeps running.
import * as THREE from 'three';
import { ENABLED } from './enabled.js';
import { normalizeSaveData } from './save-data.js';
import { createInputRegistry, removeOwnedModule, activeModuleSnapshot, isModuleRegistered } from './input-registry.js';
import { featureHudVisible } from './hud-visibility.js';

const SAVE_KEY = 'tia-city-save-v1';

function createStore() {
  let data = {};
  try { data = normalizeSaveData(JSON.parse(localStorage.getItem(SAVE_KEY))); } catch {}
  return {
    get: (key, fallback) => (Object.prototype.hasOwnProperty.call(data, key) ? data[key] : fallback),
    set(key, value) {
      data[key] = value;
      try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch {}
    }
  };
}

export function createFeatures({ scene, player, city, life, toast, names = ENABLED }) {
  const hud = document.createElement('div');
  hud.id = 'features';
  (document.querySelector('#hud') || document.body).appendChild(hud);
  // one tidy column for small readouts, under the key help and above the control panel
  const style = document.createElement('style');
  style.textContent = '#features [hidden]{display:none!important}' +
    '#features-dock{position:fixed;top:132px;right:24px;width:220px;max-height:calc(100vh - 500px);overflow:hidden;display:flex;flex-direction:column;align-items:flex-end;gap:6px;direction:rtl;pointer-events:none}' +
    '.feature-chip{padding:5px 11px;border-radius:10px;background:#101923cc;border:1px solid #ffffff1f;color:#fff;font-size:12px;line-height:1.7;white-space:nowrap}';
  const dock = document.createElement('div');
  dock.id = 'features-dock';
  hud.append(style, dock);
  const chip = () => {
    const element = document.createElement('div');
    element.className = 'feature-chip';
    element.dir = 'rtl';
    dock.appendChild(element);
    return element;
  };
  const inputs = createInputRegistry();
  const modules = [];
  const errors = [];
  let active = false;

  const game = {
    THREE, scene, player, city, life, toast, hud, dock, chip,
    save: createStore(),
    // shared between features, e.g. the mission target shown on the minimap
    shared: {},
    onKey: (code, handler) => inputs.onKey(code, handler),
    on: (event, handler) => inputs.on(event, handler),
    emit: (event, detail) => inputs.emit(event, detail, (name, error) => disableFeature(name, error))
  };

  const fail = (name, error) => {
    errors.push(name + ': ' + (error?.message || error));
    console.warn('feature disabled:', name, error);
  };

  const disableFeature = (name, error) => {
    if (name) {
      inputs.removeOwner(name);
      removeOwnedModule(modules, name);
    }
    fail(name || 'unknown feature', error);
  };

  addEventListener('keydown', (event) => {
    if (!active || event.repeat) return;
    const binding = inputs.getKey(event.code);
    if (!binding) return;
    try { binding.handler(); }
    catch (error) {
      disableFeature(binding.owner, error);
    }
  });

  const ready = (async () => {
    const files = names.map((name) => import('./' + name + '.js'));
    files.forEach((file) => file.catch(() => {}));
    for (const [index, name] of names.entries()) {
      inputs.setOwner(name);
      try {
        const module = await files[index];
        modules.push({ name, instance: module.create(game) || {} });
      } catch (error) {
        inputs.removeOwner(name);
        fail(name, error);
      } finally {
        inputs.setOwner(null);
      }
    }
  })();

  return {
    game,
    errors,
    modules,
    ready,
    update(delta, state) {
      active = Boolean(state.playing);
      // Keep feature overlays and their world markers out of pause, start and settings screens.
      const visible = featureHudVisible(active, window.__TIA_CAPTURE_MODE);
      hud.hidden = !visible;
      for (const object of Object.values(game.shared.objects || {})) object.visible = visible && !state.indoors;
      if (!active || hud.hidden) return;
      // A feature event can disable another module during this frame. Iterate a
      // stable snapshot and skip removed modules so array splices cannot duplicate
      // one update or accidentally skip its neighbours.
      for (const module of activeModuleSnapshot(modules)) {
        if (!isModuleRegistered(modules, module)) continue;
        const { name, instance } = module;
        try {
          instance.update?.(delta, state);
        } catch (error) {
          disableFeature(name, error);
        }
      }
    }
  };
}
