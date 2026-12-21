import * as THREE from 'three';

// Vertex-clustering decimation: snaps vertices to a grid, merges those that share a cell and drops
// triangles that collapse. Used at load time to build cheap far-distance versions of heavy GLB meshes.
export function decimateByClustering(source, cellSize) {
  const position = source.attributes.position;
  const normal = source.attributes.normal;
  const uv = source.attributes.uv;
  const color = source.attributes.color;
  const skinIndex = source.attributes.skinIndex;
  const skinWeight = source.attributes.skinWeight;
  const index = source.index;
  const count = position.count;
  const cellOf = new Map();
  const remap = new Uint32Array(count);
  const sums = [];
  const key = (x, y, z) => Math.round(x / cellSize) + ',' + Math.round(y / cellSize) + ',' + Math.round(z / cellSize);
  for (let i = 0; i < count; i++) {
    const k = key(position.getX(i), position.getY(i), position.getZ(i));
    let id = cellOf.get(k);
    if (id === undefined) {
      id = sums.length;
      cellOf.set(k, id);
      sums.push({ n: 0, p: [0, 0, 0], nr: [0, 0, 0], uv: [0, 0], col: [1, 1, 1], si: [0, 0, 0, 0], sw: [1, 0, 0, 0] });
    }
    const s = sums[id];
    s.n++;
    s.p[0] += position.getX(i); s.p[1] += position.getY(i); s.p[2] += position.getZ(i);
    if (normal) { s.nr[0] += normal.getX(i); s.nr[1] += normal.getY(i); s.nr[2] += normal.getZ(i); }
    if (uv && s.n === 1) { s.uv[0] = uv.getX(i); s.uv[1] = uv.getY(i); }
    if (color && s.n === 1) { s.col[0] = color.getX(i); s.col[1] = color.getY(i); s.col[2] = color.getZ(i); }
    if (skinIndex && s.n === 1) {
      s.si = [skinIndex.getX(i), skinIndex.getY(i), skinIndex.getZ(i), skinIndex.getW(i)];
      s.sw = [skinWeight.getX(i), skinWeight.getY(i), skinWeight.getZ(i), skinWeight.getW(i)];
    }
    remap[i] = id;
  }
  const triCount = index ? index.count / 3 : count / 3;
  const out = [];
  const seen = new Set();
  for (let t = 0; t < triCount; t++) {
    const a = remap[index ? index.getX(t * 3) : t * 3];
    const b = remap[index ? index.getX(t * 3 + 1) : t * 3 + 1];
    const c = remap[index ? index.getX(t * 3 + 2) : t * 3 + 2];
    if (a === b || b === c || a === c) continue;
    const sorted = [a, b, c].sort((x, y) => x - y);
    const triKey = sorted[0] + '_' + sorted[1] + '_' + sorted[2];
    if (seen.has(triKey)) continue;
    seen.add(triKey);
    out.push(a, b, c);
  }
  const positions = new Float32Array(sums.length * 3);
  const normals = new Float32Array(sums.length * 3);
  const uvs = new Float32Array(sums.length * 2);
  const colors = new Float32Array(sums.length * 3);
  const skinIdx = new Uint16Array(sums.length * 4);
  const skinWgt = new Float32Array(sums.length * 4);
  sums.forEach((s, i) => {
    positions[i * 3] = s.p[0] / s.n; positions[i * 3 + 1] = s.p[1] / s.n; positions[i * 3 + 2] = s.p[2] / s.n;
    const len = Math.hypot(s.nr[0], s.nr[1], s.nr[2]) || 1;
    normals[i * 3] = s.nr[0] / len; normals[i * 3 + 1] = s.nr[1] / len; normals[i * 3 + 2] = s.nr[2] / len;
    colors[i * 3] = s.col[0]; colors[i * 3 + 1] = s.col[1]; colors[i * 3 + 2] = s.col[2];
    for (let k = 0; k < 4; k++) { skinIdx[i * 4 + k] = s.si[k]; skinWgt[i * 4 + k] = s.sw[k]; }
    uvs[i * 2] = s.uv[0]; uvs[i * 2 + 1] = s.uv[1];
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uv) geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (color) geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (skinIndex) {
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(skinIdx, 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(skinWgt, 4));
  }
  geometry.setIndex(out);
  geometry.computeBoundingSphere();
  return geometry;
}
