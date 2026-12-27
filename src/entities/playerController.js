import * as THREE from 'three';
import { WORLD, PLAYER_SPAWN } from '../world/constants.js';
import { buildWeaponMesh, WEAPON_DEFS } from './weapons.js';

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
    this.aiming = false;
    this.recoilVisual = 0;
    this.meleeVisual = 0;
    this.dead = false;

    // Rigged animated character (soldier.glb faces -Z natively, has Idle/Walk/Run!)
    const rig = assets.instantiateAnimated('soldier', 1.78, 0x18a39d);
    this.rig = rig;
    this.mesh = rig ? rig.group : new THREE.Mesh(
      new THREE.CapsuleGeometry(0.32, 1.1, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0x18d1c8 })
    );
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.y = this.yaw;

    // Tactical weapon mount aligned forward along -Z (soldier's chest/right-hand forward axis)
    this.weaponMount = new THREE.Group();
    this.weaponMount.position.set(-0.34, 1.18, -0.36);
    this.weaponMount.rotation.y = Math.PI; // weapon meshes face +Z; rotate to -Z forward!
    this.mesh.add(this.weaponMount);

    this.weaponMeshes = {};
    this.activeWeaponId = 'unarmed';
    this.muzzleObj = new THREE.Object3D();
    this.weaponMount.add(this.muzzleObj);

    for (const def of WEAPON_DEFS) {
      if (def.id === 'unarmed') continue;
      const built = buildWeaponMesh(def.id);
      built.group.visible = false;
      this.weaponMount.add(built.group);
      this.weaponMeshes[def.id] = built;
    }

    scene.add(this.mesh);
    this._play('idle');
    this.setEquippedWeapon('pistol');
  }

  setEquippedWeapon(id) {
    if (this.activeWeaponId === id) return;
    this.activeWeaponId = id;
    for (const [k, built] of Object.entries(this.weaponMeshes)) {
      built.group.visible = k === id && !this.currentVehicle;
    }
    const active = this.weaponMeshes[id];
    if (active) {
      this.muzzleObj.position.copy(active.muzzleLocal);
    }
  }

  triggerAttackPose(type) {
    if (type === 'melee') this.meleeVisual = 1.0;
    else this.recoilVisual = 1.0;
  }

  getMuzzleWorldPos() {
    this.mesh.updateMatrixWorld(true);
    const out = new THREE.Vector3();
    if (this.weaponMeshes[this.activeWeaponId]) {
      this.muzzleObj.getWorldPosition(out);
    } else {
      out.set(this.x, this.y + 1.35, this.z);
    }
    return out;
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
    this.aiming = false;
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
    for (const [k, built] of Object.entries(this.weaponMeshes)) {
      built.group.visible = k === this.activeWeaponId;
    }
    return v;
  }

  respawn() {
    if (this.currentVehicle) this.exitVehicle();
    this.dead = false;
    this.health = 100;
    this.nitro.value = 100;
    this.x = PLAYER_SPAWN.x;
    this.y = PLAYER_SPAWN.y;
    this.z = PLAYER_SPAWN.z;
    this.vy = 0;
    this.yaw = PLAYER_SPAWN.yaw;
    this.mesh.visible = true;
    this.mesh.position.set(this.x, this.y, this.z);
    this.mesh.rotation.set(0, this.yaw, 0);
    this._play('idle');
  }

  _groundY(x, z) {
    if (x > WORLD.boardwalkEndX) {
      return Math.max(-0.18, 0.16 - ((x - WORLD.boardwalkEndX) / 50) * 0.52);
    }
    if (x > WORLD.boardwalkStartX) return WORLD.curbY;
    if (x > 24.0 && x <= WORLD.boardwalkStartX) return WORLD.curbY;
    return 0.02;
  }

  update(dt, input, cameraYaw, colliders, aiming = false) {
    if (this.dead) return;
    if (this.currentVehicle) {
      this.x = this.currentVehicle.x;
      this.y = this.currentVehicle.y;
      this.z = this.currentVehicle.z;
      this.yaw = this.currentVehicle.yaw;
      this.speed = Math.abs(this.currentVehicle.speed);
      return;
    }

    this.aiming = aiming;
    this.recoilVisual = Math.max(0, this.recoilVisual - dt * 8.5);
    this.meleeVisual = Math.max(0, this.meleeVisual - dt * 6.0);

    const { fwd, right } = input.moveAxis;
    const sprinting = !aiming && (input.down('ShiftLeft') || input.down('ShiftRight'));
    const wantMove = Math.abs(fwd) > 0 || Math.abs(right) > 0;

    // Move relative to camera yaw
    const camSin = Math.sin(cameraYaw);
    const camCos = Math.cos(cameraYaw);
    const dirX = -camSin * fwd + camCos * right;
    const dirZ = -camCos * fwd - camSin * right;
    const len = Math.hypot(dirX, dirZ);

    const maxSpd = aiming ? 2.6 : sprinting ? 7.8 : 4.2;
    if (wantMove && len > 0.01) {
      const nx = dirX / len;
      const nz = dirZ / len;
      this.speed += (maxSpd - this.speed) * Math.min(1, dt * 10);
      this.x += nx * this.speed * dt;
      this.z += nz * this.speed * dt;
      if (!aiming) {
        const targetYaw = Math.atan2(nx, nz) + Math.PI;
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 12);
      }
      this._play(sprinting ? 'run' : 'walk');
    } else {
      this.speed *= Math.pow(0.05, dt);
      if (this.speed < 0.08) this.speed = 0;
      this._play('idle');
    }

    // When aiming or firing, smoothly align body to face camera crosshair direction
    if (aiming || this.recoilVisual > 0.05) {
      // Soldier faces -Z when yaw=0; camera looks toward (-sin(cameraYaw), -cos(cameraYaw))
      const targetYaw = cameraYaw;
      let diff = targetYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * 18);
    }

    // Subtle weapon mount aiming raise, recoil kick, and slide blowback
    const hasGun = this.activeWeaponId !== 'unarmed';
    if (hasGun) {
      const targetY = aiming ? 1.32 : 1.18;
      const targetZ = aiming ? -0.46 : -0.34;
      const targetX = aiming ? -0.22 : -0.32;
      this.weaponMount.position.x += (targetX - this.weaponMount.position.x) * Math.min(1, dt * 14);
      this.weaponMount.position.y += (targetY - this.weaponMount.position.y) * Math.min(1, dt * 14);
      this.weaponMount.position.z = targetZ + this.recoilVisual * 0.075;
      this.weaponMount.rotation.x = this.recoilVisual * 0.22;
      const built = this.weaponMeshes[this.activeWeaponId];
      if (built && built.slideMesh) {
        built.slideMesh.position.z = built.slideMesh.userData.baseZ ?? (built.slideMesh.userData.baseZ = built.slideMesh.position.z);
        built.slideMesh.position.z -= this.recoilVisual * 0.042;
      }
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
