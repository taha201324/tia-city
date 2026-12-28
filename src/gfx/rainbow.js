// Faint rainbow arc in daytime cloudy weather.
export function create({ THREE, group, city, camera, random }) {
  // Create a curved arc geometry for the rainbow
  const arcCurve = new THREE.ArcCurve(0, 0, 25, 0, Math.PI, false);
  
  // Create a ribbon-shaped geometry from the curve
  const tubeGeometry = new THREE.TubeGeometry(arcCurve, 8, 0.5, 8, false);
  
  // Create a soft translucent material
  const material = new THREE.MeshBasicMaterial({
    color: 0x88aaff,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
    side: THREE.DoubleSide
  });
  
  // Create the rainbow mesh
  const mesh = new THREE.Mesh(tubeGeometry, material);
  
  // Position high in the sky, avoiding TIA LAB footprint (x 82..128, z 82..128)
  mesh.position.set(105, 180, 105);
  mesh.rotation.x = -Math.PI / 2; // Lay flat horizontally
  
  // Add to group (not directly to scene)
  group.add(mesh);
  
  // Store for update
  return {
    update(delta, { night, weather }) {
      // Conditional rendering: only in cloudy daytime
      // No allocations per frame - just toggle visibility
      mesh.visible = (weather === 'cloudy' && !night);
    }
  };
}