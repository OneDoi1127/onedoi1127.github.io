import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/* ==========================================================================
 *  HAOQI.DESIGN study recreation — WebGL stage (v2)
 *  - Procedural sky with pointer-driven god rays / aurora ribbons
 *  - Iridescent "liquid glass" shader for Hello + footer HELLO
 *    (flowing colour bands, pointer-following specular, fresnel rim)
 *  - 3D cursor arrow
 * ========================================================================== */

const SKY_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAG = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;
  uniform vec2 uPointer;
  uniform float uTime;
  uniform float uDark;
  uniform float uFooter;
  uniform float uScroll;
  uniform float uBeam;

  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
  float noise(vec2 p){
    vec2 i = floor(p); vec2 f = fract(p);
    vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1.0,0.0)), u.x), mix(hash(i+vec2(0.0,1.0)), hash(i+vec2(1.0,1.0)), u.x), u.y);
  }
  float fbm(vec2 p){
    float v = 0.0; float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for(int i=0;i<4;i++){ v += a*noise(p); p = rot*p*2.02 + 11.3; a *= 0.5; }
    return v;
  }

  void main(){
    vec2 uv = gl_FragCoord.xy / uRes;
    float aspect = uRes.x / max(uRes.y, 1.0);
    vec2 p = vec2(uv.x * aspect, uv.y);
    float t = uTime * 0.02;
    float ptrX = uPointer.x;
    float ptrY = uPointer.y;
    vec3 finalCol = vec3(0.0);
    float n1 = 0.0;
    if (uDark < 0.995) {
    /* ================= DAYLIGHT ================= */
    vec3 top = vec3(0.23, 0.49, 0.90);
    vec3 mid = vec3(0.48, 0.72, 0.97);
    vec3 bot = vec3(0.77, 0.88, 1.00);
    vec3 col = mix(bot, mid, smoothstep(0.02, 0.58, uv.y));
    col = mix(col, top, smoothstep(0.5, 1.0, uv.y));

    // the sun follows the pointer a little
    vec2 sunPos = vec2(0.64 + uFooter * 0.04 + ptrX * 0.055, 0.62 + uFooter * 0.05 - ptrY * 0.04);
    float sunDist = length((uv - sunPos) * vec2(1.18, 1.0));
    float sun = exp(-sunDist * (2.5 - uFooter * 0.9));
    col = mix(col, vec3(1.0, 0.95, 0.85), sun * (0.17 + uFooter * 0.10));

    // cumulus banks
    vec2 q = vec2(p.x * 0.55 + uFooter * 1.7 + uScroll * 0.6 + ptrX * 0.08, p.y * 0.9 + ptrY * 0.05);
    n1 = fbm(q * 1.35 + vec2(t * 0.55, t * 0.16));
    float n2 = fbm(q * 2.6 + vec2(-t * 0.35 + n1 * 0.9, 4.2 + t * 0.2));
    float cloud = smoothstep(0.44, 0.72, n1 * 0.68 + n2 * 0.46);
    cloud *= smoothstep(0.05, 0.32, uv.y) * (0.55 + 0.45 * smoothstep(0.25, 0.85, uv.y));

    float diag = p.x * 0.62 - p.y * 0.85;
    float band = fbm(vec2(diag * 1.35 + uFooter * 2.4 + t * 0.35, p.y * 0.7 - p.x * 0.25 + 3.1));
    float streak = smoothstep(0.55, 0.82, band) * smoothstep(0.1, 0.5, uv.y);
    cloud = clamp(cloud + streak * (0.55 + uFooter * 0.3), 0.0, 1.0);

    vec3 cloudCol = mix(vec3(0.985, 0.995, 1.0), vec3(1.0, 0.962, 0.89), smoothstep(0.1, 0.9, n2));
    col = mix(col, cloudCol, cloud * (0.74 + uFooter * 0.12));

    // warm volumetric beams sweeping diagonally
    float beamField = sin(diag * 5.2 + n1 * 2.0 + t * 0.6 + ptrX * 0.8) * 0.5 + 0.5;
    float beams = pow(smoothstep(0.70, 1.0, beamField), 2.0) * smoothstep(0.12, 0.95, uv.y);
    col += vec3(1.0, 0.88, 0.68) * beams * (0.045 + uFooter * 0.10 + uBeam * 0.02);

    // god rays radiating from the sun, animated & pointer-driven
    vec2 sd = normalize((uv - sunPos) * vec2(aspect, 1.0) + 1e-5);
    float ang = atan(sd.y, sd.x);
    float rays = 0.0;
    rays += pow(max(0.0, sin(ang * 11.0 + 0.6 + sin(t * 1.5 + ang * 3.0) * 0.75 + ptrX * 0.8)), 10.0);
    rays += pow(max(0.0, sin(ang * 17.0 - 1.4 + t * 0.45 - ptrY * 0.6)), 16.0) * 0.85;
    rays += pow(max(0.0, sin(ang * 7.0 + 2.2 - t * 0.32 + ptrX * 0.5)), 8.0) * 0.55;
    float rayFall = exp(-sunDist * (2.7 - uFooter * 0.45));
    col += vec3(1.0, 0.86, 0.64) * rays * rayFall * (0.055 + uFooter * 0.10 + uBeam * 0.02);

    // bright core + soft halo
    col += vec3(1.0, 0.95, 0.85) * sun * sun * (0.06 + uFooter * 0.08);

    finalCol = col;
    }
    if (uDark > 0.005) {
    /* ================= NIGHT ================= */
    vec3 dnTop = vec3(0.008, 0.017, 0.062);
    vec3 dnMid = vec3(0.022, 0.075, 0.245);
    vec3 dnBot = vec3(0.006, 0.020, 0.085);
    vec3 dcol = mix(dnBot, dnMid, smoothstep(0.0, 0.62, uv.y));
    dcol = mix(dcol, dnTop, smoothstep(0.55, 1.0, uv.y));

    vec2 dp = uv - vec2(0.5 + ptrX * 0.05, 0.52 + ptrY * 0.04);
    float dglow = exp(-length(dp * vec2(1.0, 1.35)) * 2.1);
    dcol += vec3(0.04, 0.13, 0.46) * dglow * 1.0;

    // flowing aurora ribbons
    float aur1 = fbm(vec2(p.x * 0.9 + t * 0.5 + ptrX * 0.22, p.y * 1.9 - t * 0.22 + n1 * 0.7));
    float aur2 = fbm(vec2(p.x * 1.5 - t * 0.35 + 2.0, p.y * 2.6 + 3.4 + t * 0.18));
    float ribbon = smoothstep(0.50, 0.82, aur1) * (0.5 + 0.5 * smoothstep(0.15, 0.8, uv.y));
    vec3 aurCol = mix(vec3(0.08, 0.55, 1.0), vec3(0.58, 0.26, 1.0), smoothstep(0.15, 0.9, uv.x + 0.16 * sin(t * 2.2 + ptrY)));
    dcol += aurCol * ribbon * 0.46;
    dcol += vec3(0.18, 0.86, 0.95) * smoothstep(0.60, 0.9, aur2) * 0.16;

    // radial rays from the centre, shifted by pointer
    vec2 cPos = vec2(0.5 + ptrX * 0.04, 0.5 + ptrY * 0.03);
    vec2 cd = normalize((uv - cPos) * vec2(aspect, 1.0) + 1e-5);
    float ca = atan(cd.y, cd.x);
    float dRays = pow(max(0.0, sin(ca * 14.0 + 0.5 + sin(t * 1.1 + ca * 2.0) * 0.8)), 12.0);
    dRays += 0.6 * pow(max(0.0, sin(ca * 23.0 - 1.1 + t * 0.35)), 18.0);
    dRays += 0.45 * pow(max(0.0, sin(ca * 9.0 + 2.0 - t * 0.28)), 8.0);
    float cdist = length((uv - cPos) * vec2(1.0, 1.2));
    vec3 rayCol = mix(vec3(0.10, 0.34, 1.0), vec3(0.60, 0.30, 1.0), 0.5 + 0.5 * sin(t * 0.5 + ca));
    dcol += rayCol * dRays * exp(-cdist * 2.0) * (0.46 + uFooter * 0.32 + uBeam * 0.22);

    // sparse stars
    vec2 sp = floor(gl_FragCoord.xy * 0.62);
    float star = step(0.9972, hash(sp)) * (0.55 + 0.45 * sin(uTime * 2.6 + sp.x * 1.7 + sp.y));
    dcol += vec3(0.75, 0.88, 1.0) * star * 0.9;

    // faint film grain
    float grain = hash(floor(gl_FragCoord.xy * 0.75));
    dcol += (grain - 0.5) * 0.012;

    finalCol = mix(finalCol, dcol, uDark);
    }
    finalCol += (hash(gl_FragCoord.xy + floor(uTime * 12.0)) - 0.5) * 0.016 * (1.0 - uDark);
    gl_FragColor = vec4(finalCol, 1.0);
  }
