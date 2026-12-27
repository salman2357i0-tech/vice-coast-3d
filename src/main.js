import './style.css';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { AssetLoader, MODEL_MANIFEST } from './core/assetLoader.js';
import { InputController } from './core/input.js';
import { AudioEngine } from './core/audioEngine.js';
import { loadWorldTextures } from './world/textures.js';
import { createSkyAndOcean, TIME_PRESETS } from './world/skyAndOcean.js';
import { buildViceCoastWorld } from './world/cityBuilder.js';
import { ParticleFX } from './world/particles.js';
import { HERO_CAR_SPAWN, WORLD } from './world/constants.js';
import { VehicleEntity } from './entities/vehicle.js';
import { PlayerController } from './entities/playerController.js';
import { AgentManager } from './entities/agentManager.js';
import { WeaponSystem } from './entities/weapons.js';
import { MissionManager } from './gameplay/missions.js';
import { HUD } from './ui/hud.js';

const params = new URLSearchParams(window.location.search);
const isSheetMode = params.get('sheet') === '1';

const canvasRoot = document.getElementById('canvas-root');
const loadingScreen = document.getElementById('loading-screen');
const loadingStatus = document.getElementById('loading-status');
const loadingBar = document.getElementById('loading-bar');
const loadingPct = document.getElementById('loading-pct');
const titleScreen = document.getElementById('title-screen');

