import * as THREE from 'three';

function createHand(side) {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: side < 0 ? 0xb77b5f : 0xc98d70, roughness: 0.72 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x253442, roughness: 0.88 });
  const seam = new THREE.MeshStandardMaterial({ color: 0x526576, roughness: 0.82 });

  const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.52, 6, 12), sleeve);
  forearm.position.set(0, -0.02, 0.12);
  forearm.rotation.z = side * -0.18;
  root.add(forearm);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.12, 16), seam);
  cuff.position.set(0, 0.23, -0.06);
  cuff.rotation.z = Math.PI / 2;
  root.add(cuff);

  const wrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.13, 5, 10), skin);
  wrist.position.set(0, 0.24, -0.17);
  root.add(wrist);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.1), skin);
  palm.position.set(side * -0.012, 0.34, -0.25);
  palm.rotation.x = -0.16;
  root.add(palm);

  for (let finger = 0; finger < 4; finger++) {
    const x = (finger - 1.5) * 0.043;
    const length = finger === 0 || finger === 3 ? 0.115 : 0.14;
    const digit = new THREE.Group();
    digit.position.set(x, 0.43, -0.275);
    const segment = new THREE.Mesh(new THREE.CapsuleGeometry(0.022, length, 4, 8), skin);
    segment.rotation.x = Math.PI / 2;
    segment.position.z = -length * 0.45;
    digit.add(segment);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.021, 8, 7), skin);
    tip.position.z = -length - 0.03;
    digit.add(tip);
    root.add(digit);
  }

  const thumb = new THREE.Group();
  thumb.position.set(side * 0.105, 0.32, -0.23);
  thumb.rotation.x = -0.35;
  thumb.rotation.z = side * 0.72;
  const thumbMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.1, 4, 8), skin);
  thumbMesh.rotation.x = Math.PI / 2;
  thumbMesh.position.z = -0.065;
  thumb.add(thumbMesh);
  root.add(thumb);

  const knuckles = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.045, 0.035), skin);
  knuckles.position.set(0, 0.415, -0.32);
  root.add(knuckles);
  return root;
}

function createViewModel(camera) {
  const viewModel = new THREE.Group();
  const left = createHand(-1);
  const right = createHand(1);

  left.position.set(-0.49, -0.61, -0.7);
  left.rotation.set(-0.14, 0.12, -0.24);
  right.position.set(0.49, -0.61, -0.7);
  right.rotation.set(-0.14, -0.12, 0.24);

  const torsoMaterial = new THREE.MeshStandardMaterial({ color: 0x283a49, roughness: 0.9 });
  const pantsMaterial = new THREE.MeshStandardMaterial({ color: 0x252c34, roughness: 0.94 });
  const shoeMaterial = new THREE.MeshStandardMaterial({ color: 0x15191e, roughness: 0.85 });
  const body = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.52, 5, 10), torsoMaterial);
  torso.position.set(0, -0.88, -0.48);
  body.add(torso);

  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.48, 5, 9), pantsMaterial);
    thigh.position.set(side * 0.18, -1.35, -0.42);
    thigh.rotation.x = -0.08;
    body.add(thigh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.36), shoeMaterial);
    shoe.position.set(side * 0.18, -1.72, -0.22);
    body.add(shoe);
  }
  viewModel.add(body, left, right);

  const steering = new THREE.Group();
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.19, 0.022, 8, 24),
    new THREE.MeshStandardMaterial({ color: 0x20262c, roughness: 0.36, metalness: 0.45 })
  );
  rim.position.set(0, -0.63, -0.84);
  steering.add(rim);
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.052, 0.05, 16),
    new THREE.MeshStandardMaterial({ color: 0x7d8588, metalness: 0.65, roughness: 0.38 })
  );
  hub.rotation.x = Math.PI / 2;
  hub.position.set(0, -0.63, -0.84);
  steering.add(hub);
  const spokeMaterial = new THREE.MeshStandardMaterial({ color: 0x3c444b, metalness: 0.55, roughness: 0.42 });
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.18, 0.035), spokeMaterial);
  spoke.position.set(0, -0.63, -0.84);
  steering.add(spoke);
  steering.visible = false;
  viewModel.add(steering);

  viewModel.traverse(object => {
    if (!object.isMesh) return;
    object.frustumCulled = false;
    object.renderOrder = 1000;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!material) continue;
      material.depthTest = false;
      material.depthWrite = false;
    }
  });

  viewModel.userData.hands = [left, right];
  viewModel.userData.body = body;
  viewModel.userData.steering = steering;
  camera.add(viewModel);
  return viewModel;
}

