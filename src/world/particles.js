import * as THREE from 'three';

export class ParticleFX {
  constructor(scene, assets) {
    this.scene = scene;
    this.puffs = [];
    this.sparks = [];
    this.flamingos = [];

    const puffGeo = new THREE.SphereGeometry(0.42, 7, 7);
    for (let i = 0; i < 60; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xe6e6e8, transparent: true, opacity: 0, depthWrite: false });
      const m = new THREE.Mesh(puffGeo, mat);
      m.visible = false;
      scene.add(m);
      this.puffs.push({ mesh: m, life: 0, maxLife: 1, vel: new THREE.Vector3() });
    }

    const sparkGeo = new THREE.BoxGeometry(0.12, 0.12, 0.45);
    for (let i = 0; i < 36; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0 });
      const m = new THREE.Mesh(sparkGeo, mat);
      m.visible = false;
      scene.add(m);
      this.sparks.push({ mesh: m, life: 0, maxLife: 0.4, vel: new THREE.Vector3() });
    }

    // Spawn flock of real animated Flamingo GLBs soaring above Vice Beach!
    const fRaw = assets.getRaw('flamingo');
    if (fRaw) {
      for (let i = 0; i < 6; i++) {
        const clone = fRaw.scene.clone(true);
        clone.scale.setScalar(0.022);
        clone.traverse((ch) => {
          if (ch.isMesh) {
            ch.castShadow = false;
            ch.receiveShadow = false;
          }
        });
        const mixer = new THREE.AnimationMixer(clone);
        if (fRaw.animations[0]) {
          const action = mixer.clipAction(fRaw.animations[0]);
          action.time = i * 0.25;
          action.play();
        }
        scene.add(clone);
        this.flamingos.push({
          obj: clone,
          mixer,
          angle: (i / 6) * Math.PI * 2,
          radius: 42 + (i % 3) * 14,
          height: 22 + (i % 2) * 5,
          speed: 0.22 + (i % 3) * 0.03,
          cx: 66,
          cz: -10,
        });
      }
    }
  }

  emitSmoke(x, y, z, count = 1, tint = 0xe8e4df) {
    let left = count;
    for (const p of this.puffs) {
      if (left <= 0) break;
      if (p.life > 0) continue;
      p.life = p.maxLife = 0.75 + Math.random() * 0.55;
      p.mesh.visible = true;
      p.mesh.position.set(x + (Math.random() - 0.5) * 0.5, y, z + (Math.random() - 0.5) * 0.5);
      p.mesh.scale.setScalar(0.75 + Math.random() * 0.4);
      p.mesh.material.color.setHex(tint);
      p.mesh.material.opacity = 0.42;
      p.vel.set((Math.random() - 0.5) * 1.4, 1.0 + Math.random() * 1.2, (Math.random() - 0.5) * 1.4);
      left--;
    }
  }

  emitSparks(x, y, z, count = 8) {
    let left = count;
    for (const s of this.sparks) {
      if (left <= 0) break;
      if (s.life > 0) continue;
      s.life = s.maxLife = 0.25 + Math.random() * 0.25;
      s.mesh.visible = true;
      s.mesh.position.set(x, y, z);
      s.vel.set((Math.random() - 0.5) * 10, 3 + Math.random() * 6, (Math.random() - 0.5) * 10);
      s.mesh.lookAt(s.mesh.position.clone().add(s.vel));
      s.mesh.material.opacity = 1;
      left--;
    }
  }

  update(dt) {
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      const t = 1 - p.life / p.maxLife;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.setScalar(0.75 + t * 2.4);
      p.mesh.material.opacity = (1 - t) * 0.36;
    }

    for (const s of this.sparks) {
      if (s.life <= 0) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.mesh.visible = false;
        continue;
      }
      s.vel.y -= 18 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.material.opacity = s.life / s.maxLife;
    }

    for (const f of this.flamingos) {
      f.mixer.update(dt);
      f.angle += f.speed * dt;
      const nx = f.cx + Math.cos(f.angle) * f.radius;
      const nz = f.cz + Math.sin(f.angle) * f.radius * 1.4;
      const tx = f.cx + Math.cos(f.angle + 0.08) * f.radius;
      const tz = f.cz + Math.sin(f.angle + 0.08) * f.radius * 1.4;
      f.obj.position.set(nx, f.height + Math.sin(f.angle * 3) * 1.2, nz);
      f.obj.lookAt(tx, f.obj.position.y, tz);
    }
  }
}
