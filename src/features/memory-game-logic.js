// Pure rules for the four-symbol memory kiosk.
export const MEMORY_SEQUENCE_LENGTH = 4;
export const MEMORY_SYMBOL_COUNT = 4;

export function createMemorySequence(random = Math.random, length = MEMORY_SEQUENCE_LENGTH) {
  const size = Number.isFinite(length) ? Math.max(0, Math.min(32, Math.floor(length))) : MEMORY_SEQUENCE_LENGTH;
  return Array.from({ length: size }, () => {
    const sample = Number(random());
    if (!Number.isFinite(sample)) return 0;
    return Math.min(MEMORY_SYMBOL_COUNT - 1, Math.max(0, Math.floor(sample * MEMORY_SYMBOL_COUNT)));
  });
}

export function matchesMemoryEntry(sequence, index, entry) {
  return Array.isArray(sequence) && Number.isInteger(index) && index >= 0
    && index < sequence.length && Number.isInteger(entry) && sequence[index] === entry;
}
