import * as THREE from 'three';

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
    this.viewModel = new THREE.Group();
    this.viewModel.visible = false;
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
    this.viewModel.visible = false;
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


  }
}
