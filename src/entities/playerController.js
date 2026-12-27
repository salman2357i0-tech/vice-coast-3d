import * as THREE from 'three';
import { WORLD, PLAYER_SPAWN } from '../world/constants.js';

export class PlayerController {
  constructor(scene, assets) {
    this.scene = scene;
    this.x = PLAYER_SPAWN.x;
    this.y = PLAYER_SPAWN.y;
    this.z = PLAYER_SPAWN.z;
    this.vy = 0;
    this.yaw = PLAYER_SPAWN.yaw;
    this.onGround = true;
    this.health = 100;
    this.nitro = { value: 100 };
    this.currentVehicle = null;
    this.speed = 0;
    this.radius = 0.52;
    this.activeAnim = '';

    // Rigged animated character (soldier.glb has clean Idle/Walk/Run!)
    const rig = assets.instantiateAnimated('soldier', 1.78, 0x18a39d);
    this.rig = rig;
    this.mesh = rig ? rig.group : new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 1.1, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x18d1c8 })
    );
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    scene.add(this.mesh);
    this._play('idle');
  }

  _play(name) {
    if (!this.rig || this.activeAnim === name) return;
    const next = this.rig.actions[name];
    if (!next) return;
    const prev = this.rig.actions[this.activeAnim];
    next.reset().fadeIn(0.18).play();
    if (prev) prev.fadeOut(0.18);
    this.activeAnim = name;
  }

  enterVehicle(vehicle) {
    this.currentVehicle = vehicle;
    vehicle.driverType = 'player';
    this.mesh.visible = false;
    this.x = vehicle.x;
    this.z = vehicle.z;
    this.yaw = vehicle.yaw;
  }

  exitVehicle() {
    if (!this.currentVehicle) return null;
    const v = this.currentVehicle;
    v.driverType = 'none';
    v.drifting = false;
    v.braking = false;
    // Step out on driver's left side
    const sideX = -Math.cos(v.yaw) * 2.25;
    const sideZ = Math.sin(v.yaw) * 2.25;
    this.x = v.x + sideX;
    this.z = v.z + sideZ;
    this.y = this._groundY(this.x, this.z);
    this.vy = 0;
    this.yaw = v.yaw;
    this.mesh.visible = true;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    this.currentVehicle = null;
    this._play('idle');
    return v;
  }

  _groundY(x, z) {
    if (x > WORLD.boardwalkEndX) {
      return Math.max(-0.18, 0.16 - ((x - WORLD.boardwalkEndX) / 50) * 0.52);
    }
    if (x > WORLD.boardwalkStartX) return WORLD.curbY;
    if (x > 24.0 && x <= WORLD.boardwalkStartX) return WORLD.curbY;
    return 0.02;
  }

  update(dt, input, cameraYaw, colliders) {
    if (this.currentVehicle) {
      this.x = this.currentVehicle.x;
      this.y = this.currentVehicle.y;
      this.z = this.currentVehicle.z;
      this.yaw = this.currentVehicle.yaw;
      this.speed = Math.abs(this.currentVehicle.speed);
      return;
    }

    const { fwd, right } = input.moveAxis;
    const sprinting = input.down('ShiftLeft') || input.down('ShiftRight');
    const wantMove = Math.abs(fwd) > 0 || Math.abs(right) > 0;

    // Move relative to camera yaw
    const camSin = Math.sin(cameraYaw);
    const camCos = Math.cos(cameraYaw);
    // Forward direction away from camera toward scene = (-camSin, -camCos)
    const dirX = -camSin * fwd + camCos * right;
    const dirZ = -camCos * fwd - camSin * right;
    const len = Math.hypot(dirX, dirZ);

    const maxSpd = sprinting ? 7.8 : 4.2;
    if (wantMove && len > 0.01) {
      const nx = dirX / len;
      const nz = dirZ / len;
      this.speed += (maxSpd - this.speed) * Math.min(1, dt * 10);
      this.x += nx * this.speed * dt;
      this.z += nz * this.speed * dt;
      // Soldier.glb native facing is -Z, so add PI
      const targetYaw = Math.atan2(nx, nz) + Math.PI;
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 12);
      this._play(sprinting ? 'run' : 'walk');
    } else {
      this.speed *= Math.pow(0.05, dt);
      if (this.speed < 0.08) this.speed = 0;
      this._play('idle');
    }

    // Jump & gravity
    if (input.consume('Space') && this.onGround) {
      this.vy = 6.2;
      this.onGround = false;
    }
    const groundY = this._groundY(this.x, this.z);
    this.vy -= 18 * dt;
    this.y += this.vy * dt;
    if (this.y <= groundY) {
      this.y = groundY;
      this.vy = 0;
      this.onGround = true;
    }

    // Clamp bounds & building collisions
    this.x = Math.max(WORLD.minX, Math.min(WORLD.beachEndX - 15, this.x));
    this.z = Math.max(WORLD.minZ, Math.min(WORLD.maxZ, this.z));
    for (const b of colliders) {
      const cx = Math.max(b.minX, Math.min(this.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(this.z, b.maxZ));
      const dx = this.x - cx;
      const dz = this.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < this.radius * this.radius) {
        const d = Math.sqrt(d2) || 0.001;
        this.x += (dx / d) * (this.radius - d);
        this.z += (dz / d) * (this.radius - d);
      }
    }

    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;
    if (this.rig) this.rig.mixer.update(dt * (this.activeAnim === 'run' ? 1.15 : 1.0));
  }
}
