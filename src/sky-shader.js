// Custom analytic sky (GLSL). Gradient from horizon to zenith, a warm band around the sun's azimuth
// at golden hour, Mie-like glow and a sun/moon disc. The horizon colour is the same colour the scene
// fog uses, so distant buildings blend into the sky instead of showing a seam.
import * as THREE from 'three';

const vertexShader = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = clip.xyww; // pin to the far plane
  }
`;

const fragmentShader = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uGolden;
  uniform float uGlow;
  uniform float uDisc;
  varying vec3 vDir;

  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y, 0.0, 1.0);
    vec3 col = mix(uHorizon, uZenith, pow(h, 0.42));
    // Below the horizon keep the horizon colour so there is never a black gap.
    if (dir.y < 0.0) col = uHorizon;

    float mu = max(dot(dir, normalize(uSunDir)), 0.0);
    // Warm band hugging the horizon on the sun's side of the sky.
    vec2 azDir = normalize(dir.xz + 1e-5);
    vec2 sunFlat = normalize(uSunDir.xz + 1e-5);
    float side = pow(max(dot(azDir, sunFlat), 0.0), 2.5);
    float band = pow(1.0 - h, 6.0);
    vec3 orange = vec3(1.0, 0.42, 0.14);
    col = mix(col, orange * 1.35, clamp(uGolden * side * band * 0.75, 0.0, 0.9));
    // Scattering glow around the sun and the disc itself.
    float glow = pow(mu, 6.0) * 0.30 + pow(mu, 48.0) * 0.9;
    col += uSunColor * glow * uGlow * (0.35 + uGolden * 0.9);
    col += uSunColor * smoothstep(0.99965, 0.99985, mu) * uDisc;

    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSky() {
  const material = new THREE.ShaderMaterial({
    name: 'TiaSky',
    vertexShader,
    fragmentShader,
    uniforms: {
      uZenith: { value: new THREE.Color(0x2e73c9) },
      uHorizon: { value: new THREE.Color(0xc4d6e8) },
      uSunColor: { value: new THREE.Color(0xfff2de) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.3) },
      uGolden: { value: 0 },
      uGlow: { value: 1 },
      uDisc: { value: 6 }
    },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1000;
  mesh.scale.setScalar(380);
  mesh.onBeforeRender = (_renderer, _scene, camera) => mesh.position.copy(camera.position);
  return mesh;
}
