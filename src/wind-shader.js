// Wind sway for instanced trees (GLSL patched into the glTF materials). Bending grows with the
// square of the height above the ground so trunks stay planted and crowns move; each instance gets
// its own phase from its world position so trees do not sway in lockstep.
export const windUniforms = { uTime: { value: 0 }, uStrength: { value: 0.35 } };

export function applyWindSway(material, sourceHeight) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uWindTime = windUniforms.uTime;
    shader.uniforms.uWindStrength = windUniforms.uStrength;
    shader.uniforms.uTreeHeight = { value: sourceHeight };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;\nuniform float uTreeHeight;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float windH = clamp(transformed.y / uTreeHeight, 0.0, 1.0);
        float windBend = windH * windH;
        float windPhase = 0.0;
        #ifdef USE_INSTANCING
          windPhase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.53;
        #endif
        float gust = sin(uWindTime * 0.9 + windPhase) * 0.6 + sin(uWindTime * 2.3 + windPhase * 1.7) * 0.4;
        float flutter = sin(uWindTime * 6.0 + transformed.x * 4.0 + transformed.z * 3.0 + windPhase) * 0.15;
        transformed.x += (gust + flutter) * 0.035 * uWindStrength * uTreeHeight * windBend;
        transformed.z += (gust * 0.6 - flutter) * 0.025 * uWindStrength * uTreeHeight * windBend;`);
  };
  material.customProgramCacheKey = () => 'tree-wind';
  material.needsUpdate = true;
}
