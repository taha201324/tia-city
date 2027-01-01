import * as THREE from 'three';
import { buildSpatialGrid, querySpatialGrid, circleIntersectsAABB, circleIntersectsOBB, resolveCircleAgainstBoxes, resolveCircleAgainstCircles } from './collision.js';

export class FirstPersonPlayer {
  constructor(camera, colliders) {
    this.camera = camera;
    this.colliders = Array.isArray(colliders) ? colliders : [];
    this.collisionGrid = buildSpatialGrid(this.colliders, 12);
    this.dynamicColliders = [];
    this.position = new THREE.Vector3(9.0, 0, 20.5);
    this.baseY = 0;
    this.velocity = new THREE.Vector3();
    this.yaw = Math.PI;
    this.pitch = 0;
    this.sensitivity = 1;
    this.radius = 0.36;
    this.walkSpeed = 4.4;
    this.runSpeed = 7.2;
    this.gravity = 23.5;
    this.jumpSpeed = 7.1;
    this.standingEyeHeight = 1.68;
    this.crouchedEyeHeight = 1.08;
    this.eyeHeight = this.standingEyeHeight;
    this.jumpHeight = 0;
    this.verticalVelocity = 0;
    this.onGround = true;
    this.jumpHeld = false;
    this.gait = 0;
    this.cameraBob = 0;
    this.landDip = 0;
    this.isCrouching = false;
    this.inVehicle = null;
    this.driveLookYaw = 0;
    this.driveTime = 0;
    this.speed = 0;
    this.isRunning = false;
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(this.position.x, this.baseY + this.eyeHeight, this.position.z);
    this.applyRotation();
  }

  get isDriving() {
    return Boolean(this.inVehicle);
  }

