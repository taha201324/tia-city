// Optional WebGPU rain (WGSL). Rain drops are simulated by a compute shader and drawn as screen-space
// streaks on a transparent overlay canvas, so tens of thousands of drops cost no CPU time. When WebGPU is
// not available (or anything fails) createGpuRain() resolves to null and the game keeps its WebGL rain.

const WGSL = /* wgsl */ `
struct Uniforms {
  viewProj : mat4x4<f32>,
  camPos   : vec4<f32>,
  params   : vec4<f32>, // dt, time, intensity, wind
  screen   : vec4<f32>, // width px, height px, streak width px, streak length m
};
@group(0) @binding(0) var<uniform> u : Uniforms;
// xyz world position, w fall speed. Vertex stages may not bind writable storage, so the same buffer is
// declared twice: read_write for the compute pass, read-only for drawing.
@group(0) @binding(1) var<storage, read_write> parts : array<vec4<f32>>;
@group(0) @binding(2) var<storage, read> partsRO : array<vec4<f32>>;

const BOX : f32 = 70.0;
const HEIGHT : f32 = 40.0;

fn wrapf(v : f32, b : f32) -> f32 { return v - b * floor(v / b + 0.5); }

@compute @workgroup_size(64)
fn simulate(@builtin(global_invocation_id) id : vec3<u32>) {
  let i = id.x;
  if (i >= arrayLength(&parts)) { return; }
  var p = parts[i];
  p.y = p.y - p.w * u.params.x;
  p.x = p.x + u.params.w * u.params.x;
  if (p.y < 0.0) { p.y = p.y + HEIGHT; }
  // Keep the rain volume centred on the camera: wrap x/z around it.
  p.x = u.camPos.x + wrapf(p.x - u.camPos.x, BOX);
  p.z = u.camPos.z + wrapf(p.z - u.camPos.z, BOX);
  parts[i] = p;
}

struct VOut {
  @builtin(position) pos : vec4<f32>,
  @location(0) alpha : f32,
};

@vertex
fn vs(@builtin(vertex_index) vi : u32, @builtin(instance_index) ii : u32) -> VOut {
  var out : VOut;
  out.pos = vec4<f32>(2.0, 2.0, 2.0, 1.0);
  out.alpha = 0.0;
  let p = partsRO[ii];
  let head = p.xyz;
  let tail = head + vec3<f32>(-u.params.w * 0.02, u.screen.w, 0.0);
  let ch = u.viewProj * vec4<f32>(head, 1.0);
  let ct = u.viewProj * vec4<f32>(tail, 1.0);
  if (ch.w < 0.2 || ct.w < 0.2) { return out; }
  let nh = ch.xy / ch.w;
  let nt = ct.xy / ct.w;
  let d = (nt - nh) * u.screen.xy * 0.5;
  let len = max(length(d), 0.0001);
  let dir = d / len;
  let perp = vec2<f32>(-dir.y, dir.x);
  // quad corners: (head-,head+,tail-, head+,tail+,tail-)
  var useTail = array<f32, 6>(0.0, 0.0, 1.0, 0.0, 1.0, 1.0);
  var side = array<f32, 6>(-1.0, 1.0, -1.0, 1.0, 1.0, -1.0);
  let base = mix(nh, nt, useTail[vi]);
  let offsetPx = perp * side[vi] * u.screen.z * 0.5;
  let ndc = base + offsetPx * 2.0 / u.screen.xy;
  out.pos = vec4<f32>(ndc, 0.5, 1.0);
  let dist = ch.w;
  out.alpha = u.params.z * (1.0 - smoothstep(8.0, 42.0, dist)) * smoothstep(0.4, 1.5, dist) * (1.0 - 0.5 * useTail[vi]);
  return out;
}

@fragment
fn fs(input : VOut) -> @location(0) vec4<f32> {
  let a = input.alpha * 0.32;
  return vec4<f32>(vec3<f32>(0.78, 0.85, 0.93) * a, a);
}
`;

