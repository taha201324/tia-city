// Puddles for rain (GLSL patched into MeshStandardMaterial). A world-space value-noise mask picks
// puddle areas; inside them the surface becomes dark, nearly smooth and reflective, and the shape
// stays fixed in the world so puddles do not swim when the camera moves.
export const wetTime = { value: 0 };
// Horizon colour the puddles mirror (updated from the lighting code each frame).
export const puddleSky = { value: [0.6, 0.65, 0.7] };

export function applyPuddlePatch(material, wetUniform, { scale = 0.05, lo = 0.5, hi = 0.62, seed = 0 } = {}) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (previous) previous(shader, renderer);
    shader.uniforms.uWet = wetUniform;
    shader.uniforms.uWetTime = wetTime;
    shader.uniforms.uSkyTint = puddleSky;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vPuddleXZ;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 puddleWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          puddleWorld = instanceMatrix * puddleWorld;
        #endif
        puddleWorld = modelMatrix * puddleWorld;
        vPuddleXZ = puddleWorld.xz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uWet;
        uniform float uWetTime;
        uniform vec3 uSkyTint;
        varying vec2 vPuddleXZ;
        float puddleHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + ${seed.toFixed(1)}) * 43758.5453); }
        float puddleNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(puddleHash(i), puddleHash(i + vec2(1.0, 0.0)), u.x),
                     mix(puddleHash(i + vec2(0.0, 1.0)), puddleHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        // Expanding ripple rings from drop impacts: one random impact per 1.6 m cell, restarting every ~1.3 s.
        float puddleRipples(vec2 p) {
          vec2 cell = floor(p / 1.6);
          vec2 local = fract(p / 1.6) - 0.5;
          float phase = fract(uWetTime * 0.75 + puddleHash(cell + 7.0));
          vec2 centre = (vec2(puddleHash(cell + 1.0), puddleHash(cell + 2.0)) - 0.5) * 0.5;
          float d = length(local - centre);
          float ring = abs(d - phase * 0.42);
          return smoothstep(0.035, 0.0, ring) * (1.0 - phase);
        }
        float puddleMask() {
          vec2 p = vPuddleXZ * ${scale.toFixed(4)};
          float n = puddleNoise(p) * 0.6 + puddleNoise(p * 2.7 + 5.2) * 0.3 + puddleNoise(p * 7.1 + 1.3) * 0.1;
          return smoothstep(${lo.toFixed(3)}, ${hi.toFixed(3)}, n) * uWet;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float puddle = puddleMask();
        diffuseColor.rgb *= mix(1.0, 0.32, puddle);
        diffuseColor.rgb += vec3(0.16, 0.19, 0.23) * puddle * puddleRipples(vPuddleXZ);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.02, puddle);`)
      .replace('#include <opaque_fragment>', `
        // Fake planar reflection: puddles mirror the sky colour more strongly at grazing angles (Fresnel).
        float puddleFresnel = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
        outgoingLight = mix(outgoingLight, uSkyTint * 0.85 + vec3(0.1) * puddleRipples(vPuddleXZ), clamp(puddle * (0.3 + 0.65 * puddleFresnel), 0.0, 0.95));
        #include <opaque_fragment>`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.85, puddle);`);
  };
  material.onBeforeRender = () => { wetTime.value = (typeof window !== 'undefined' && window.__TIA_CAPTURE_MODE) ? 0.4 : performance.now() / 1000; };
  material.customProgramCacheKey = () => `puddle-${scale}-${lo}-${hi}-${seed}`;
  material.needsUpdate = true;
}
