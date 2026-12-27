import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

export const MODEL_MANIFEST = {
  // Hero & Characters
  ferrari: './assets/models/ferrari.glb',
  soldier: './assets/models/soldier.glb',
  char_guard: './assets/models/char_guard.glb',
  flamingo: './assets/models/flamingo.glb',

  // Traffic & Police Vehicles
  car_supercar: './assets/models/car_supercar.glb',
  car_convertible: './assets/models/car_convertible.glb',
  car_coupe: './assets/models/car_coupe.glb',
  car_suv: './assets/models/car_suv.glb',
  car_pink_suv: './assets/models/car_pink_suv.glb',
  car_taxi: './assets/models/car_taxi.glb',
  car_police: './assets/models/car_police.glb',
  car_sports_yellow: './assets/models/car_sports_yellow.glb',

  // Tropical Palms
  palm_coconut: './assets/models/palm_coconut.glb',
  palm_royal: './assets/models/palm_royal.glb',
  palm_fan: './assets/models/palm_fan.glb',

  // Buildings (Miami Vice Coast)
  bldg_artdeco_apt: './assets/models/bldg_artdeco_apt.glb',
  bldg_artdeco_sky: './assets/models/bldg_artdeco_sky.glb',
  bldg_glass_sky: './assets/models/bldg_glass_sky.glb',
  bldg_office_sky: './assets/models/bldg_office_sky.glb',
  bldg_hotel: './assets/models/bldg_hotel.glb',
  bldg_modern_apt: './assets/models/bldg_modern_apt.glb',
  bldg_police: './assets/models/bldg_police.glb',
  bldg_gas: './assets/models/bldg_gas.glb',
  bldg_cafe: './assets/models/bldg_cafe.glb',
  bldg_shops: './assets/models/bldg_shops.glb',
  bldg_mansion: './assets/models/bldg_mansion.glb',
  bldg_lifeguard: './assets/models/bldg_lifeguard.glb',
  bldg_beach_shack: './assets/models/bldg_beach_shack.glb',
  bldg_garage: './assets/models/bldg_garage.glb',

  // Boats
  boat_yacht: './assets/models/boat_yacht.glb',
  boat_speed: './assets/models/boat_speed.glb',
  boat_jetski: './assets/models/boat_jetski.glb',

  // Street & Beach Props
  prop_lamp: './assets/models/prop_lamp.glb',
  prop_busstop: './assets/models/prop_busstop.glb',
  prop_hydrant: './assets/models/prop_hydrant.glb',
  prop_bench: './assets/models/prop_bench.glb',
  prop_umbrella: './assets/models/prop_umbrella.glb',
  prop_lounger: './assets/models/prop_lounger.glb',
  prop_billboard: './assets/models/prop_billboard.glb',
};

export class AssetLoader {
  constructor() {
    this.draco = new DRACOLoader();
    this.draco.setDecoderPath('./assets/draco/');
    this.gltf = new GLTFLoader();
    this.gltf.setDRACOLoader(this.draco);
    this.rgbe = new RGBELoader();
    this.tex = new THREE.TextureLoader();
    this.models = new Map();
  }

  async loadAll(keys, onProgress) {
    let loaded = 0;
    const total = keys.length + 1;
    const bump = (label) => {
      loaded++;
      if (onProgress) onProgress(loaded / total, label);
    };

    const hdriPromise = this.rgbe
      .loadAsync('./assets/hdri/sunset_1k.hdr')
      .then((tex) => {
        tex.mapping = THREE.EquirectangularReflectionMapping;
        bump('Sunset HDRI Environment');
        return tex;
      })
      .catch(() => {
        bump('Sunset HDRI (fallback)');
        return null;
      });

    // Load models with bounded concurrency to keep startup snappy and smooth
    const queue = [...keys];
    const worker = async () => {
      while (queue.length > 0) {
        const key = queue.shift();
        const url = MODEL_MANIFEST[key];
        try {
          const gltf = await this.gltf.loadAsync(url);
          // Configure anisotropy & shadow defaults on template meshes
          gltf.scene.traverse((child) => {
            if (child.isMesh) {
              child.castShadow = true;
              child.receiveShadow = true;
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              for (const m of mats) {
                if (!m) continue;
                if (m.map) {
                  m.map.colorSpace = THREE.SRGBColorSpace;
                  m.map.anisotropy = 4;
                }
                if (m.emissiveMap) m.emissiveMap.colorSpace = THREE.SRGBColorSpace;
              }
            }
          });
          this.models.set(key, gltf);
          bump(key);
        } catch (err) {
          console.warn(`Failed loading model ${key}:`, err);
          bump(key);
        }
      }
    };

    await Promise.all([hdriPromise, worker(), worker(), worker(), worker(), worker(), worker()]);
    return { hdri: await hdriPromise };
  }

