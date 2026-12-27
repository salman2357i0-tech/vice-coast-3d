import * as THREE from 'three';
import { AGENT_ROSTER, NS_ROADS, EW_ROADS, WORLD, ROLE_COLORS } from '../world/constants.js';
import { VehicleEntity } from './vehicle.js';

const PATROL_ROUTES = {
  sidewalk_ocean: [
    { x: 25.4, z: -56 }, { x: 26.2, z: -18 }, { x: 25.6, z: 22 }, { x: 26.1, z: 58 },
  ],
  sidewalk_ocean_w: [
    { x: 4.5, z: -58 }, { x: 4.1, z: -15 }, { x: 4.7, z: 28 }, { x: 4.2, z: 58 },
  ],
  sidewalk_midtown: [
    { x: -44.6, z: -52 }, { x: -45.2, z: -12 }, { x: -44.5, z: 24 }, { x: -45.0, z: 52 },
  ],
  boardwalk: [
    { x: 34.4, z: -96 }, { x: 35.8, z: -36 }, { x: 34.6, z: 26 }, { x: 36.2, z: 92 },
  ],
  beach: [
    { x: 52.0, z: -78 }, { x: 56.5, z: -22 }, { x: 53.5, z: 32 }, { x: 51.0, z: 82 },
  ],
  police_hq: [
    { x: -67.5, z: 14 }, { x: -67.5, z: 54 }, { x: -80, z: 54 }, { x: -80, z: 18 },
  ],
};

export class AgentManager {
  constructor(scene, assets, tex) {
    this.scene = scene;
    this.agents = [];
    this.vehicles = [];
    this.assets = assets;
    this.tex = tex;
    this.copTracers = [];
    this.lastShotAlert = -999;

    // Pooled tracer streaks for armed VCPD officers when Wanted >= 1
    const trGeo = new THREE.CylinderGeometry(0.015, 0.015, 1, 5);
    trGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(
        trGeo,
        new THREE.MeshBasicMaterial({ color: 0xffaa55, transparent: true, opacity: 0 })
      );
      m.visible = false;
      scene.add(m);
      this.copTracers.push({ mesh: m, life: 0 });
    }

