// @ts-check
// Batch distance / LOD helpers. Uses the Rust WebAssembly module (rust/tia-sim) when it can be
// loaded and falls back to an identical JavaScript implementation otherwise.

function jsWithinRadius(xz, count, cx, cz, radius, out) {
  const r2 = radius * radius;
  let visible = 0;
  for (let i = 0; i < count; i++) {
    const dx = xz[i * 2] - cx;
    const dz = xz[i * 2 + 1] - cz;
    const inside = dx * dx + dz * dz < r2 ? 1 : 0;
    out[i] = inside;
    visible += inside;
  }
  return visible;
}

function jsLodBands(xz, count, cx, cz, near, mid, far, out) {
  const n2 = near * near, m2 = mid * mid, f2 = far * far;
  for (let i = 0; i < count; i++) {
    const dx = xz[i * 2] - cx;
    const dz = xz[i * 2 + 1] - cz;
    const d2 = dx * dx + dz * dz;
    out[i] = d2 < n2 ? 0 : d2 < m2 ? 1 : d2 < f2 ? 2 : 3;
  }
}

export async function loadSim(url) {
  const fallback = { backend: 'js', withinRadius: jsWithinRadius, lodBands: jsLodBands };
  try {
    /** @type {BufferSource} */
    let bytes;
    if (typeof window === 'undefined') {
      const { readFile } = await import('node:fs/promises');
      bytes = await readFile(url);
    } else {
      const response = await fetch(url);
      if (!response.ok) return fallback;
      bytes = await response.arrayBuffer();
    }
    const { instance } = await WebAssembly.instantiate(bytes, {});
    /** @type {{ memory: WebAssembly.Memory, tia_alloc(bytes: number): number, tia_free(ptr: number, bytes: number): void, tia_within_radius(xz: number, count: number, cx: number, cz: number, radius: number, out: number): number, tia_lod_bands(xz: number, count: number, cx: number, cz: number, near: number, mid: number, far: number, out: number): void }} */
    const ex = /** @type {any} */ (instance.exports);
    let capacity = 0, xzPtr = 0, outPtr = 0;
    const ensure = count => {
      if (count <= capacity) return;
      if (xzPtr) { ex.tia_free(xzPtr, capacity * 8); ex.tia_free(outPtr, capacity); }
      capacity = Math.max(count, 256);
      xzPtr = ex.tia_alloc(capacity * 8);
      outPtr = ex.tia_alloc(capacity);
    };
    const upload = (xz, count) => {
      ensure(count);
      new Float32Array(ex.memory.buffer, xzPtr, count * 2).set(xz.subarray ? xz.subarray(0, count * 2) : xz.slice(0, count * 2));
    };
    const download = (out, count) => out.set(new Uint8Array(ex.memory.buffer, outPtr, count));
    return {
      backend: 'wasm',
      withinRadius(xz, count, cx, cz, radius, out) {
        upload(xz, count);
        const visible = ex.tia_within_radius(xzPtr, count, cx, cz, radius, outPtr);
        download(out, count);
        return visible;
      },
      lodBands(xz, count, cx, cz, near, mid, far, out) {
        upload(xz, count);
        ex.tia_lod_bands(xzPtr, count, cx, cz, near, mid, far, outPtr);
        download(out, count);
      }
    };
  } catch {
    return fallback;
  }
}
