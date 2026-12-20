// @ts-check
// Hybrid renderer selection: WebGPU where the device exposes a working adapter, WebGL2 otherwise.
// The production game still renders with WebGL2 (GLSL shaders); this module drives the WebGPU prototype
// and is the single place that decides which backend a future TSL/WGSL path may use.
export function chooseBackend({ hasNavigatorGpu, adapterAvailable, hasWebgl2 }) {
  if (hasNavigatorGpu && adapterAvailable) return { backend: 'webgpu', reason: 'WebGPU adapter available' };
  if (hasWebgl2) return { backend: 'webgl2', reason: hasNavigatorGpu ? 'WebGPU adapter unavailable' : 'navigator.gpu missing' };
  return { backend: 'none', reason: 'neither WebGPU nor WebGL2 available' };
}

export async function detectBackend(nav = globalThis.navigator, doc = globalThis.document) {
  let adapterAvailable = false;
  if (nav && nav.gpu) {
    try { adapterAvailable = Boolean(await nav.gpu.requestAdapter()); } catch { adapterAvailable = false; }
  }
  let hasWebgl2 = false;
  try { hasWebgl2 = Boolean(doc && doc.createElement('canvas').getContext('webgl2')); } catch { hasWebgl2 = false; }
  return chooseBackend({ hasNavigatorGpu: Boolean(nav && nav.gpu), adapterAvailable, hasWebgl2 });
}
