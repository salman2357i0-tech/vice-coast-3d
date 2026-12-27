import * as THREE from 'three';

export const WEAPON_DEFS = [
  {
    id: 'unarmed',
    slot: 1,
    name: 'UNARMED',
    short: 'FISTS',
    magSize: 0,
    reserve: 0,
    fireRate: 0.45,
    auto: false,
    damage: 20,
    pellets: 1,
    spread: 0,
    range: 2.6,
    recoilPitch: 0.01,
    reloadTime: 0,
  },
  {
    id: 'pistol',
    slot: 2,
    name: '9MM TACTICAL',
    short: '9MM',
    magSize: 15,
    reserve: 120,
    fireRate: 0.21,
    auto: false,
    damage: 28,
    pellets: 1,
    spread: 0.012,
    range: 75,
    recoilPitch: 0.022,
    reloadTime: 1.05,
  },
  {
    id: 'smg',
    slot: 3,
    name: 'MP9 MICRO SMG',
    short: 'SMG',
    magSize: 30,
    reserve: 180,
    fireRate: 0.085,
    auto: true,
    damage: 18,
    pellets: 1,
    spread: 0.028,
    range: 62,
    recoilPitch: 0.016,
    reloadTime: 1.35,
  },
  {
    id: 'rifle',
    slot: 4,
    name: 'MK-18 CARBINE',
    short: 'MK-18',
    magSize: 30,
    reserve: 180,
    fireRate: 0.105,
    auto: true,
    damage: 32,
    pellets: 1,
    spread: 0.010,
    range: 110,
    recoilPitch: 0.025,
    reloadTime: 1.55,
  },
  {
    id: 'shotgun',
    slot: 5,
    name: 'M870 SHOTGUN',
    short: 'M870',
    magSize: 8,
    reserve: 48,
    fireRate: 0.72,
    auto: false,
    damage: 16,
    pellets: 6,
    spread: 0.055,
    range: 34,
    recoilPitch: 0.052,
    reloadTime: 1.85,
  },
];

// Shared PBR realistic firearm materials
function makeMats() {
  return {
    gunmetal: new THREE.MeshStandardMaterial({ color: 0x1d2128, metalness: 0.86, roughness: 0.28 }),
    slide: new THREE.MeshStandardMaterial({ color: 0x2d333d, metalness: 0.90, roughness: 0.22 }),
    polymer: new THREE.MeshStandardMaterial({ color: 0x14161a, metalness: 0.08, roughness: 0.78 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xc8ced6, metalness: 0.95, roughness: 0.16 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x623b23, metalness: 0.04, roughness: 0.65 }),
    tan: new THREE.MeshStandardMaterial({ color: 0x7c6e58, metalness: 0.12, roughness: 0.72 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd9a84e, metalness: 0.92, roughness: 0.25 }),
    redDot: new THREE.MeshBasicMaterial({ color: 0xff2a3c }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x162634, metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.45 }),
  };
}

/**
 * Builds high-detail multi-part PBR weapon meshes oriented forward along +Z.
 * Returns { group, muzzleLocal, slideMesh }.
 */
