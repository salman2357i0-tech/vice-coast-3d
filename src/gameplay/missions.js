import * as THREE from 'three';
import { CASH_DROPS, RACE_CHECKPOINTS, GAS_STATION_BAY } from '../world/constants.js';

export class MissionManager {
  constructor(scene, audio, hud) {
    this.scene = scene;
    this.audio = audio;
    this.hud = hud;
    this.cash = 12500;
    this.wanted = 0;
    this.wantedCooldown = 0;
    this.raceActive = false;
    this.checkpointIdx = 0;
    this.raceTimer = 0;

    // Spinning golden Cash Briefcases
    this.drops = [];
    const caseGeo = new THREE.BoxGeometry(0.95, 0.62, 0.3);
    const caseMat = new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xffaa00,
      emissiveIntensity: 0.9,
      metalness: 0.85,
      roughness: 0.2,
    });
    const haloGeo = new THREE.RingGeometry(0.9, 1.15, 24);
    haloGeo.rotateX(-Math.PI / 2);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0x4dff9e, side: THREE.DoubleSide, transparent: true, opacity: 0.72 });

    for (const d of CASH_DROPS) {
      const g = new THREE.Group();
      const box = new THREE.Mesh(caseGeo, caseMat);
      box.position.y = 1.1;
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.y = 0.28;
      g.add(box, halo);
      g.position.set(d.x, 0, d.z);
      scene.add(g);
      this.drops.push({ mesh: g, box, x: d.x, z: d.z, amount: d.amount, collected: false });
    }

    // Sleek holographic Race Checkpoint Beacon
    this.raceBeacon = new THREE.Group();
    const cyl = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 4.8, 3.6, 28, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
    );
    cyl.position.y = 1.8;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(4.8, 0.22, 10, 36),
      new THREE.MeshBasicMaterial({ color: 0xffd166 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.28;
    this.raceBeacon.add(cyl, ring);
    this.raceBeacon.position.set(RACE_CHECKPOINTS[0].x, 0, RACE_CHECKPOINTS[0].z);
    scene.add(this.raceBeacon);
  }

  addWanted(amount = 1, reason = '') {
    const prev = this.wanted;
    this.wanted = Math.min(5, this.wanted + amount);
    this.wantedCooldown = 14;
    if (this.wanted > prev) {
      const label = reason ? `${reason} — ` : '';
      this.hud.toast(`${label}WANTED ${this.wanted}★`);
    }
  }

  clearWanted() {
    this.wanted = 0;
    this.wantedCooldown = 0;
  }

  update(dt, time, player, minCopDist) {
    // Animate & check Cash Drops
    for (const d of this.drops) {
      if (d.collected) continue;
      d.box.rotation.y = time * 2.1;
      d.box.position.y = 1.05 + Math.sin(time * 2.8 + d.x) * 0.2;
      if (Math.hypot(player.x - d.x, player.z - d.z) < 3.6) {
        d.collected = true;
        d.mesh.visible = false;
        this.cash += d.amount;
        this.audio.playChime(740);
        this.hud.toast(`+$${d.amount.toLocaleString()} CASH PICKUP`);
      }
    }

    // Race Beacon Start & Checkpoint Progression
    const cp = RACE_CHECKPOINTS[this.checkpointIdx];
    this.raceBeacon.position.set(cp.x, 0, cp.z);
    this.raceBeacon.scale.setScalar(1 + Math.sin(time * 4) * 0.04);
    if (this.raceActive) this.raceTimer += dt;

    if (Math.hypot(player.x - cp.x, player.z - cp.z) < 7.2) {
      if (!this.raceActive) {
        this.raceActive = true;
        this.raceTimer = 0;
        this.checkpointIdx = 1;
        this.audio.playChime(580);
        this.hud.toast('STREET SPRINT STARTED — HIT ALL 8 CHECKPOINTS!');
      } else {
        this.checkpointIdx++;
        if (this.checkpointIdx >= RACE_CHECKPOINTS.length) {
          this.raceActive = false;
          this.checkpointIdx = 0;
          const bonus = 10000;
          this.cash += bonus;
          this.audio.playChime(880);
          this.hud.toast(`RACE COMPLETE (${this.raceTimer.toFixed(1)}s) +$${bonus.toLocaleString()}!`);
        } else {
          this.audio.playChime(660);
        }
      }
    }

    // Gas Station Repair Bay
    if (player.currentVehicle && Math.hypot(player.x - GAS_STATION_BAY.x, player.z - GAS_STATION_BAY.z) < GAS_STATION_BAY.radius) {
      if (player.currentVehicle.health < 99) {
        player.currentVehicle.health = 100;
        player.nitro.value = 100;
        this.audio.playChime(820);
        this.hud.toast('VEHICLE REPAIRED & NITRO REFILLED');
      }
    }

    // Wanted star cooldown when evading police
    if (this.wanted > 0) {
      if (minCopDist > 68) {
        this.wantedCooldown -= dt;
        if (this.wantedCooldown <= 0) {
          this.wanted = Math.max(0, this.wanted - 1);
          this.wantedCooldown = 10;
          if (this.wanted === 0) this.hud.toast('HEAT CLEARED — VCPD STOOD DOWN');
        }
      } else {
        this.wantedCooldown = 14;
      }
    }
  }

  getMapMarkers() {
    return {
      drops: this.drops.filter((d) => !d.collected),
      checkpoint: RACE_CHECKPOINTS[this.checkpointIdx],
      gas: GAS_STATION_BAY,
    };
  }
}