export async function createGpuRain(host, maxParticles = 120000) {
  try {
    if (typeof navigator === 'undefined' || !navigator.gpu) return null;
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) return null;
    const device = await adapter.requestDevice();
    const canvas = document.createElement('canvas');
    canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:2;display:none';
    canvas.dataset.gpuRain = 'true';
    const context = canvas.getContext('webgpu');
    if (!context) return null;
    const format = navigator.gpu.getPreferredCanvasFormat();
    context.configure({ device, format, alphaMode: 'premultiplied' });
    host.append(canvas);

    const module = device.createShaderModule({ code: WGSL });
    const uniformBuffer = device.createBuffer({ size: 112, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const initial = new Float32Array(maxParticles * 4);
    for (let i = 0; i < maxParticles; i++) {
      initial[i * 4] = (Math.random() - 0.5) * 70;
      initial[i * 4 + 1] = Math.random() * 40;
      initial[i * 4 + 2] = (Math.random() - 0.5) * 70;
      initial[i * 4 + 3] = 17 + Math.random() * 9;
    }
    const particleBuffer = device.createBuffer({ size: initial.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(particleBuffer, 0, initial);

    const computeLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }
      ]
    });
    const renderLayout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
        { binding: 2, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' } }
      ]
    });
    const computeGroup = device.createBindGroup({ layout: computeLayout, entries: [
      { binding: 0, resource: { buffer: uniformBuffer } }, { binding: 1, resource: { buffer: particleBuffer } }] });
    const renderGroup = device.createBindGroup({ layout: renderLayout, entries: [
      { binding: 0, resource: { buffer: uniformBuffer } }, { binding: 2, resource: { buffer: particleBuffer } }] });

    const computePipeline = device.createComputePipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [computeLayout] }),
      compute: { module, entryPoint: 'simulate' }
    });
    const renderPipeline = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [renderLayout] }),
      vertex: { module, entryPoint: 'vs' },
      fragment: {
        module, entryPoint: 'fs',
        targets: [{ format, blend: {
          color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
          alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' }
        } }]
      },
      primitive: { topology: 'triangle-list' }
    });

    const rain = {
      failed: false,
      active: false,
      particles: maxParticles,
      update(camera, delta, active, { count = 40000, intensity = 1, wind = 2.2 } = {}) {
        if (rain.failed) return;
        if (!active) {
          if (rain.active) { canvas.style.display = 'none'; rain.active = false; }
          return;
        }
        if (!rain.active) { canvas.style.display = 'block'; rain.active = true; }
        const ratio = Math.min(devicePixelRatio || 1, 1.5);
        const width = Math.max(1, Math.round(innerWidth * ratio));
        const height = Math.max(1, Math.round(innerHeight * ratio));
        if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
        const n = Math.min(count, maxParticles);
        camera.updateMatrixWorld();
        const vp = new Float32Array(28);
        // projection * view, column-major like WGSL mat4x4.
        const a = camera.projectionMatrix.elements, b = camera.matrixWorldInverse.elements;
        for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
          let sum = 0;
          for (let k = 0; k < 4; k++) sum += a[k * 4 + r] * b[c * 4 + k];
          vp[c * 4 + r] = sum;
        }
        vp[16] = camera.position.x; vp[17] = camera.position.y; vp[18] = camera.position.z; vp[19] = 1;
        vp[20] = Math.min(delta, 0.05); vp[21] = performance.now() / 1000; vp[22] = intensity; vp[23] = wind;
        vp[24] = width; vp[25] = height; vp[26] = 1.4 * ratio; vp[27] = 0.55;
        device.queue.writeBuffer(uniformBuffer, 0, vp);
        const encoder = device.createCommandEncoder();
        const compute = encoder.beginComputePass();
        compute.setPipeline(computePipeline);
        compute.setBindGroup(0, computeGroup);
        compute.dispatchWorkgroups(Math.ceil(n / 64));
        compute.end();
        const pass = encoder.beginRenderPass({ colorAttachments: [{
          view: context.getCurrentTexture().createView(), clearValue: { r: 0, g: 0, b: 0, a: 0 }, loadOp: 'clear', storeOp: 'store' }] });
        pass.setPipeline(renderPipeline);
        pass.setBindGroup(0, renderGroup);
        pass.draw(6, n);
        pass.end();
        device.queue.submit([encoder.finish()]);
      },
      dispose() { canvas.remove(); particleBuffer.destroy(); uniformBuffer.destroy(); rain.failed = true; }
    };
    device.lost.then(() => { rain.failed = true; canvas.style.display = 'none'; });
    device.addEventListener('uncapturederror', event => {
      console.warn('GPU rain disabled:', event.error?.message);
      rain.failed = true;
      canvas.style.display = 'none';
    });
    return rain;
  } catch (error) {
    console.warn('WebGPU rain unavailable, using WebGL rain:', error?.message || error);
    return null;
  }
}