export function buildWeaponMesh(id) {
  const m = makeMats();
  const g = new THREE.Group();
  let muzzleLocal = new THREE.Vector3(0, 0.04, 0.35);
  let slideMesh = null;

  if (id === 'pistol') {
    // 9mm Tactical Pistol (frame, grip, trigger guard, moving slide, chrome barrel, accessory rail, sights)
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.034, 0.19), m.polymer);
    frame.position.set(0, 0.015, 0.06);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.105, 0.046), m.polymer);
    grip.position.set(0, -0.048, -0.012);
    grip.rotation.x = 0.24;
    const magBase = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.048), m.gunmetal);
    magBase.position.set(0, -0.10, -0.025);
    const guardBot = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.008, 0.052), m.polymer);
    guardBot.position.set(0, -0.018, 0.045);
    const guardFront = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.028, 0.008), m.polymer);
    guardFront.position.set(0, -0.004, 0.068);

    const slide = new THREE.Group();
    const slideBody = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.038, 0.195), m.slide);
    slideBody.position.set(0, 0.046, 0.056);
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.040, 0.016, 0.042), m.chrome);
    port.position.set(0.001, 0.052, 0.045);
    const fSight = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.012, 0.012), m.redDot);
    fSight.position.set(0, 0.068, 0.142);
    const rSight = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.012, 0.012), m.gunmetal);
    rSight.position.set(0, 0.068, -0.03);
    slide.add(slideBody, port, fSight, rSight);
    slideMesh = slide;

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.045, 10), m.chrome);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.045, 0.165);
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.022, 0.058), m.gunmetal);
    light.position.set(0, -0.006, 0.125);

    g.add(frame, grip, magBase, guardBot, guardFront, slide, barrel, light);
    muzzleLocal = new THREE.Vector3(0, 0.046, 0.21);
  } else if (id === 'smg') {
    // MP9 Micro SMG (compact receiver, top rail, folding stock, vertical grip, extended mag, micro suppressor)
    const recv = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.088, 0.24), m.polymer);
    recv.position.set(0, 0.032, 0.05);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.032, 0.25), m.gunmetal);
    upper.position.set(0, 0.084, 0.052);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.115, 0.048), m.polymer);
    grip.position.set(0, -0.045, 0.002);
    grip.rotation.x = 0.16;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.14, 0.036), m.slide);
    mag.position.set(0, -0.08, 0.015);
    mag.rotation.x = 0.14;
    const foreGrip = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.085, 8), m.polymer);
    foreGrip.position.set(0, -0.036, 0.13);
    const opticBase = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.026, 0.05), m.gunmetal);
    opticBase.position.set(0, 0.11, 0.02);
    const lens = new THREE.Mesh(new THREE.PlaneGeometry(0.022, 0.02), m.glass);
    lens.position.set(0, 0.114, 0.045);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.003, 6, 6), m.redDot);
    dot.position.set(0, 0.114, 0.022);
    const supp = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.15, 12), m.slide);
    supp.rotation.x = Math.PI / 2;
    supp.position.set(0, 0.056, 0.24);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.016, 0.19), m.gunmetal);
    stock.position.set(0, 0.056, -0.15);
    const butt = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.082, 0.018), m.polymer);
    butt.position.set(0, 0.032, -0.245);
    g.add(recv, upper, grip, mag, foreGrip, opticBase, lens, dot, supp, stock, butt);
    muzzleLocal = new THREE.Vector3(0, 0.056, 0.34);
  } else if (id === 'rifle') {
    // MK-18 Tactical Carbine (tan/gunmetal receiver, quad-rail handguard, EOTech optic, curved mag, collapsible stock, angled grip)
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.072, 0.21), m.tan);
    lower.position.set(0, 0.032, 0.02);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.044, 0.22), m.gunmetal);
    upper.position.set(0, 0.082, 0.02);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.054, 0.28), m.tan);
    rail.position.set(0, 0.068, 0.25);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.34, 10), m.slide);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.068, 0.32);
    const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.055, 8), m.gunmetal);
    muzzleBrake.rotation.x = Math.PI / 2;
    muzzleBrake.position.set(0, 0.068, 0.49);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.115, 0.046), m.polymer);
    grip.position.set(0, -0.045, -0.03);
    grip.rotation.x = 0.24;
    const foreGrip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.075, 0.036), m.polymer);
    foreGrip.position.set(0, 0.008, 0.25);
    foreGrip.rotation.x = -0.25;
    // Curved STANAG magazine
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.16, 0.062), m.gunmetal);
    mag.position.set(0, -0.068, 0.085);
    mag.rotation.x = -0.18;
    // Holographic sight
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.044, 0.074), m.gunmetal);
    optic.position.set(0, 0.122, 0.03);
    const redDot = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 6, 6), m.redDot);
    redDot.position.set(0, 0.124, 0.03);
    // Buffer tube & buttstock
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.22, 10), m.gunmetal);
    tube.rotation.x = Math.PI / 2;
    tube.position.set(0, 0.074, -0.19);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.11, 0.14), m.tan);
    stock.position.set(0, 0.048, -0.26);
    slideMesh = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.045), m.chrome);
    slideMesh.position.set(0.028, 0.082, 0.05);
    g.add(lower, upper, rail, barrel, muzzleBrake, grip, foreGrip, mag, optic, redDot, tube, stock, slideMesh);
    muzzleLocal = new THREE.Vector3(0, 0.068, 0.54);
  } else if (id === 'shotgun') {
    // M870 Tactical Pump Shotgun (steel receiver, tubular mag, walnut pump forend & stock, heat shield)
    const recv = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.072, 0.22), m.gunmetal);
    recv.position.set(0, 0.048, 0.04);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.58, 12), m.slide);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.070, 0.36);
    const magTube = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.50, 10), m.gunmetal);
    magTube.rotation.x = Math.PI / 2;
    magTube.position.set(0, 0.040, 0.33);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.19, 10), m.wood);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, 0.036, 0.30);
    slideMesh = pump;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.095, 0.30), m.wood);
    stock.position.set(0, 0.004, -0.18);
    stock.rotation.x = 0.22;
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.102, 0.024), m.polymer);
    pad.position.set(0, -0.028, -0.325);
    pad.rotation.x = 0.22;
    const port = new THREE.Mesh(new THREE.BoxGeometry(0.050, 0.022, 0.068), m.chrome);
    port.position.set(0.002, 0.052, 0.055);
    const sight = new THREE.Mesh(new THREE.SphereGeometry(0.005, 6, 6), m.brass);
    sight.position.set(0, 0.088, 0.63);
    g.add(recv, barrel, magTube, pump, stock, pad, port, sight);
    muzzleLocal = new THREE.Vector3(0, 0.070, 0.67);
  }

  g.traverse((ch) => {
    if (ch.isMesh) {
      ch.castShadow = true;
      ch.receiveShadow = false;
    }
  });

  return { group: g, muzzleLocal, slideMesh };
}

