import * as THREE from 'three';
import { WORLD } from './constants.js';

export const TIME_PRESETS = [
  {
    name: 'SUNSET',
    sunDir: new THREE.Vector3(0.66, 0.24, -0.71).normalize(),
    sunColor: 0xffa066,
    sunIntensity: 2.05,
    hemiSky: 0xd9808a,
    hemiGround: 0x1c2c42,
    hemiIntensity: 0.62,
    fogColor: 0xa6656c,
    fogDensity: 0.00145,
    exposure: 0.90,
    envIntensity: 0.58,
    skyZenith: new THREE.Color('#13244f'),
    skyMid: new THREE.Color('#7f416c'),
    skyHorizon: new THREE.Color('#f07d57'),
    skySun: new THREE.Color('#ffd89a'),
    waterDeep: new THREE.Color('#08314d'),
    waterShallow: new THREE.Color('#119490'),
    lampIntensity: 2.1,
  },
  {
    name: 'MIDDAY',
    sunDir: new THREE.Vector3(0.45, 0.80, -0.38).normalize(),
    sunColor: 0xfff3de,
    sunIntensity: 2.35,
    hemiSky: 0x7ec0f5,
    hemiGround: 0x3b4d48,
    hemiIntensity: 0.72,
    fogColor: 0x99c8e6,
    fogDensity: 0.0011,
    exposure: 0.88,
    envIntensity: 0.65,
    skyZenith: new THREE.Color('#1559ad'),
    skyMid: new THREE.Color('#4d99de'),
    skyHorizon: new THREE.Color('#b8ddf5'),
    skySun: new THREE.Color('#fff7d6'),
    waterDeep: new THREE.Color('#073d66'),
    waterShallow: new THREE.Color('#17afa0'),
    lampIntensity: 0.0,
  },
  {
    name: 'NIGHT',
    sunDir: new THREE.Vector3(-0.35, 0.45, -0.82).normalize(),
    sunColor: 0x7ea6ff,
    sunIntensity: 0.75,
    hemiSky: 0x22335e,
    hemiGround: 0x12101c,
    hemiIntensity: 0.52,
    fogColor: 0x0f1526,
    fogDensity: 0.0022,
    exposure: 1.0,
    envIntensity: 0.35,
    skyZenith: new THREE.Color('#040814'),
    skyMid: new THREE.Color('#0c1733'),
    skyHorizon: new THREE.Color('#251d3f'),
    skySun: new THREE.Color('#c8deff'),
    waterDeep: new THREE.Color('#041022'),
    waterShallow: new THREE.Color('#0a384d'),
    lampIntensity: 3.4,
  },
];

