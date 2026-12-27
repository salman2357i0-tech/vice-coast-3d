import * as THREE from 'three';
import { WORLD, NS_ROADS, EW_ROADS, BLOCK_COLS, BLOCK_ROWS, GAS_STATION_BAY } from './constants.js';

export function buildViceCoastWorld(scene, assets, tex) {
  const colliders = [];     // { minX, maxX, minZ, maxZ, label }
  const animatedBoats = []; // { obj, baseY, phase, amp }
  const swayingPalms = [];  // { obj, baseRotZ, phase, amp }
  const lampMaterials = []; // emissive bulbs adjusted by time-of-day
  const trafficLights = []; // { group, axis, redMesh, amberMesh, greenMesh }

  const addBoxCollider = (cx, cz, sx, sz, label = 'building') => {
    colliders.push({
      minX: cx - sx * 0.5,
      maxX: cx + sx * 0.5,
      minZ: cz - sz * 0.5,
      maxZ: cz + sz * 0.5,
      label,
    });
  };

  // --- 1. Base Island Ground & Seabed ---
  const baseGeo = new THREE.PlaneGeometry(420, 620);
  baseGeo.rotateX(-Math.PI / 2);
  const baseMat = new THREE.MeshStandardMaterial({
    map: tex.asphaltBase.map,
    normalMap: tex.asphaltBase.normalMap,
    roughnessMap: tex.asphaltBase.roughnessMap,
    color: 0x3b3d42,
    roughness: 0.92,
    metalness: 0.02,
  });
  const baseGround = new THREE.Mesh(baseGeo, baseMat);
  baseGround.position.set(-160, -0.06, 0);
  baseGround.receiveShadow = true;
  scene.add(baseGround);

  // Subtle green tropical park apron behind West Palm Estates
  const westParkGeo = new THREE.PlaneGeometry(180, 620);
  westParkGeo.rotateX(-Math.PI / 2);
  const westPark = new THREE.Mesh(
    westParkGeo,
    new THREE.MeshStandardMaterial({ map: tex.grass, roughness: 0.95 })
  );
  westPark.position.set(-305, -0.04, 0);
  westPark.receiveShadow = true;
  scene.add(westPark);

  // Golden sloped Vice Beach sand (X = 40 -> 96)
  const sandGeo = new THREE.PlaneGeometry(66, 620, 12, 1);
  sandGeo.rotateX(-Math.PI / 2);
  const posAttr = sandGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const localX = posAttr.getX(i); // -33 .. +33
    const t = (localX + 33) / 66;
    posAttr.setY(i, 0.24 - t * 0.92); // slopes from +0.24 boardwalk down into ocean bed -0.68
  }
  sandGeo.computeVertexNormals();
  const sandMat = new THREE.MeshStandardMaterial({
    map: tex.sand.map,
    normalMap: tex.sand.normalMap,
    roughnessMap: tex.sand.roughnessMap,
    color: 0xf4deb9,
    roughness: 0.88,
    metalness: 0.0,
  });
  const beach = new THREE.Mesh(sandGeo, sandMat);
  beach.position.set(71, 0, 0);
  beach.receiveShadow = true;
  scene.add(beach);

  // Ocean seabed extension under deep water
  const bedGeo = new THREE.PlaneGeometry(500, 900);
  bedGeo.rotateX(-Math.PI / 2);
  const bed = new THREE.Mesh(
    bedGeo,
    new THREE.MeshStandardMaterial({ color: 0x0b5263, roughness: 1.0 })
  );
  bed.position.set(345, -1.9, 0);
  scene.add(bed);

  // --- 2. Ocean Boardwalk Promenade ---
  const boardwalkMat = new THREE.MeshStandardMaterial({
    map: tex.boardwalk.map,
    normalMap: tex.boardwalk.normalMap,
    roughnessMap: tex.boardwalk.roughnessMap,
    color: 0xdccbb7,
    roughness: 0.72,
  });
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(13.5, 0.34, 480), boardwalkMat);
  boardwalk.position.set(35.0, WORLD.curbY - 0.14, 0);
  boardwalk.receiveShadow = true;
  scene.add(boardwalk);

  // Sleek low coastal seawall trim + Miami teal LED strip along boardwalk edge
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.55 });
  const wallStrip = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.48, 480), trimMat);
  wallStrip.position.set(41.6, 0.32, 0);
  wallStrip.receiveShadow = true;
  wallStrip.castShadow = true;
  scene.add(wallStrip);

  const neonTealMat = new THREE.MeshStandardMaterial({
    color: 0x22fff0,
    emissive: 0x18d1c8,
    emissiveIntensity: 1.9,
    roughness: 0.2,
  });
  lampMaterials.push(neonTealMat);
  const neonCoralMat = new THREE.MeshStandardMaterial({
    color: 0xff8095,
    emissive: 0xff4b6e,
    emissiveIntensity: 1.85,
    roughness: 0.2,
  });
  lampMaterials.push(neonCoralMat);
  const boardwalkNeon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 460), neonTealMat);
  boardwalkNeon.position.set(41.88, 0.44, 0);
  scene.add(boardwalkNeon);

  // --- 3. Road Network with Photoscanned Asphalt & Markings ---
  const roadMatNS = new THREE.MeshStandardMaterial({
    map: tex.asphaltNS.map,
    normalMap: tex.asphaltNS.normalMap,
    roughnessMap: tex.asphaltNS.roughnessMap,
    color: 0x45484f,
    roughness: 0.62, // slight sunset sheen!
    metalness: 0.08,
  });
  const roadMatEW = new THREE.MeshStandardMaterial({
    map: tex.asphaltEW.map,
    normalMap: tex.asphaltEW.normalMap,
    roughnessMap: tex.asphaltEW.roughnessMap,
    color: 0x45484f,
    roughness: 0.62,
    metalness: 0.08,
  });

  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xf4c44e, roughness: 0.55 });
  const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xebedf0, roughness: 0.58 });
  const crosswalkMat = new THREE.MeshStandardMaterial({
    map: tex.crosswalk,
    transparent: true,
    roughness: 0.65,
    depthWrite: false,
  });

  // N-S Avenues
  for (const rx of NS_ROADS) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(WORLD.roadWidth, 460), roadMatNS);
    r.rotation.x = -Math.PI / 2;
    r.position.set(rx, 0.01, 0);
    r.receiveShadow = true;
    scene.add(r);

    // Double yellow centerline (skip intersections)
    for (let z = -215; z <= 215; z += 10) {
      if (EW_ROADS.some((ez) => Math.abs(ez - z) < 11)) continue;
      for (const off of [-0.28, 0.28]) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 9.5), yellowLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(rx + off, 0.024, z);
        scene.add(line);
      }
      // Subtle edge lines
      for (const off of [-8.3, 8.3]) {
        const eLine = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 9.5), whiteLineMat);
        eLine.rotation.x = -Math.PI / 2;
        eLine.position.set(rx + off, 0.024, z);
        scene.add(eLine);
      }
    }
  }

  // E-W Streets
  for (const rz of EW_ROADS) {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(252, WORLD.roadWidth), roadMatEW);
    r.rotation.x = -Math.PI / 2;
    r.position.set(-100, 0.015, rz);
    r.receiveShadow = true;
    scene.add(r);

    for (let x = -215; x <= 20; x += 10) {
      if (NS_ROADS.some((nx) => Math.abs(nx - x) < 11)) continue;
      for (const off of [-0.28, 0.28]) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 0.18), yellowLineMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(x, 0.026, rz + off);
        scene.add(line);
      }
      for (const off of [-8.3, 8.3]) {
        const eLine = new THREE.Mesh(new THREE.PlaneGeometry(9.5, 0.16), whiteLineMat);
        eLine.rotation.x = -Math.PI / 2;
        eLine.position.set(x, 0.026, rz + off);
        scene.add(eLine);
      }
    }
  }

  // Crosswalks & Traffic Lights at main intersections
  const redOff = 0x451218;
  const amberOff = 0x453512;
  const greenOff = 0x104026;
  for (const rx of NS_ROADS) {
    for (const rz of EW_ROADS) {
      // Zebra crosswalks
      for (const [cx, cz, rot] of [
        [rx, rz - 10.6, 0],
        [rx, rz + 10.6, 0],
        [rx - 10.6, rz, Math.PI / 2],
        [rx + 10.6, rz, Math.PI / 2],
      ]) {
        if (cx > 26) continue;
        const cw = new THREE.Mesh(new THREE.PlaneGeometry(16, 3.2), crosswalkMat);
        cw.rotation.x = -Math.PI / 2;
        cw.rotation.z = rot;
        cw.position.set(cx, 0.032, cz);
        scene.add(cw);
      }

      // Sleek dark-steel cantilevered Miami traffic lights on Ocean Dr & Neon Ave & Biscayne intersections
      if (rx >= -125 && rz >= -70 && rz <= 70) {
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x1f252e, metalness: 0.72, roughness: 0.34 });
        const boxMat = new THREE.MeshStandardMaterial({ color: 0x15181e, metalness: 0.4, roughness: 0.55 });
        for (const [ox, oz, yaw, axis] of [
          [rx + 10.2, rz + 10.2, -Math.PI * 0.5, 'ns'],
          [rx - 10.2, rz - 10.2, Math.PI * 0.5, 'ew'],
        ]) {
          const tlGroup = new THREE.Group();
          tlGroup.position.set(ox, WORLD.curbY, oz);
          tlGroup.rotation.y = yaw;

          const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 6.4, 8), poleMat);
          mast.position.y = 3.2;
          const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.085, 5.4, 8), poleMat);
          arm.rotation.z = Math.PI / 2;
          arm.position.set(2.5, 5.95, 0);
          const housing = new THREE.Mesh(new THREE.BoxGeometry(0.36, 1.15, 0.32), boxMat);
          housing.position.set(4.1, 5.6, 0);
          tlGroup.add(mast, arm, housing);

          const redM = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), new THREE.MeshBasicMaterial({ color: redOff, side: THREE.DoubleSide }));
          const ambM = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), new THREE.MeshBasicMaterial({ color: amberOff, side: THREE.DoubleSide }));
          const grnM = new THREE.Mesh(new THREE.CircleGeometry(0.11, 10), new THREE.MeshBasicMaterial({ color: greenOff, side: THREE.DoubleSide }));
          redM.position.set(4.1, 5.92, 0.17);
          ambM.position.set(4.1, 5.60, 0.17);
          grnM.position.set(4.1, 5.28, 0.17);
          const redB = redM.clone(); redB.position.z = -0.17;
          const ambB = ambM.clone(); ambB.position.z = -0.17;
          const grnB = grnM.clone(); grnB.position.z = -0.17;
          tlGroup.add(redM, ambM, grnM, redB, ambB, grnB);

          scene.add(tlGroup);
          trafficLights.push({ axis, redM, ambM, grnM });
        }
      }
    }
  }

  // --- 4. Raised Curbed Sidewalk Pads + City Block Real GLB Buildings ---
  const sidewalkMat = new THREE.MeshStandardMaterial({
    map: tex.sidewalk.map,
    normalMap: tex.sidewalk.normalMap,
    roughnessMap: tex.sidewalk.roughnessMap,
    color: 0xd0cac1,
    roughness: 0.78,
  });

  // Plan for every block (col, row) => real Miami Vice Coast GLB architecture!
  // Facing: col -20 faces East (+X -> yaw +PI/2) toward Ocean Drive!
  const blockAssignments = {
    // Ocean Drive Strip (X = -20): Iconic Art Deco Hotels, Multi-story Hotel, Cafes, Shops
    '-20,-175': [{ key: 'bldg_mansion', maxDim: 38, ox: 0, oz: 0, yaw: Math.PI / 2 }],
    '-20,-105': [{ key: 'bldg_hotel', height: 34, ox: 0, oz: 0, yaw: Math.PI / 2 }],
    '-20,-35': [
      { key: 'bldg_artdeco_apt', height: 22, ox: 4, oz: -10, yaw: Math.PI / 2 },
      { key: 'bldg_cafe', maxDim: 22, ox: 2, oz: 12, yaw: Math.PI / 2 },
    ],
    '-20,35': [
      { key: 'bldg_artdeco_apt', height: 24, ox: 3, oz: -9, yaw: Math.PI / 2 },
      { key: 'bldg_shops', maxDim: 26, ox: 1, oz: 13, yaw: Math.PI / 2 },
    ],
    '-20,105': [
      { key: 'bldg_modern_apt', height: 28, ox: 0, oz: 0, yaw: Math.PI / 2 },
    ],
    '-20,175': [
      { key: 'bldg_hotel', height: 32, ox: 0, oz: 0, yaw: Math.PI / 2 },
    ],

    // Midtown Strip (X = -90): Police HQ, Gas Station, Parking Garage, Art Deco & Modern
    '-90,-175': [{ key: 'bldg_modern_apt', height: 34, ox: 0, oz: 0, yaw: 0 }],
    '-90,-105': [{ key: 'bldg_artdeco_sky', height: 58, ox: 0, oz: 0, yaw: Math.PI / 2 }],
    '-90,-35': [{ key: 'bldg_gas', maxDim: 32, ox: 6, oz: 2, yaw: 0, noTightCollider: true }], // Repair bay!
    '-90,35': [{ key: 'bldg_police', maxDim: 34, ox: 0, oz: 0, yaw: Math.PI / 2 }],            // VCPD HQ!
    '-90,105': [{ key: 'bldg_garage', maxDim: 34, ox: 0, oz: 0, yaw: 0 }],
    '-90,175': [{ key: 'bldg_shops', maxDim: 36, ox: 0, oz: 0, yaw: 0 }],

    // Downtown Skyline (X = -160): Towering Glass & Art Deco Skyscrapers!
    '-160,-175': [{ key: 'bldg_glass_sky', height: 64, ox: 0, oz: 0, yaw: 0 }],
    '-160,-105': [{ key: 'bldg_office_sky', height: 68, ox: 0, oz: 0, yaw: Math.PI / 2 }],
    '-160,-35': [{ key: 'bldg_glass_sky', height: 78, ox: 0, oz: 0, yaw: Math.PI / 4 }],
    '-160,35': [{ key: 'bldg_artdeco_sky', height: 72, ox: 0, oz: 0, yaw: Math.PI / 2 }],
    '-160,105': [{ key: 'bldg_office_sky', height: 56, ox: 0, oz: 0, yaw: 0 }],
    '-160,175': [{ key: 'bldg_mansion', maxDim: 40, ox: 0, oz: 0, yaw: Math.PI / 2 }],
  };

  for (const bx of BLOCK_COLS) {
    for (const bz of BLOCK_ROWS) {
      // Sidewalk block pad (52m x 52m centered in the 70m grid cell)
      const pad = new THREE.Mesh(new THREE.BoxGeometry(52, WORLD.curbY, 52), sidewalkMat);
      pad.position.set(bx, WORLD.curbY * 0.5, bz);
      pad.receiveShadow = true;
      scene.add(pad);

      // Place real GLB buildings inside pad
      const entries = blockAssignments[`${bx},${bz}`] || [];
      for (const item of entries) {
        const fit = item.height ? { height: item.height } : { maxDim: item.maxDim || 34 };
        const cast = bx >= -95 && Math.abs(bz) <= 110;
        const obj = assets.instantiateNormalized(item.key, fit, { castShadow: cast });
        if (!obj) continue;
        obj.rotation.y = item.yaw || 0;
        obj.position.set(bx + (item.ox || 0), WORLD.curbY, bz + (item.oz || 0));
        scene.add(obj);

        // Compute tight collision box from placed object
        obj.updateMatrixWorld(true);
        const bb = new THREE.Box3().setFromObject(obj);
        const sz = new THREE.Vector3();
        const ct = new THREE.Vector3();
        bb.getSize(sz);
        bb.getCenter(ct);
        if (item.noTightCollider) {
          // Leave gas station canopy drivable underneath! Register only small rear building office
          addBoxCollider(ct.x - 9, ct.z, sz.x * 0.25, sz.z * 0.55, item.key);
        } else {
          addBoxCollider(ct.x, ct.z, Math.min(sz.x, 38) * 0.88, Math.min(sz.z, 38) * 0.88, item.key);
        }

        // Add subtle glowing Miami rooftop / facade neon accent on Ocean Drive Art Deco blocks!
        if (bx === -20 && Math.abs(bz) < 120) {
          const accent = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.22, Math.min(sz.z * 0.72, 22)),
            bz < 0 ? neonCoralMat : neonTealMat
          );
          accent.position.set(ct.x + sz.x * 0.44, WORLD.curbY + sz.y * 0.86, ct.z);
          scene.add(accent);
        }
      }
    }
  }

  // Glowing Gas Station Repair Ring
  const repairRing = new THREE.Mesh(
    new THREE.RingGeometry(4.4, 5.2, 48),
    new THREE.MeshBasicMaterial({ color: 0x39ffb0, side: THREE.DoubleSide, transparent: true, opacity: 0.75 })
  );
  repairRing.rotation.x = -Math.PI / 2;
  repairRing.position.set(GAS_STATION_BAY.x, 0.26, GAS_STATION_BAY.z);
  scene.add(repairRing);

  // West Ocean Drive Curb Strip (connecting blocks smoothly on East side of Ocean Dr)
  const eastCurbMat = new THREE.MeshStandardMaterial({
    map: tex.eastCurb.map,
    normalMap: tex.eastCurb.normalMap,
    roughnessMap: tex.eastCurb.roughnessMap,
    color: 0xc2bcb3,
    roughness: 0.82,
  });
  const eastCurb = new THREE.Mesh(new THREE.BoxGeometry(4.5, WORLD.curbY, 480), eastCurbMat);
  eastCurb.position.set(26.25, WORLD.curbY * 0.5, 0);
  eastCurb.receiveShadow = true;
  scene.add(eastCurb);

  // --- 5. Vice Beach: Lifeguard Towers, Beach Shack, Umbrellas & Loungers ---
  for (const lz of [-85, 8, 102]) {
    const tower = assets.instantiateNormalized('bldg_lifeguard', { height: 7.2 });
    if (tower) {
      tower.position.set(57, -0.02, lz);
      tower.rotation.y = Math.PI * 0.5;
      scene.add(tower);
      addBoxCollider(57, lz, 4.5, 4.5, 'lifeguard');
    }
  }

  const shack = assets.instantiateNormalized('bldg_beach_shack', { height: 6.2 });
  if (shack) {
    shack.position.set(48, 0.08, -42);
    shack.rotation.y = -Math.PI * 0.45;
    scene.add(shack);
    addBoxCollider(48, -42, 6, 6, 'beach_shack');
  }

  // Cantilever patio umbrellas & sun loungers scattered along beach
  const umbrellaSpots = [
    [52, -24], [54, -14], [53, 28], [56, 38], [52, 54], [55, 64], [51, -60], [54, -70], [53, 86], [56, 120],
  ];
  umbrellaSpots.forEach(([ux, uz], i) => {
    const umb = assets.instantiateNormalized('prop_umbrella', { height: 3.1 }, { castShadow: false });
    if (umb) {
      umb.position.set(ux, 0.03, uz);
      umb.rotation.y = i * 1.1;
      scene.add(umb);
    }
    const lg = assets.instantiateNormalized('prop_lounger', { length: 2.2 }, { castShadow: false });
    if (lg) {
      lg.position.set(ux - 1.5, 0.03, uz + 1.1);
      lg.rotation.y = Math.PI * 0.5 + (i % 2 === 0 ? 0.1 : -0.1);
      scene.add(lg);
    }
  });

  // --- 6. Lush Tropical Palm Trees (Real GLB Coconut, Royal, Fan Palms!) ---
  const palmKeys = ['palm_coconut', 'palm_royal', 'palm_fan'];
  const placePalm = (x, y, z, idx, hMin = 10.5, hMax = 15.5) => {
    const key = palmKeys[idx % palmKeys.length];
    const h = hMin + ((idx * 37) % 100) / 100 * (hMax - hMin);
    const cast = Math.abs(z) < 60 && x > 0 && x < 48;
    const palm = assets.instantiateNormalized(key, { height: h }, { castShadow: cast, receiveShadow: false });
    if (!palm) return;
    palm.position.set(x, y, z);
    palm.rotation.y = (idx * 2.39996) % (Math.PI * 2);
    scene.add(palm);
    swayingPalms.push({ obj: palm, baseRotZ: palm.rotation.z, phase: idx * 0.73, amp: 0.016 + (idx % 3) * 0.005 });
  };

  let pIdx = 0;
  // Ocean Drive boardwalk palm promenade (iconic Vice City silhouette!)
  for (let z = -168; z <= 168; z += 24) {
    placePalm(29.8, WORLD.curbY, z, pIdx++, 12.0, 17.0);
  }
  // West side of Ocean Drive & Boulevard corners
  for (let z = -140; z <= 140; z += 40) {
    if (EW_ROADS.some((ez) => Math.abs(ez - z) < 13)) continue;
    placePalm(2.8, WORLD.curbY, z, pIdx++, 11.0, 15.0);
  }
  // Beach dune palm clusters
  for (const [bx, bz] of [[44.5, -110], [45.5, -52], [44.2, -16], [45.8, 22], [44.6, 86], [45.5, 134]]) {
    placePalm(bx, 0.14, bz, pIdx++, 9.8, 13.8);
  }

  // --- 7. Street Lamps (Warm Dusk Glow), Benches, Bus Stops, Hydrants & VICE COAST Billboards ---
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffebd0,
    emissive: 0xffa857,
    emissiveIntensity: 1.35,
    roughness: 0.15,
  });
  lampMaterials.push(bulbMat);

  for (let z = -165; z <= 165; z += 34) {
    if (EW_ROADS.some((ez) => Math.abs(ez - z) < 12)) continue;
    const lamp = assets.instantiateNormalized('prop_lamp', { height: 7.4 }, { castShadow: false });
    if (lamp) {
      lamp.position.set(25.2, WORLD.curbY, z);
      lamp.rotation.y = Math.PI * 0.5;
      scene.add(lamp);
      // Warm glowing lantern bulbs
      for (const bzOff of [-0.9, 0.9]) {
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), bulbMat);
        bulb.position.set(25.2, WORLD.curbY + 6.9, z + bzOff);
        scene.add(bulb);
      }
      // Gentle warm accent beside spawn without blowing out sidewalks
      if (Math.abs(z) <= 22) {
        const pl = new THREE.PointLight(0xffb577, 4.0, 28, 1.8);
        pl.position.set(24.0, WORLD.curbY + 6.6, z);
        scene.add(pl);
      }
    }

    // Boardwalk benches & hydrants
    if (Math.abs(z) < 140) {
      const bench = assets.instantiateNormalized('prop_bench', { length: 2.2 }, { castShadow: false });
      if (bench) {
        bench.position.set(39.4, WORLD.curbY, z + 6);
        bench.rotation.y = Math.PI * 0.5;
        scene.add(bench);
      }
      const hyd = assets.instantiateNormalized('prop_hydrant', { height: 0.92 }, { castShadow: false });
      if (hyd) {
        hyd.position.set(25.2, WORLD.curbY, z - 8);
        scene.add(hyd);
      }
    }
  }

  // Bus Stop Shelters on Ocean Drive & Neon Ave
  for (const [sx, sz, sy] of [[26.8, -22, -Math.PI / 2], [26.8, 52, -Math.PI / 2], [-43.5, 22, -Math.PI / 2]]) {
    const bs = assets.instantiateNormalized('prop_busstop', { height: 3.1 }, { castShadow: false });
    if (bs) {
      bs.position.set(sx, WORLD.curbY, sz);
      bs.rotation.y = sy;
      scene.add(bs);
    }
  }

  // Iconic VICE COAST Highway Billboards with custom artwork!
  const addBillboard = (x, z, yaw) => {
    const bb = assets.instantiateNormalized('prop_billboard', { height: 11.2 }, { castShadow: false });
    if (bb) {
      bb.position.set(x, WORLD.curbY, z);
      bb.rotation.y = yaw;
      scene.add(bb);

      // Attach backlit VICE COAST artwork canvas cleanly onto both front & back billboard faces
      const artMat = new THREE.MeshBasicMaterial({ map: tex.billboard });
      const artW = 8.4;
      const artH = 4.72;
      const front = new THREE.Mesh(new THREE.PlaneGeometry(artW, artH), artMat);
      front.position.set(0, 7.6, 0.48);
      const back = new THREE.Mesh(new THREE.PlaneGeometry(artW, artH), artMat);
      back.position.set(0, 7.6, -0.48);
      back.rotation.y = Math.PI;
      bb.add(front, back);
    }
  };
  addBillboard(-1.8, -19, Math.PI * 0.35);
  addBillboard(-42.2, -52, Math.PI * 0.28);

  // --- 8. Luxury Yachts, Speedboats & Jet Skis floating in the Atlantic ---
  const addBoat = (key, length, x, z, yaw, amp = 0.24) => {
    const b = assets.instantiateNormalized(key, { length }, { castShadow: false });
    if (!b) return;
    const baseY = WORLD.waterY - 0.32;
    b.position.set(x, baseY, z);
    b.rotation.y = yaw;
    scene.add(b);
    animatedBoats.push({ obj: b, baseY, phase: x * 0.1 + z * 0.07, amp });
  };
  addBoat('boat_yacht', 24, 132, -32, -0.35, 0.28);
  addBoat('boat_yacht', 21, 152, 68, 0.48, 0.26);
  addBoat('boat_speed', 8.5, 102, 18, 0.15, 0.32);
  addBoat('boat_speed', 8.0, 108, -88, -0.6, 0.30);
  addBoat('boat_jetski', 3.4, 88, -5, 0.4, 0.34);
  addBoat('boat_jetski', 3.4, 92, 42, -0.5, 0.34);

  return {
    colliders,
    lampMaterials,
    repairRing,
    update(time) {
      // Gently bob boats
      for (const b of animatedBoats) {
        b.obj.position.y = b.baseY + Math.sin(time * 1.15 + b.phase) * b.amp;
        b.obj.rotation.z = Math.sin(time * 0.9 + b.phase) * 0.032;
        b.obj.rotation.x = Math.cos(time * 0.72 + b.phase) * 0.022;
      }
      // Subtle tropical breeze on palms
      for (const p of swayingPalms) {
        p.obj.rotation.z = p.baseRotZ + Math.sin(time * 1.05 + p.phase) * p.amp;
      }
      // Pulse gas station repair ring
      const pulse = 1 + Math.sin(time * 3.0) * 0.06;
      repairRing.scale.setScalar(pulse);
      repairRing.material.opacity = 0.45 + 0.35 * Math.sin(time * 3.0);

      // Cycle traffic lights every 8 seconds (NS green vs EW green)
      const phase = time % 16;
      for (const tl of trafficLights) {
        const isNS = tl.axis === 'ns';
        const active = isNS ? phase < 7 : phase >= 8 && phase < 15;
        const amber = isNS ? (phase >= 7 && phase < 8) : phase >= 15;
        tl.grnM.material.color.setHex(active ? 0x22ff88 : greenOff);
        tl.ambM.material.color.setHex(amber ? 0xffc83b : amberOff);
        tl.redM.material.color.setHex(!active && !amber ? 0xff3b4e : redOff);
      }
    },
    getTrafficPhase(time) {
      const phase = time % 16;
      if (phase < 7.5) return 'ns';
      if (phase >= 8 && phase < 15.5) return 'ew';
      return 'amber';
    },
  };
}
