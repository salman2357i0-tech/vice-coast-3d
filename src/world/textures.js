import * as THREE from 'three';

export function loadWorldTextures(assetLoader) {
  const mkPbr = (prefix, rx, ry) => ({
    map: assetLoader.loadTexture(`./assets/textures/${prefix}_diff.jpg`, true, rx, ry),
    normalMap: assetLoader.loadTexture(`./assets/textures/${prefix}_nor.jpg`, false, rx, ry),
    roughnessMap: assetLoader.loadTexture(`./assets/textures/${prefix}_rough.jpg`, false, rx, ry),
  });

  const billboard = assetLoader.loadTexture('./assets/textures/vice_billboard.jpg', true, 1, 1);
  billboard.wrapS = THREE.ClampToEdgeWrapping;
  billboard.wrapT = THREE.ClampToEdgeWrapping;

  return {
    asphaltNS: mkPbr('asphalt', 4, 96),
    asphaltEW: mkPbr('asphalt', 68, 4),
    asphaltBase: mkPbr('asphalt', 40, 40),
    sidewalk: mkPbr('sidewalk', 10, 10),
    eastCurb: mkPbr('sidewalk', 1, 78),
    boardwalk: mkPbr('sidewalk', 2.6, 86),
    sand: mkPbr('coast_sand', 14, 72),
    blockGround: mkPbr('sidewalk', 10, 10),
    grass: createGrassTexture(),
    crosswalk: createCrosswalkTexture(),
    billboard,
  };
}

function createCrosswalkTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(182, 178, 170, 0.78)';
  const stripes = 8;
  const gap = 512 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillRect(i * gap + 12, 10, gap - 24, 108);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createGrassTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3f6a3e';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const l = Math.random() * 18 - 9;
    const r = Math.min(255, Math.max(0, 62 + l));
    const g = Math.min(255, Math.max(0, 108 + l * 1.2));
    const b = Math.min(255, Math.max(0, 56 + l * 0.7));
    ctx.fillStyle = `rgb(${r|0},${g|0},${b|0})`;
    ctx.fillRect(x, y, 2, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
