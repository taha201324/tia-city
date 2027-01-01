// Normalize persisted game state before any feature reads from it.
export function normalizeSaveData(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return Object.create(null);
  return Object.assign(Object.create(null), value);
}
