// Ambient types for the type-checked (JSDoc) modules.
interface Window { __TIA_CAPTURE_MODE?: boolean }
interface Navigator { gpu?: { requestAdapter(): Promise<unknown | null> } }
declare module 'node:fs/promises' { export function readFile(path: string): Promise<ArrayBuffer>; }