  getRaw(key) {
    return this.models.get(key) || null;
  }

  /**
   * Returns a normalized static clone whose bottom rests at y=0 and XZ center is at (0,0).
   * fit: { height?, length?, maxDim? }
   */
  instantiateNormalized(key, fit = {}, options = {}) {
    const gltf = this.models.get(key);
    if (!gltf) return null;
    const src = gltf.scene.clone(true);

    // Optional yaw before measuring (to align forward +Z)
    if (options.yaw) src.rotation.y = options.yaw;

    const wrap = new THREE.Group();
    wrap.add(src);
    wrap.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(src);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    let scale = 1;
    if (fit.height && size.y > 0.001) {
      scale = fit.height / size.y;
    } else if (fit.length && size.z > 0.001) {
      scale = fit.length / Math.max(size.x, size.z);
    } else if (fit.maxDim) {
      const m = Math.max(size.x, size.y, size.z);
      if (m > 0.001) scale = fit.maxDim / m;
    } else if (fit.scale) {
      scale = fit.scale;
    }

    src.scale.setScalar(scale);
    wrap.updateMatrixWorld(true);

    const box2 = new THREE.Box3().setFromObject(src);
    const c2 = new THREE.Vector3();
    box2.getCenter(c2);
    src.position.x -= c2.x;
    src.position.z -= c2.z;
    src.position.y -= box2.min.y;

    if (options.castShadow === false || options.receiveShadow === false) {
      src.traverse((ch) => {
        if (ch.isMesh) {
          if (options.castShadow === false) ch.castShadow = false;
          if (options.receiveShadow === false) ch.receiveShadow = false;
        }
      });
    }

    wrap.updateMatrixWorld(true);
    const finalBox = new THREE.Box3().setFromObject(wrap);
    const finalSize = new THREE.Vector3();
    finalBox.getSize(finalSize);
    wrap.userData.size = finalSize;
    wrap.userData.modelKey = key;
    return wrap;
  }

  /**
   * Returns a SkeletonUtils-cloned animated character normalized to target height, resting on y=0.
   */
  instantiateAnimated(key, height = 1.78, tintColor = null) {
    const gltf = this.models.get(key);
    if (!gltf) return null;
    const cloned = SkeletonUtils.clone(gltf.scene);

    // Clone materials so tinting one agent doesn't affect others
    if (tintColor !== null) {
      const tint = new THREE.Color(tintColor);
      cloned.traverse((ch) => {
        if (ch.isMesh && ch.material) {
          ch.material = ch.material.clone();
          // Distinct clothing/hue blend while preserving material shading
          ch.material.color.lerp(tint, 0.50);
        }
      });
    }

    const wrap = new THREE.Group();
    wrap.add(cloned);
    wrap.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.001 ? height / size.y : 1;
    cloned.scale.setScalar(scale);
    wrap.updateMatrixWorld(true);

    const box2 = new THREE.Box3().setFromObject(cloned);
    const c2 = new THREE.Vector3();
    box2.getCenter(c2);
    cloned.position.x -= c2.x;
    cloned.position.z -= c2.z;
    cloned.position.y -= box2.min.y;

    const mixer = new THREE.AnimationMixer(cloned);
    const actions = {};
    let clipNames = [];

    if (key === 'michelle') {
      // Retarget Soldier Mixamo Idle / Walk / Run (quaternion rotation tracks only)
      // so pedestrians behave like normal humans instead of Samba-dancing!
      const soldierGltf = this.models.get('soldier');
      const boneNames = new Set();
      cloned.traverse((n) => {
        if (n.name) boneNames.add(n.name);
      });
      if (soldierGltf) {
        for (const srcClip of soldierGltf.animations) {
          const lower = srcClip.name.toLowerCase();
          if (!['idle', 'walk', 'run'].includes(lower)) continue;
          const tracks = srcClip.tracks
            .filter((t) => {
              const dot = t.name.lastIndexOf('.');
              if (dot < 0) return false;
              const nodeName = t.name.slice(0, dot);
              const prop = t.name.slice(dot + 1);
              return prop === 'quaternion' && boneNames.has(nodeName);
            })
            .map((t) => t.clone());
          if (tracks.length > 0) {
            const retargeted = new THREE.AnimationClip(srcClip.name, srcClip.duration, tracks);
            actions[lower] = mixer.clipAction(retargeted);
            clipNames.push(srcClip.name);
          }
        }
      }
    } else {
      for (const clip of gltf.animations) {
        actions[clip.name.toLowerCase()] = mixer.clipAction(clip);
        clipNames.push(clip.name);
      }
    }

    return { group: wrap, model: cloned, mixer, actions, clipNames };
  }

  loadTexture(url, isColor = true, repeatX = 1, repeatY = 1) {
    const t = this.tex.load(url);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
    t.anisotropy = 8;
    t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    return t;
  }
}