`;

const GLASS_VERT = /* glsl */ `
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec3 vPos;
  void main(){
    vPos = position;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * normal);
    vViewDirW = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const GLASS_FRAG = /* glsl */ `
  precision highp float;
  uniform float uTime;
  uniform float uDark;
  uniform float uYMin;
  uniform float uYMax;
  uniform float uPhase;
  uniform vec2 uPointer;
  varying vec3 vNormalW;
  varying vec3 vViewDirW;
  varying vec3 vPos;

  vec3 iridPalette(float t){
    vec3 c0 = vec3(0.22, 0.62, 1.00); // azure
    vec3 c1 = vec3(0.40, 0.95, 1.00); // cyan
    vec3 c2 = vec3(0.62, 0.42, 1.00); // violet
    vec3 c3 = vec3(1.00, 0.52, 0.88); // pink
    vec3 c4 = vec3(0.65, 1.00, 0.84); // mint
    t = fract(t) * 5.0;
    float i = floor(t);
    float f = smoothstep(0.0, 1.0, fract(t));
    vec3 a = i < 0.5 ? c0 : i < 1.5 ? c1 : i < 2.5 ? c2 : i < 3.5 ? c3 : c4;
    vec3 b = i < 0.5 ? c1 : i < 1.5 ? c2 : i < 2.5 ? c3 : i < 3.5 ? c4 : c0;
    return mix(a, b, f);
  }

  void main(){
    vec3 N = normalize(vNormalW);
    vec3 V = normalize(vViewDirW);
    float ndv = clamp(dot(N, V), 0.0, 1.0);
    float fres = pow(1.0 - ndv, 2.2);
    float ny = clamp((vPos.y - uYMin) / max(0.0001, uYMax - uYMin), 0.0, 1.0);

    // vertical base gradient (blue bottom -> icy white top)
    vec3 top = mix(vec3(0.93, 0.97, 1.00), vec3(0.46, 0.62, 1.00), uDark);
    vec3 bot = mix(vec3(0.19, 0.45, 0.96), vec3(0.02, 0.07, 0.82), uDark);
    vec3 base = mix(bot, top, smoothstep(0.0, 1.0, ny));
    base *= 0.86 + 0.24 * (0.5 + 0.5 * N.y);

    // pointer-driven key light
    vec3 L = normalize(vec3(uPointer.x * 2.2, uPointer.y * 1.8, 1.6));
    vec3 H = normalize(L + V);
    float ndh = clamp(dot(N, H), 0.0, 1.0);
    float specTight = pow(ndh, 70.0);
    float specBroad = pow(ndh, 11.0);

    // flowing iridescence coordinate
    float flow = ny * 4.4 + vPos.x * 9.0 + vPos.z * 5.0 - uTime * 0.62 + uPointer.x * 1.0 + uPhase;
    float flow2 = flow * 1.7 + uPointer.y * 1.3;
    vec3 irid = iridPalette(0.55 + 0.32 * sin(flow) + 0.22 * sin(flow2 + 1.4) + ny * 0.6);

    float iridMask = (0.13 + 0.46 * fres + 0.11 * smoothstep(0.25, 0.9, sin(flow2) * 0.5 + 0.5)) * mix(0.88, 1.0, uDark);
    vec3 col = mix(base, base * 0.70 + irid * 0.58, clamp(iridMask, 0.0, 0.64));

    // caustic-like light bands sliding across the surface
    float bandA = sin(ny * 13.0 - uTime * 1.45 + vPos.x * 6.0 + uPointer.x * 1.7 + uPhase);
    float bandB = sin(ny * 23.0 - uTime * 0.95 + vPos.z * 8.0 - uPointer.y * 1.3 + uPhase * 1.7);
    float caustic = smoothstep(0.80, 0.99, bandA) * 0.55 + smoothstep(0.86, 0.995, bandB) * 0.36;
    caustic *= smoothstep(0.06, 0.42, ny) * (1.0 - 0.5 * smoothstep(0.88, 1.0, ny));
    col += mix(vec3(1.0, 0.98, 0.94), vec3(0.62, 0.9, 1.0), uDark) * caustic * 0.34;
    col += irid * caustic * 0.30;

    // fake environment reflection: sky above / deep bounce below
    vec3 R = reflect(-V, N);
    float skyMix = smoothstep(-0.35, 0.85, R.y);
    vec3 refl = mix(mix(vec3(0.12, 0.32, 0.95), vec3(0.94, 0.98, 1.0), skyMix), mix(vec3(0.02, 0.05, 0.36), vec3(0.36, 0.62, 1.0), skyMix), uDark);
    col = mix(col, refl, (0.12 + 0.26 * fres) * (0.72 + 0.28 * uDark));

    // specular glints (follow the pointer)
    col += vec3(1.0, 0.99, 0.95) * specTight * mix(1.05, 0.92, uDark);
    col += vec3(0.55, 0.82, 1.0) * specBroad * 0.17;

    // fresnel rim + iridescent edge
    vec3 rimCol = mix(vec3(0.62, 0.85, 1.0), vec3(0.32, 0.62, 1.0), uDark);
    col += rimCol * fres * mix(0.40, 0.90, uDark);
    col += irid * fres * mix(0.10, 0.42, uDark);

    // bottom inner glow
    col += mix(vec3(0.20, 0.42, 1.0), vec3(0.05, 0.16, 0.88), uDark) * (1.0 - ny) * 0.15;
    col *= 1.0 - (1.0 - uDark) * (1.0 - smoothstep(0.0, 0.18, ny)) * 0.10;

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

function fetchModel(url) {
  return fetch(url, { cache: 'force-cache' }).then((r) => {
    if (!r.ok) throw new Error('model fetch failed: ' + url + ' (' + r.status + ')');
    return r.arrayBuffer();
  });
}

function extractGeometry(root) {
  root.updateMatrixWorld(true);
  const geos = [];
  root.traverse((o) => {
    if (o.isMesh && o.geometry) {
      const g = o.geometry.clone();
      // v18: 量化模型（Int16/Int8 normalized）先还原成 Float32 再做矩阵变换，否则整数数组会被截断
      for (const name of ['position', 'normal', 'uv']) {
        const attr = g.attributes[name];
        if (attr && !(attr.array instanceof Float32Array)) {
          const size = attr.itemSize;
          const flat = new Float32Array(attr.count * size);
          const getters = [attr.getX.bind(attr), attr.getY.bind(attr), attr.getZ.bind(attr), attr.getW ? attr.getW.bind(attr) : null];
          for (let i = 0; i < attr.count; i++) {
            for (let k = 0; k < size; k++) flat[i * size + k] = getters[k](i);
          }
          g.setAttribute(name, new THREE.BufferAttribute(flat, size));
        }
      }
      g.applyMatrix4(o.matrixWorld);
      for (const name of Object.keys(g.attributes)) {
        if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        const count = g.attributes.position.count;
        g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
      }
      geos.push(g);
    }
  });
  if (!geos.length) throw new Error('No mesh geometry in model');
  let merged;
  try {
    merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
  } catch (e) {
    merged = geos[0];
  }
  if (!merged) merged = geos[0];
  merged.computeBoundingBox();
  const c = merged.boundingBox.getCenter(new THREE.Vector3());
  merged.translate(-c.x, -c.y, -c.z);
  merged.computeBoundingSphere();
  return merged;
}

function parseGLTF(loader, data, isBinary) {
  return new Promise((resolve, reject) => {
    const payload = isBinary ? data : new TextDecoder('utf-8').decode(data);
    loader.parse(payload, '', resolve, reject);
  });
}

function buildEnvScene(dark) {
  const env = new THREE.Scene();
  env.background = new THREE.Color(dark ? 0x030818 : 0x7fa6d8);
  const add = (color, w, h, pos, look = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.lookAt(...look);
    env.add(m);
  };
  if (dark) {
    add(0x0a1d4d, 30, 30, [0, 0, -12]);
    add(0xdfe9ff, 14, 5, [0, 10, 2]);
    add(0x2d6bff, 10, 10, [-11, 2, 3]);
    add(0x1b3c9c, 8, 10, [12, -1, 2]);
    add(0x5aa0ff, 8, 3, [0, -8, 4]);
    add(0xffffff, 3, 8, [5, 6, 7]);
  } else {
    add(0x6f9ad6, 30, 30, [0, 0, -12]);
    add(0xffffff, 12, 4, [-2, 10, 2]);
    add(0xfff0d6, 9, 7, [11, 4, 3]);
    add(0x5f9bff, 10, 10, [-11, 1, 2]);
    add(0x3f7dff, 9, 4, [2, -8, 4]);
    add(0xffffff, 2.4, 8, [4, 7, 7]);
  }
  return env;
}

function makeGlassMaterial(phase) {
  return new THREE.ShaderMaterial({
    vertexShader: GLASS_VERT,
    fragmentShader: GLASS_FRAG,
    uniforms: {
      uTime: { value: 0 },
      uDark: { value: 0 },
      uYMin: { value: -0.15 },
      uYMax: { value: 0.15 },
      uPhase: { value: phase },
      uPointer: { value: new THREE.Vector2(0, 0) },
    },
    toneMapped: false,
  });
}

function makeCursorMaterial() {
  return new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#0a8cff'),
    roughness: 0.18,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 1.4,
    iridescence: 0.35,
    iridescenceIOR: 1.3,
    specularIntensity: 1.2,
    emissive: new THREE.Color('#0a6cff'),
    emissiveIntensity: 0.08,
  });
}

export function createStage(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  let qualityScale = 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 200);
  camera.position.set(0, 0, 24);

  const clock = new THREE.Clock();
  const pointer = new THREE.Vector2(0.5, 0.5);
  const pointerSmooth = new THREE.Vector2(0, 0);
  const pointerN = new THREE.Vector2(0, 0);
  const state = {
    theme: 'light',
    dark: 0,
    footerMix: 0,
    beam: 0,
    scrollY: 0,
    vh: window.innerHeight,
    heroH: window.innerHeight,
    footerTop: 0,
    docH: 1,
    time: 0,
    reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    rotOverride: null,
  };

  /* ---------- sky ---------- */
  const skyUniforms = {
    uRes: { value: new THREE.Vector2(1, 1) },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uTime: { value: 0 },
    uDark: { value: 0 },
    uFooter: { value: 0 },
    uScroll: { value: 0 },
    uBeam: { value: 0.5 },
  };
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: skyUniforms,
    depthWrite: false,
    depthTest: false,
    toneMapped: false,
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), skyMat);
  sky.position.set(0, 0, -40);
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  scene.add(sky);

  /* ---------- lights + env (for the physical cursor) ---------- */
  const hemi = new THREE.HemisphereLight(0xffffff, 0x6f8fc9, 0.8);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  key.position.set(-7, 12, 14);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x7fb4ff, 1.3);
  rim.position.set(-12, -4, 6);
  scene.add(rim);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envLight = pmrem.fromScene(buildEnvScene(false), 0.04).texture;
  const envDark = pmrem.fromScene(buildEnvScene(true), 0.04).texture;
  scene.environment = envLight;

  /* ---------- materials + groups ---------- */
  const helloMat = makeGlassMaterial(0.0);
  const cntMat = makeGlassMaterial(1.7);
  const cursorMat = makeCursorMaterial();

  const helloGroup = new THREE.Group();
  helloGroup.position.set(-0.1, 0, 2);
  helloGroup.scale.setScalar(22);
  scene.add(helloGroup);

  const cursorGroup = new THREE.Group();
  cursorGroup.position.set(11.6, -4.2, -3);
  cursorGroup.scale.setScalar(0.1);
  cursorGroup.rotation.z = THREE.MathUtils.degToRad(45);
  scene.add(cursorGroup);

  const cntGroup = new THREE.Group();
  cntGroup.position.set(0, 0.3, 0);
  cntGroup.scale.setScalar(19);
  cntGroup.visible = false;
  scene.add(cntGroup);

  let helloMesh = null;
  let cursorMesh = null;
  let cntMesh = null;

  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const modelBase = (window.__HAOQI_MODEL_BASE || 'assets/models/').replace(/\/+$/, '/');
  // v18: 优先加载 Meshopt 压缩的 .moq.glb（约 1/4 体积），失败依次回退 .opt.glb → 原 .gltf
  const fetchOptOr = (optName, origName) => fetchModel(modelBase + optName)
    .then((buf) => parseGLTF(loader, buf, true))
    .catch(() => fetchModel(modelBase + origName).then((buf) => parseGLTF(loader, buf, false)));
  const fetchBest = (baseName) => fetchOptOr(baseName + '.moq.glb', baseName + '.opt.glb')
    .catch(() => fetchModel(modelBase + baseName + '.gltf').then((buf) => parseGLTF(loader, buf, false)));
  const helloP = fetchBest('hello').then((helloScene) => {
    const helloGeo = extractGeometry(helloScene.scene);
    helloGeo.computeBoundingBox();
    helloMat.uniforms.uYMin.value = helloGeo.boundingBox.min.y;
    helloMat.uniforms.uYMax.value = helloGeo.boundingBox.max.y;
    helloMesh = new THREE.Mesh(helloGeo, helloMat);
    helloMesh.frustumCulled = false;
    helloGroup.add(helloMesh);
    return true;
  });
  const cursorP = fetchModel(modelBase + 'cursor.glb')
    .then((buf) => parseGLTF(loader, buf, true))
    .then((cursorScene) => {
      const cursorGeo = extractGeometry(cursorScene.scene);
      cursorMesh = new THREE.Mesh(cursorGeo, cursorMat);
      cursorMesh.frustumCulled = false;
      cursorGroup.add(cursorMesh);
      return true;
    });
  // v18: 首屏只需要 Hello + 光标；底部大模型 cnt 延迟到页面加载后再后台拉取，不阻塞启动屏
  let cntStarted = false;
  const startCnt = () => {
    if (cntStarted) return;
    cntStarted = true;
    fetchBest('cnt')
      .then((cntScene) => {
        const cntGeo = extractGeometry(cntScene.scene);
        cntGeo.computeBoundingBox();
        cntMat.uniforms.uYMin.value = cntGeo.boundingBox.min.y;
        cntMat.uniforms.uYMax.value = cntGeo.boundingBox.max.y;
        cntMesh = new THREE.Mesh(cntGeo, cntMat);
        cntMesh.frustumCulled = false;
        cntGroup.add(cntMesh);
        return true;
      })
      .catch(() => false);
  };
  const loadAll = Promise.all([helloP, cursorP]).then(() => true);
  const kickCnt = () => setTimeout(startCnt, 900);
  if (document.readyState === 'complete') kickCnt();
  else window.addEventListener('load', kickCnt, { once: true });

  function applyTheme(theme) {
    state.theme = theme;
    const dark = theme === 'dark';
    scene.environment = dark ? envDark : envLight;
    cursorMat.color.set(dark ? '#2b55ff' : '#0074ff');
    cursorMat.emissive.set(dark ? '#1d3cff' : '#0064ff');
    cursorMat.emissiveIntensity = dark ? 0.22 : 0.16;
    cursorMat.envMapIntensity = dark ? 2.2 : 1.0;
    hemi.intensity = dark ? 0.45 : 0.8;
    key.intensity = dark ? 2.2 : 2.6;
    key.color.set(dark ? '#cfe0ff' : '#ffffff');
    rim.intensity = dark ? 1.9 : 1.3;
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    state.vh = h;
    const cap = window.innerWidth < 768 ? 1.0 : 1.25;
    const dpr = Math.max(0.6, Math.min(window.devicePixelRatio || 1, cap) * qualityScale);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const hFov = w >= 1024 ? 60 : 38;
    camera.fov = Math.min(THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hFov) / 2) / (w / h))), 92);
    camera.updateProjectionMatrix();
    skyUniforms.uRes.value.set(w * dpr, h * dpr);
    sky.scale.setScalar(Math.max(1, 30 / Math.min(1, camera.aspect)) * 4);
  }

  function setPointer(x, y) {
    pointer.set(x, y);
  }

  function setQuality(q) {
    qualityScale = Math.max(0.5, Math.min(1, q));
    resize();
  }

  function update(meta) {
    Object.assign(state, meta || {});
    const dt = Math.min(clock.getDelta(), 0.05);
    state.time += dt;
    const t = state.time;

    const targetDark = state.theme === 'dark' ? 1 : 0;
    state.dark += (targetDark - state.dark) * Math.min(1, dt * 6.0);

    const maxScroll = Math.max(1, state.docH - state.vh);
    const globalP = THREE.MathUtils.clamp(state.scrollY / maxScroll, 0, 1);
    const heroRaw = state.scrollY / Math.max(1, state.heroH);
    const heroP = THREE.MathUtils.clamp(heroRaw, 0, 1);
    const footerP = THREE.MathUtils.clamp((state.scrollY + state.vh - state.footerTop) / Math.max(1, state.vh), 0, 1);
    state.footerMix += (footerP - state.footerMix) * Math.min(1, dt * 3.0);

    // pointer smoothing (normalized -1..1)
    const targetPX = (pointer.x - 0.5) * 2;
    const targetPY = (0.5 - pointer.y) * 2;
    const lag = state.reduced ? 1 : 1 - Math.pow(0.001, dt);
    pointerN.x += (targetPX - pointerN.x) * Math.min(1, dt * 5.0);
    pointerN.y += (targetPY - pointerN.y) * Math.min(1, dt * 5.0);

    // camera parallax + dolly
    const targetZ = THREE.MathUtils.lerp(24, 32, globalP);
    const camX = (0.5 - pointer.x) * 1.5;
    const camY = (0.5 - pointer.y) * 1.0;
    camera.position.x += (camX - camera.position.x) * lag;
    camera.position.y += (camY - camera.position.y) * lag;
    camera.position.z += (targetZ - camera.position.z) * Math.min(1, dt * 3.0);
    camera.lookAt(pointerN.x * -0.10, pointerN.y * -0.07, 0);

    // sky uniforms
    skyUniforms.uTime.value = t;
    skyUniforms.uDark.value = state.dark;
    skyUniforms.uFooter.value = state.footerMix;
    skyUniforms.uScroll.value = state.scrollY / Math.max(1, state.docH);
    skyUniforms.uPointer.value.copy(pointerN);
    const beamTarget = heroRaw < 1 ? 0.65 : footerP > 0.05 ? 0.95 : 0.2;
    state.beam += (beamTarget - state.beam) * Math.min(1, dt * 2.0);
    skyUniforms.uBeam.value = state.beam;

    // glass uniforms
    for (const m of [helloMat, cntMat]) {
      m.uniforms.uTime.value = t;
      m.uniforms.uDark.value = state.dark;
      m.uniforms.uPointer.value.copy(pointerN);
    }

    // hero sculpture
    const heroVisible = heroRaw < 1.04;
    helloGroup.visible = heroVisible;
    cursorGroup.visible = heroVisible;
    if (heroVisible) {
      const isMobile = window.innerWidth < 1024;
      helloGroup.scale.setScalar(isMobile ? 19 : 22);
      const rotP = THREE.MathUtils.smoothstep(heroP, 0, 1);
      const baseRotY = state.rotOverride != null ? THREE.MathUtils.degToRad(state.rotOverride) : THREE.MathUtils.degToRad(THREE.MathUtils.lerp(0, 46, rotP));
      const floatY = state.reduced ? 0 : Math.sin(t * 1.2) * 0.18 + Math.sin(t * 0.6) * 0.06;
      helloGroup.position.y = floatY + heroP * 1.2;
      helloGroup.rotation.y = baseRotY + pointerN.x * 0.16 + Math.sin(t * 0.35) * 0.035;
      helloGroup.rotation.x = pointerN.y * -0.10 + heroP * 0.22;
      helloGroup.rotation.z = Math.sin(t * 0.4) * 0.022;

      const cx = isMobile ? 6.6 : 11.6;
      const cy = isMobile ? -5.6 : -4.2;
      const cFloatY = state.reduced ? 0 : Math.sin(t * 1.0 + 1.4) * 0.16;
      cursorGroup.position.set(cx + pointerN.x * 0.5, cy + cFloatY + heroP * 1.2, -3);
      cursorGroup.scale.setScalar(0.1);
      cursorGroup.rotation.y = t * 0.35 + pointerN.x * 0.4;
      cursorGroup.rotation.x = 0.1 * Math.sin(t * 0.7);
      cursorGroup.rotation.z = THREE.MathUtils.degToRad(45) + Math.sin(t * 0.5) * 0.08;
    }

    // footer sculpture
    const cntVisible = footerP > 0.02;
    cntGroup.visible = cntVisible;
    if (cntVisible) {
      const isMobile = window.innerWidth < 1024;
      cntGroup.scale.setScalar(isMobile ? 15 : 19);
      const floatY = state.reduced ? 0 : Math.sin(t * 1.05 + 0.8) * 0.2;
      cntGroup.position.set(0, 0.35 + floatY, 0);
      cntGroup.rotation.y = pointerN.x * 0.14 + Math.sin(t * 0.3) * 0.035;
      cntGroup.rotation.z = Math.sin(t * 0.4) * 0.012;
      cntGroup.rotation.x = pointerN.y * -0.06;
    }

    renderer.render(scene, camera);
  }

  applyTheme('light');
  resize();

  window.__stageDebug = { setRot: (deg) => { state.rotOverride = deg; }, state, helloGroup, cntGroup, cursorGroup, helloMat, cntMat, cursorMat, scene, camera, renderer };

  return {
    ready: loadAll,
    update,
    resize,
    setPointer,
    setQuality,
    applyTheme,
    get state() { return state; },
  };
}
