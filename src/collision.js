// Central collision helpers used by the player, vehicles and pedestrians.
// Static world colliders are axis-aligned boxes; dynamic entities use circles.

export function normalizeGridCellSize(value, fallback = 12) {
  const size = Number(value);
  const defaultSize = Number(fallback);
  const safeFallback = Number.isFinite(defaultSize) && defaultSize > 0 ? defaultSize : 12;
  return Number.isFinite(size) && size > 0 ? Math.min(256, size) : safeFallback;
}

export function buildSpatialGrid(colliders, cellSize = 12) {
  cellSize = normalizeGridCellSize(cellSize);
  const grid = new Map();
  const list = Array.isArray(colliders) ? colliders : [];
  for (const collider of list) {
    const minCellX = Math.floor(collider.minX / cellSize);
    const maxCellX = Math.floor(collider.maxX / cellSize);
    const minCellZ = Math.floor(collider.minZ / cellSize);
    const maxCellZ = Math.floor(collider.maxZ / cellSize);
    for (let cx = minCellX; cx <= maxCellX; cx++) {
      for (let cz = minCellZ; cz <= maxCellZ; cz++) {
        const key = cx + ':' + cz;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(collider);
      }
    }
  }
  return { cellSize, grid, colliders: list };
}

export function querySpatialGrid(gridObject, x, z, radius = 0.5) {
  if (!gridObject || !Number.isFinite(x) || !Number.isFinite(z)) return [];
  const cellSize = normalizeGridCellSize(gridObject.cellSize);
  radius = Number.isFinite(radius) && radius >= 0 ? Math.min(radius, 512) : 0.5;
  const result = [];
  const seen = new Set();
  const minCellX = Math.floor((x - radius) / cellSize);
  const maxCellX = Math.floor((x + radius) / cellSize);
  const minCellZ = Math.floor((z - radius) / cellSize);
  const maxCellZ = Math.floor((z + radius) / cellSize);
  for (let cx = minCellX; cx <= maxCellX; cx++) {
    for (let cz = minCellZ; cz <= maxCellZ; cz++) {
      const cell = gridObject.grid.get(cx + ':' + cz);
      if (!cell) continue;
      for (const collider of cell) {
        if (seen.has(collider)) continue;
        seen.add(collider);
        result.push(collider);
      }
    }
  }
  return result;
}

export function circleIntersectsAABB(cx, cz, radius, box) {
  const nearestX = Math.max(box.minX, Math.min(cx, box.maxX));
  const nearestZ = Math.max(box.minZ, Math.min(cz, box.maxZ));
  return Math.hypot(cx - nearestX, cz - nearestZ) < radius;
}

export function circleIntersectsOBB(cx, cz, radius, centerX, centerZ, halfWidth, halfLength, heading = 0) {
  const dx = cx - centerX;
  const dz = cz - centerZ;
  const cos = Math.cos(heading);
  const sin = Math.sin(heading);
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;
  const nearestX = Math.max(-halfWidth, Math.min(halfWidth, localX));
  const nearestZ = Math.max(-halfLength, Math.min(halfLength, localZ));
  return Math.hypot(localX - nearestX, localZ - nearestZ) < radius;
}

export function resolveCircleAgainstBoxes(position, radius, gridObject) {
  for (let pass = 0; pass < 4; pass++) {
    const nearby = querySpatialGrid(gridObject, position.x, position.z, radius + 2);
    let moved = false;
    for (const box of nearby) {
      if (!circleIntersectsAABB(position.x, position.z, radius, box)) continue;
      const nearestX = Math.max(box.minX, Math.min(position.x, box.maxX));
      const nearestZ = Math.max(box.minZ, Math.min(position.z, box.maxZ));
      const dx = position.x - nearestX;
      const dz = position.z - nearestZ;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.0001) {
        // The circle centre is inside the box. Move beyond the nearest face, not
        // merely one radius from the centre, otherwise large boxes can trap it.
        const faces = [
          { distance: position.x - box.minX, axis: 'x', value: box.minX - radius - 0.02 },
          { distance: box.maxX - position.x, axis: 'x', value: box.maxX + radius + 0.02 },
          { distance: position.z - box.minZ, axis: 'z', value: box.minZ - radius - 0.02 },
          { distance: box.maxZ - position.z, axis: 'z', value: box.maxZ + radius + 0.02 }
        ];
        faces.sort((a, b) => a.distance - b.distance);
        const face = faces[0];
        position[face.axis] = face.value;
        moved = true;
        continue;
      }
      const penetration = radius - distance;
      position.x += (dx / distance) * penetration;
      position.z += (dz / distance) * penetration;
      moved = true;
    }
    if (!moved) break;
  }
}

export function resolveCircleAgainstCircles(position, radius, circles) {
  for (let pass = 0; pass < 3; pass++) {
    let moved = false;
    for (const other of circles) {
      if (!other || !Number.isFinite(other.x) || !Number.isFinite(other.z)) continue;
      const otherRadius = Number(other.radius);
      const safeRadius = Number.isFinite(otherRadius) && otherRadius > 0 ? Math.min(otherRadius, 5) : 0.4;
      const dx = position.x - other.x;
      const dz = position.z - other.z;
      const distance = Math.hypot(dx, dz);
      const minimum = radius + safeRadius;
      if (distance >= minimum) continue;
      if (distance < 0.0001) {
        position.x += minimum;
        moved = true;
        continue;
      }
      const penetration = minimum - distance;
      position.x += (dx / distance) * penetration;
      position.z += (dz / distance) * penetration;
      moved = true;
    }
    if (!moved) break;
  }
}