    for (const def of AGENT_ROSTER) {
      if (def.vehicleKey) {
        this._spawnVehicleAgent(def);
      } else {
        this._spawnPedestrianAgent(def);
      }
    }
  }

  _spawnPedestrianAgent(def) {
    const isSoldier = def.model === 'soldier';
    const isMichelle = def.model === 'michelle';
    const rig = this.assets.instantiateAnimated(def.model, 1.74, def.tint);
    if (rig) {
      rig.group.position.set(def.x, this._groundY(def.x), def.z);
      this.scene.add(rig.group);
    }

    const route = PATROL_ROUTES[def.patrol] || PATROL_ROUTES.sidewalk_ocean;
    const targetIdx = def.id % route.length;
    const isJogger = def.role === 'BEACHGOER' && def.patrol === 'boardwalk';

    const agent = {
      id: def.id,
      name: def.name,
      role: def.role,
      color: ROLE_COLORS[def.role],
      isVehicle: false,
      modelKey: def.model,
      isSoldier,
      isMichelle,
      rig,
      mesh: rig ? rig.group : null,
      spawnX: def.x,
      spawnZ: def.z,
      x: def.x,
      y: this._groundY(def.x),
      z: def.z,
      yaw: 0,
      hp: def.role === 'POLICE' ? 120 : 65,
      maxHp: def.role === 'POLICE' ? 120 : 65,
      speed: 0,
      baseSpeed: isJogger ? 2.85 : def.role === 'POLICE' ? 1.45 : 1.25 + (def.id % 3) * 0.12,
      isJogger,
      route,
      routeIdx: targetIdx,
      state: isJogger ? 'JOGGING' : def.role === 'POLICE' ? 'PATROL' : 'STROLLING',
      stateTimer: 2 + (def.id % 5) * 1.6,
      chatCooldown: 10 + def.id * 2,
      lookTarget: null,
      fleeFrom: null,
      fleeTimer: 0,
      downTimer: 0,
      shootCooldown: 1.2,
      activeAnim: '',
      turnCooldown: 0,
    };
    this._playAnim(agent, this._idleClip(agent));
    this.agents.push(agent);
  }

  _spawnVehicleAgent(def) {
    const isPolice = def.role === 'POLICE';
    const isRacer = def.role === 'RACER';
    const yaw = Math.atan2(def.dir[0], def.dir[1]);
    const vehicle = new VehicleEntity({
      id: `agent-veh-${def.id}`,
      name: def.vehicleName,
      modelKey: def.vehicleKey,
      scene: this.scene,
      assets: this.assets,
      tex: this.tex,
      x: def.x,
      z: def.z,
      yaw,
      isPolice,
      maxSpeed: isRacer ? 34 : isPolice ? 30 : 25,
    });
    vehicle.driverType = 'ai';
    this.vehicles.push(vehicle);

    this.agents.push({
      id: def.id,
      name: def.name,
      role: def.role,
      color: ROLE_COLORS[def.role],
      isVehicle: true,
      vehicle,
      x: def.x,
      y: 0,
      z: def.z,
      yaw,
      dirX: def.dir[0],
      dirZ: def.dir[1],
      speed: def.speed,
      baseSpeed: def.speed,
      panicTimer: 0,
      state: isRacer ? 'CRUISING' : isPolice ? 'PATROL' : def.role === 'VIP' ? 'DELIVERING' : 'DRIVING',
      turnCooldown: 0,
      stateTimer: 0,
      lastTurnKey: '',
    });
  }

  _groundY(x) {
    if (x > WORLD.boardwalkEndX) {
      return Math.max(-0.18, 0.16 - ((x - WORLD.boardwalkEndX) / 50) * 0.52);
    }
    if (x > 24.0) return WORLD.curbY;
    return 0.2;
  }

  // Note: michelle now has retargeted Mixamo idle/walk/run — NEVER SambaDance!
  _idleClip(agent) {
    if (!agent.rig) return '';
    if (agent.rig.actions['idle']) return 'idle';
    if (agent.rig.actions['idle-a']) return 'idle-a';
    return agent.rig.clipNames[0]?.toLowerCase() || '';
  }

  _greetClip(agent) {
    if (!agent.rig) return '';
    if (agent.rig.actions['greeting']) return 'greeting';
    return this._idleClip(agent);
  }

  _walkClip(agent) {
    if (!agent.rig) return '';
    if (agent.rig.actions['walk']) return 'walk';
    return this._idleClip(agent);
  }

  _runClip(agent) {
    if (!agent.rig) return '';
    if (agent.rig.actions['run']) return 'run';
    if (agent.rig.actions['jog']) return 'jog';
    return this._walkClip(agent);
  }

  _playAnim(agent, clipName) {
    if (!agent.rig || !clipName || agent.activeAnim === clipName) return;
    const next = agent.rig.actions[clipName];
    if (!next) return;
    const prev = agent.rig.actions[agent.activeAnim];
    next.reset().fadeIn(0.24).play();
    if (prev) prev.fadeOut(0.24);
    agent.activeAnim = clipName;
  }

  onGunshotHeard(px, pz, missions, nowTime) {
    let witnessedByCop = false;
    let witnessedByCiv = false;

    for (const a of this.agents) {
      if (a.state === 'DOWN') continue;
      const d = Math.hypot(a.x - px, a.z - pz);
      if (a.isVehicle) {
        if (a.role === 'POLICE' && d < 95) {
          witnessedByCop = true;
        } else if (a.role !== 'POLICE' && d < 42) {
          a.panicTimer = 6.5;
        }
      } else {
        if (a.role === 'POLICE' && d < 80) {
          witnessedByCop = true;
        } else if (d < 44) {
          witnessedByCiv = true;
          a.state = 'FLEEING';
          a.fleeFrom = { x: px, z: pz };
          a.fleeTimer = 6.5 + Math.random() * 3.0;
        }
      }
    }

    // Realistic witness escalation: immediate 1 star if cop hears/sees, otherwise after quick repeat shots near strangers
    if (witnessedByCop) {
      if (nowTime - this.lastShotAlert > 5.0 || missions.wanted === 0) {
        this.lastShotAlert = nowTime;
        missions.addWanted(1, 'GUNFIRE WITNESSED');
      }
      return true;
    }
    if (witnessedByCiv && nowTime - this.lastShotAlert > 4.2) {
      this.lastShotAlert = nowTime;
      missions.addWanted(1, 'SHOTS FIRED REPORTED');
      return true;
    }
    return false;
  }

  onShotVehicle(agent, player, missions) {
    if (agent.role === 'POLICE') {
      missions.addWanted(2, 'ASSAULT ON VCPD');
    } else {
      agent.panicTimer = 9.0;
      if (missions.wanted === 0) missions.addWanted(1, 'VEHICLE ATTACK');
    }
  }

  onHitAgent(agent, dmg, player, missions) {
    if (agent.state === 'DOWN') return;
    agent.hp -= dmg;
    if (agent.role === 'POLICE') {
      missions.addWanted(2, 'OFFICER ATTACKED');
    } else {
      agent.state = 'FLEEING';
      agent.fleeFrom = { x: player.x, z: player.z };
      agent.fleeTimer = 9.0;
      missions.addWanted(1, 'ASSAULT REPORTED');
    }
    if (agent.hp <= 0) {
      agent.hp = 0;
      agent.state = 'DOWN';
      agent.downTimer = 14.0;
      agent.speed = 0;
      if (agent.mesh) {
        agent.mesh.rotation.x = -Math.PI * 0.48;
        agent.mesh.position.y = agent.y + 0.14;
      }
    }
  }

  _spawnCopTracer(fx, fy, fz, tx, ty, tz) {
    const slot = this.copTracers.find((t) => t.life <= 0);
    if (!slot) return;
    const from = new THREE.Vector3(fx, fy, fz);
    const to = new THREE.Vector3(tx, ty, tz);
    slot.life = 0.085;
    slot.mesh.visible = true;
    slot.mesh.position.copy(from).lerp(to, 0.5);
    slot.mesh.scale.set(1, 1, Math.max(0.5, from.distanceTo(to)));
    slot.mesh.lookAt(to);
    slot.mesh.material.opacity = 0.9;
  }

  update(dt, player, wanted, trafficPhase, colliders, onPlayerBump, onCopShoot) {
    let minCopDist = 999;

    // Fade police tracers
    for (const t of this.copTracers) {
      if (t.life <= 0) continue;
      t.life -= dt;
      if (t.life <= 0) t.mesh.visible = false;
      else t.mesh.material.opacity = (t.life / 0.085) * 0.9;
    }

    for (const a of this.agents) {
      const dxP = player.x - a.x;
      const dzP = player.z - a.z;
      const distP = Math.hypot(dxP, dzP);

      if (a.role === 'POLICE' && a.state !== 'DOWN') {
        minCopDist = Math.min(minCopDist, distP);
      }

      if (a.isVehicle) {
        if (a.vehicle.driverType === 'player') {
          a.state = 'HIJACKED';
          a.x = a.vehicle.x;
          a.z = a.vehicle.z;
          a.speed = Math.abs(a.vehicle.speed);
          continue;
        }
        // If player exited a hijacked car, leave it parked safely (engine/sirens off!)
        if (a.vehicle.driverType === 'none') {
          a.state = 'PARKED';
          a.vehicle.speed *= Math.pow(0.1, dt);
          a.vehicle.syncVisuals(dt, false);
          a.x = a.vehicle.x;
          a.z = a.vehicle.z;
          a.speed = Math.abs(a.vehicle.speed);
          continue;
        }
        this._updateVehicleAgent(a, dt, player, distP, wanted, trafficPhase, colliders, onPlayerBump);
      } else {
        this._updatePedestrianAgent(a, dt, player, distP, wanted, colliders, onCopShoot);
      }
    }

    return { minCopDist };
  }

  _updatePedestrianAgent(a, dt, player, distP, wanted, colliders, onCopShoot) {
    if (!a.mesh) return;

    // Recover & respawn downed stranger elsewhere after 14s so all 20 stay active
    if (a.state === 'DOWN') {
      a.downTimer -= dt;
      if (a.downTimer <= 0) {
        a.hp = a.maxHp;
        a.x = a.spawnX;
        a.z = a.spawnZ;
        a.y = this._groundY(a.x);
        a.mesh.rotation.x = 0;
        a.mesh.position.set(a.x, a.y, a.z);
        a.state = a.role === 'POLICE' ? 'PATROL' : a.isJogger ? 'JOGGING' : 'STROLLING';
        a.stateTimer = 3.0;
        this._playAnim(a, this._idleClip(a));
      }
      return;
    }

    a.chatCooldown = Math.max(0, a.chatCooldown - dt);
    a.fleeTimer = Math.max(0, a.fleeTimer - dt);
    a.shootCooldown = Math.max(0, a.shootCooldown - dt);

    let targetX = a.route[a.routeIdx].x;
    let targetZ = a.route[a.routeIdx].z;
    let moveSpd = a.baseSpeed;
    let anim = a.isJogger ? this._runClip(a) : this._walkClip(a);
    let faceTarget = null;

    // 1. VCPD Foot Officer pursues & fires ONLY when Wanted >= 1
    if (a.role === 'POLICE' && wanted > 0 && distP < 72 && !player.dead) {
      a.state = 'PURSUIT';
      if (distP > 14) {
        targetX = player.x;
        targetZ = player.z;
        moveSpd = 5.2;
        anim = this._runClip(a);
      } else {
        moveSpd = 0;
        anim = this._idleClip(a);
        faceTarget = { x: player.x, z: player.z };
      }
      if (distP < 42 && a.shootCooldown <= 0) {
        a.shootCooldown = Math.max(0.65, 1.45 - wanted * 0.14);
        const spread = (Math.random() - 0.5) * 1.4;
        this._spawnCopTracer(a.x, a.y + 1.35, a.z, player.x + spread, player.y + 1.1, player.z + spread);
        if (onCopShoot) onCopShoot(a, distP);
      }
    }
    // 2. Genuine panic flee (gunfire or recklessly charging car!)
    else if (
      a.role !== 'POLICE' &&
      (a.fleeTimer > 0 || (distP < 9.5 && player.currentVehicle && player.speed > 11))
    ) {
      if (a.fleeTimer <= 0) {
        a.fleeFrom = { x: player.x, z: player.z };
        a.fleeTimer = 3.2;
      }
      a.state = 'FLEEING';
      const src = a.fleeFrom || player;
      targetX = a.x + (a.x - src.x) * 3.0;
      targetZ = a.z + (a.z - src.z) * 3.0;
      moveSpd = 4.5;
      anim = this._runClip(a);
    }
    // 3. Normal Human Stranger Daily Behaviors (Stroll / Pause & Look / Chat with neighbor / Jog)
    else {
      if (a.state === 'FLEEING') {
        a.state = a.isJogger ? 'JOGGING' : 'STROLLING';
        a.stateTimer = 4.0;
      }

      if (a.state === 'CHATTING' || a.state === 'LOOKING') {
        moveSpd = 0;
        a.stateTimer -= dt;
        anim = a.state === 'CHATTING' ? this._greetClip(a) : this._idleClip(a);
        if (a.lookTarget) faceTarget = a.lookTarget;
        if (a.stateTimer <= 0) {
          a.state = a.isJogger ? 'JOGGING' : a.role === 'POLICE' ? 'PATROL' : 'STROLLING';
          a.stateTimer = 7 + Math.random() * 10;
          a.lookTarget = null;
          a.chatCooldown = 26 + Math.random() * 14;
        }
      } else {
        a.state = a.isJogger ? 'JOGGING' : a.role === 'POLICE' ? 'PATROL' : 'STROLLING';

        // Stop politely to chat with another calm stranger passing nearby
        if (a.role !== 'POLICE' && !a.isJogger && a.chatCooldown <= 0) {
          const mate = this.agents.find(
            (o) =>
              o !== a &&
              !o.isVehicle &&
              o.state === 'STROLLING' &&
              o.chatCooldown <= 0 &&
              Math.hypot(o.x - a.x, o.z - a.z) < 2.5
          );
          if (mate) {
            const dur = 5.5 + Math.random() * 4.5;
            a.state = 'CHATTING';
            a.stateTimer = dur;
            a.lookTarget = { x: mate.x, z: mate.z };
            mate.state = 'CHATTING';
            mate.stateTimer = dur;
            mate.lookTarget = { x: a.x, z: a.z };
            moveSpd = 0;
            anim = this._greetClip(a);
          }
        }

        // Occasionally stop calmly to admire the ocean, cafe, or wait at a crosswalk
        if (moveSpd > 0 && !a.isJogger) {
          a.stateTimer -= dt;
          if (a.stateTimer <= 0) {
            a.state = 'LOOKING';
            a.stateTimer = 3.5 + Math.random() * 4.5;
            // Beach/boardwalk folks face the ocean (+X); street folks glance at buildings/road
            a.lookTarget = a.x > 24
              ? { x: a.x + 12, z: a.z + (Math.random() - 0.5) * 4 }
              : { x: a.x - 10, z: a.z + (Math.random() - 0.5) * 6 };
            moveSpd = 0;
            anim = this._idleClip(a);
          }
        }

        // Advance smoothly along sidewalk waypoint loop
        if (moveSpd > 0 && Math.hypot(targetX - a.x, targetZ - a.z) < 2.2) {
          a.routeIdx = (a.routeIdx + 1) % a.route.length;
        }
      }
    }

    // Personal-space steering around player & other strangers (prevents robot overlapping!)
    if (moveSpd > 0.1) {
      let dx = targetX - a.x;
      let dz = targetZ - a.z;
      const d = Math.hypot(dx, dz) || 1;
      let nx = dx / d;
      let nz = dz / d;

      // Avoid player if walking very close calmly
      if (a.state !== 'PURSUIT' && a.state !== 'FLEEING' && distP < 2.0 && distP > 0.01) {
        nx += ((a.x - player.x) / distP) * 0.9;
        nz += ((a.z - player.z) / distP) * 0.9;
      }
      // Avoid overlapping nearby pedestrians
      for (const o of this.agents) {
        if (o === a || o.isVehicle || o.state === 'DOWN') continue;
        const odx = a.x - o.x;
        const odz = a.z - o.z;
        const od = Math.hypot(odx, odz);
        if (od < 1.35 && od > 0.01) {
          nx += (odx / od) * 0.7;
          nz += (odz / od) * 0.7;
        }
      }
      const nLen = Math.hypot(nx, nz) || 1;
      nx /= nLen;
      nz /= nLen;

      a.x = Math.max(WORLD.minX + 6, Math.min(WORLD.beachEndX - 18, a.x + nx * moveSpd * dt));
      a.z = Math.max(WORLD.minZ + 6, Math.min(WORLD.maxZ - 6, a.z + nz * moveSpd * dt));

      for (const b of colliders) {
        if (a.x > b.minX - 0.6 && a.x < b.maxX + 0.6 && a.z > b.minZ - 0.6 && a.z < b.maxZ + 0.6) {
          a.x -= nx * moveSpd * dt * 1.4;
          a.z -= nz * moveSpd * dt * 1.4;
        }
      }

      const targetYaw = Math.atan2(nx, nz) + (a.isSoldier ? Math.PI : 0);
      let diff = targetYaw - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.yaw += diff * Math.min(1, dt * 7);
    } else if (faceTarget) {
      const targetYaw = Math.atan2(faceTarget.x - a.x, faceTarget.z - a.z) + (a.isSoldier ? Math.PI : 0);
      let diff = targetYaw - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.yaw += diff * Math.min(1, dt * 6);
    }

    a.speed = moveSpd;
    a.y = this._groundY(a.x);
    a.mesh.position.set(a.x, a.y, a.z);
    a.mesh.rotation.y = a.yaw;
    this._playAnim(a, anim);
    if (a.rig) {
      const animRate = a.state === 'FLEEING' || a.state === 'PURSUIT' ? 1.15 : a.state === 'STROLLING' ? 0.72 : 0.92;
      a.rig.mixer.update(dt * animRate);
    }
  }

  _updateVehicleAgent(a, dt, player, distP, wanted, trafficPhase, colliders, onPlayerBump) {
    const v = a.vehicle;
    a.turnCooldown = Math.max(0, a.turnCooldown - dt);
    a.panicTimer = Math.max(0, a.panicTimer - dt);

    // Police pursue ONLY when wanted > 0! Never harass an innocent player!
    const pursuing = a.role === 'POLICE' && wanted > 0 && distP < 130 && !player.dead;
    const panicking = a.panicTimer > 0 && a.role !== 'POLICE';
    const racingNearPlayer = a.role === 'RACER' && distP < 26 && player.currentVehicle && player.speed > 12;

    let targetSpd = panicking ? a.baseSpeed * 1.55 : a.baseSpeed;
    let desiredDirX = a.dirX;
    let desiredDirZ = a.dirZ;

    if (pursuing) {
      a.state = 'PURSUIT';
      targetSpd = 17 + wanted * 2.4;
      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const d = Math.hypot(dx, dz) || 1;
      desiredDirX = dx / d;
      desiredDirZ = dz / d;
      if (d < 6.8) targetSpd = 4.2;
    } else {
      a.state = panicking ? 'PANICKING'
        : a.role === 'RACER' ? (racingNearPlayer ? 'RACING' : 'CRUISING')
        : a.role === 'POLICE' ? 'PATROL'
        : a.role === 'VIP' ? 'DELIVERING' : 'DRIVING';

      if (racingNearPlayer) targetSpd = a.baseSpeed * 1.3;

      // Turn at road intersections along valid lane graph
      if (a.turnCooldown <= 0) {
        for (const nx of NS_ROADS) {
          for (const ez of EW_ROADS) {
            if (Math.abs(v.x - nx) < 6.2 && Math.abs(v.z - ez) < 6.2) {
              // ALL calm vehicles (including police on routine patrol!) obey red traffic lights!
              if (!panicking && a.role !== 'RACER') {
                const movingNS = Math.abs(a.dirZ) > 0.5;
                if ((movingNS && trafficPhase === 'ew') || (!movingNS && trafficPhase === 'ns')) {
                  targetSpd = 0;
                  a.state = 'WAITING';
                }
              }
              const turnKey = `${nx},${ez}`;
              if (targetSpd > 0 && a.lastTurnKey !== turnKey) {
                a.lastTurnKey = turnKey;
                const options = [];
                if (ez > -140) options.push([0, -1]);
                if (ez < 140) options.push([0, 1]);
                if (nx > -195) options.push([-1, 0]);
                if (nx < 15) options.push([1, 0]);
                const forwardOpts = options.filter(([ox, oz]) => !(ox === -a.dirX && oz === -a.dirZ));
                const pick = forwardOpts[Math.floor(Math.random() * forwardOpts.length)] || options[0];
                a.dirX = pick[0];
                a.dirZ = pick[1];
                a.turnCooldown = 1.8;
              }
            }
          }
        }
      }

      // Snap smoothly toward right-hand lane center
      let lanePullX = 0;
      let lanePullZ = 0;
      if (Math.abs(a.dirZ) > 0.5) {
        const nearestNS = NS_ROADS.reduce((b, r) => (Math.abs(r - v.x) < Math.abs(b - v.x) ? r : b), NS_ROADS[0]);
        const targetLaneX = nearestNS + (a.dirZ < 0 ? WORLD.laneOffset : -WORLD.laneOffset);
        lanePullX = Math.max(-0.55, Math.min(0.55, (targetLaneX - v.x) * 0.16));
      } else {
        const nearestEW = EW_ROADS.reduce((b, r) => (Math.abs(r - v.z) < Math.abs(b - v.z) ? r : b), EW_ROADS[0]);
        const targetLaneZ = nearestEW + (a.dirX > 0 ? WORLD.laneOffset : -WORLD.laneOffset);
        lanePullZ = Math.max(-0.55, Math.min(0.55, (targetLaneZ - v.z) * 0.16));
      }
      desiredDirX = a.dirX + lanePullX;
      desiredDirZ = a.dirZ + lanePullZ;

      if (v.x < -202 && a.dirX < 0) a.dirX = 1;
      if (v.x > 22 && a.dirX > 0) a.dirX = -1;
      if (v.z < -150 && a.dirZ < 0) a.dirZ = 1;
      if (v.z > 150 && a.dirZ > 0) a.dirZ = -1;

      // Yield to other AI vehicles directly ahead
      for (const other of this.vehicles) {
        if (other === v) continue;
        const ox = other.x - v.x;
        const oz = other.z - v.z;
        const d = Math.hypot(ox, oz);
        if (d < 10.5 && (ox * a.dirX + oz * a.dirZ) / (d || 1) > 0.72) {
          targetSpd = Math.min(targetSpd, 0.5);
        }
      }

      // FIXED: ALL non-pursuing vehicles (INCLUDING VCPD PATROL CARS!) yield politely to the player!
      if (distP < 12.5) {
        const dot = ((player.x - v.x) * a.dirX + (player.z - v.z) * a.dirZ) / (distP || 1);
        if (dot > 0.58) {
          targetSpd = 0;
          if (a.state !== 'WAITING') a.state = 'YIELDING';
        }
      }
    }

    const desiredYaw = Math.atan2(desiredDirX, desiredDirZ);
    let diff = desiredYaw - v.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    v.yaw += diff * Math.min(1, dt * (pursuing ? 4.8 : 4.2));
    v.speed += (targetSpd - v.speed) * Math.min(1, dt * (targetSpd < 1 ? 6.5 : 3.6));

    const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
    const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    v.x = Math.max(WORLD.minX + 6, Math.min(WORLD.beachEndX - 18, nx));
    v.z = Math.max(WORLD.minZ + 6, Math.min(WORLD.maxZ - 6, nz));

    for (const b of colliders) {
      const cx = Math.max(b.minX, Math.min(v.x, b.maxX));
      const cz = Math.max(b.minZ, Math.min(v.z, b.maxZ));
      const dx = v.x - cx;
      const dz = v.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < v.radius * v.radius) {
        const d = Math.sqrt(d2) || 0.001;
        v.x += (dx / d) * (v.radius - d);
        v.z += (dz / d) * (v.radius - d);
        v.speed *= 0.4;
      }
    }

    // Check bump interaction cleanly — police ONLY escalate if player INTENTIONALLY rams them!
    if (distP < (player.currentVehicle ? 4.4 : 2.8)) {
      const px = (player.x - v.x) / (distP || 1);
      const pz = (player.z - v.z) / (distP || 1);
      const playerForwardX = Math.sin(player.yaw);
      const playerForwardZ = Math.cos(player.yaw);
      const playerCharging = player.currentVehicle && player.speed > 8.5 && (-px * playerForwardX - pz * playerForwardZ) > 0.35;
      if (onPlayerBump && (playerCharging || pursuing)) {
        onPlayerBump(a, px, pz, playerCharging);
      }
    }

    v.syncVisuals(dt, pursuing);
    a.x = v.x;
    a.y = v.y;
    a.z = v.z;
    a.yaw = v.yaw;
    a.speed = Math.abs(v.speed);
  }

  getNearestDrivableVehicle(x, z, heroCar, maxDist = 6.2) {
    let best = null;
    let bestD = maxDist;
    const all = [heroCar, ...this.vehicles];
    for (const v of all) {
      if (!v) continue;
      const d = Math.hypot(v.x - x, v.z - z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  getSnapshot(player) {
    return this.agents.map((a) => ({
      id: a.id,
      name: a.name,
      role: a.role,
      color: a.color,
      state: a.state,
      x: a.x,
      z: a.z,
      speedMph: Math.round(a.speed * 2.237),
      dist: Math.round(Math.hypot(a.x - player.x, a.z - player.z)),
      isVehicle: a.isVehicle,
      vehicleName: a.vehicle ? a.vehicle.name : null,
    }));
  }
}
