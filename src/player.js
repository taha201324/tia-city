import * as THREE from 'three';

function material(color, roughness = 0.82, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function part(parent, geometry, mat, position, castShadow = true) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.position.set(position[0], position[1], position[2]);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createCharacter() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const jacket = material(0x394b59);
  const jacketLight = material(0x566a78);
  const pants = material(0x252f39);
  const shoes = material(0x171d22, 0.68);
  const skin = material(0xb98768);
  const hair = material(0x25201d);
  const sole = material(0x5a5148);

  part(body, new THREE.CapsuleGeometry(0.285, 0.52, 5, 10), jacket, [0, 1.18, 0]);
  part(body, new THREE.BoxGeometry(0.48, 0.1, 0.32), jacketLight, [0, 1.48, -0.015], false);
  part(body, new THREE.CylinderGeometry(0.105, 0.12, 0.16, 10), skin, [0, 1.68, 0]);
  const head = new THREE.Group();
  head.position.set(0, 1.82, 0);
  body.add(head);
  part(head, new THREE.SphereGeometry(0.205, 16, 12), skin, [0, 0, 0]);
  part(head, new THREE.SphereGeometry(0.208, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.48), hair, [0, 0.025, -0.015], false);
  part(head, new THREE.BoxGeometry(0.26, 0.075, 0.22), hair, [0, 0.105, 0.025], false);

  const legs = [];
  const arms = [];
  for (const side of [-1, 1]) {
    const hip = new THREE.Group();
    hip.position.set(side * 0.145, 0.88, 0);
    body.add(hip);
    part(hip, new THREE.CapsuleGeometry(0.105, 0.42, 4, 8), pants, [0, -0.255, 0]);
    part(hip, new THREE.BoxGeometry(0.22, 0.12, 0.4), shoes, [0, -0.58, 0.075]);
    part(hip, new THREE.BoxGeometry(0.225, 0.035, 0.41), sole, [0, -0.645, 0.075], false);
    legs.push(hip);

    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.34, 1.42, 0);
    body.add(shoulder);
    part(shoulder, new THREE.CapsuleGeometry(0.092, 0.34, 4, 8), jacketLight, [0, -0.22, 0]);
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.43, 0);
    shoulder.add(forearm);
    part(forearm, new THREE.CapsuleGeometry(0.075, 0.28, 4, 8), jacket, [0, -0.17, 0]);
    part(forearm, new THREE.SphereGeometry(0.075, 9, 8), skin, [0, -0.36, 0]);
    arms.push({ shoulder, forearm });
  }

  return { root, body, head, legs, arms };
}

export class ThirdPersonPlayer {
  constructor(camera, colliders) {
    this.camera = camera;
    this.colliders = colliders;
    this.position = new THREE.Vector3(9.4, 0, 13);
    this.velocity = new THREE.Vector3();
    this.yaw = Math.PI;
    this.pitch = 0.12;
    this.radius = 0.38;
    this.walkSpeed = 4.4;
    this.runSpeed = 7.2;
    this.gravity = 22;
    this.jumpSpeed = 7.1;
    this.onGround = true;
    this.jumpHeld = false;
    this.gait = 0;
    this.heading = this.yaw;
    this.character = createCharacter();
    this.character.root.position.copy(this.position);
    this.sceneCharacter = this.character.root;
    this.cameraTarget = new THREE.Vector3();
    this.cameraDesired = new THREE.Vector3();
    this.cameraDistance = 5.4;
    this.camera.position.set(this.position.x, 2.5, this.position.z - this.cameraDistance);
    this.camera.lookAt(this.position.x, 1.25, this.position.z);
    this.camera.rotation.order = 'YXZ';
    this.applyCamera(1);
  }

  get object3D() {
    return this.sceneCharacter;
  }

