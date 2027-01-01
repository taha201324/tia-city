// Tracks keyboard and feature-event handlers by their owning module.
export function createInputRegistry() {
  let owner = null;
  const keys = new Map();
  const listeners = new Map();

  function removeOwner(name) {
    for (const [code, binding] of keys) {
      if (binding.owner === name) keys.delete(code);
    }
    for (const [event, entries] of listeners) {
      const remaining = entries.filter((entry) => entry.owner !== name);
      if (remaining.length) listeners.set(event, remaining);
      else listeners.delete(event);
    }
  }

  return {
    setOwner(name) {
      owner = name;
    },
    onKey(code, handler) {
      keys.set(code, { owner, handler });
    },
    on(event, handler) {
      const entries = listeners.get(event) || [];
      entries.push({ owner, handler });
      listeners.set(event, entries);
    },
    getKey(code) {
      return keys.get(code) || null;
    },
    emit(event, detail, onError = () => {}) {
      for (const entry of [...(listeners.get(event) || [])]) {
        // A preceding handler may have disabled this owner's feature.
        if (!(listeners.get(event) || []).includes(entry)) continue;
        try {
          entry.handler(detail);
        } catch (error) {
          removeOwner(entry.owner);
          onError(entry.owner, error);
        }
      }
    },
    removeOwner
  };
}

export function removeOwnedModule(modules, name) {
  const index = modules.findIndex((module) => module.name === name);
  if (index < 0) return false;
  modules.splice(index, 1);
  return true;
}

export function activeModuleSnapshot(modules) {
  return [...modules].reverse();
}

export function isModuleRegistered(modules, candidate) {
  return modules.includes(candidate);
}
