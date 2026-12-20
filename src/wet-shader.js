// Puddles for rain (GLSL patched into MeshStandardMaterial). A world-space value-noise mask picks
// puddle areas; inside them the surface becomes dark, nearly smooth and reflective, and the shape
// stays fixed in the world so puddles do not swim when the camera moves.
export function applyPuddlePatch(material, wetUniform, { scale = 0.05, lo = 0.5, hi = 0.62, seed = 0 } = {}) {
  const previous = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (previous) previous(shader, renderer);
    shader.uniforms.uWet = wetUniform;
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
        varying vec2 vPuddleXZ;
        float puddleHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + ${seed.toFixed(1)}) * 43758.5453); }
        float puddleNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(puddleHash(i), puddleHash(i + vec2(1.0, 0.0)), u.x),
                     mix(puddleHash(i + vec2(0.0, 1.0)), puddleHash(i + vec2(1.0, 1.0)), u.x), u.y);
        }
        float puddleMask() {
          vec2 p = vPuddleXZ * ${scale.toFixed(4)};
          float n = puddleNoise(p) * 0.6 + puddleNoise(p * 2.7 + 5.2) * 0.3 + puddleNoise(p * 7.1 + 1.3) * 0.1;
          return smoothstep(${lo.toFixed(3)}, ${hi.toFixed(3)}, n) * uWet;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float puddle = puddleMask();
        diffuseColor.rgb *= mix(1.0, 0.32, puddle);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.02, puddle);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.85, puddle);`);
  };
  material.customProgramCacheKey = () => `puddle-${scale}-${lo}-${hi}-${seed}`;
  material.needsUpdate = true;
}
