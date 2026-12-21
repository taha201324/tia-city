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
  uniform float uTime;
  uniform float uCover;
  uniform vec3 uCloudShade;
  varying vec3 vDir;

  float cloudHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float cloudNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(cloudHash(i), cloudHash(i + vec2(1.0, 0.0)), u.x),
               mix(cloudHash(i + vec2(0.0, 1.0)), cloudHash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float cloudFbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * cloudNoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
    return v;
  }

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

    // Drifting cloud layer projected on a plane above the viewer; thins out towards the horizon.
    if (dir.y > 0.02) {
      vec2 cp = dir.xz / (dir.y + 0.12) * 0.9 + vec2(uTime * 0.012, uTime * 0.006);
      float density = cloudFbm(cp);
      float cloud = smoothstep(1.0 - uCover, 1.0 - uCover + 0.28, density);
      cloud *= smoothstep(0.02, 0.22, dir.y);
      // Sun-facing edges are bright (and orange at golden hour), the underside takes the shade colour.
      float lit = clamp(pow(mu, 2.0) * 0.9 + (1.0 - cloudFbm(cp + normalize(uSunDir.xz + 1e-5) * 0.12 + 3.1)) * 0.5, 0.0, 1.0);
      vec3 cloudColour = mix(uCloudShade, mix(vec3(1.0), uSunColor * 1.25, 0.35 + uGolden * 0.5), lit);
      col = mix(col, cloudColour, cloud * 0.9);
    }
    // High cirrus: thin stretched streaks that drift slower than the low layer (parallax gives depth).
    if (dir.y > 0.06) {
      vec2 hp = dir.xz / (dir.y + 0.3) * vec2(0.45, 2.0) + vec2(uTime * 0.004, uTime * 0.0012);
      float cirrus = smoothstep(0.52, 0.88, cloudFbm(hp * 1.7)) * smoothstep(0.06, 0.3, dir.y);
      col = mix(col, mix(vec3(1.0), uSunColor * 1.15, 0.3 + uGolden * 0.5), cirrus * 0.24 * (1.0 - uCover * 0.5));
    }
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
      uDisc: { value: 6 },
      uTime: { value: 0 },
      uCover: { value: 0.4 },
      uCloudShade: { value: new THREE.Color(0x8d98a8) }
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
  mesh.onBeforeRender = (_renderer, _scene, camera) => {
    mesh.position.copy(camera.position);
    // Frozen while the visual tests capture so screenshots are deterministic.
    material.uniforms.uTime.value = window.__TIA_CAPTURE_MODE ? 0 : performance.now() / 1000;
  };
  return mesh;
}