export class WeaponSystem {
  constructor(scene, audio, particles, hud) {
    this.scene = scene;
    this.audio = audio;
    this.particles = particles;
    this.hud = hud;

    this.slotIdx = 1; // Start equipped with 9MM Tactical Pistol on foot!
    this.ammo = WEAPON_DEFS.map((w) => ({ mag: w.magSize, reserve: w.reserve }));
    this.fireTimer = 0;
    this.reloadTimer = 0;
    this.recoilKick = 0;
    this.spreadBloom = 0;
    this.hitmarkerTimer = 0;
    this.hitmarkerCrit = false;
    this.lastShotTime = -999;

    // Pooled tracers & brass shell casings
    this.tracers = [];
    this.casings = [];

    const tracerGeo = new THREE.CylinderGeometry(0.018, 0.018, 1, 6);
    tracerGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(
        tracerGeo,
        new THREE.MeshBasicMaterial({ color: 0xffd578, transparent: true, opacity: 0 })
      );
      m.visible = false;
      scene.add(m);
      this.tracers.push({ mesh: m, life: 0, maxLife: 0.08 });
    }

    const shellGeo = new THREE.CylinderGeometry(0.008, 0.008, 0.032, 6);
    const shellMat = new THREE.MeshStandardMaterial({ color: 0xe3b450, metalness: 0.92, roughness: 0.2 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(shellGeo, shellMat);
      m.visible = false;
      scene.add(m);
      this.casings.push({ mesh: m, life: 0, vel: new THREE.Vector3(), spin: new THREE.Vector3() });
    }

    // Muzzle flash sprite + brief point light
    this.muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffc65a, transparent: true, opacity: 0 })
    );
    this.muzzleFlash.visible = false;
    this.muzzleLight = new THREE.PointLight(0xffa63f, 0, 14, 2);
    this.muzzleTimer = 0;
    scene.add(this.muzzleFlash, this.muzzleLight);

    this.raycaster = new THREE.Raycaster();
  }

  get current() {
    return WEAPON_DEFS[this.slotIdx];
  }

  get currentAmmo() {
    return this.ammo[this.slotIdx];
  }

  selectSlot(idx) {
    const clamped = ((idx % WEAPON_DEFS.length) + WEAPON_DEFS.length) % WEAPON_DEFS.length;
    if (clamped === this.slotIdx) return;
    this.slotIdx = clamped;
    this.reloadTimer = 0;
    this.fireTimer = 0.14;
    this.hud.toast(`EQUIPPED: ${this.current.name}`);
  }

  startReload() {
    const def = this.current;
    const st = this.currentAmmo;
    if (def.magSize === 0 || this.reloadTimer > 0) return;
    if (st.mag >= def.magSize || st.reserve <= 0) return;
    this.reloadTimer = def.reloadTime;
    this.audio.playReload();
  }

  _finishReload() {
    const def = this.current;
    const st = this.currentAmmo;
    const need = def.magSize - st.mag;
    const take = Math.min(need, st.reserve);
    st.mag += take;
    st.reserve -= take;
  }

  _spawnTracer(from, to) {
    const slot = this.tracers.find((t) => t.life <= 0);
    if (!slot) return;
    const dist = from.distanceTo(to);
    slot.life = slot.maxLife = 0.075;
    slot.mesh.visible = true;
    slot.mesh.position.copy(from).lerp(to, 0.5);
    slot.mesh.scale.set(1, 1, Math.max(0.5, dist));
    slot.mesh.lookAt(to);
    slot.mesh.material.opacity = 0.92;
  }

  _spawnCasing(origin, rightVec, isShotgun) {
    const slot = this.casings.find((c) => c.life <= 0);
    if (!slot) return;
    slot.life = 1.4;
    slot.mesh.visible = true;
    slot.mesh.position.copy(origin);
    slot.mesh.scale.setScalar(isShotgun ? 1.55 : 1.0);
    slot.vel.copy(rightVec).multiplyScalar(2.4 + Math.random() * 1.4);
    slot.vel.y += 2.2 + Math.random() * 1.1;
    slot.spin.set(Math.random() * 18, Math.random() * 18, Math.random() * 18);
  }

  fire({ camera, player, agentMgr, heroCar, colliders, missions, nowTime }) {
    const def = this.current;
    if (this.fireTimer > 0 || this.reloadTimer > 0) return false;

    if (def.id === 'unarmed') {
      this.fireTimer = def.fireRate;
      this.audio.playMelee();
      player.triggerAttackPose('melee');
      // Short forward melee punch check
      const fwd = new THREE.Vector3();
      camera.getWorldDirection(fwd);
      for (const a of agentMgr.agents) {
        if (a.state === 'DOWN') continue;
        const d = Math.hypot(a.x - player.x, a.z - player.z);
        if (d < 2.8) {
          agentMgr.onHitAgent(a, def.damage, player, missions);
          this.hitmarkerTimer = 0.22;
          this.hitmarkerCrit = a.hp <= 0;
          break;
        }
      }
      return true;
    }

    const st = this.currentAmmo;
    if (st.mag <= 0) {
      if (st.reserve > 0) this.startReload();
      else this.audio.playDryFire();
      this.fireTimer = 0.25;
      return false;
    }

    st.mag--;
    this.fireTimer = def.fireRate;
    this.recoilKick = 1.0;
    this.spreadBloom = Math.min(0.04, this.spreadBloom + def.spread * 0.55);
    this.lastShotTime = nowTime;

    this.audio.playGunshot(def.id);
    player.triggerAttackPose('fire');

    const muzzleWorld = player.getMuzzleWorldPos();
    const rightVec = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);

    // Muzzle flash & light pulse
    this.muzzleFlash.visible = true;
    this.muzzleFlash.position.copy(muzzleWorld);
    this.muzzleFlash.scale.setScalar(def.id === 'shotgun' ? 1.85 : def.id === 'rifle' ? 1.25 : 0.9);
    this.muzzleFlash.material.opacity = 0.95;
    this.muzzleLight.position.copy(muzzleWorld);
    this.muzzleLight.intensity = def.id === 'shotgun' ? 28 : 16;
    this.muzzleTimer = 0.055;

    this._spawnCasing(muzzleWorld.clone().addScaledVector(rightVec, 0.06), rightVec, def.id === 'shotgun');
    this.particles.emitSmoke(muzzleWorld.x, muzzleWorld.y, muzzleWorld.z, 1, 0xd8d8dc);

    // Alert nearby strangers & witnesses cleanly!
    const witnessed = agentMgr.onGunshotHeard(player.x, player.z, missions, nowTime);

    let hitAny = false;
    let critAny = false;
    const allVehicles = [heroCar, ...agentMgr.vehicles].filter(Boolean);

    for (let p = 0; p < def.pellets; p++) {
      const sx = (Math.random() - 0.5) * (def.spread + this.spreadBloom) * 2;
      const sy = (Math.random() - 0.5) * (def.spread + this.spreadBloom) * 2;
      this.raycaster.setFromCamera(new THREE.Vector2(sx, sy), camera);
      const ray = this.raycaster.ray;

      let bestDist = def.range;
      let hitPoint = ray.origin.clone().addScaledVector(ray.direction, def.range);
      let hitType = 'none';
      let hitTarget = null;

      // Ground plane hit
      if (ray.direction.y < -0.01) {
        const gt = (0.05 - ray.origin.y) / ray.direction.y;
        if (gt > 1 && gt < bestDist) {
          bestDist = gt;
          hitPoint = ray.origin.clone().addScaledVector(ray.direction, gt);
          hitType = 'ground';
        }
      }

      // Building AABBs
      for (const b of colliders) {
        const box = new THREE.Box3(
          new THREE.Vector3(b.minX, 0, b.minZ),
          new THREE.Vector3(b.maxX, 28, b.maxZ)
        );
        const pt = ray.intersectBox(box, new THREE.Vector3());
        if (pt) {
          const d = ray.origin.distanceTo(pt);
          if (d > 1.2 && d < bestDist) {
            bestDist = d;
            hitPoint = pt;
            hitType = 'wall';
          }
        }
      }

      // Vehicles
      for (const v of allVehicles) {
        const sphere = new THREE.Sphere(new THREE.Vector3(v.x, v.y + 0.9, v.z), 2.15);
        const pt = ray.intersectSphere(sphere, new THREE.Vector3());
        if (pt) {
          const d = ray.origin.distanceTo(pt);
          if (d > 1.5 && d < bestDist) {
            bestDist = d;
            hitPoint = pt;
            hitType = 'vehicle';
            hitTarget = v;
          }
        }
      }

      // Pedestrian & Foot Officer agents
      for (const a of agentMgr.agents) {
        if (a.isVehicle || a.state === 'DOWN') continue;
        const sphere = new THREE.Sphere(new THREE.Vector3(a.x, a.y + 1.0, a.z), 0.72);
        const pt = ray.intersectSphere(sphere, new THREE.Vector3());
        if (pt) {
          const d = ray.origin.distanceTo(pt);
          if (d > 1.2 && d < bestDist) {
            bestDist = d;
            hitPoint = pt;
            hitType = 'agent';
            hitTarget = a;
          }
        }
      }

      this._spawnTracer(muzzleWorld, hitPoint);

      if (hitType === 'wall' || hitType === 'ground') {
        this.particles.emitSmoke(hitPoint.x, hitPoint.y + 0.1, hitPoint.z, 1, 0xcac6be);
      } else if (hitType === 'vehicle' && hitTarget) {
        hitAny = true;
        hitTarget.health = Math.max(0, hitTarget.health - def.damage * 0.6);
        this.particles.emitSparks(hitPoint.x, hitPoint.y, hitPoint.z, 5);
        if (hitTarget.health < 40) {
          this.particles.emitSmoke(hitTarget.x, hitTarget.y + 1.1, hitTarget.z, 1, 0x3b3d42);
        }
        const owner = agentMgr.agents.find((a) => a.vehicle === hitTarget);
        if (owner) {
          agentMgr.onShotVehicle(owner, player, missions);
        }
      } else if (hitType === 'agent' && hitTarget) {
        hitAny = true;
        agentMgr.onHitAgent(hitTarget, def.damage, player, missions);
        this.particles.emitSparks(hitPoint.x, hitPoint.y, hitPoint.z, 3);
        if (hitTarget.hp <= 0) critAny = true;
      }
    }

    if (hitAny) {
      this.hitmarkerTimer = 0.2;
      this.hitmarkerCrit = critAny;
    }

    if (st.mag === 0 && st.reserve > 0) {
      this.startReload();
    }

    return { recoil: def.recoilPitch, witnessed };
  }

  update(dt) {
    this.fireTimer = Math.max(0, this.fireTimer - dt);
    this.recoilKick = Math.max(0, this.recoilKick - dt * 6.5);
    this.spreadBloom = Math.max(0, this.spreadBloom - dt * 0.08);
    this.hitmarkerTimer = Math.max(0, this.hitmarkerTimer - dt);

    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloadTimer = 0;
        this._finishReload();
      }
    }

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) {
        this.muzzleFlash.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    for (const t of this.tracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.mesh.visible = false;
      } else {
        t.mesh.material.opacity = (t.life / t.maxLife) * 0.9;
      }
    }

    for (const c of this.casings) {
      if (c.life <= 0) continue;
      c.life -= dt;
      if (c.life <= 0) {
        c.mesh.visible = false;
        continue;
      }
      c.vel.y -= 14 * dt;
      c.mesh.position.addScaledVector(c.vel, dt);
      if (c.mesh.position.y < 0.05) {
        c.mesh.position.y = 0.05;
        c.vel.y *= -0.35;
        c.vel.x *= 0.65;
        c.vel.z *= 0.65;
      }
      c.mesh.rotation.x += c.spin.x * dt;
      c.mesh.rotation.y += c.spin.y * dt;
      c.mesh.rotation.z += c.spin.z * dt;
    }
  }

  getHudState() {
    const def = this.current;
    const st = this.currentAmmo;
    return {
      slotIdx: this.slotIdx,
      id: def.id,
      name: def.name,
      short: def.short,
      mag: st.mag,
      magSize: def.magSize,
      reserve: st.reserve,
      reloading: this.reloadTimer > 0,
      reloadProgress: def.reloadTime > 0 ? 1 - this.reloadTimer / def.reloadTime : 0,
      spread: def.spread + this.spreadBloom,
      hitmarker: this.hitmarkerTimer > 0,
      hitmarkerCrit: this.hitmarkerCrit,
      weapons: WEAPON_DEFS.map((w, i) => ({
        slot: w.slot,
        id: w.id,
        short: w.short,
        mag: this.ammo[i].mag,
        magSize: w.magSize,
        reserve: this.ammo[i].reserve,
      })),
    };
  }
}