async function boot() {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = TIME_PRESETS[0].exposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  canvasRoot.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.25, 1300);

  const assets = new AssetLoader();
  const keysToLoad = Object.keys(MODEL_MANIFEST);
  const { hdri } = await assets.loadAll(keysToLoad, (p, label) => {
    const pct = Math.round(p * 100);
    loadingBar.style.width = `${pct}%`;
    loadingPct.textContent = `${pct}%`;
    loadingStatus.textContent = `Loading ${label}…`;
  });

  if (isSheetMode) {
    renderContactSheet(renderer, scene, camera, assets, hdri);
    return;
  }

  // Subtle selective HDR bloom so neon, headlights, sunset glint & police lightbars shine
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(
    new THREE.Vector2(Math.floor(window.innerWidth / 2), Math.floor(window.innerHeight / 2)),
    0.16, // subtle selective glow only on neon/LEDs
    0.32, // tight radius
    1.65  // high threshold so sunlit walls/crosswalks NEVER blow out!
  );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const textures = loadWorldTextures(assets);
  const sky = createSkyAndOcean(scene, renderer, hdri);
  const world = buildViceCoastWorld(scene, assets, textures);
  const particles = new ParticleFX(scene, assets);
  const input = new InputController(renderer.domElement);
  const audio = new AudioEngine();
  const hud = new HUD();

  // Hero Ferrari 458 parked on Ocean Drive in gleaming sunset light
  const heroCar = new VehicleEntity({
    id: 'hero-ferrari',
    name: 'Ferrari 458',
    modelKey: 'ferrari',
    scene,
    assets,
    tex: textures,
    x: HERO_CAR_SPAWN.x,
    z: HERO_CAR_SPAWN.z,
    yaw: HERO_CAR_SPAWN.yaw,
    isHeroFerrari: true,
    maxSpeed: 46,
    color: 0xd1132e,
  });

  // Bonus exotic parked near Luxury Resort for extra curb appeal & stealing
  const resortCar = new VehicleEntity({
    id: 'resort-supercar',
    name: 'Sunset Exotic GT',
    modelKey: 'car_supercar',
    scene,
    assets,
    tex: textures,
    x: 2.5,
    z: -95,
    yaw: Math.PI * 0.5,
    maxSpeed: 42,
  });

  const player = new PlayerController(scene, assets);
  const agentMgr = new AgentManager(scene, assets, textures);
  agentMgr.vehicles.push(resortCar);
  const missions = new MissionManager(scene, audio, hud);
  const weapons = new WeaponSystem(scene, audio, particles, hud);
  player.setEquippedWeapon(weapons.current.id);

  // Apply initial sunset lamp states
  sky.applyPreset(0, world.lampMaterials);

  // Game State
  let mode = 'title'; // 'title' | 'playing'
  let camMode = 0; // 0: chase, 1: close, 2: bumper/first, 3: aerial
  const CAM_LABELS = ['CHASE', 'CLOSE', 'HOOD', 'DRONE'];
  let camYaw = 0;
  let camPitch = 0.24;
  let camDist = 9.0;
  let camPos = new THREE.Vector3(34, 6.5, 22);
  let camLook = new THREE.Vector3(19, 1.4, 8);
  let screenShake = 0;
  let inspectAgentId = null;
  let inspectTimer = 0;
  let lastBumpCooldown = 0;

  hud.onAgentSelect = (id) => {
    const target = agentMgr.agents.find((a) => a.id === id);
    if (!target) return;
    inspectAgentId = id;
    inspectTimer = 4.0;
    hud.toast(`TRACKING: ${target.name} (${target.role} · ${target.state})`);
  };

  hud.onWeaponSelect = (slotIdx) => {
    weapons.selectSlot(slotIdx);
    player.setEquippedWeapon(weapons.current.id);
  };

  hud.onRespawn = () => {
    missions.cash = Math.max(0, missions.cash - 500);
    missions.clearWanted();
    player.respawn();
    hud.setWasted(false);
    hud.toast('DISCHARGED FROM VICE GENERAL (-$500)');
  };

  // UI Buttons
  const startPlay = (enterFerrari) => {
    audio.unlock();
    mode = 'playing';
    titleScreen.classList.add('hidden');
    hud.show();
    if (enterFerrari) {
      player.enterVehicle(heroCar);
      camYaw = heroCar.yaw + Math.PI;
      camPos.set(heroCar.x + Math.sin(camYaw) * 9, 4.2, heroCar.z + Math.cos(camYaw) * 9);
      camLook.set(heroCar.x, 1.3, heroCar.z);
      hud.toast('IN FERRARI 458 — DRIVE OCEAN DRIVE OR HIT THE RACE BEACON!');
    } else {
      camYaw = 0.25;
      camPos.set(player.x + Math.sin(camYaw) * 5.4, 2.8, player.z + Math.cos(camYaw) * 5.4);
      camLook.set(player.x, 1.5, player.z);
      hud.toast('[1–5]/[Q] WEAPONS · [RMB] AIM · [LMB] FIRE · [F] DRIVE · [TAB] 20 AGENTS');
    }
  };

  document.getElementById('btn-play').addEventListener('click', () => startPlay(false));
  document.getElementById('btn-play-drive').addEventListener('click', () => startPlay(true));

  const cycleTime = () => {
    const name = sky.applyPreset(sky.getPresetIndex() + 1, world.lampMaterials);
    hud.btnTime.textContent = name;
    hud.toast(`TIME OF DAY: ${name}`);
  };
  const cycleCam = () => {
    camMode = (camMode + 1) % CAM_LABELS.length;
    hud.btnCam.textContent = CAM_LABELS[camMode];
  };
  const toggleMute = () => {
    audio.unlock();
    const on = audio.toggleMute();
    hud.btnMute.textContent = on ? 'SFX ON' : 'MUTED';
  };

  hud.btnTime.addEventListener('click', cycleTime);
  hud.btnCam.addEventListener('click', cycleCam);
  hud.btnMute.addEventListener('click', toggleMute);

  // Fade out loading screen into live sunset title view
  loadingScreen.classList.add('fade-out');
  titleScreen.classList.remove('hidden');
  setTimeout(() => loadingScreen.classList.add('hidden'), 600);

  // Resize handler
  window.addEventListener('resize', () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
  });

  // Expose debug handle for automated inspection
  window.__VICE_COAST__ = {
    startPlay,
    setTimePreset: (i) => {
      const n = sky.applyPreset(i, world.lampMaterials);
      hud.btnTime.textContent = n;
    },
    selectWeapon: (idx) => {
      weapons.selectSlot(idx);
      player.setEquippedWeapon(weapons.current.id);
    },
    toggleWeaponWheel: () => hud.toggleWeaponWheel(null, weapons.getHudState()),
    toggleAgents: () => hud.toggleAgentPanel(),
    setCamMode: (m) => { camMode = m; hud.btnCam.textContent = CAM_LABELS[m]; },
    fireNow: () => weapons.fire({ camera, player, agentMgr, heroCar, colliders: world.colliders, missions, nowTime: elapsed }),
    setAiming: (val) => { player.aiming = val; },
    setCameraDirect: (px, py, pz, lx, ly, lz) => {
      camPos.set(px, py, pz);
      camLook.set(lx, ly, lz);
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    },
    getStats: () => ({
      mode,
      agentCount: agentMgr.agents.length,
      player: { x: player.x, z: player.z, hp: player.health, inCar: !!player.currentVehicle, weapon: weapons.current.id },
      wanted: missions.wanted,
      cash: missions.cash,
      timePreset: sky.getPresetName(),
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      states: agentMgr.agents.map((a) => `${a.name}:${a.state}`),
    }),
    agents: agentMgr.agents,
  };

  const clock = new THREE.Clock();
  let elapsed = 0;

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    lastBumpCooldown = Math.max(0, lastBumpCooldown - dt);
    weapons.update(dt);

    const overlayOpen = hud.isOverlayOpen();

    // Hotkeys
    if (mode === 'playing' && !player.dead) {
      if (input.consume('Tab')) hud.toggleAgentPanel();
      if (input.consume('Escape')) {
        hud.toggleWeaponWheel(false);
        hud.elAgentPanel.classList.add('hidden');
      }
      if (input.consume('KeyT')) cycleTime();
      if (input.consume('KeyV')) cycleCam();
      if (input.consume('KeyM')) toggleMute();
      if (input.consume('KeyQ') && !player.currentVehicle) {
        hud.toggleWeaponWheel(null, weapons.getHudState());
      }
      if (input.consume('KeyH') && player.currentVehicle) {
        audio.playHorn(); // Honking no longer falsely triggers Wanted stars!
      }
      // Weapon hotkeys 1–5 while on foot
      if (!player.currentVehicle) {
        for (let s = 0; s < 5; s++) {
          if (input.consume(`Digit${s + 1}`)) {
            weapons.selectSlot(s);
            player.setEquippedWeapon(weapons.current.id);
            hud.toggleWeaponWheel(false);
          }
        }
      }
      // R reloads weapon on foot, or recovers car when driving
      if (input.consume('KeyR')) {
        if (player.currentVehicle) {
          player.currentVehicle.x = HERO_CAR_SPAWN.x;
          player.currentVehicle.z = HERO_CAR_SPAWN.z;
          player.currentVehicle.speed = 0;
          player.currentVehicle.vx = 0;
          player.currentVehicle.vz = 0;
          hud.toast('VEHICLE RECOVERED TO OCEAN DRIVE');
        } else {
          weapons.startReload();
        }
      }
    }

    // Enter / Exit / Hijack vehicle
    let promptText = '';
    if (mode === 'playing' && !player.dead && !overlayOpen) {
      if (player.currentVehicle) {
        if (input.consume('KeyF') || input.consume('KeyE')) {
          player.exitVehicle();
        }
      } else {
        const nearest = agentMgr.getNearestDrivableVehicle(player.x, player.z, heroCar, 6.4);
        if (nearest) {
          promptText = nearest.driverType === 'ai'
            ? `Hijack ${nearest.name}`
            : `Drive ${nearest.name}`;
          if (input.consume('KeyF') || input.consume('KeyE')) {
            const wasAI = nearest.driverType === 'ai';
            player.enterVehicle(nearest);
            camYaw = nearest.yaw + Math.PI;
            audio.playChime(520);
            if (wasAI) {
              missions.addWanted(nearest.isPolice ? 2 : 1, nearest.isPolice ? 'VCPD CRUISER STOLEN' : 'GRAND THEFT AUTO');
            }
          }
        }
      }
    }

    const aiming = mode === 'playing' && !player.currentVehicle && !player.dead && !overlayOpen && input.rightDown && weapons.current.id !== 'unarmed';

    // Handle weapon firing on foot
    if (mode === 'playing' && !player.currentVehicle && !player.dead && !overlayOpen) {
      const def = weapons.current;
      const wantFire = def.auto ? input.leftDown : input.consumeLeftClick();
      if (wantFire) {
        const res = weapons.fire({
          camera,
          player,
          agentMgr,
          heroCar,
          colliders: world.colliders,
          missions,
          nowTime: elapsed,
        });
        if (res && res.recoil) {
          camPitch = Math.min(0.95, camPitch + res.recoil * 0.45);
          screenShake = Math.max(screenShake, res.recoil * 5.2);
        }
      }
    }

    // Update player & driven vehicle
    let throttle = 0;
    if (mode === 'playing' && !player.dead) {
      if (player.currentVehicle) {
        const res = player.currentVehicle.updatePlayerControl(
          dt, input, world.colliders, particles, audio, player.nitro
        );
        throttle = res.throttle;
        if (res.hitStrength > 0.25) {
          screenShake = Math.max(screenShake, res.hitStrength * 0.65);
          // Scraping a wall or curb NO LONGER calls the police!
        }
        player.x = player.currentVehicle.x;
        player.y = player.currentVehicle.y;
        player.z = player.currentVehicle.z;
        player.yaw = player.currentVehicle.yaw;
        player.speed = Math.abs(player.currentVehicle.speed);
      } else {
        player.update(dt, input, camYaw, world.colliders, aiming);
      }
    } else if (player.rig && !player.dead) {
      player.rig.mixer.update(dt);
    }

    // Update all 20 AI Agents
    const trafficPhase = world.getTrafficPhase(elapsed);
    const { minCopDist } = agentMgr.update(
      dt,
      player,
      missions.wanted,
      trafficPhase,
      world.colliders,
      (agent, px, pz, playerCharging) => {
        if (lastBumpCooldown > 0) return;
        lastBumpCooldown = 0.7;
        if (player.currentVehicle) {
          player.currentVehicle.vx += px * 6;
          player.currentVehicle.vz += pz * 6;
          player.currentVehicle.speed *= 0.68;
          particles.emitSparks((player.x + agent.x) * 0.5, 0.9, (player.z + agent.z) * 0.5, 9);
          audio.playCrash(0.68);
          screenShake = 0.42;
          // ONLY escalate Wanted if the PLAYER intentionally rammed a police unit!
          if (agent.role === 'POLICE' && playerCharging) {
            missions.addWanted(1, 'RAMMED VCPD UNIT');
          }
        } else if (agent.role === 'POLICE' && missions.wanted > 0) {
          player.health = Math.max(0, player.health - 9);
          hud.flashDamage();
          screenShake = 0.35;
        }
      },
      (cop, dist) => {
        if (player.dead || missions.wanted <= 0) return;
        audio.playGunshot('pistol');
        const hitChance = Math.max(0.18, 0.55 - dist / 80);
        if (Math.random() < hitChance) {
          player.health = Math.max(0, player.health - (player.currentVehicle ? 4 : 9));
          hud.flashDamage();
          screenShake = Math.max(screenShake, 0.22);
          if (player.health <= 0) {
            player.dead = true;
            hud.setWasted(true);
            audio.playCrash(0.9);
          }
        }
      }
    );

    // Sync idle hero Ferrari if not driven
    if (player.currentVehicle !== heroCar) {
      heroCar.syncVisuals(dt, false);
    }

    // World animations, ocean waves, birds & missions
    sky.update(elapsed, mode === 'playing' ? player : { x: 10, z: -10 });
    world.update(elapsed);
    particles.update(dt);
    if (mode === 'playing' && !player.dead) {
      missions.update(dt, elapsed, player, minCopDist);
    }

    // Audio update
    const beachProx = Math.max(0, Math.min(1, (player.x - 10) / 55));
    audio.update(dt, {
      inVehicle: !!player.currentVehicle,
      speedMps: player.currentVehicle ? player.currentVehicle.speed : 0,
      throttle,
      drifting: player.currentVehicle ? player.currentVehicle.drifting : false,
      beachProximity: beachProx,
      copDistance: minCopDist,
      wanted: missions.wanted,
    });

    // Camera Update
    if (mode === 'title') {
      const t = elapsed * 0.14;
      const px = 22.8 + Math.sin(t) * 4.5;
      const pz = -10.5 + Math.cos(t * 0.8) * 3.5;
      const lx = 11.5 + Math.sin(t * 0.5) * 3.0;
      const ly = 2.8;
      const lz = -34;
      camera.position.lerp(new THREE.Vector3(px, 4.4 + Math.sin(t * 1.4) * 0.55, pz), dt * 2.5);
      camera.lookAt(lx, ly, lz);
    } else if (inspectAgentId !== null && inspectTimer > 0) {
      inspectTimer -= dt;
      const target = agentMgr.agents.find((a) => a.id === inspectAgentId);
      if (target) {
        const desiredPos = new THREE.Vector3(target.x + 11, target.y + 6.5, target.z + 11);
        const desiredLook = new THREE.Vector3(target.x, target.y + 1.5, target.z);
        camPos.lerp(desiredPos, Math.min(1, dt * 4));
        camLook.lerp(desiredLook, Math.min(1, dt * 6));
        camera.position.copy(camPos);
        camera.lookAt(camLook);
      }
      if (inspectTimer <= 0) inspectAgentId = null;
    } else {
      const { dx, dy, wheel } = input.consumeMouse();
      if (!overlayOpen && (Math.abs(dx) > 0 || Math.abs(dy) > 0)) {
        camYaw -= dx * 0.005;
        camPitch = Math.max(-0.12, Math.min(0.92, camPitch + dy * 0.0042));
      } else if (player.currentVehicle && !input.dragging) {
        const behindYaw = player.currentVehicle.yaw + Math.PI;
        let diff = behindYaw - camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const speedWeight = Math.min(1, Math.abs(player.currentVehicle.speed) / 8);
        camYaw += diff * Math.min(1, dt * (1.8 + speedWeight * 4.0));
      }

      if (wheel !== 0 && !overlayOpen) {
        if (!player.currentVehicle) {
          weapons.selectSlot(weapons.slotIdx + wheel);
          player.setEquippedWeapon(weapons.current.id);
        } else {
          camDist = Math.max(4.5, Math.min(18, camDist + wheel * 1.1));
        }
      }

      let desiredPos;
      let desiredLook;
      const spd = player.currentVehicle ? Math.abs(player.currentVehicle.speed) : 0;
      const targetFov = aiming ? 44 : 58 + Math.min(16, spd * 0.36);
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 8);
      camera.updateProjectionMatrix();

      if (aiming) {
        // GTA 6 Over-the-shoulder ADS camera (right shoulder offset looking straight through center crosshair!)
        const rightX = Math.cos(camYaw);
        const rightZ = -Math.sin(camYaw);
        const backX = Math.sin(camYaw) * Math.cos(camPitch);
        const backZ = Math.cos(camYaw) * Math.cos(camPitch);
        const dist = 2.65;
        desiredPos = new THREE.Vector3(
          player.x + rightX * 0.72 + backX * dist,
          player.y + 1.62 + Math.sin(camPitch) * dist * 0.75,
          player.z + rightZ * 0.72 + backZ * dist
        );
        desiredLook = new THREE.Vector3(
          player.x + rightX * 0.55 - backX * 18,
          player.y + 1.52 - Math.sin(camPitch) * 18,
          player.z + rightZ * 0.55 - backZ * 18
        );
      } else if (camMode === 2 && player.currentVehicle) {
        const fx = Math.sin(player.yaw);
        const fz = Math.cos(player.yaw);
        desiredPos = new THREE.Vector3(player.x + fx * 0.45, player.y + 1.38, player.z + fz * 0.45);
        desiredLook = new THREE.Vector3(player.x + fx * 22, player.y + 1.1, player.z + fz * 22);
      } else if (camMode === 3) {
        desiredPos = new THREE.Vector3(player.x + 12, player.y + 42, player.z + 32);
        desiredLook = new THREE.Vector3(player.x, player.y + 1, player.z);
      } else {
        const rightX = Math.cos(camYaw);
        const rightZ = -Math.sin(camYaw);
        const dist = camMode === 1
          ? (player.currentVehicle ? 5.8 : 3.6)
          : (player.currentVehicle ? camDist + spd * 0.08 : 5.4);
        const shoulder = player.currentVehicle ? 0 : 0.45;
        const heightOff = camMode === 1 ? 2.1 : (player.currentVehicle ? 3.1 : 2.15);
        desiredPos = new THREE.Vector3(
          player.x + rightX * shoulder + Math.sin(camYaw) * Math.cos(camPitch) * dist,
          player.y + heightOff + Math.sin(camPitch) * dist * 0.6,
          player.z + rightZ * shoulder + Math.cos(camYaw) * Math.cos(camPitch) * dist
        );
        desiredLook = new THREE.Vector3(
          player.x + rightX * shoulder * 0.85,
          player.y + (player.currentVehicle ? 1.15 : 1.48),
          player.z + rightZ * shoulder * 0.85
        );
      }

      const smooth = camMode === 2 ? 1.0 : Math.min(1, dt * (aiming ? 14 : 9));
      camPos.lerp(desiredPos, smooth);
      camLook.lerp(desiredLook, Math.min(1, dt * (aiming ? 16 : 11)));

      if (screenShake > 0.01) {
        camera.position.set(
          camPos.x + (Math.random() - 0.5) * screenShake,
          camPos.y + (Math.random() - 0.5) * screenShake,
          camPos.z + (Math.random() - 0.5) * screenShake
        );
        screenShake *= Math.pow(0.015, dt);
      } else {
        camera.position.copy(camPos);
      }
      camera.lookAt(camLook);
    }

    // Update HUD
    if (mode === 'playing') {
      hud.update(dt, {
        player,
        cash: missions.cash,
        wanted: missions.wanted,
        agents: agentMgr.getSnapshot(player),
        missions: missions.getMapMarkers(),
        raceActive: missions.raceActive,
        raceCheckpointIdx: missions.checkpointIdx,
        raceTimer: missions.raceTimer,
        promptText,
        weaponState: weapons.getHudState(),
      });
    }

    input.endFrame();
    composer.render();
  }

  animate();
}

