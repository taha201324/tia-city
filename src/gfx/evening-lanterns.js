// Hanging paper lanterns in central park that glow after sunset.
export function create({ THREE, group, city, random }) {
  // Find trees in central park (x≈0, z≈0)
  const trees = city.colliders.filter((c) => c.type === 'tree' && Math.abs(c.minX) < 20 && Math.abs(c.maxZ) < 20);
  
  const lanterns = [];
  const lights = [];
  
  for (const tree of trees) {
    const hangHeight = tree.height - 1.5 + random() * 2.5;
    const angle = random() * Math.PI * 2;
    const distance = 0.8 + random() * 0.6;
    const x = Math.cos(angle) * distance;
    const z = Math.sin(angle) * distance;
    
    lanterns.push([tree.minX + x, hangHeight, tree.minZ + z, 1, 1, 1]);
    lights.push([tree.minX + x, hangHeight, tree.minZ + z]);
  }
  
  const geometry = new THREE.CylinderGeometry(0.5, 0.5, 0.4, 8);
  const material = new THREE.MeshBasicMaterial({ 
    color: 0xffaa00, 
    emissive: 0xffaa00, 
    emissiveIntensity: 0,
    toneMapped: false
  });
  
  const lanternMesh = new THREE.InstancedMesh(geometry, material, lanterns.length);
  const matrix = new THREE.Matrix4();
  
  lanterns.forEach(([x, y, z, sx, sy, sz], i) => {
    matrix.makeScale(sx, sy, sz).setPosition(x, y, z);
    lanternMesh.setMatrixAt(i, matrix);
  });
  
  lanternMesh.instanceMatrix.needsUpdate = true;
  lanternMesh.computeBoundingSphere();
  group.add(lanternMesh);
  
  // Store light positions separately
  const lightPositions = lights.slice();
  
  // Add point lights for each lantern
  lightPositions.forEach(([x, y, z], i) => {
    const light = new THREE.PointLight(0xffaa00, 1, 3, 1.5);
    light.position.set(x, y, z);
    lanternMesh.add(light);
  });
  
  return {
    update(delta, { hour, night, elapsed }) {
      // Activate at sunset (hour > 18)
      const sunsetActive = hour > 18;
      
      // Fade in/out based on sunset state
      const targetIntensity = sunsetActive ? 1.0 : 0;
      material.emissiveIntensity = THREE.MathUtils.lerp(material.emissiveIntensity, targetIntensity, delta * 2);
      
      // Pulse effect when active
      if (sunsetActive) {
        const pulse = Math.sin(elapsed * 2) * 0.3 + 1;
        material.emissiveIntensity = Math.min(1.0, material.emissiveIntensity * pulse);
      }
      
      // Update all point lights
      lanternMesh.children.forEach(child => {
        if (child.isPointLight) {
          child.visible = sunsetActive;
          child.intensity = sunsetActive ? material.emissiveIntensity : 0;
        }
      });
    }
  };
}