  look(dx, dy) {
    const sens = this.sensitivity;
    if (this.inVehicle) {
      this.driveLookYaw = THREE.MathUtils.clamp(this.driveLookYaw - dx * 0.0017 * sens, -1.75, 1.75);
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0016 * sens, -0.6, 0.6);
      return;
    }
    this.yaw -= dx * 0.00205 * sens;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.00195 * sens, -1.35, 1.35);
  }

  applyRotation() {
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
    this.camera.rotation.z = 0;
  }

  setStaticColliders(colliders) {
    this.colliders = Array.isArray(colliders) ? colliders : [];
    this.collisionGrid = buildSpatialGrid(this.colliders, 12);
  }

  setDynamicColliders(colliders) {
    this.dynamicColliders = Array.isArray(colliders) ? colliders : [];
  }

  collides(x, z, radius = this.radius) {
    const nearby = querySpatialGrid(this.collisionGrid, x, z, radius + 2);
    for (const box of nearby) {
      if (circleIntersectsAABB(x, z, radius, box)) return true;
    }
    for (const other of this.dynamicColliders) {
      if (other.vehicle) {
        if (other.vehicle === this.inVehicle) continue;
        const vehicle = other.vehicle;
        if (circleIntersectsOBB(
          x, z, radius,
          vehicle.group.position.x, vehicle.group.position.z,
          vehicle.halfWidth, vehicle.halfLength, vehicle.group.rotation.y
        )) return true;
        continue;
      }
      if (Math.hypot(x - other.x, z - other.z) < radius + (other.radius || 0.4)) return true;
    }
    return false;
  }

  teleportTo(x, z, baseY = this.baseY) {
    if (this.inVehicle || !Number.isFinite(x) || !Number.isFinite(z)
      || !Number.isFinite(baseY) || this.collides(x, z, this.radius)) return false;
    this.baseY = baseY;
    this.position.set(x, this.baseY, z);
    this.velocity.set(0, 0, 0);
    this.jumpHeight = 0;
    this.verticalVelocity = 0;
    this.onGround = true;
    this.jumpHeld = false;
    this.isCrouching = false;
    this.eyeHeight = this.standingEyeHeight;
    this.cameraBob = 0;
    this.landDip = 0;
    this.gait = 0;
    this.speed = 0;
    this.isRunning = false;
    this.camera.position.set(x, this.baseY + this.eyeHeight, z);
    this.applyRotation();
    return true;
  }

  setBaseY(value) {
    this.baseY = Number.isFinite(value) ? value : 0;
    this.jumpHeight = 0;
    this.verticalVelocity = 0;
    this.onGround = true;
    this.position.y = this.baseY;
    this.camera.position.y = this.baseY + this.eyeHeight;
  }

  setCrouching(value) {
    if (this.inVehicle) return;
    this.isCrouching = Boolean(value);
  }

  enterVehicle(vehicle) {
    if (!vehicle || this.inVehicle) return false;
    this.inVehicle = vehicle;
    this.yaw = vehicle.group.rotation.y + Math.PI;
    this.driveLookYaw = 0;
    this.driveTime = 0;
    this.pitch = 0;
    this.velocity.set(0, 0, 0);
    this.verticalVelocity = 0;
    this.jumpHeight = 0;
    this.isCrouching = false;
    this.cameraBob = 0;
    this.landDip = 0;
    this.gait = 0;
    this.speed = 0;
    this.isRunning = false;
    this.lastDriveSpeed = vehicle.driveSpeed || 0;
    this.cockpitRoll = 0;
    this.cockpitPitch = 0;
    return true;
  }

  exitVehicle() {
    if (!this.inVehicle) return false;
    const vehicle = this.inVehicle;
    const heading = vehicle.group.rotation.y;
    const cos = Math.cos(heading);
    const sin = Math.sin(heading);
    const sideDistance = vehicle.halfWidth + this.radius + 0.5;
    const endDistance = vehicle.halfLength + this.radius + 0.55;
    const candidates = [
      [-sideDistance, 0], [sideDistance, 0],
      [-sideDistance, -0.8], [sideDistance, -0.8],
      [0, -endDistance], [0, endDistance],
      [-sideDistance - 0.6, 0], [sideDistance + 0.6, 0]
    ];
    let landed = false;
    for (const [ox, oz] of candidates) {
      const wx = vehicle.group.position.x + ox * cos + oz * sin;
      const wz = vehicle.group.position.z - ox * sin + oz * cos;
      if (wz > -205 && wz < 205 && wx > -205 && wx < 205 && !this.collides(wx, wz, 0.4)) {
        this.position.set(wx, 0, wz);
        landed = true;
        break;
      }
    }
    if (!landed) return false;
    this.yaw = heading + Math.PI;
    this.pitch = 0;
    this.inVehicle = null;
    this.driveLookYaw = 0;
    this.eyeHeight = this.standingEyeHeight;
    this.jumpHeight = 0;
    this.verticalVelocity = 0;
    this.onGround = true;
    this.cameraBob = 0;
    this.landDip = 0;
    this.gait = 0;
    this.speed = 0;
    this.isRunning = false;
    this.lastDriveSpeed = 0;
    this.cockpitRoll = 0;
    this.cockpitPitch = 0;
    this.applyRotation();
    return true;
  }

  update(delta, keys, locked) {
    if (this.inVehicle) {
      const vehicle = this.inVehicle;
      const heading = vehicle.group.rotation.y;
      const cos = Math.cos(heading);
      const sin = Math.sin(heading);
      // Driver seat is on the left side (+X in vehicle space).
      const seatX = 0.22;
      const seatZ = -0.12;
      const worldX = vehicle.group.position.x + seatX * cos + seatZ * sin;
      const worldZ = vehicle.group.position.z - seatX * sin + seatZ * cos;
      const speed = Math.abs(vehicle.driveSpeed);
      const speedFactor = Math.min(speed / 29, 1);
      const rumble = Math.sin(this.driveTime * 19) * Math.min(speed / 28, 1) * 0.006 + Math.sin(this.driveTime * 7.3) * 0.003
        + Math.sin(this.driveTime * 31) * speedFactor * speedFactor * 0.0035;
      this.position.set(vehicle.group.position.x, 0, vehicle.group.position.z);
      // Subtle lateral weight transfer and roof sway at speed make the cockpit feel alive.
      const sway = Math.sin(this.driveTime * 3.7) * speedFactor * 0.006;
      this.camera.position.set(worldX + sway * cos, (vehicle.isBus ? 1.95 : vehicle.isMotorcycle ? 1.05 : 1.34) + rumble, worldZ - sway * sin);
      this.driveTime += delta;
      if (locked) this.driveLookYaw = THREE.MathUtils.damp(this.driveLookYaw, 0, 1.8, delta);
      this.yaw = heading + Math.PI + this.driveLookYaw;
      // Damped roll from steering and pitch from acceleration/braking (brake dive, acceleration squat).
      const targetRoll = -vehicle.steerAngle * Math.min(speed / 15, 1) * 0.14;
      const accel = (vehicle.driveSpeed - (this.lastDriveSpeed ?? vehicle.driveSpeed)) / Math.max(delta, 0.001);
      const targetPitch = THREE.MathUtils.clamp(-accel * 0.0022, -0.035, 0.035);
      this.cockpitRoll = THREE.MathUtils.damp(this.cockpitRoll || 0, targetRoll, 6, delta);
      this.cockpitPitch = THREE.MathUtils.damp(this.cockpitPitch || 0, targetPitch, 5, delta);
      this.lastDriveSpeed = vehicle.driveSpeed;
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch + this.cockpitPitch;
      this.camera.rotation.z = this.cockpitRoll;
      return;
    }

    const forwardInput = locked ? Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown')) : 0;
    const strafeInput = locked ? Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft')) : 0;
    const direction = new THREE.Vector3(strafeInput, 0, -forwardInput);
    const moving = direction.lengthSq() > 0;
    const running = locked && moving && !this.isCrouching && (keys.has('ShiftLeft') || keys.has('ShiftRight')) && forwardInput >= 0;

    if (moving) {
      direction.normalize().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      const targetSpeed = (running ? this.runSpeed : this.walkSpeed) * (this.isCrouching ? 0.52 : 1);
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, direction.x * targetSpeed, 11, delta);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, direction.z * targetSpeed, 11, delta);
    } else {
      this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 11, delta);
      this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 11, delta);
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
        const impact = Math.min(Math.abs(this.verticalVelocity) / 14, 1);
        this.landDip = Math.max(this.landDip, impact * 0.1);
        this.jumpHeight = 0;
        this.verticalVelocity = 0;
        this.onGround = true;
      }
    }
    this.landDip = THREE.MathUtils.damp(this.landDip, 0, 9, delta);

    if (locked) {
      const nextX = this.position.x + this.velocity.x * delta;
      const nextZ = this.position.z + this.velocity.z * delta;
      if (!this.collides(nextX, this.position.z)) this.position.x = nextX;
      else this.velocity.x = 0;
      if (!this.collides(this.position.x, nextZ)) this.position.z = nextZ;
      else this.velocity.z = 0;
      this.position.x = THREE.MathUtils.clamp(this.position.x, -203, 203);
      this.position.z = THREE.MathUtils.clamp(this.position.z, -203, 203);
    }

    this.eyeHeight = THREE.MathUtils.damp(
      this.eyeHeight,
      this.isCrouching ? this.crouchedEyeHeight : this.standingEyeHeight,
      12,
      delta
    );

    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    this.speed = speed;
    this.isRunning = running;
    const active = locked && moving && this.onGround;
    if (active) this.gait += delta * (running ? 12.2 : 8.6);
    else this.gait = THREE.MathUtils.damp(this.gait, Math.round(this.gait / Math.PI) * Math.PI, 5, delta);

    const gaitAmount = active ? THREE.MathUtils.clamp(speed / this.runSpeed, 0.1, 1) : 0;
    const targetBob = Math.sin(this.gait * 2) * gaitAmount * (running ? 0.048 : 0.028);
    this.cameraBob = THREE.MathUtils.damp(this.cameraBob, targetBob, 11, delta);

    this.position.y = this.baseY;
    this.camera.position.set(
      this.position.x,
      this.baseY + this.eyeHeight + this.jumpHeight + this.cameraBob - this.landDip,
      this.position.z
    );
    this.applyRotation();
  }
}