  look(dx, dy) {
    this.yaw -= dx * 0.00225;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy * 0.002, -0.42, 0.78);
  }

  collides(x, z, radius = this.radius) {
    for (const box of this.colliders) {
      if (x + radius > box.minX && x - radius < box.maxX && z + radius > box.minZ && z - radius < box.maxZ) return true;
    }
    return false;
  }

  applyCamera(delta) {
    const targetY = this.position.y + 1.38;
    const horizontal = Math.cos(this.pitch) * this.cameraDistance;
    const vertical = Math.sin(this.pitch) * this.cameraDistance;
    const backX = Math.sin(this.yaw);
    const backZ = Math.cos(this.yaw);
    let distance = this.cameraDistance;

    for (const testDistance of [5.4, 4.2, 3.1, 2.15, 1.35]) {
      const testX = this.position.x + backX * Math.cos(this.pitch) * testDistance;
      const testZ = this.position.z + backZ * Math.cos(this.pitch) * testDistance;
      if (!this.collides(testX, testZ, 0.2)) {
        distance = testDistance;
        break;
      }
    }

    this.cameraDesired.set(
      this.position.x + backX * horizontal * (distance / this.cameraDistance),
      targetY + vertical * (distance / this.cameraDistance) + 0.34,
      this.position.z + backZ * horizontal * (distance / this.cameraDistance)
    );
    const smoothing = 1 - Math.exp(-delta * 13);
    this.camera.position.lerp(this.cameraDesired, smoothing);
    this.cameraTarget.set(this.position.x, targetY + 0.2, this.position.z);
    this.camera.lookAt(this.cameraTarget);
  }

  animateCharacter(delta, moving, running) {
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const active = moving && this.onGround;
    const frequency = running ? 11.8 : 8.2;
    if (active) this.gait += delta * frequency;
    else this.gait = THREE.MathUtils.damp(this.gait, Math.round(this.gait / Math.PI) * Math.PI, 5, delta);

    const swing = active ? Math.sin(this.gait) : 0;
    const amount = active ? THREE.MathUtils.clamp(speed / this.runSpeed, 0.28, 1) : 0;
    const character = this.character;
    character.root.position.copy(this.position);
    character.root.rotation.y = this.heading;
    character.body.position.y = this.onGround ? Math.abs(Math.sin(this.gait * 2)) * amount * 0.035 : 0.035;
    character.body.rotation.x = this.onGround ? -amount * (running ? 0.075 : 0.025) : -0.12;
    character.legs[0].rotation.x = swing * amount * 0.68;
    character.legs[1].rotation.x = -swing * amount * 0.68;
    character.arms[0].shoulder.rotation.x = -swing * amount * 0.48 - 0.08;
    character.arms[1].shoulder.rotation.x = swing * amount * 0.48 - 0.08;
    character.arms[0].forearm.rotation.x = -0.28 + Math.max(0, swing) * amount * 0.12;
    character.arms[1].forearm.rotation.x = -0.28 + Math.max(0, -swing) * amount * 0.12;
    character.head.rotation.y = THREE.MathUtils.clamp((this.yaw - this.heading) * 0.25, -0.35, 0.35);
    character.head.rotation.x = -this.pitch * 0.22;
  }

  update(delta, keys, locked) {
    const forwardInput = locked ? Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')) : 0;
    const strafeInput = locked ? Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) : 0;
    const direction = new THREE.Vector3(strafeInput, 0, -forwardInput);
    const moving = direction.lengthSq() > 0;
    const running = locked && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
    if (moving) {
      direction.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const targetSpeed = running ? this.runSpeed : this.walkSpeed;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, direction.x * targetSpeed, 11, delta);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, direction.z * targetSpeed, 11, delta);
      this.heading = Math.atan2(-direction.x, -direction.z);
    } else {
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 9, delta);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 9, delta);
    }

    if (locked && keys.has('Space') && !this.jumpHeld && this.onGround) {
      this.velocity.y = this.jumpSpeed;
      this.onGround = false;
    }
    this.jumpHeld = locked && keys.has('Space');

    if (!this.onGround) {
      this.velocity.y -= this.gravity * delta;
      this.position.y += this.velocity.y * delta;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.velocity.y = 0;
        this.onGround = true;
      }
    }

    if (locked) {
      const nextX = this.position.x + this.velocity.x * delta;
      const nextZ = this.position.z + this.velocity.z * delta;
      if (!this.collides(nextX, this.position.z)) this.position.x = nextX;
      else this.velocity.x = 0;
      if (!this.collides(this.position.x, nextZ)) this.position.z = nextZ;
      else this.velocity.z = 0;
      this.position.x = THREE.MathUtils.clamp(this.position.x, -198, 198);
      this.position.z = THREE.MathUtils.clamp(this.position.z, -198, 198);
    }

    this.animateCharacter(delta, moving, running);
    this.applyCamera(delta);
  }
}
