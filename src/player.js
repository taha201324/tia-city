import * as THREE from 'three';

export class FirstPersonPlayer {
  constructor(camera, colliders) {
    this.camera = camera;
    this.colliders = colliders;
    this.position = new THREE.Vector3(11.2, 1.72, 13);
    this.velocity = new THREE.Vector3();
    this.yaw = Math.PI;
    this.pitch = 0;
    this.radius = 0.42;
    this.walkSpeed = 5.2;
    this.runSpeed = 8.2;
    this.camera.position.copy(this.position);
    this.camera.rotation.order = 'YXZ';
    this.applyRotation();
  }

  look(dx, dy) {
    this.yaw -= dx * 0.0022;
    this.pitch -= dy * 0.002;
    this.pitch = THREE.MathUtils.clamp(this.pitch, -1.42, 1.42);
    this.applyRotation();
  }

  applyRotation() {
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;
  }

  collides(x, z) {
    for (const box of this.colliders) {
      if (x + this.radius > box.minX && x - this.radius < box.maxX && z + this.radius > box.minZ && z - this.radius < box.maxZ) return true;
    }
    return false;
  }

  update(delta, keys, locked) {
    if (!locked) return;
    const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
    const strafe = Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const direction = new THREE.Vector3(strafe, 0, -forward);
    if (direction.lengthSq() > 0) direction.normalize();
    direction.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
    const speed = keys.has('ShiftLeft') || keys.has('ShiftRight') ? this.runSpeed : this.walkSpeed;
    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, direction.x * speed, 13, delta);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, direction.z * speed, 13, delta);
    const nextX = this.position.x + this.velocity.x * delta;
    const nextZ = this.position.z + this.velocity.z * delta;
    if (!this.collides(nextX, this.position.z)) this.position.x = nextX;
    else this.velocity.x = 0;
    if (!this.collides(this.position.x, nextZ)) this.position.z = nextZ;
    else this.velocity.z = 0;
    this.position.x = THREE.MathUtils.clamp(this.position.x, -115, 115);
    this.position.z = THREE.MathUtils.clamp(this.position.z, -115, 115);
    this.camera.position.copy(this.position);
    this.applyRotation();
  }
}