export class FirstPersonPlayer {
  constructor(camera, colliders) {
    this.camera = camera;
    this.colliders = colliders;
    this.position = new THREE.Vector3(9.4, 0, 13);
    this.velocity = new THREE.Vector3();
    this.yaw = Math.PI;
    this.pitch = 0;
    this.radius = 0.36;
    this.walkSpeed = 4.65;
    this.runSpeed = 7.7;
    this.gravity = 23.5;
    this.jumpSpeed = 7.3;
    this.standingEyeHeight = 1.68;
    this.crouchedEyeHeight = 1.08;
    this.eyeHeight = this.standingEyeHeight;
    this.jumpHeight = 0;
    this.verticalVelocity = 0;
    this.onGround = true;
    this.jumpHeld = false;
    this.gait = 0;
    this.cameraBob = 0;
    this.isCrouching = false;
    this.inVehicle = null;
    this.viewModel = createViewModel(camera);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(this.position.x, this.eyeHeight, this.position.z);
    this.applyRotation();
  }

  get object3D() {
    return this.viewModel;
  }

  get isDriving() {
    return Boolean(this.inVehicle);
  }

  look(dx, dy) {
    this.yaw -= dx * 0.00205;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.00195, -1.35, 1.35);
  }

  applyRotation() {
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;
  }

  collides(x, z, radius = this.radius) {
    for (const box of this.colliders) {
      if (x + radius > box.minX && x - radius < box.maxX && z + radius > box.minZ && z - radius < box.maxZ) return true;
    }
    return false;
  }

  setCrouching(value) {
    if (this.inVehicle) return;
    this.isCrouching = Boolean(value);
  }

  enterVehicle(vehicle) {
    if (!vehicle || this.inVehicle) return false;
    this.inVehicle = vehicle;
    this.yaw = vehicle.group.rotation.y + Math.PI;
    this.velocity.set(0, 0, 0);
    this.verticalVelocity = 0;
    this.jumpHeight = 0;
    this.isCrouching = false;
    this.viewModel.userData.body.visible = false;
    this.viewModel.userData.steering.visible = true;
    this.viewModel.visible = true;
    return true;
  }

  exitVehicle() {
    if (!this.inVehicle) return false;
    const vehicle = this.inVehicle;
    const side = new THREE.Vector3(-1.7, 0, -0.2).applyAxisAngle(
      new THREE.Vector3(0, 1, 0),
      vehicle.group.rotation.y
    );
    this.position.set(vehicle.group.position.x + side.x, 0, vehicle.group.position.z + side.z);
    if (this.collides(this.position.x, this.position.z, 0.42)) {
      this.position.x = vehicle.group.position.x + 2.1;
      this.position.z = vehicle.group.position.z;
    }
    this.yaw = vehicle.group.rotation.y + Math.PI;
    this.inVehicle = null;
    this.viewModel.userData.body.visible = true;
    this.viewModel.userData.steering.visible = false;
    this.applyRotation();
    return true;
  }

  update(delta, keys, locked) {
    if (this.inVehicle) {
      const vehicle = this.inVehicle;
      const offset = new THREE.Vector3(-0.42, 1.42, -0.05)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), vehicle.group.rotation.y);
      this.position.set(vehicle.group.position.x, 0, vehicle.group.position.z);
      this.camera.position.set(
        vehicle.group.position.x + offset.x,
        offset.y,
        vehicle.group.position.z + offset.z
      );
      this.yaw = vehicle.group.rotation.y + Math.PI;
      this.pitch = THREE.MathUtils.clamp(this.pitch, -0.65, 0.65);
      this.applyRotation();
      return;
    }

    const forwardInput = locked ? Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')) : 0;
    const strafeInput = locked ? Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) : 0;
    const direction = new THREE.Vector3(strafeInput, 0, -forwardInput);
    const moving = direction.lengthSq() > 0;
    const running = locked && moving && !this.isCrouching && (keys.has('ShiftLeft') || keys.has('ShiftRight'));

    if (moving) {
      direction.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const targetSpeed = (running ? this.runSpeed : this.walkSpeed) * (this.isCrouching ? 0.52 : 1);
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, direction.x * targetSpeed, 12, delta);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, direction.z * targetSpeed, 12, delta);
    } else {
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 10, delta);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 10, delta);
    }

    if (locked && keys.has('Space') && !this.jumpHeld && this.onGround && !this.isCrouching) {
      this.verticalVelocity = this.jumpSpeed;
      this.onGround = false;
    }
    this.jumpHeld = locked && keys.has('Space');

    if (!this.onGround) {
      this.verticalVelocity -= this.gravity * delta;
      this.jumpHeight += this.verticalVelocity * delta;
      if (this.jumpHeight <= 0) {
        this.jumpHeight = 0;
        this.verticalVelocity = 0;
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

    this.eyeHeight = THREE.MathUtils.damp(
      this.eyeHeight,
      this.isCrouching ? this.crouchedEyeHeight : this.standingEyeHeight,
      13,
      delta
    );

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    const active = locked && moving && this.onGround;
    const gaitSpeed = running ? 12.5 : 8.5;
    if (active) this.gait += delta * gaitSpeed;
    else this.gait = THREE.MathUtils.damp(this.gait, Math.round(this.gait / Math.PI) * Math.PI, 5, delta);

    const gaitAmount = active ? THREE.MathUtils.clamp(speed / this.runSpeed, 0.12, 1) : 0;
    const walkBob = Math.sin(this.gait * 2) * gaitAmount * (running ? 0.058 : 0.035);
    const airborneBob = this.onGround ? 0 : Math.min(this.jumpHeight, 0.18) * 0.18;
    this.cameraBob = THREE.MathUtils.damp(this.cameraBob, walkBob + airborneBob, 12, delta);

    this.camera.position.set(this.position.x, this.eyeHeight + this.jumpHeight + this.cameraBob, this.position.z);
    this.applyRotation();

    const hands = this.viewModel.userData.hands;
    const sway = active ? Math.sin(this.gait) * 0.034 * gaitAmount : 0;
    const lift = active ? Math.abs(Math.sin(this.gait * 2)) * 0.018 * gaitAmount : 0;
    this.viewModel.position.set(0, -lift, 0);
    this.viewModel.rotation.set(
      active ? Math.sin(this.gait * 2) * 0.018 * gaitAmount : 0,
      active ? Math.sin(this.gait) * 0.02 * gaitAmount : 0,
      active ? Math.cos(this.gait) * 0.022 * gaitAmount : 0
    );
    hands[0].rotation.x = -0.14 + sway;
    hands[1].rotation.x = -0.14 - sway;
    hands[0].rotation.z = -0.24 - sway * 0.8;
    hands[1].rotation.z = 0.24 + sway * 0.8;

    const lookDown = Math.max(0, this.pitch);
    this.viewModel.userData.body.position.set(
      0,
      (this.isCrouching ? 0.08 : 0) + lookDown * 0.28,
      -lookDown * 0.12
    );
  }
}
