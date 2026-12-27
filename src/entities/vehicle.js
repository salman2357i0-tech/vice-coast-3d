import * as THREE from 'three';
import { WORLD } from '../world/constants.js';

export class VehicleEntity {
  constructor({ id, name, modelKey, scene, assets, tex, x, z, yaw = 0, isHeroFerrari = false, isPolice = false, maxSpeed = 38, color = null }) {
    this.id = id;
    this.name = name;
    this.modelKey = modelKey;
    this.isHeroFerrari = isHeroFerrari;
    this.isPolice = isPolice;
    this.x = x;
    this.y = 0;
    this.z = z;
    this.yaw = yaw;
    this.vx = 0;
    this.vz = 0;
    this.speed = 0; // signed forward m/s
    this.steerAngle = 0;
    this.pitch = 0;
    this.roll = 0;
    this.health = 100;
    this.maxSpeed = maxSpeed;
    this.driverType = 'none'; // 'player' | 'ai' | 'none'
    this.braking = false;
    this.drifting = false;
    this.radius = 2.4;

    this.root = new THREE.Group();
    this.bodyPivot = new THREE.Group();
    this.root.add(this.bodyPivot);

    this.wheels = [];
    this.frontWheels = [];
    this.brakeMat = null;
    this.sirenRed = null;
    this.sirenBlue = null;
    this.sirenLight = null;
    this.sirenTimer = Math.random() * 6;

    if (isHeroFerrari) {
      this._buildFerrari(assets, tex, color || 0xc8102e);
    } else {
      this._buildStandardCar(assets, modelKey, isPolice, color);
    }

    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.y = this.yaw;
    scene.add(this.root);
  }