export function createSkyAndOcean(scene, renderer, hdriTexture) {
  // Environment reflections from Poly Haven HDRI
  if (hdriTexture) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    scene.environment = pmrem.fromEquirectangular(hdriTexture).texture;
    pmrem.dispose();
  }

  // Atmospheric gradient sky dome with soft sun disc & glowing horizon clouds
  const skyUniforms = {
    uZenith: { value: TIME_PRESETS[0].skyZenith.clone() },
    uMid: { value: TIME_PRESETS[0].skyMid.clone() },
    uHorizon: { value: TIME_PRESETS[0].skyHorizon.clone() },
    uSunColor: { value: TIME_PRESETS[0].skySun.clone() },
    uSunDir: { value: TIME_PRESETS[0].sunDir.clone() },
    uTime: { value: 0 },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      uniform float uTime;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.03;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uZenith, smoothstep(0.22, 0.85, h));

        // Soft Miami sunset cirrus clouds
        if (d.y > 0.02) {
          vec2 uv = d.xz / (d.y + 0.16) * 1.45 + vec2(uTime * 0.008, uTime * 0.003);
          float cl = fbm(uv);
          float mask = smoothstep(0.47, 0.78, cl) * smoothstep(0.02, 0.22, d.y) * smoothstep(0.95, 0.45, d.y);
          vec3 cloudCol = mix(uHorizon * 1.15, uSunColor, 0.35 + 0.45 * max(dot(d, uSunDir), 0.0));
          col = mix(col, cloudCol, mask * 0.52);
        }

        // Sun glow & crisp disc
        float sdot = max(dot(d, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sdot, 9.0) * 0.38;
        col += uSunColor * pow(sdot, 180.0) * 0.85;
        col += uSunColor * smoothstep(0.9985, 0.9996, sdot) * 2.2;

        // Ground-bounce lower hemisphere
        if (d.y < 0.0) {
          col = mix(uHorizon * 0.8, uZenith * 0.35, clamp(-d.y * 3.0, 0.0, 1.0));
        }
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 24), skyMat);
  scene.add(skyDome);

  // Lights
  const sunLight = new THREE.DirectionalLight(TIME_PRESETS[0].sunColor, TIME_PRESETS[0].sunIntensity);
  sunLight.position.copy(TIME_PRESETS[0].sunDir).multiplyScalar(220);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  sunLight.shadow.camera.near = 20;
  sunLight.shadow.camera.far = 420;
  const sd = 85;
  sunLight.shadow.camera.left = -sd;
  sunLight.shadow.camera.right = sd;
  sunLight.shadow.camera.top = sd;
  sunLight.shadow.camera.bottom = -sd;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(
    TIME_PRESETS[0].hemiSky,
    TIME_PRESETS[0].hemiGround,
    TIME_PRESETS[0].hemiIntensity
  );
  scene.add(hemiLight);

  scene.fog = new THREE.FogExp2(TIME_PRESETS[0].fogColor, TIME_PRESETS[0].fogDensity);

  // Custom GLSL Ocean with waves, Fresnel sky mirror, turquoise absorption, and shoreline surf foam
  const oceanUniforms = {
    uTime: { value: 0 },
    uSunDir: { value: TIME_PRESETS[0].sunDir.clone() },
    uSunColor: { value: TIME_PRESETS[0].skySun.clone() },
    uSkyHorizon: { value: TIME_PRESETS[0].skyHorizon.clone() },
    uSkyZenith: { value: TIME_PRESETS[0].skyZenith.clone() },
    uDeepColor: { value: TIME_PRESETS[0].waterDeep.clone() },
    uShallowColor: { value: TIME_PRESETS[0].waterShallow.clone() },
    uFogColor: { value: new THREE.Color(TIME_PRESETS[0].fogColor) },
    uFogDensity: { value: TIME_PRESETS[0].fogDensity },
  };

  const oceanMat = new THREE.ShaderMaterial({
    uniforms: oceanUniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w = sin(wp.x * 0.09 + uTime * 1.15) * 0.14
                + cos(wp.z * 0.075 - uTime * 0.85) * 0.12
                + sin((wp.x + wp.z) * 0.19 + uTime * 1.7) * 0.05;
        // Damp waves right along shore edge (x ~ 76)
        float shoreDamp = smoothstep(74.0, 94.0, wp.x);
        wp.y += w * (0.25 + 0.75 * shoreDamp);
        vWave = w;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyHorizon;
      uniform vec3 uSkyZenith;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying float vWave;

      float waveHeight(vec2 p) {
        return sin(p.x * 0.35 + uTime * 1.4) * 0.12
             + cos(p.y * 0.28 - uTime * 1.1) * 0.11
             + sin((p.x * 0.65 - p.y * 0.45) + uTime * 2.1) * 0.06
             + cos((p.x * 1.2 + p.y * 1.05) - uTime * 2.6) * 0.025;
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float e = 0.22;
        float hL = waveHeight(p - vec2(e, 0.0));
        float hR = waveHeight(p + vec2(e, 0.0));
        float hD = waveHeight(p - vec2(0.0, e));
        float hU = waveHeight(p + vec2(0.0, e));
        vec3 N = normalize(vec3(hL - hR, 2.0 * e * 1.15, hD - hU));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float fresnel = pow(1.0 - max(dot(N, V), 0.0), 4.0);
        float shoreDist = max(0.0, vWorldPos.x - 75.0);
        float depthT = smoothstep(0.0, 48.0, shoreDist);
        vec3 baseCol = mix(uShallowColor, uDeepColor, depthT);

        // Reflect sky color
        vec3 reflDir = reflect(-V, N);
        vec3 skyRefl = mix(uSkyHorizon, uSkyZenith, smoothstep(0.0, 0.65, max(reflDir.y, 0.0)));
        vec3 col = mix(baseCol, skyRefl, clamp(fresnel * 0.85 + 0.12, 0.0, 0.92));

        // Sun specular shimmer
        float spec = pow(max(dot(N, H), 0.0), 220.0) * 1.8 + pow(max(dot(N, H), 0.0), 28.0) * 0.25;
        col += uSunColor * spec;

        // Animated white shoreline surf foam
        float foamWave = sin(vWorldPos.x * 0.72 - uTime * 2.2 + sin(vWorldPos.z * 0.14) * 1.5);
        float foamBand = smoothstep(14.0, 0.0, shoreDist) * (0.45 + 0.55 * smoothstep(0.25, 0.95, foamWave));
        float edgeFoam = smoothstep(3.2, 0.0, shoreDist);
        col = mix(col, vec3(0.95, 0.98, 1.0), clamp(foamBand * 0.65 + edgeFoam * 0.85, 0.0, 0.92));

        // Exponential fog
        float dist = length(cameraPosition - vWorldPos);
        float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

        float alpha = smoothstep(0.0, 2.4, shoreDist) * 0.88 + 0.12;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const oceanGeo = new THREE.PlaneGeometry(580, 1000, 96, 96);
  oceanGeo.rotateX(-Math.PI / 2);
  const ocean = new THREE.Mesh(oceanGeo, oceanMat);
  ocean.position.set(364, WORLD.waterY, 0);
  ocean.receiveShadow = false;
  scene.add(ocean);

  let presetIdx = 0;

  function applyPreset(idx, lampMaterials = []) {
    presetIdx = ((idx % TIME_PRESETS.length) + TIME_PRESETS.length) % TIME_PRESETS.length;
    const p = TIME_PRESETS[presetIdx];
    sunLight.color.setHex(p.sunColor);
    sunLight.intensity = p.sunIntensity;
    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    hemiLight.intensity = p.hemiIntensity;
    scene.fog.color.setHex(p.fogColor);
    scene.fog.density = p.fogDensity;
    renderer.toneMappingExposure = p.exposure;
    if (scene.environmentIntensity !== undefined) scene.environmentIntensity = p.envIntensity;

    skyUniforms.uZenith.value.copy(p.skyZenith);
    skyUniforms.uMid.value.copy(p.skyMid);
    skyUniforms.uHorizon.value.copy(p.skyHorizon);
    skyUniforms.uSunColor.value.copy(p.skySun);
    skyUniforms.uSunDir.value.copy(p.sunDir);

    oceanUniforms.uSunDir.value.copy(p.sunDir);
    oceanUniforms.uSunColor.value.copy(p.skySun);
    oceanUniforms.uSkyHorizon.value.copy(p.skyHorizon);
    oceanUniforms.uSkyZenith.value.copy(p.skyZenith);
    oceanUniforms.uDeepColor.value.copy(p.waterDeep);
    oceanUniforms.uShallowColor.value.copy(p.waterShallow);
    oceanUniforms.uFogColor.value.setHex(p.fogColor);
    oceanUniforms.uFogDensity.value = p.fogDensity;

    for (const m of lampMaterials) {
      if (m.emissiveIntensity !== undefined) {
        m.emissiveIntensity = p.lampIntensity;
      }
    }
    return p.name;
  }

  return {
    sunLight,
    skyDome,
    ocean,
    applyPreset,
    getPresetName: () => TIME_PRESETS[presetIdx].name,
    getPresetIndex: () => presetIdx,
    update(time, followTarget) {
      skyUniforms.uTime.value = time;
      oceanUniforms.uTime.value = time;
      if (followTarget) {
        const dir = TIME_PRESETS[presetIdx].sunDir;
        sunLight.position.set(followTarget.x + dir.x * 160, dir.y * 160, followTarget.z + dir.z * 160);
        sunLight.target.position.set(followTarget.x, 0, followTarget.z);
        skyDome.position.set(followTarget.x, 0, followTarget.z);
      }
    },
  };
}
