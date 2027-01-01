import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import useReducedMotion from '../../hooks/useReducedMotion.js';
import { WISH_YEAR, formatRecipientName, getWishLines } from './wishMessages.js';
import { applyWishMetadata } from './wishMetadata.js';
import './cityWish.css';

const FIREWORK_PALETTES = [
  ['#ffe082', '#ff9e6d', '#fff7dc'],
  ['#7ce8ff', '#b8c4ff', '#f2f9ff'],
  ['#ff88aa', '#ffc2d4', '#fff0f5'],
  ['#b8ffca', '#8eeeff', '#fff6bd'],
];

const SIGN_SPECS = [
  { text: '2027', color: '#8de4ff', glow: '#38bdf8' },
  { text: 'DELTA', color: '#a5b4fc', glow: '#6366f1' },
  { text: 'LUX', color: '#f0abfc', glow: '#d946ef' },
  { text: 'GRAND', color: '#fdba74', glow: '#f97316' },
  { text: 'HOTEL', color: '#fde68a', glow: '#f59e0b' },
  { text: 'SKY', color: '#fca5a5', glow: '#ef4444' },
];

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.24, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.58, 'rgba(255,255,255,0.24)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates realistic high-density architectural curtain-wall / ribbed skyscraper textures.
 */
function createFacadeMaterial(variant) {
  const w = 512;
  const h = 1024;
  const albedoCanvas = document.createElement('canvas');
  const emissiveCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  albedoCanvas.width = emissiveCanvas.width = roughCanvas.width = w;
  albedoCanvas.height = emissiveCanvas.height = roughCanvas.height = h;

  const aCtx = albedoCanvas.getContext('2d');
  const eCtx = emissiveCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  const styles = [
    { base: '#121822', spandrel: '#0a0e14', glass: '#1a2433', tones: ['#fff8e8', '#ffd27d', '#ffab5e', '#d6ecff'] },
    { base: '#161b24', spandrel: '#0c1017', glass: '#202836', tones: ['#ffffff', '#ffe5a3', '#ffb570', '#cfe7ff'] },
    { base: '#1b1d24', spandrel: '#101217', glass: '#272b36', tones: ['#ffd480', '#ff9b54', '#fff3d6', '#e2eeff'] },
    { base: '#111924', spandrel: '#090e15', glass: '#182636', tones: ['#e6f3ff', '#ffffff', '#ffd98a', '#ffa96b'] },
  ];
  const st = styles[variant % styles.length];

  aCtx.fillStyle = st.base;
  aCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#a8a8a8';
  rCtx.fillRect(0, 0, w, h);

  const floors = variant === 2 ? 44 : 52;
  const cols = variant === 1 ? 22 : variant === 2 ? 14 : 26;
  const floorH = h / floors;
  const colW = w / cols;

  // Vertical architectural piers / mullions
  for (let c = 0; c < cols; c += 1) {
    if (variant === 2 && c % 2 === 0) {
      aCtx.fillStyle = '#252933';
      aCtx.fillRect(c * colW, 0, colW * 0.34, h);
    }
  }

  for (let f = 0; f < floors; f += 1) {
    const isMechanical = f > 4 && f < floors - 3 && (f === 17 || f === 35);
    const floorY = f * floorH;

    // Horizontal spandrel beam
    aCtx.fillStyle = st.spandrel;
    aCtx.fillRect(0, floorY, w, Math.max(2, floorH * 0.28));

    if (isMechanical) {
      aCtx.fillStyle = '#070a0f';
      aCtx.fillRect(0, floorY, w, floorH);
      continue;
    }

    // Group office rooms in horizontal strips so lights look like real occupied office suites
    const floorBias = f < 3 ? 0.65 : f > floors - 4 ? 0.72 : rand(0.18, 0.62);
    let suiteLit = false;
    let suiteTone = pick(st.tones);
    let suiteAlpha = rand(0.55, 1);

    for (let c = 0; c < cols; c += 1) {
      if (c % Math.floor(rand(2, 5)) === 0) {
        suiteLit = Math.random() < floorBias;
        suiteTone = pick(st.tones);
        suiteAlpha = rand(0.52, 1);
      }

      const wx = c * colW + colW * 0.16;
      const wy = floorY + floorH * 0.3;
      const ww = colW * 0.68;
      const wh = floorH * 0.62;

      aCtx.fillStyle = st.glass;
      aCtx.fillRect(wx, wy, ww, wh);
      rCtx.fillStyle = '#282828';
      rCtx.fillRect(wx, wy, ww, wh);

      if (suiteLit || Math.random() < 0.08) {
        const tone = suiteLit ? suiteTone : pick(st.tones);
        eCtx.fillStyle = tone;
        eCtx.globalAlpha = suiteLit ? suiteAlpha : rand(0.35, 0.75);
        eCtx.fillRect(wx, wy, ww, wh);
        eCtx.globalAlpha = 1;
      }
    }
  }

  const map = new THREE.CanvasTexture(albedoCanvas);
  const emissiveMap = new THREE.CanvasTexture(emissiveCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  emissiveMap.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  emissiveMap.anisotropy = 4;

  return new THREE.MeshStandardMaterial({
    map,
    emissiveMap,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 1.55,
    roughnessMap,
    roughness: 0.55,
    metalness: 0.45,
  });
}

function createRooftopSignTexture(spec) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 96);
  ctx.font = '800 52px ui-sans-serif, -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = spec.glow;
  ctx.shadowBlur = 22;
  ctx.fillStyle = spec.color;
  ctx.fillText(spec.text, 128, 48);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDome() {
  const skyGeo = new THREE.SphereGeometry(360, 32, 24);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color('#040811') },
      uMid: { value: new THREE.Color('#0a1426') },
      uHorizon: { value: new THREE.Color('#1d2c42') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.22, h));
        col = mix(col, uTop, smoothstep(0.18, 0.72, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(skyGeo, skyMat);
}

function createSoundEngine() {
  let ctx = null;
  let noiseBuffer = null;

  const ensureCtx = () => {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      const length = ctx.sampleRate * 1.4;
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const out = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        out[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  };

  return {
    unlock: () => ensureCtx(),
    boom: (scale = 1) => {
      if (!ctx || ctx.state !== 'running' || !noiseBuffer) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(rand(95, 130), now);
      osc.frequency.exponentialRampToValueAtTime(30, now + 0.5);
      gain.gain.setValueAtTime(0.1 * scale, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, now);
      lp.frequency.exponentialRampToValueAtTime(240, now + 0.75);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.055 * scale, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.78);
      noise.connect(lp);
      lp.connect(nGain);
      nGain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.8);
    },
    dispose: () => {
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}

export default function CityWishPage({ rawName }) {
  const displayName = useMemo(() => formatRecipientName(rawName), [rawName]);
  const wishLines = useMemo(() => getWishLines(displayName), [displayName]);
  const reducedMotion = useReducedMotion();

  const hostRef = useRef(null);
  const sceneApiRef = useRef(null);
  const soundRef = useRef(null);

  const [opened, setOpened] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [webglReady, setWebglReady] = useState(true);

  const openedRef = useRef(opened);
  openedRef.current = opened;

  useEffect(() => {
    applyWishMetadata({ name: displayName, year: WISH_YEAR, romantic: false });
  }, [displayName]);

  useEffect(() => {
    if (!opened) return undefined;
    setRevealed(false);
    const delay = reducedMotion ? 20 : 850;
    const timer = window.setTimeout(() => setRevealed(true), delay);
    return () => window.clearTimeout(timer);
  }, [opened, reducedMotion]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const sound = createSoundEngine();
    soundRef.current = sound;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglReady(false);
      return () => sound.dispose();
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#0e192b', 0.0042);

    const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.2, 700);
    camera.position.set(0, 22, 64);
    camera.lookAt(0, 28, -28);

    const glowTex = createGlowTexture();
    scene.add(createSkyDome());

    // Crisp subtle night stars
    const starCount = 1600;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(rand(0.18, 1));
      const radius = rand(230, 310);
      starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = radius * Math.cos(phi);
      starPos[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    scene.add(
      new THREE.Points(
        starGeo,
        new THREE.PointsMaterial({
          color: '#dce8ff',
          size: 1.15,
          map: glowTex,
          transparent: true,
          opacity: 0.72,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        })
      )
    );

    // Subtle misty horizon glow layer separating foreground & deep skyline
    const horizonMist = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: '#2c4263',
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    horizonMist.scale.set(280, 52, 1);
    horizonMist.position.set(0, 14, -68);
    scene.add(horizonMist);

    // Clean moonlight + ambient city bounce
    scene.add(new THREE.HemisphereLight('#8fb2e8', '#151c29', 1.1));
    const keyLight = new THREE.DirectionalLight('#d7e6ff', 1.2);
    keyLight.position.set(-45, 78, 38);
    scene.add(keyLight);

    // Dark urban ground base
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 320),
      new THREE.MeshStandardMaterial({ color: '#090e17', roughness: 0.9, metalness: 0.1 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);

    const facadeMats = [0, 1, 2, 3].map((v) => createFacadeMaterial(v));
    const signTextures = SIGN_SPECS.map((spec) => createRooftopSignTexture(spec));
    const darkSteel = new THREE.MeshStandardMaterial({ color: '#111620', roughness: 0.45, metalness: 0.65 });
    const stoneRib = new THREE.MeshStandardMaterial({ color: '#1c222e', roughness: 0.65, metalness: 0.25 });
    const redBeaconMat = new THREE.MeshBasicMaterial({ color: '#ff3b4e' });
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const beacons = [];

    const addCornerBeacons = (group, w, d, y) => {
      [
        [-w * 0.46, -d * 0.46],
        [w * 0.46, -d * 0.46],
        [-w * 0.46, d * 0.46],
        [w * 0.46, d * 0.46],
      ].forEach(([cx, cz]) => {
        const dot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), redBeaconMat.clone());
        dot.position.set(cx, y + 0.2, cz);
        group.add(dot);
        beacons.push({ mesh: dot, phase: Math.random() * Math.PI * 2 });
      });
    };

    const addSignToCrown = (group, w, d, y, signIdx) => {
      const tex = signTextures[signIdx % signTextures.length];
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(Math.min(w * 0.85, 7.2), 2.7),
        new THREE.MeshBasicMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
          fog: false,
        })
      );
      sign.position.set(0, y - 0.6, d * 0.515);
      group.add(sign);
    };

    const addSkyscraper = ({ x, z, w, d, h, archetype, signIdx = null }) => {
      const group = new THREE.Group();
      group.position.set(x, 0, z);
      const mat = facadeMats[Math.floor(Math.random() * facadeMats.length)];

      if (archetype === 'artDeco') {
        // Tiered Art-Deco skyscraper with ribbed pilasters & tall needle spire
        const baseH = h * 0.58;
        const base = new THREE.Mesh(unitBox, mat);
        base.scale.set(w, baseH, d);
        base.position.y = baseH / 2;
        group.add(base);

        // Vertical ribs on front facade
        for (let rx = -0.35; rx <= 0.35; rx += 0.35) {
          const rib = new THREE.Mesh(unitBox, stoneRib);
          rib.scale.set(0.32, baseH, 0.25);
          rib.position.set(rx * w, baseH / 2, d * 0.5);
          group.add(rib);
        }

        const tier1H = h * 0.22;
        const tier1 = new THREE.Mesh(unitBox, mat);
        tier1.scale.set(w * 0.72, tier1H, d * 0.72);
        tier1.position.y = baseH + tier1H / 2;
        group.add(tier1);
        addCornerBeacons(group, w * 0.72, d * 0.72, baseH + tier1H);

        const tier2H = h * 0.14;
        const tier2 = new THREE.Mesh(unitBox, mat);
        tier2.scale.set(w * 0.44, tier2H, d * 0.44);
        tier2.position.y = baseH + tier1H + tier2H / 2;
        group.add(tier2);

        const crownY = baseH + tier1H + tier2H;
        const spireH = h * 0.22;
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.28, spireH, 8), darkSteel);
        spire.position.y = crownY + spireH / 2;
        group.add(spire);
        const topBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 8), redBeaconMat.clone());
        topBeacon.position.y = crownY + spireH + 0.2;
        group.add(topBeacon);
        beacons.push({ mesh: topBeacon, phase: Math.random() * Math.PI * 2 });
      } else if (archetype === 'sloped') {
        // Tapered modern glass tower with angled wedge crown
        const bodyH = h * 0.84;
        const body = new THREE.Mesh(unitBox, mat);
        body.scale.set(w, bodyH, d);
        body.position.y = bodyH / 2;
        group.add(body);

        const roofH = h * 0.16;
        const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.2, w * 0.68, roofH, 4), darkSteel);
        wedge.rotation.y = Math.PI / 4;
        wedge.scale.set(1, 1, d / w);
        wedge.position.y = bodyH + roofH / 2;
        group.add(wedge);

        // Bright vertical elevator core light strip
        const strip = new THREE.Mesh(unitBox, new THREE.MeshBasicMaterial({ color: '#e6f2ff' }));
        strip.scale.set(0.35, bodyH * 0.9, 0.18);
        strip.position.set(w * 0.26, bodyH * 0.48, d * 0.505);
        group.add(strip);

        addCornerBeacons(group, w, d, bodyH);
        if (signIdx !== null) addSignToCrown(group, w, d, bodyH, signIdx);
      } else if (archetype === 'collar') {
        // Sleek skyscraper with recessed dark mechanical collar bands
        const seg1H = h * 0.44;
        const seg1 = new THREE.Mesh(unitBox, mat);
        seg1.scale.set(w, seg1H, d);
        seg1.position.y = seg1H / 2;
        group.add(seg1);

        const collar = new THREE.Mesh(unitBox, darkSteel);
        collar.scale.set(w * 0.92, 1.8, d * 0.92);
        collar.position.y = seg1H + 0.9;
        group.add(collar);

        const seg2H = h * 0.5;
        const seg2 = new THREE.Mesh(unitBox, mat);
        seg2.scale.set(w * 0.96, seg2H, d * 0.96);
        seg2.position.y = seg1H + 1.8 + seg2H / 2;
        group.add(seg2);

        const topY = seg1H + 1.8 + seg2H;
        addCornerBeacons(group, w * 0.96, d * 0.96, topY);
        if (signIdx !== null) addSignToCrown(group, w * 0.96, d * 0.96, topY, signIdx);
      } else {
        // Wide corporate curtain-wall tower with dark ribbed parapet & rooftop sign
        const body = new THREE.Mesh(unitBox, mat);
        body.scale.set(w, h, d);
        body.position.y = h / 2;
        group.add(body);

        const parapet = new THREE.Mesh(unitBox, darkSteel);
        parapet.scale.set(w * 1.02, 2.4, d * 1.02);
        parapet.position.y = h + 1.2;
        group.add(parapet);

        addCornerBeacons(group, w, d, h + 2.4);
        if (signIdx !== null) addSignToCrown(group, w, d, h + 2.3, signIdx);
      }

      scene.add(group);
    };

    // Hero skyline composition inspired by architectural downtown render
    const heroTowers = [
      { x: -56, z: -26, w: 9.2, d: 8.5, h: 42, archetype: 'sloped', signIdx: 5 },
      { x: -41, z: -32, w: 8.2, d: 8.2, h: 52, archetype: 'collar', signIdx: 0 },
      { x: -30, z: -12, w: 8.5, d: 7.5, h: 28, archetype: 'corporate', signIdx: 4 },
      { x: -16, z: -28, w: 11.4, d: 9.2, h: 48, archetype: 'corporate', signIdx: 2 },
      { x: 6, z: -34, w: 10.6, d: 9.2, h: 58, archetype: 'corporate', signIdx: 1 },
      { x: 28, z: -26, w: 11.2, d: 10.8, h: 64, archetype: 'artDeco', signIdx: null },
      { x: 47, z: -20, w: 10.5, d: 9.0, h: 38, archetype: 'corporate', signIdx: 3 },
    ];
    heroTowers.forEach(addSkyscraper);

    // Dense surrounding foreground & background urban blocks
    const archetypes = ['corporate', 'collar', 'sloped', 'artDeco'];
    for (let row = 0; row < 4; row += 1) {
      for (let i = 0; i < 20; i += 1) {
        const x = -108 + i * 11.4 + rand(-2.2, 2.2);
        const z = -6 - row * 22 + rand(-3, 3);
        // Keep central hero corridor clean
        if (Math.abs(x) < 52 && z > -40 && z < -10 && row === 1) continue;

        const h = row === 0 ? rand(16, 29) : row === 1 ? rand(26, 44) : rand(24, 54);
        const w = rand(6.2, 10.4);
        const d = rand(6.2, 10.4);
        addSkyscraper({
          x,
          z,
          w,
          d,
          h,
          archetype: row >= 2 ? 'corporate' : pick(archetypes),
          signIdx: row === 0 && Math.random() < 0.25 ? Math.floor(Math.random() * SIGN_SPECS.length) : null,
        });
      }
    }

    // Transient PointLights illuminating skyscraper facades during fireworks
    const flashLights = Array.from({ length: 3 }, () => {
      const light = new THREE.PointLight('#ffe094', 0, 140, 1.3);
      scene.add(light);
      return { light, age: 99, peak: 0 };
    });

    const triggerFlashLight = (pos, colorHex, strength = 7.5) => {
      const slot = flashLights.reduce((oldest, item) => (item.age > oldest.age ? item : oldest), flashLights[0]);
      slot.light.position.copy(pos);
      slot.light.color.set(colorHex);
      slot.peak = strength;
      slot.age = 0;
    };

    const rockets = [];
    const bursts = [];

    const spawnBurst = (origin, palette, style = pick(['chrysanthemum', 'willow', 'doubleRing'])) => {
      const count = style === 'willow' ? 240 : 280;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const velocities = [];
      const cPrimary = new THREE.Color(palette[0]);
      const cSecondary = new THREE.Color(palette[1]);
      const cHighlight = new THREE.Color(palette[2]);

      for (let i = 0; i < count; i += 1) {
        positions[i * 3] = origin.x;
        positions[i * 3 + 1] = origin.y;
        positions[i * 3 + 2] = origin.z;

        let dir;
        let speed;
        let chosenColor = cPrimary;

        if (style === 'doubleRing') {
          const isOuter = i < count * 0.62;
          const angle = (i / (isOuter ? count * 0.62 : count * 0.38)) * Math.PI * 2;
          dir = new THREE.Vector3(Math.cos(angle), Math.sin(angle) * 0.92, rand(-0.22, 0.22)).normalize();
          speed = isOuter ? rand(16, 20) : rand(8.5, 11);
          chosenColor = isOuter ? cPrimary : cSecondary;
        } else {
          dir = new THREE.Vector3().setFromSphericalCoords(1, Math.acos(rand(-1, 1)), rand(0, Math.PI * 2));
          speed = style === 'willow' ? rand(10.5, 15.5) : rand(11, 20);
          chosenColor = i % 5 === 0 ? cHighlight : i % 2 === 0 ? cPrimary : cSecondary;
        }

        velocities.push(dir.multiplyScalar(speed));
        colors[i * 3] = chosenColor.r;
        colors[i * 3 + 1] = chosenColor.g;
        colors[i * 3 + 2] = chosenColor.b;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.PointsMaterial({
        size: style === 'willow' ? 1.4 : 1.25,
        map: glowTex,
        vertexColors: true,
        transparent: true,
        opacity: 1,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const points = new THREE.Points(geo, mat);
      points.frustumCulled = false;
      scene.add(points);

      bursts.push({
        points,
        velocities,
        age: 0,
        maxAge: style === 'willow' ? 3.1 : 2.3,
        drag: style === 'willow' ? 1.05 : 1.5,
        gravity: style === 'willow' ? 7.2 : 4.4,
      });

      triggerFlashLight(origin, palette[0], 8.0);
      sound.boom(style === 'willow' ? 1.0 : 0.88);
    };

    const launchRocket = (targetPos) => {
      const target = targetPos || new THREE.Vector3(rand(-48, 48), rand(46, 70), rand(-56, -24));
      const start = new THREE.Vector3(target.x + rand(-4, 4), 12, target.z + rand(-3, 3));
      const palette = pick(FIREWORK_PALETTES);

      const trailCount = 20;
      const trailPos = new Float32Array(trailCount * 3);
      for (let i = 0; i < trailCount; i += 1) {
        trailPos[i * 3] = start.x;
        trailPos[i * 3 + 1] = start.y;
        trailPos[i * 3 + 2] = start.z;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(trailPos, 3));
      const mesh = new THREE.Points(
        geo,
        new THREE.PointsMaterial({
          size: 0.95,
          color: palette[0],
          map: glowTex,
          transparent: true,
          opacity: 0.95,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      mesh.frustumCulled = false;
      scene.add(mesh);

      rockets.push({
        mesh,
        pos: start.clone(),
        start,
        target,
        progress: 0,
        duration: rand(0.62, 0.94),
        wobble: rand(-0.6, 0.6),
        palette,
      });
    };

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const skyPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 36);
    const onPointerDown = (event) => {
      if (reducedMotion || !openedRef.current) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hit = new THREE.Vector3();
      if (raycaster.ray.intersectPlane(skyPlane, hit)) {
        hit.x = THREE.MathUtils.clamp(hit.x, -62, 62);
        hit.y = THREE.MathUtils.clamp(hit.y, 40, 74);
        hit.z = THREE.MathUtils.clamp(hit.z, -58, -22);
        launchRocket(hit);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    let mx = 0;
    let my = 0;
    const onPointerMove = (event) => {
      mx = event.clientX / Math.max(window.innerWidth, 1) - 0.5;
      my = event.clientY / Math.max(window.innerHeight, 1) - 0.5;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let flyTime = 0;
    sceneApiRef.current = {
      startIntroFlyIn: () => {
        flyTime = 0;
        if (!reducedMotion) {
          launchRocket(new THREE.Vector3(-22, 58, -42));
          window.setTimeout(() => launchRocket(new THREE.Vector3(18, 62, -40)), 220);
          window.setTimeout(() => launchRocket(new THREE.Vector3(-2, 66, -46)), 440);
        }
      },
    };

    const onResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    let last = performance.now();
    let elapsed = 0;
    let nextAutoFirework = 0.5;
    let rafId = 0;

    const animate = (now) => {
      rafId = window.requestAnimationFrame(animate);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      if (!reducedMotion) {
        elapsed += dt;
        flyTime += dt;

        for (const b of beacons) {
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 2.2 + b.phase);
          b.mesh.material.color.setRGB(1, 0.16 * pulse, 0.22 * pulse);
        }

        const zoom = !openedRef.current ? 0 : Math.max(0, 1 - flyTime / 3.0) ** 3;
        const sway = Math.sin(now / 5200) * 4.5 + mx * 8;
        camera.position.set(sway, 22 - my * 4 + zoom * 18, 64 + zoom * 38);
        camera.lookAt(0, 28, -28);

        if (elapsed > nextAutoFirework) {
          launchRocket();
          nextAutoFirework = elapsed + (openedRef.current ? rand(0.75, 1.45) : rand(1.8, 3.0));
        }

        for (let i = rockets.length - 1; i >= 0; i -= 1) {
          const r = rockets[i];
          r.progress += dt / r.duration;
          const ease = 1 - (1 - Math.min(r.progress, 1)) ** 2;
          r.pos.lerpVectors(r.start, r.target, ease);
          r.pos.x += Math.sin(r.progress * Math.PI * 2) * r.wobble * (1 - r.progress);

          const attr = r.mesh.geometry.attributes.position;
          for (let j = attr.count - 1; j > 0; j -= 1) {
            attr.setXYZ(j, attr.getX(j - 1), attr.getY(j - 1), attr.getZ(j - 1));
          }
          attr.setXYZ(0, r.pos.x, r.pos.y, r.pos.z);
          attr.needsUpdate = true;

          if (r.progress >= 1) {
            scene.remove(r.mesh);
            r.mesh.geometry.dispose();
            r.mesh.material.dispose();
            spawnBurst(r.target, r.palette);
            rockets.splice(i, 1);
          }
        }

        for (let i = bursts.length - 1; i >= 0; i -= 1) {
          const b = bursts[i];
          b.age += dt;
          const attr = b.points.geometry.attributes.position;
          const damping = Math.exp(-b.drag * dt);
          for (let j = 0; j < b.velocities.length; j += 1) {
            const v = b.velocities[j];
            v.multiplyScalar(damping);
            v.y -= b.gravity * dt;
            attr.setXYZ(j, attr.getX(j) + v.x * dt, attr.getY(j) + v.y * dt, attr.getZ(j) + v.z * dt);
          }
          attr.needsUpdate = true;
          b.points.material.opacity = Math.max(0, 1 - (b.age / b.maxAge) ** 1.3);

          if (b.age >= b.maxAge) {
            scene.remove(b.points);
            b.points.geometry.dispose();
            b.points.material.dispose();
            bursts.splice(i, 1);
          }
        }

        for (const slot of flashLights) {
          if (slot.age < 0.8) {
            slot.age += dt;
            slot.light.intensity = slot.peak * Math.max(0, 1 - slot.age / 0.8) ** 2;
          } else {
            slot.light.intensity = 0;
          }
        }
      }

      renderer.render(scene, camera);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      glowTex.dispose();
      signTextures.forEach((tex) => tex.dispose());
      facadeMats.forEach((m) => {
        m.map?.dispose();
        m.emissiveMap?.dispose();
        m.roughnessMap?.dispose();
        m.dispose();
      });
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          if (Array.isArray(obj.material)) {
            obj.material.forEach((mat) => mat.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      renderer.domElement.remove();
      sound.dispose();
    };
  }, [reducedMotion]);

  const handleOpen = useCallback(() => {
    soundRef.current?.unlock();
    setOpened(true);
    sceneApiRef.current?.startIntroFlyIn();
  }, []);

  const handleReplay = useCallback(() => {
    soundRef.current?.unlock();
    setOpened(true);
    setRevealed(false);
    sceneApiRef.current?.startIntroFlyIn();
    window.setTimeout(() => setRevealed(true), reducedMotion ? 20 : 850);
  }, [reducedMotion]);

  return (
    <main className="cw-page">
      {webglReady && <div ref={hostRef} className="cw-canvas-host" aria-hidden="true" />}

      <div className="cw-ui">
        {!opened ? (
          <section className="cw-intro" aria-labelledby="cw-intro-heading">
            <p className="cw-eyebrow">New Year {WISH_YEAR}</p>
            <h1 id="cw-intro-heading" className="cw-intro-title">
              Hey {displayName}
            </h1>
            {/* <p className="cw-intro-subtitle">
              Something bright is waiting for you in the night sky.
            </p> */}
            <button type="button" className="cw-primary-btn" onClick={handleOpen}>
              Open your wish
            </button>
          </section>
        ) : (
          <section className={`cw-wish-stage${revealed ? ' is-revealed' : ''}`} aria-labelledby="cw-wish-heading">
            <div className="cw-wish-header">
              <p className="cw-eyebrow">New Year {WISH_YEAR}</p>
              <h1 id="cw-wish-heading" className="cw-wish-title">
                Happy New Year, {displayName}
              </h1>
            </div>

            <div className="cw-note">
              <div className="cw-lines">
                {wishLines.map((line, idx) => (
                  <p key={line} style={{ transitionDelay: `${0.25 + idx * 0.4}s` }}>
                    {line}
                  </p>
                ))}
              </div>

              <p className="cw-from" style={{ transitionDelay: `${0.3 + wishLines.length * 0.4}s` }}>
                From Allen
              </p>

              <div className="cw-note-actions" style={{ transitionDelay: `${0.42 + wishLines.length * 0.4}s` }}>
                <button type="button" className="cw-replay-btn" onClick={handleReplay}>
                  Replay
                </button>
              </div>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