// Diagnostic contact sheet renderer (?sheet=1) to verify EVERY real GLB's forward orientation & quality!
function renderContactSheet(renderer, scene, camera, assets, hdri) {
  loadingScreen.classList.add('hidden');
  scene.background = new THREE.Color(0x1f2a3d);
  if (hdri) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(hdri).texture;
    pmrem.dispose();
  }
  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(18, 28, 22);
  scene.add(sun, new THREE.HemisphereLight(0xdceeff, 0x334455, 1.1));
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 80),
    new THREE.MeshStandardMaterial({ color: 0x323946, roughness: 0.9 })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const inspectKeys = [
    'ferrari', 'car_supercar', 'car_convertible', 'car_coupe', 'car_suv',
    'car_pink_suv', 'car_taxi', 'car_sports_yellow', 'car_police', 'soldier',
    'palm_royal', 'char_guard', 'bldg_artdeco_apt', 'bldg_hotel', 'bldg_police',
    'bldg_gas', 'bldg_lifeguard', 'boat_yacht', 'boat_speed', 'palm_coconut',
  ];

  inspectKeys.forEach((k, i) => {
    const col = i % 5;
    const row = Math.floor(i / 5);
    const x = (col - 2) * 8.5;
    const z = (row - 1.5) * 9.5;
    const obj = k === 'soldier' || k === 'char_guard'
      ? assets.instantiateAnimated(k, 3.2)?.group
      : assets.instantiateNormalized(k, { maxDim: 5.0 });
    if (obj) {
      obj.position.set(x, 0, z);
      scene.add(obj);
      // Red arrow pointing +Z so we see front facing!
      const arrow = new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x, 0.2, z), 3.6, 0xff3344, 0.9, 0.5);
      scene.add(arrow);
    }
  });

  camera.position.set(0, 26, 34);
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
}

boot().catch((err) => {
  console.error('Vice Coast boot failed:', err);
  loadingStatus.textContent = `Error: ${err.message}`;
});
