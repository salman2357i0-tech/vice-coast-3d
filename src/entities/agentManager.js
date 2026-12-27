import { AGENT_ROSTER, NS_ROADS, EW_ROADS, WORLD, ROLE_COLORS } from '../world/constants.js';
import { VehicleEntity } from './vehicle.js';

const PATROL_ROUTES = {
  sidewalk_ocean: [
    { x: 25.5, z: -60 }, { x: 25.5, z: 60 },
  ],
  sidewalk_ocean_w: [
    { x: 4.5, z: -62 }, { x: 4.5, z: 62 },
  ],
  sidewalk_midtown: [
    { x: -44.8, z: -55 }, { x: -44.8, z: 55 },
  ],
  boardwalk: [
    { x: 35.0, z: -115 }, { x: 35.0, z: 115 },
  ],
  beach: [
    { x: 52.0, z: -85 }, { x: 58.0, z: 0 }, { x: 51.0, z: 85 },
  ],
  police_hq: [
    { x: -67.5, z: 12 }, { x: -67.5, z: 56 }, { x: -80, z: 56 },
  ],
};

export class AgentManager {
  constructor(scene, assets, tex) {
    this.scene = scene;
    this.agents = [];
    this.vehicles = [];
    this.assets = assets;
    this.tex = tex;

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
      x: def.x,
      y: this._groundY(def.x),
      z: def.z,
      yaw: 0,
      vx: 0,
      vz: 0,
      speed: def.role === 'BEACHGOER' ? 3.2 : 1.75,
      baseSpeed: def.role === 'BEACHGOER' ? 3.2 : 1.75,
      route,
      routeIdx: targetIdx,
      state: def.role === 'BEACHGOER' ? 'JOGGING' : def.role === 'POLICE' ? 'PATROL' : 'WALKING',
      stateTimer: 0,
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

  _idleClip(agent) {
    if (!agent.rig) return '';
    if (agent.rig.actions['idle']) return 'idle';
    if (agent.rig.actions['idle-a']) return 'idle-a';
    if (agent.rig.actions['sambadance']) return 'sambadance';
    return agent.rig.clipNames[0]?.toLowerCase() || '';
  }

  _walkClip(agent) {
    if (!agent.rig) return '';
    if (agent.rig.actions['walk']) return 'walk';
    if (agent.rig.actions['sambadance']) return 'sambadance';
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
    next.reset().fadeIn(0.2).play();
    if (prev) prev.fadeOut(0.2);
    agent.activeAnim = clipName;
  }

  update(dt, player, wanted, trafficPhase, colliders, onPlayerBump) {
    let minCopDist = 999;

    for (const a of this.agents) {
      const dxP = player.x - a.x;
      const dzP = player.z - a.z;
      const distP = Math.hypot(dxP, dzP);

      if (a.role === 'POLICE') {
        minCopDist = Math.min(minCopDist, distP);
      }

      if (a.isVehicle) {
        // If player hijacked this car, mark agent as evicted/on-foot-cooldown!
        if (a.vehicle.driverType === 'player') {
          a.state = 'HIJACKED';
          a.x = a.vehicle.x;
          a.z = a.vehicle.z;
          a.speed = Math.abs(a.vehicle.speed);
          continue;
        }
        this._updateVehicleAgent(a, dt, player, distP, wanted, trafficPhase, colliders, onPlayerBump);
      } else {
        this._updatePedestrianAgent(a, dt, player, distP, wanted, colliders);
      }
    }

    return { minCopDist };
  }

  _updatePedestrianAgent(a, dt, player, distP, wanted, colliders) {
    if (!a.mesh) return;
    a.stateTimer = Math.max(0, a.stateTimer - dt);

    let targetX = a.route[a.routeIdx].x;
    let targetZ = a.route[a.routeIdx].z;
    let moveSpd = a.baseSpeed;
    let anim = a.role === 'BEACHGOER' ? this._runClip(a) : this._walkClip(a);

    if (a.role === 'POLICE' && wanted > 0 && distP < 68) {
      // Foot officer chases wanted player!
      a.state = 'FOOT_CHASE';
      targetX = player.x;
      targetZ = player.z;
      moveSpd = 5.4;
      anim = this._runClip(a);
    } else if ((a.role === 'CIVILIAN' || a.role === 'BEACHGOER') && distP < 12 && (player.speed > 9 || wanted > 0)) {
      // Flee away from speeding vehicle or wanted shootout!
      a.state = 'FLEEING';
      a.stateTimer = 2.4;
      targetX = a.x - (player.x - a.x) * 3;
      targetZ = a.z - (player.z - a.z) * 3;
      moveSpd = 4.9;
      anim = this._runClip(a);
    } else if (a.stateTimer > 0 && a.state === 'FLEEING') {
      targetX = a.x - (player.x - a.x) * 2;
      targetZ = a.z - (player.z - a.z) * 2;
      moveSpd = 4.5;
      anim = this._runClip(a);
    } else {
      // Social chatting if near another civilian
      const chattingWith = a.role === 'CIVILIAN' && this.agents.find(
        (o) => o !== a && !o.isVehicle && o.role === 'CIVILIAN' && Math.hypot(o.x - a.x, o.z - a.z) < 2.8
      );
      if (chattingWith && Math.sin(performance.now() * 0.0005 + a.id * 2) > 0.35) {
        a.state = 'CHATTING';
        moveSpd = 0;
        anim = this._idleClip(a);
      } else {
        a.state = a.role === 'BEACHGOER' ? 'JOGGING' : a.role === 'POLICE' ? 'PATROL' : 'WALKING';
        if (Math.hypot(targetX - a.x, targetZ - a.z) < 2.2) {
          a.routeIdx = (a.routeIdx + 1) % a.route.length;
        }
      }
    }

    if (moveSpd > 0.1) {
      const dx = targetX - a.x;
      const dz = targetZ - a.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d;
      const nz = dz / d;
      a.x = Math.max(WORLD.minX + 6, Math.min(WORLD.beachEndX - 18, a.x + nx * moveSpd * dt));
      a.z = Math.max(WORLD.minZ + 6, Math.min(WORLD.maxZ - 6, a.z + nz * moveSpd * dt));
      // Keep out of buildings
      for (const b of colliders) {
        if (a.x > b.minX - 0.6 && a.x < b.maxX + 0.6 && a.z > b.minZ - 0.6 && a.z < b.maxZ + 0.6) {
          a.x -= nx * moveSpd * dt * 1.4;
          a.z -= nz * moveSpd * dt * 1.4;
        }
      }
      // Soldier.glb faces -Z natively, others face +Z
      const targetYaw = Math.atan2(nx, nz) + (a.isSoldier ? Math.PI : 0);
      let diff = targetYaw - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.yaw += diff * Math.min(1, dt * 8);
    }

    a.speed = moveSpd;
    a.y = this._groundY(a.x);
    a.mesh.position.set(a.x, a.y, a.z);
    a.mesh.rotation.y = a.yaw;
    this._playAnim(a, anim);
    if (a.rig) a.rig.mixer.update(dt * (moveSpd > 4 ? 1.15 : 0.95));
  }

  _updateVehicleAgent(a, dt, player, distP, wanted, trafficPhase, colliders, onPlayerBump) {
    const v = a.vehicle;
    a.turnCooldown = Math.max(0, a.turnCooldown - dt);

    const pursuing = a.role === 'POLICE' && wanted > 0 && distP < 120;
    const racingNearPlayer = a.role === 'RACER' && distP < 28 && player.speed > 10;

    let targetSpd = a.baseSpeed;
    let desiredDirX = a.dirX;
    let desiredDirZ = a.dirZ;

    if (pursuing) {
      // Police pursuit directly intercepts player with siren blazing!
      a.state = 'PURSUIT';
      targetSpd = 18 + wanted * 2.4;
      const dx = player.x - v.x;
      const dz = player.z - v.z;
      const d = Math.hypot(dx, dz) || 1;
      desiredDirX = dx / d;
      desiredDirZ = dz / d;
      if (d < 6.5) targetSpd = 4.5;
    } else {
      a.state = a.role === 'RACER'
        ? (racingNearPlayer ? 'RACING' : 'CRUISING')
        : a.role === 'POLICE' ? 'PATROL'
        : a.role === 'VIP' ? 'DELIVERING' : 'DRIVING';

      if (racingNearPlayer) targetSpd = a.baseSpeed * 1.32;

      // Turn at road intersections along valid lane graph
      if (a.turnCooldown <= 0) {
        for (const nx of NS_ROADS) {
          for (const ez of EW_ROADS) {
            if (Math.abs(v.x - nx) < 6.2 && Math.abs(v.z - ez) < 6.2) {
              // Traffic light stop check (drivers yield on red!)
              if (a.role === 'DRIVER' || a.role === 'VIP') {
                const movingNS = Math.abs(a.dirZ) > 0.5;
                if ((movingNS && trafficPhase === 'ew') || (!movingNS && trafficPhase === 'ns')) {
                  targetSpd = 0;
                  a.state = 'WAITING';
                }
              }
              const turnKey = `${nx},${ez}`;
              if (targetSpd > 0 && a.lastTurnKey !== turnKey) {
                a.lastTurnKey = turnKey;
                const canN = ez > -140;
                const canS = ez < 140;
                const canW = nx > -195;
                const canE = nx < 15;
                const options = [];
                if (canN) options.push([0, -1]);
                if (canS) options.push([0, 1]);
                if (canW) options.push([-1, 0]);
                if (canE) options.push([1, 0]);
                // Prefer not making immediate U-turns
                const forwardOpts = options.filter(([ox, oz]) => !(ox === -a.dirX && oz === -a.dirZ));
                const pick = forwardOpts[Math.floor(Math.random() * forwardOpts.length)] || options[0];
                a.dirX = pick[0];
                a.dirZ = pick[1];
                a.turnCooldown = 1.6;
              }
            }
          }
        }
      }

      // Snap smoothly toward right-hand lane center
      let lanePullX = 0;
      let lanePullZ = 0;
      if (Math.abs(a.dirZ) > 0.5) {
        const nearestNS = NS_ROADS.reduce((b, r) => Math.abs(r - v.x) < Math.abs(b - v.x) ? r : b, NS_ROADS[0]);
        const targetLaneX = nearestNS + (a.dirZ < 0 ? WORLD.laneOffset : -WORLD.laneOffset);
        lanePullX = Math.max(-0.45, Math.min(0.45, (targetLaneX - v.x) * 0.14));
      } else {
        const nearestEW = EW_ROADS.reduce((b, r) => Math.abs(r - v.z) < Math.abs(b - v.z) ? r : b, EW_ROADS[0]);
        const targetLaneZ = nearestEW + (a.dirX > 0 ? WORLD.laneOffset : -WORLD.laneOffset);
        lanePullZ = Math.max(-0.45, Math.min(0.45, (targetLaneZ - v.z) * 0.14));
      }
      desiredDirX = a.dirX + lanePullX;
      desiredDirZ = a.dirZ + lanePullZ;

      // Turn around cleanly at map edges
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
        if (d < 10 && (ox * a.dirX + oz * a.dirZ) / (d || 1) > 0.72) {
          targetSpd = Math.min(targetSpd, 2.0);
        }
      }
      // Yield to player if directly in front (non-police)
      if (a.role !== 'POLICE' && distP < 11) {
        const dot = ((player.x - v.x) * a.dirX + (player.z - v.z) * a.dirZ) / (distP || 1);
        if (dot > 0.65) targetSpd = 0;
      }
    }

    // Smoothly steer yaw & speed
    const desiredYaw = Math.atan2(desiredDirX, desiredDirZ);
    let diff = desiredYaw - v.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    v.yaw += diff * Math.min(1, dt * (pursuing ? 4.8 : 4.2));
    v.speed += (targetSpd - v.speed) * Math.min(1, dt * 3.8);

    const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
    const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    v.x = Math.max(WORLD.minX + 6, Math.min(WORLD.beachEndX - 18, nx));
    v.z = Math.max(WORLD.minZ + 6, Math.min(WORLD.maxZ - 6, nz));

    // Building collision avoidance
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

    // Bump interaction with player vehicle or player on foot
    if (distP < (player.currentVehicle ? 4.4 : 2.8)) {
      const px = (player.x - v.x) / (distP || 1);
      const pz = (player.z - v.z) / (distP || 1);
      if (onPlayerBump && (player.speed > 6 || pursuing)) {
        onPlayerBump(a, px, pz);
      }
    }

    v.syncVisuals(dt, pursuing || (a.role === 'POLICE' && wanted > 0));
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
