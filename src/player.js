import * as THREE from 'three';

function makeSkin() {
  return new THREE.MeshStandardMaterial({
    color: 0xc98d70,
    roughness: 0.74,
    metalness: 0,
    skinning: true
  });
}

function createHand(side) {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: side < 0 ? 0xb77b5f : 0xc98d70, roughness: 0.72 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x253442, roughness: 0.88 });
  const seam = new THREE.MeshStandardMaterial({ color: 0x526576, roughness: 0.82 });

  const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.52, 6, 12), sleeve);
  forearm.position.set(0, -0.02, 0.12);
  forearm.rotation.z = side * -0.18;
  forearm.castShadow = false;
  root.add(forearm);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.108, 0.12, 16), seam);
  cuff.position.set(0, 0.23, -0.06);
  cuff.rotation.z = Math.PI / 2;
  root.add(cuff);

  const wrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.13, 5, 10), skin);
  wrist.position.set(0, 0.24, -0.17);
  wrist.castShadow = false;
  root.add(wrist);

  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.1), skin);
  palm.position.set(side * -0.012, 0.34, -0.25);
  palm.rotation.x = -0.16;
  root.add(palm);

  const fingers = [];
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
    fingers.push(digit);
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

  root.userData.fingers = fingers;
  root.userData.thumb = thumb;
  root.userData.side = side;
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

  viewModel.add(left, right);
  viewModel.userData.hands = [left, right];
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
    this.eyeHeight = 1.68;
    this.jumpHeight = 0;
    this.verticalVelocity = 0;
    this.onGround = true;
    this.jumpHeld = false;
    this.gait = 0;
    this.cameraBob = 0;
    this.viewModel = createViewModel(camera);
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(this.position.x, this.eyeHeight, this.position.z);
    this.applyRotation();
  }

  get object3D() {
    return this.viewModel;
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

  update(delta, keys, locked) {
    const forwardInput = locked ? Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')) : 0;
    const strafeInput = locked ? Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) : 0;
    const direction = new THREE.Vector3(strafeInput, 0, -forwardInput);
    const moving = direction.lengthSq() > 0;
    const running = locked && moving && (keys.has('ShiftLeft') || keys.has('ShiftRight'));

    if (moving) {
      direction.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const targetSpeed = running ? this.runSpeed : this.walkSpeed;
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, direction.x * targetSpeed, 12, delta);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, direction.z * targetSpeed, 12, delta);
    } else {
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 10, delta);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 10, delta);
    }

    if (locked && keys.has('Space') && !this.jumpHeld && this.onGround) {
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
  }
}