  _buildFerrari(assets, tex, paintHex) {
    const raw = assets.getRaw('ferrari');
    if (!raw) {
      this._buildStandardCar(assets, 'car_supercar', false, paintHex);
      return;
    }
    const car = raw.scene.clone(true);
    // Align ferrari.glb so its front faces +Z in local rig space
    car.rotation.y = Math.PI;

    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: paintHex,
      metalness: 0.72,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 1.0,
    });
    const detailMat = new THREE.MeshStandardMaterial({ color: 0x1d1f24, metalness: 0.8, roughness: 0.35 });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f1824,
      metalness: 0.45,
      roughness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      transparent: true,
      opacity: 0.62,
    });
    this.brakeMat = new THREE.MeshStandardMaterial({
      color: 0x990000,
      emissive: 0xff1111,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });
    const headMat = new THREE.MeshStandardMaterial({
      color: 0xfff6e5,
      emissive: 0xfff2cf,
      emissiveIntensity: 2.2,
      roughness: 0.1,
    });

    car.traverse((ch) => {
      if (!ch.isMesh) return;
      ch.castShadow = true;
      ch.receiveShadow = true;
      const n = ch.name.toLowerCase();
      if (n === 'body') ch.material = bodyMat;
      else if (n === 'glass') ch.material = glassMat;
      else if (n === 'lights_red') ch.material = this.brakeMat;
      else if (n === 'lights' || n === 'leds') ch.material = headMat;
      else if (n === 'trim' || n === 'grills' || n === 'wipers') ch.material = detailMat;
    });

    // Ensure grounded at y=0
    const wrap = new THREE.Group();
    wrap.add(car);
    wrap.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(car);
    const c = new THREE.Vector3();
    box.getCenter(c);
    car.position.x -= c.x;
    car.position.z -= c.z;
    car.position.y -= box.min.y;

    this.bodyPivot.add(wrap);

    // Grab spinning wheel nodes
    for (const wName of ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr']) {
      const wn = car.getObjectByName(wName);
      if (wn) {
        this.wheels.push(wn);
        if (wName === 'wheel_fl' || wName === 'wheel_fr') this.frontWheels.push(wn);
      }
    }

    // Grounded soft alpha contact shadow (zero white rectangle edges!)
    const sc = document.createElement('canvas');
    sc.width = 128; sc.height = 256;
    const sctx = sc.getContext('2d');
    const gr = sctx.createRadialGradient(64, 128, 12, 64, 128, 62);
    gr.addColorStop(0, 'rgba(4, 6, 10, 0.82)');
    gr.addColorStop(0.55, 'rgba(4, 6, 10, 0.45)');
    gr.addColorStop(1, 'rgba(4, 6, 10, 0.0)');
    sctx.fillStyle = gr;
    sctx.scale(1, 2);
    sctx.fillRect(0, 0, 128, 128);
    const aoTex = new THREE.CanvasTexture(sc);
    const ao = new THREE.Mesh(
      new THREE.PlaneGeometry(2.55, 5.15),
      new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false })
    );
    ao.rotation.x = -Math.PI / 2;
    ao.position.y = 0.025;
    this.root.add(ao);

    // Subtle dual headlight beams (avoid blowing out sunlit crosswalks)
    for (const lx of [-0.66, 0.66]) {
      const spot = new THREE.SpotLight(0xfff0d4, 5.5, 34, Math.PI * 0.2, 0.65, 1.9);
      spot.position.set(lx, 0.72, 2.15);
      spot.target.position.set(lx * 1.15, 0.0, 22);
      this.bodyPivot.add(spot, spot.target);
    }
  }

  _buildStandardCar(assets, key, isPolice, tintHex) {
    const length = key.includes('suv') ? 4.85 : key.includes('police') ? 4.8 : key.includes('taxi') ? 4.7 : 4.6;
    const obj = assets.instantiateNormalized(key, { length });
    if (obj) {
      if (tintHex) {
        obj.traverse((ch) => {
          if (ch.isMesh && ch.material) {
            ch.material = ch.material.clone();
            ch.material.color.lerp(new THREE.Color(tintHex), 0.35);
          }
        });
      }
      // Subtle gloss boost so cars catch the sunset HDRI!
      obj.traverse((ch) => {
        if (ch.isMesh && ch.material && ch.material.roughness !== undefined) {
          ch.material = ch.material.clone();
          ch.material.roughness = Math.min(ch.material.roughness, 0.36);
          ch.material.metalness = Math.max(ch.material.metalness || 0, 0.28);
        }
      });
      this.bodyPivot.add(obj);

      // Soft contact shadow blob
      const sz = obj.userData.size || new THREE.Vector3(2.1, 1.4, 4.6);
      const blob = new THREE.Mesh(
        new THREE.PlaneGeometry(sz.x * 1.18, sz.z * 1.14),
        new THREE.MeshBasicMaterial({ color: 0x05070b, transparent: true, opacity: 0.42, depthWrite: false })
      );
      blob.rotation.x = -Math.PI / 2;
      blob.position.y = 0.025;
      this.root.add(blob);

      // Glowing headlight & taillight dots for night/sunset realism
      const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff5da });
      const tlMat = new THREE.MeshBasicMaterial({ color: 0xff2a3c });
      const hy = sz.y * 0.42;
      const hz = sz.z * 0.48;
      for (const sx of [-sz.x * 0.32, sz.x * 0.32]) {
        const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 6, 6), hlMat);
        hl.position.set(sx, hy, hz);
        const tl = new THREE.Mesh(new THREE.SphereGeometry(0.10, 6, 6), tlMat);
        tl.position.set(sx, hy + 0.06, -hz);
        this.bodyPivot.add(hl, tl);
      }

      // Flashing VCPD Lightbar on Police Interceptors!
      if (isPolice) {
        const barBase = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 0.09, 0.28),
          new THREE.MeshStandardMaterial({ color: 0x11151d, roughness: 0.35 })
        );
        barBase.position.set(0, sz.y + 0.04, 0.05);
        this.sirenRed = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.13, 0.22),
          new THREE.MeshBasicMaterial({ color: 0xff1e3a })
        );
        this.sirenRed.position.set(-0.32, sz.y + 0.09, 0.05);
        this.sirenBlue = new THREE.Mesh(
          new THREE.BoxGeometry(0.46, 0.13, 0.22),
          new THREE.MeshBasicMaterial({ color: 0x1f7bff })
        );
        this.sirenBlue.position.set(0.32, sz.y + 0.09, 0.05);
        this.sirenLight = new THREE.PointLight(0xff2a44, 0, 22, 1.5);
        this.sirenLight.position.set(0, sz.y + 0.65, 0.05);
        this.bodyPivot.add(barBase, this.sirenRed, this.sirenBlue, this.sirenLight);
      }
    }
  }

  getGearLabel() {
    const a = Math.abs(this.speed);
    if (this.speed < -0.6) return 'R';
    if (a < 0.8) return 'N';
    if (a < 8) return '1';
    if (a < 15) return '2';
    if (a < 23) return '3';
    if (a < 31) return '4';
    if (a < 38) return '5';
    return '6';
  }

  updatePlayerControl(dt, input, colliders, particles, audio, nitroState) {
    const { fwd, right } = input.moveAxis;
    const handbrake = input.down('Space');
    const boost = input.down('ShiftLeft') || input.down('ShiftRight');

    const topSpd = this.maxSpeed * (boost && nitroState.value > 2 && fwd > 0 ? 1.38 : 1.0);
    if (boost && nitroState.value > 2 && fwd > 0) {
      nitroState.value = Math.max(0, nitroState.value - dt * 26);
    } else {
      nitroState.value = Math.min(100, nitroState.value + dt * 9);
    }

    const accel = this.isHeroFerrari ? 24.5 : 18.5;
    const brakePower = 30.0;
    this.braking = false;

    if (fwd > 0) {
      this.speed += accel * dt * (boost && nitroState.value > 2 ? 1.35 : 1.0);
    } else if (fwd < 0) {
      if (this.speed > 1.2) {
        this.speed -= brakePower * dt;
        this.braking = true;
      } else {
        this.speed -= 12.5 * dt;
      }
    } else {
      // Natural rolling drag
      this.speed *= Math.pow(0.28, dt);
      if (Math.abs(this.speed) < 0.08) this.speed = 0;
    }

    if (handbrake) {
      this.speed *= Math.pow(0.18, dt);
      this.braking = true;
    }
    this.speed = Math.max(-13, Math.min(topSpd, this.speed));

    // Steering response
    const targetSteer = -right * 0.52;
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, dt * 10);

    const speedFactor = Math.min(1, Math.abs(this.speed) / 4.5);
    const turnDir = this.speed >= -0.05 ? 1 : -1;
    const gripTurn = handbrake ? 2.85 : 2.15;
    this.yaw += this.steerAngle * gripTurn * speedFactor * turnDir * dt;

    // Velocity blending for tactile drifting
    const fx = Math.sin(this.yaw);
    const fz = Math.cos(this.yaw);
    const targetVx = fx * this.speed;
    const targetVz = fz * this.speed;
    const lateralGrip = handbrake ? 2.4 : 7.5;
    this.vx += (targetVx - this.vx) * Math.min(1, dt * lateralGrip);
    this.vz += (targetVz - this.vz) * Math.min(1, dt * lateralGrip);

    // Slip angle detection for smoke & screech
    const lateralSlip = Math.abs(this.vx * -fz + this.vz * fx);
    this.drifting = (handbrake && Math.abs(this.speed) > 5) || lateralSlip > 3.6;
    if (this.drifting && Math.abs(this.speed) > 5) {
      const rx = this.x - fx * 1.4;
      const rz = this.z - fz * 1.4;
      particles.emitSmoke(rx + fz * 0.75, 0.25, rz - fx * 0.75, 1);
      particles.emitSmoke(rx - fz * 0.75, 0.25, rz + fx * 0.75, 1);
    }

    // Integrate & resolve world/building collisions
    const nextX = this.x + this.vx * dt;
    const nextZ = this.z + this.vz * dt;
    const hit = this._resolveCollision(nextX, nextZ, colliders, particles, audio);

    // Suspension pitch/roll juice
    const targetPitch = (this.braking ? 0.032 : fwd > 0 ? -0.022 : 0);
    const targetRoll = right * Math.min(1, Math.abs(this.speed) / 22) * (handbrake ? 0.068 : 0.042);
    this.pitch += (targetPitch - this.pitch) * Math.min(1, dt * 8);
    this.roll += (targetRoll - this.roll) * Math.min(1, dt * 8);

    this.syncVisuals(dt, false);
    return { hitStrength: hit, throttle: fwd };
  }

  _resolveCollision(nx, nz, colliders, particles, audio) {
    let hitStrength = 0;
    // Clamp world perimeter (stop cleanly at beach shoreline before deep ocean!)
    const clX = Math.max(WORLD.minX, Math.min(WORLD.beachEndX - 18, nx));
    const clZ = Math.max(WORLD.minZ, Math.min(WORLD.maxZ, nz));
    if (clX !== nx || clZ !== nz) {
      this.speed *= -0.25;
      this.vx *= -0.25;
      this.vz *= -0.25;
      hitStrength = 0.2;
    }
    this.x = clX;
    this.z = clZ;

    // Building AABB sliding collision
    for (const b of colliders) {
      const closestX = Math.max(b.minX, Math.min(this.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(this.z, b.maxZ));
      const dx = this.x - closestX;
      const dz = this.z - closestZ;
      const d2 = dx * dx + dz * dz;
      if (d2 < this.radius * this.radius) {
        const d = Math.sqrt(d2) || 0.001;
        const push = this.radius - d;
        const nxrm = dx / d;
        const nzrm = dz / d;
        this.x += nxrm * push;
        this.z += nzrm * push;
        const impact = Math.abs(this.vx * nxrm + this.vz * nzrm);
        if (impact > 4) {
          hitStrength = Math.max(hitStrength, Math.min(1, impact / 22));
          this.health = Math.max(15, this.health - impact * 0.6);
          if (particles) particles.emitSparks(closestX, 0.85, closestZ, 7);
          if (audio) audio.playCrash(hitStrength);
        }
        this.vx -= nxrm * (this.vx * nxrm + this.vz * nzrm) * 1.25;
        this.vz -= nzrm * (this.vx * nxrm + this.vz * nzrm) * 1.25;
        this.speed *= 0.62;
      }
    }
    return hitStrength;
  }

  syncVisuals(dt, sirenOn = false) {
    // Ground height slope on beach sand
    this.y = this.x > WORLD.boardwalkEndX
      ? Math.max(-0.22, 0.16 - ((this.x - WORLD.boardwalkEndX) / 50) * 0.52)
      : this.x > WORLD.boardwalkStartX
        ? WORLD.curbY
        : 0.01;

    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.y = this.yaw;
    this.bodyPivot.rotation.x = this.pitch;
    this.bodyPivot.rotation.z = this.roll;

    // Spin wheels on Ferrari
    for (const w of this.wheels) {
      w.rotation.x -= (this.speed * dt) / 0.34;
    }
    for (const fw of this.frontWheels) {
      fw.rotation.y = this.steerAngle * 0.7;
    }
    if (this.brakeMat) {
      this.brakeMat.emissiveIntensity = this.braking ? 3.2 : 0.7;
    }

    // Flashing police lightbar
    if (this.isPolice && this.sirenRed && this.sirenBlue) {
      if (sirenOn) {
        this.sirenTimer += dt * 11;
        const flip = Math.sin(this.sirenTimer) > 0;
        this.sirenRed.material.color.setHex(flip ? 0xff1e3a : 0x3b0810);
        this.sirenBlue.material.color.setHex(!flip ? 0x2288ff : 0x0a1c38);
        this.sirenLight.color.setHex(flip ? 0xff2244 : 0x2288ff);
        this.sirenLight.intensity = 22;
      } else {
        this.sirenRed.material.color.setHex(0x6e1020);
        this.sirenBlue.material.color.setHex(0x10356e);
        this.sirenLight.intensity = 0;
      }
    }
  }
}
