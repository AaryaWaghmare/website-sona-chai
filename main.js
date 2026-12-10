/* ==========================================================
   SONA CHAI — 3D scene + scroll animations
   Three.js (procedural models) · GSAP · ScrollTrigger · Lenis
   ========================================================== */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const { gsap, ScrollTrigger, Lenis } = window;
gsap.registerPlugin(ScrollTrigger);

/* ---------- Settings ---------- */
const GROUND = -1.8;
const OFFSCREEN = -9;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isSmall = () => innerWidth <= 768;

const state = { steam: 0, leafSpeed: 1 };
const cam = { x: 0, y: 0.2, z: 11 };
const pointer = { x: 0, y: 0, sx: 0, sy: 0 };

/* ==========================================================
   1. RENDERER / SCENE / CAMERA
   ========================================================== */
const canvas = document.querySelector('#scene');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (err) {
  console.warn('WebGL unavailable', err);
  document.documentElement.classList.add('no-webgl');
}

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, isSmall() ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
}

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, innerWidth / innerHeight, 0.1, 100);
camera.position.set(cam.x, cam.y, cam.z);

const world = new THREE.Group();
scene.add(world);

function view(z) {
  const h = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * z;
  return { h, w: h * camera.aspect };
}

/* ==========================================================
   2. LIGHTING
   ========================================================== */
function setupLights() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  scene.add(new THREE.HemisphereLight(0xfff1d0, 0x0b1a13, 0.35));

  const key = new THREE.DirectionalLight(0xfff0d6, 2.6);
  key.position.set(4, 9, 6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0005;
  key.shadow.radius = 5;
  Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 30 });
  scene.add(key);

  const gold = new THREE.PointLight(0xd4af37, 70, 0, 2);
  gold.position.set(-5, 2, 4);
  scene.add(gold);

  const rim = new THREE.PointLight(0x4fa36b, 55, 0, 2);
  rim.position.set(3, 3, -5);
  scene.add(rim);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial({ opacity: 0.42 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = GROUND;
  floor.receiveShadow = true;
  scene.add(floor);
}

/* ==========================================================
   3. MODELS
   ========================================================== */
const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 1, roughness: 0.28 });

function makeLabelTexture({ title, sub, bg, ink, accent }) {
  const W = 2048, H = 440;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');

  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  [512, 1536].forEach((cx) => {
    g.strokeStyle = accent; g.lineWidth = 3;
    g.strokeRect(cx - 440, 16, 880, H - 32);
    g.lineWidth = 1;
    g.strokeRect(cx - 430, 26, 860, H - 52);

    g.textAlign = 'center';
    g.fillStyle = accent;
    g.font = '500 24px Jost, sans-serif';
    if ('letterSpacing' in g) g.letterSpacing = '10px';
    g.fillText('SONA CHAI', cx, 78);

    g.fillRect(cx - 60, 98, 52, 1.5);
    g.fillRect(cx + 8, 98, 52, 1.5);
    g.save(); g.translate(cx, 98.5); g.rotate(Math.PI / 4); g.fillRect(-4, -4, 8, 8); g.restore();

    if ('letterSpacing' in g) g.letterSpacing = '0px';
    g.fillStyle = ink;
    g.font = '600 62px "Cormorant Garamond", Georgia, serif';
    const words = title.split(' ');
    words.forEach((w, i) => g.fillText(w, cx, 188 + i * 62));

    g.fillStyle = accent;
    g.font = '500 22px Jost, sans-serif';
    if ('letterSpacing' in g) g.letterSpacing = '6px';
    g.fillText(sub.toUpperCase(), cx, 358);
    if ('letterSpacing' in g) g.letterSpacing = '0px';
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return tex;
}

function buildTin({ body, label }) {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);

  const can = new THREE.Mesh(
    new THREE.CylinderGeometry(0.8, 0.8, 2, 64),
    new THREE.MeshStandardMaterial({ color: body, metalness: 0.7, roughness: 0.32 })
  );
  can.position.y = 1;

  const lab = new THREE.Mesh(
    new THREE.CylinderGeometry(0.806, 0.806, 1.1, 96, 1, true),
    new THREE.MeshStandardMaterial({ map: makeLabelTexture(label), metalness: 0.1, roughness: 0.55 })
  );
  lab.position.y = 1;

  const ringGeo = new THREE.TorusGeometry(0.8, 0.032, 16, 64);
  const ringA = new THREE.Mesh(ringGeo, goldMat);
  ringA.rotation.x = Math.PI / 2;
  ringA.position.y = 0.1;

  const ringB = ringA.clone();
  ringB.position.y = 1.9;

  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.3, 64), goldMat);
  lid.position.y = 2.15;

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.7, 0.06, 64), goldMat);
  cap.position.y = 2.33;

  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.12, 32), goldMat);
  knob.position.y = 2.42;

  inner.add(can, lab, ringA, ringB, lid, cap, knob);
  inner.traverse((o) => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
  });

  return { root, inner };
}

/** Porcelain cup + saucer with tea, gold rim and animated steam. */
const steamSprites = [];

function buildCup() {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);

  const rOut = (t) => 0.5 + 0.48 * Math.pow(t, 0.75);
  const pts = [new THREE.Vector2(0, 0), new THREE.Vector2(0.35, 0), new THREE.Vector2(0.5, 0.05)];

  for (let i = 1; i <= 20; i++) {
    const t = i / 20;
    pts.push(new THREE.Vector2(rOut(t), 0.05 + t));
  }

  pts.push(new THREE.Vector2(0.97, 1.07), new THREE.Vector2(0.92, 1.07));

  for (let i = 20; i >= 0; i--) {
    const t = i / 20;
    pts.push(new THREE.Vector2(rOut(t) - 0.06, 0.15 + t * 0.9));
  }

  pts.push(new THREE.Vector2(0, 0.15));

  const porcelain = new THREE.MeshPhysicalMaterial({
    color: 0xf4ecd8,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    side: THREE.DoubleSide,
  });

  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts, 72), porcelain);
  cup.position.y = 0.08;

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.06, 20, 40, Math.PI * 1.25), porcelain);
  handle.position.set(0.95, 0.66, 0);
  handle.rotation.z = -Math.PI * 0.625;

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.945, 0.013, 12, 80), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.15;

  const tea = new THREE.Mesh(
    new THREE.CircleGeometry(0.84, 64),
    new THREE.MeshPhysicalMaterial({ color: 0x8a4a1c, roughness: 0.06, clearcoat: 1, metalness: 0 })
  );
  tea.rotation.x = -Math.PI / 2;
  tea.position.y = 0.96;

  const saucerPts = [
    [0, 0], [0.9, 0], [1.35, 0.08], [1.62, 0.2], [1.66, 0.25],
    [1.6, 0.25], [1.52, 0.18], [1.3, 0.11], [0.7, 0.09], [0, 0.09],
  ].map(([x, y]) => new THREE.Vector2(x, y));

  const saucer = new THREE.Mesh(new THREE.LatheGeometry(saucerPts, 72), porcelain);
  const saucerRim = new THREE.Mesh(new THREE.TorusGeometry(1.63, 0.012, 10, 80), goldMat);

  saucerRim.rotation.x = Math.PI / 2;
  saucerRim.position.y = 0.25;

  inner.add(cup, handle, rim, tea, saucer, saucerRim);

  // --- brand name printed on the front of the cup ---
  const dc = document.createElement('canvas');
  dc.width = 1536;
  dc.height = 240;
  const dg = dc.getContext('2d');
  dg.textAlign = 'center';
  dg.textBaseline = 'middle';
  dg.fillStyle = '#b8932a';
  dg.font = '600 112px "Cormorant Garamond", Georgia, serif';
  if ('letterSpacing' in dg) dg.letterSpacing = '20px';
  dg.fillText('SONA CHAI', 768, 122);
  dg.fillRect(100, 119, 200, 2);
  dg.fillRect(1236, 119, 200, 2);

  const decalTex = new THREE.CanvasTexture(dc);
  decalTex.colorSpace = THREE.SRGBColorSpace;
  decalTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const arc = Math.PI * 0.9;
  const decal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.88, 0.73, 0.35, 64, 1, true, -arc / 2, arc),
    new THREE.MeshStandardMaterial({
      map: decalTex,
      transparent: true,
      metalness: 0.5,
      roughness: 0.35,
      depthWrite: false
    })
  );
  decal.position.y = 0.655;
  inner.add(decal);

  // --- steam: soft sprites that rise and fade ---
  const sc = document.createElement('canvas');
  sc.width = sc.height = 128;
  const sg = sc.getContext('2d');
  const grad = sg.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.25)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  sg.fillStyle = grad;
  sg.fillRect(0, 0, 128, 128);
  const steamTex = new THREE.CanvasTexture(sc);

  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map: steamTex,
      transparent: true,
      opacity: 0,
      depthWrite: false
    }));

    s.userData = {
      off: Math.random(),
      speed: 0.1 + Math.random() * 0.08,
      x0: (Math.random() - 0.5) * 0.5,
      z0: (Math.random() - 0.5) * 0.5,
      drift: (Math.random() - 0.5) * 0.5,
    };

    inner.add(s);
    steamSprites.push(s);
  }

  inner.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  return { root, inner };
}

/** Floating tea leaves */
const leaves = new THREE.Group();
const leafItems = [];

function buildLeaves() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(0.32, 0.15, 0.34, 0.62, 0, 1);
  shape.bezierCurveTo(-0.34, 0.62, -0.32, 0.15, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.03,
    bevelEnabled: false
  });
  geo.translate(0, -0.5, 0);

  const mats = [0x2f5d3a, 0x4f8a45, 0x1f4a33, 0xc9a227].map(
    (c) => new THREE.MeshStandardMaterial({
      color: c,
      roughness: 0.55,
      metalness: 0.05,
      side: THREE.DoubleSide
    })
  );

  const count = isSmall() ? 22 : 40;

  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mats[i % mats.length]);
    const s = 0.28 + Math.random() * 0.4;
    m.scale.setScalar(s);

    m.position.set(
      (Math.random() - 0.5) * 16,
      -4 + Math.random() * 8.5,
      -6 + Math.random() * 8
    );

    m.rotation.set(
      Math.random() * 6,
      Math.random() * 6,
      Math.random() * 6
    );

    m.castShadow = true;

    m.userData = {
      baseY: m.position.y,
      amp: 0.2 + Math.random() * 0.5,
      speed: 0.3 + Math.random() * 0.6,
      phase: Math.random() * 10,
      rot: new THREE.Vector3(
        Math.random() - 0.5,
        Math.random() - 0.5,
        Math.random() - 0.5
      ).multiplyScalar(0.9),
    };

    leaves.add(m);
    leafItems.push(m);
  }

  world.add(leaves);
}

/* ==========================================================
   4. BUILD THE SCENE
   ========================================================== */
let tins = [];
let cup;

function buildScene() {
  setupLights();

  tins = [
    buildTin({
      body: 0x1f4a33,
      label: {
        title: 'Royal Masala',
        sub: 'Spiced Assam · 100 g',
        bg: '#efe5c8',
        ink: '#14301f',
        accent: '#9a7a1c'
      }
    }),
    buildTin({
      body: 0x121212,
      label: {
        title: 'Kadak Assam',
        sub: 'Strong CTC · 100 g',
        bg: '#0c0f0d',
        ink: '#f3ead3',
        accent: '#d4af37'
      }
    }),
    buildTin({
      body: 0x7a4422,
      label: {
        title: 'Kashmiri Kahwa',
        sub: 'Saffron & Almond · 50 g',
        bg: '#efe5c8',
        ink: '#4a2a14',
        accent: '#9a7a1c'
      }
    }),
  ];

  cup = buildCup();

  tins.forEach((t) => {
    t.spin = 0.35;
    world.add(t.root);
  });

  world.add(cup.root);
  buildLeaves();

  // Starting positions are set per-breakpoint inside setupScroll()
  tins.forEach((t) => t.root.position.set(0, OFFSCREEN, 0));
  cup.root.position.set(0, OFFSCREEN, 0);
}

/* ==========================================================
   5. RENDER LOOP
   ========================================================== */
function tick(time, deltaMs) {
  if (!renderer) return;

  const dt = Math.min(deltaMs / 1000, 0.05);

  // Pointer parallax (smoothed)
  pointer.sx += (pointer.x - pointer.sx) * 0.05;
  pointer.sy += (pointer.y - pointer.sy) * 0.05;

  world.rotation.y = pointer.sx * 0.12;
  world.rotation.x = -pointer.sy * 0.04;

  // Camera rig
  camera.position.set(
    cam.x + pointer.sx * 0.25,
    cam.y + pointer.sy * -0.15,
    cam.z
  );

  camera.lookAt(cam.x, cam.y, 0);

  // Tins: slow spin + float
  tins.forEach((t, i) => {
    t.inner.rotation.y += t.spin * dt;
    t.inner.position.y = Math.sin(time * 1.1 + i * 1.7) * 0.06;
  });

  // Cup: gentle sway + steam
  if (cup) {
    cup.inner.rotation.y = Math.sin(time * 0.4) * 0.35 - 0.3;
    cup.inner.position.y = Math.sin(time * 1.0) * 0.04;
  }

  steamSprites.forEach((s) => {
    const d = s.userData;
    const p = (time * d.speed + d.off) % 1;

    s.position.set(
      d.x0 + Math.sin(time * 1.2 + d.off * 6) * 0.12 + p * d.drift,
      1.15 + p * 1.9,
      d.z0
    );

    s.scale.setScalar(0.5 + p * 1.1);
    s.material.opacity = Math.sin(p * Math.PI) * 0.22 * state.steam;
  });

  // Floating leaves
  leafItems.forEach((l) => {
    const d = l.userData;

    l.position.y = d.baseY + Math.sin(time * d.speed + d.phase) * d.amp;

    l.rotation.x += d.rot.x * dt * state.leafSpeed;
    l.rotation.y += d.rot.y * dt * state.leafSpeed;
    l.rotation.z += d.rot.z * dt * state.leafSpeed;
  });

  renderer.render(scene, camera);
}

function onResize() {
  if (!renderer) return;

  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, isSmall() ? 1.5 : 2));
}

/* ==========================================================
   6. SCROLL-DRIVEN 3D CHOREOGRAPHY
   ========================================================== */
const sc = (s) => ({
  x: s,
  y: s,
  z: s
});

function setupScroll() {
  const mm = gsap.matchMedia();

  mm.add({
    desktop: '(min-width: 769px)',
    mobile: '(max-width: 768px)'
  }, (ctx) => {
    const mobile = ctx.conditions.mobile;

    // Layout per breakpoint
    const L = mobile
      ? {
          hero: { z: 12, camY: 1.0, x: () => 0, s: 1.0 },
          col: {
            z: 12,
            camY: -1.6,
            x: () => view(12).w * 0.3,
            s: 0.58
          },
          story: { z: 12, camY: -1.6, x: () => 0, s: 0.8 },
          exp: { z: 12, camY: -1.6, x: () => 0, s: 0.8 },
        }
      : {
          hero: {
            z: 11,
            camY: 0.2,
            x: () => view(11).w * 0.23,
            s: 1.45
          },
          col: {
            z: 11,
            camY: -1.2,
            x: () => view(11).w * 0.3,
            s: 1.05
          },
          story: {
            z: 11,
            camY: 0.0,
            x: () => -view(11).w * 0.22,
            s: 1.5
          },
          exp: {
            z: 11,
            camY: -0.9,
            x: () => 0,
            s: 1.35
          },
        };

    const [A, B, C] = tins;

    // Initial state (hero)
    gsap.set(cam, {
      x: 0,
      y: L.hero.camY,
      z: L.hero.z
    });

    gsap.set(A.root.position, {
      x: L.hero.x(),
      y: GROUND,
      z: 0
    });

    gsap.set(A.root.scale, sc(L.hero.s));
    gsap.set(A.root.rotation, { z: mobile ? 0 : -0.1 });

    gsap.set(B.root.position, {
      x: L.col.x() * 0,
      y: OFFSCREEN
    });

    gsap.set(C.root.position, {
      x: L.col.x(),
      y: OFFSCREEN
    });

    gsap.set([B.root.scale, C.root.scale], sc(L.col.s));
    gsap.set(cup.root.position, {
      x: L.story.x(),
      y: OFFSCREEN,
      z: 0
    });
        gsap.set(cup.root.scale, sc(L.story.s));
    gsap.set(state, { steam: 0, leafSpeed: 1 });

    const tl = (trigger, start, end) =>
      gsap.timeline({
        defaults: { ease: 'power2.inOut' },
        scrollTrigger: {
          trigger,
          start,
          end,
          scrub: reduceMotion ? true : 1.2,
          invalidateOnRefresh: true
        },
      });

    // HERO → COLLECTION: three tins line up
    tl('#collection', 'top 95%', 'top 25%')
      .to(cam, { y: L.col.camY, z: L.col.z }, 0)
      .to(A.root.position, { x: () => -L.col.x() }, 0)
      .to(A.root.scale, sc(L.col.s), 0)
      .to(A.root.rotation, { z: 0 }, 0)
      .to(B.root.position, { x: 0, y: GROUND }, 0.05)
      .to(C.root.position, { x: () => L.col.x(), y: GROUND }, 0.1);

    // COLLECTION → STORY: tins leave, cup arrives
    tl('#story', 'top 95%', 'top 30%')
      .to(cam, { y: L.story.camY, z: L.story.z }, 0)
      .to(A.root.position, { x: -16 }, 0)
      .to(B.root.position, { y: OFFSCREEN }, 0)
      .to(C.root.position, { x: 16 }, 0)
      .to(cup.root.position, { x: () => L.story.x(), y: GROUND }, 0.1)
      .to(state, { steam: 0.8 }, 0.3);

    // STORY → EXPERIENCE: cup centres, steam and leaves swirl
    tl('#experience', 'top 95%', 'top 30%')
      .to(cam, { y: L.exp.camY, z: L.exp.z }, 0)
      .to(cup.root.position, { x: () => L.exp.x() }, 0)
      .to(cup.root.scale, sc(L.exp.s), 0)
      .to(state, { steam: 1, leafSpeed: 2.6 }, 0);

    // EXPERIENCE → FOOTER: cup exits
    tl('#footer', 'top 100%', 'top 45%')
      .to(cup.root.position, { y: OFFSCREEN }, 0)
      .to(state, { steam: 0, leafSpeed: 1 }, 0);
  });

  // Leaves slowly orbit while scrolling
  gsap.to(leaves.rotation, {
    y: Math.PI * 2,
    ease: 'none',
    scrollTrigger: {
      trigger: 'main',
      start: 'top top',
      end: 'bottom bottom',
      scrub: 2
    },
  });
}

/* ==========================================================
   7. PAGE UI
   Navigation, menu, reveals, cart and interactions
   ========================================================== */

let lenis;

function setupSmoothScroll() {
  if (reduceMotion || !Lenis) return;

  lenis = new Lenis({
    lerp: 0.09,
    wheelMultiplier: 0.95
  });

  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}

function scrollToTarget(target) {
  if (lenis) {
    lenis.scrollTo(target, {
      duration: 1.6,
      easing: (t) => 1 - Math.pow(1 - t, 4)
    });
  } else {
    document.querySelector(target)?.scrollIntoView({
      behavior: 'smooth'
    });
  }
}

function setupUI() {
  // Smooth anchor links
  document.querySelectorAll('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;

      e.preventDefault();
      closeMenu();
      scrollToTarget(id);
    });
  });

  // Navigation background
  const nav = document.querySelector('.nav');

  if (nav) {
    ScrollTrigger.create({
      start: 80,
      end: 'max',
      onUpdate: (s) => nav.classList.toggle('scrolled', s.scroll() > 80)
    });
  }

  // Active navigation link
  document.querySelectorAll('main > section, main > footer').forEach((sec) => {
    ScrollTrigger.create({
      trigger: sec,
      start: 'top 50%',
      end: 'bottom 50%',
      onToggle: (self) => {
        if (!self.isActive) return;

        document.querySelectorAll('.nav__links a').forEach((link) => {
          link.classList.toggle('active', link.dataset.link === sec.id);
        });
      },
    });
  });

  // Mobile menu
  const burger = document.querySelector('#burger');

  burger?.addEventListener('click', () => {
    document.body.classList.contains('menu-open')
      ? closeMenu()
      : openMenu();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });

  function openMenu() {
    document.body.classList.add('menu-open');
    burger?.setAttribute('aria-expanded', 'true');
    lenis?.stop();

    gsap.from('.menu a', {
      y: 40,
      opacity: 0,
      stagger: 0.07,
      duration: 0.7,
      delay: 0.25,
      ease: 'power3.out'
    });
  }

  function closeMenu() {
    if (!document.body.classList.contains('menu-open')) return;

    document.body.classList.remove('menu-open');
    burger?.setAttribute('aria-expanded', 'false');
    lenis?.start();
  }

  // Scroll reveals
  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    gsap.from(el, {
      y: 50,
      opacity: 0,
      duration: 1,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: el,
        start: 'top 88%',
        toggleActions: 'play none none reverse'
      },
    });
  });

  // Experience steps
  gsap.to('.steps__line span', {
    scaleX: 1,
    ease: 'none',
    scrollTrigger: {
      trigger: '.steps',
      start: 'top 85%',
      end: 'bottom 55%',
      scrub: true
    },
  });

  gsap.from('.step', {
    y: 60,
    opacity: 0,
    duration: 0.9,
    stagger: 0.15,
    ease: 'power3.out',
    scrollTrigger: {
      trigger: '.steps',
      start: 'top 85%',
      toggleActions: 'play none none reverse'
    },
  });

  // Count-up statistics
  document.querySelectorAll('[data-count]').forEach((el) => {
    const end = +el.dataset.count;
    const counter = { v: 0 };

    ScrollTrigger.create({
      trigger: el,
      start: 'top 90%',
      once: true,
      onEnter: () => {
        gsap.to(counter, {
          v: end,
          duration: 1.8,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent = Math.round(counter.v);
          }
        });
      },
    });
  });

  // Product cards ↔ 3D tins
  document.querySelectorAll('.card').forEach((card) => {
    const tin = tins[+card.dataset.tin];
    if (!tin) return;

    card.addEventListener('pointerenter', () => {
      gsap.to(tin.inner.scale, {
        x: 1.18,
        y: 1.18,
        z: 1.18,
        duration: 0.6,
        ease: 'power3.out'
      });

      gsap.to(tin, {
        spin: 1.6,
        duration: 0.6
      });
    });

    card.addEventListener('pointerleave', () => {
      gsap.to(tin.inner.scale, {
        x: 1,
        y: 1,
        z: 1,
        duration: 0.8,
        ease: 'power3.out'
      });

      gsap.to(tin, {
        spin: 0.35,
        duration: 1
      });
    });
  });

  // SONA CHAI CART — product information
  const CART_PRODUCTS = {
    'Royal Masala': {
      price: 449,
      size: '100 g'
    },
    'Kadak Assam': {
      price: 399,
      size: '100 g'
    },
    'Kashmiri Kahwa': {
      price: 599,
      size: '50 g'
    },
  };

  const CART_KEY = 'sonaChaiCart';

  let cart = {};

  try {
    cart = JSON.parse(localStorage.getItem(CART_KEY) || '{}') || {};
  } catch (error) {
    cart = {};
  }

  // Create cart drawer
  if (!document.querySelector('#sonaCartDrawer')) {
    const cartCss = document.createElement('style');

    cartCss.textContent = `
      #sonaCartOverlay {
        position: fixed;
        inset: 0;
        background: rgba(0,0,0,.62);
        backdrop-filter: blur(4px);
        z-index: 9998;
        display: none;
      }

      #sonaCartDrawer {
        position: fixed;
        top: 0;
        right: 0;
        width: min(430px,100%);
        height: 100vh;
        height: 100dvh;
        box-sizing: border-box;
        padding: 26px 22px;
        background: #0b1b12;
        color: #f4ecd8;
        z-index: 9999;
        display: flex;
        flex-direction: column;
        transform: translateX(105%);
        transition: transform .35s ease;
        box-shadow: -18px 0 55px #0005;
        font-family: inherit;
      }

      #sonaCartDrawer.is-open {
        transform: translateX(0);
      }

      .sona-cart-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 18px;
        border-bottom: 1px solid #ffffff30;
      }

      .sona-cart-head h2 {
        margin: 0;
        color: #d4af37;
        font-size: 1.7rem;
      }

      #sonaCartClose {
        width: 40px;
        height: 40px;
        border: 1px solid #ffffff50;
        border-radius: 50%;
        background: transparent;
        color: #fff;
        font-size: 26px;
        cursor: pointer;
      }

      #sonaCartItems {
        flex: 1;
        overflow: auto;
        padding: 8px 2px;
      }

      .sona-cart-empty {
        text-align: center;
        color: #d6d0c3;
        padding: 42px 8px;
        line-height: 1.7;
      }

      .sona-cart-item {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 12px;
        padding: 18px 0;
        border-bottom: 1px solid #ffffff25;
      }

      .sona-cart-item h3 {
        margin: 0 0 6px;
        font-size: 1.05rem;
      }

      .sona-cart-item p {
        margin: 0 0 9px;
        color: #c9c2b1;
        font-size: .83rem;
      }

      .sona-cart-controls {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .sona-cart-controls button {
        width: 29px;
        height: 29px;
        border: 1px solid #d4af37;
        border-radius: 50%;
        background: transparent;
        color: #fff;
        font-size: 18px;
        cursor: pointer;
      }

      .sona-cart-remove {
        padding: 0;
        border: 0;
        background: transparent;
        color: #e6c65d;
        text-decoration: underline;
        cursor: pointer;
      }

      .sona-cart-line-total {
        grid-column: 1/-1;
        text-align: right;
        color: #e6c65d;
      }

      .sona-cart-footer {
        border-top: 1px solid #ffffff35;
        padding-top: 18px;
      }

      .sona-cart-subtotal {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
        font-size: 1.15rem;
      }

      .sona-cart-subtotal strong {
        color: #e6c65d;
        font-size: 1.35rem;
      }

      #sonaCartCheckout {
        width: 100%;
        padding: 15px;
        border: 0;
        background: #d4af37;
        color: #142016;
        font-weight: 700;
        letter-spacing: .05em;
        cursor: pointer;
      }

      body.sona-cart-open {
        overflow: hidden;
      }

      @media(max-width:480px) {
        #sonaCartDrawer {
          padding: 22px 18px;
        }
      }
    `;

    document.head.appendChild(cartCss);

    document.body.insertAdjacentHTML('beforeend', `
      <div id="sonaCartOverlay"></div>

      <aside id="sonaCartDrawer"
        aria-label="Shopping cart"
        aria-hidden="true">

        <div class="sona-cart-head">
          <h2>Your Cart <span id="sonaCartCount">(0)</span></h2>
          <button id="sonaCartClose"
            type="button"
            aria-label="Close cart">×</button>
        </div>

        <div id="sonaCartItems"></div>

        <div class="sona-cart-footer">
          <div class="sona-cart-subtotal">
            <span>Subtotal</span>
            <strong id="sonaCartTotal">₹0</strong>
          </div>

          <button id="sonaCartCheckout" type="button">
            PROCEED TO CHECKOUT
          </button>
        </div>
      </aside>
    `);
  }
    const cartDrawer = document.querySelector('#sonaCartDrawer');
  const cartOverlay = document.querySelector('#sonaCartOverlay');
  const cartItems = document.querySelector('#sonaCartItems');

  const money = (value) =>
    '₹' + Number(value).toLocaleString('en-IN');

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (err) {
      console.warn('Could not save Sona Chai cart:', err);
    }
  }

  function renderCart() {
    const entries = Object.entries(cart).filter(
      ([name, qty]) =>
        CART_PRODUCTS[name] &&
        Number.isInteger(qty) &&
        qty > 0
    );

    cart = Object.fromEntries(entries);

    const qtyTotal = entries.reduce(
      (sum, [, qty]) => sum + qty, 0
    );

    const subtotal = entries.reduce(
      (sum, [name, qty]) =>
        sum + CART_PRODUCTS[name].price * qty, 0
    );

    const badge = document.querySelector('#cartCount');

    if (badge) badge.textContent = qtyTotal;

    document.querySelector('#sonaCartCount').textContent =
      `(${qtyTotal})`;

    document.querySelector('#sonaCartTotal').textContent =
      money(subtotal);

    if (!entries.length) {
      cartItems.innerHTML =
        '<p class="sona-cart-empty">Your cart is empty.<br>Discover something lovely from Sona Chai.</p>';
    } else {
      cartItems.innerHTML = entries.map(([name, qty]) => {
        const product = CART_PRODUCTS[name];

        return `
          <article class="sona-cart-item">
            <div>
              <h3>${name}</h3>
              <p>${product.size} · ${money(product.price)} each</p>
              <button class="sona-cart-remove"
                type="button"
                data-cart-remove="${name}">
                Remove
              </button>
            </div>

            <div class="sona-cart-controls">
              <button type="button"
                data-cart-minus="${name}"
                aria-label="Decrease ${name}">−</button>

              <span>${qty}</span>

              <button type="button"
                data-cart-plus="${name}"
                aria-label="Increase ${name}">+</button>
            </div>

            <strong class="sona-cart-line-total">
              ${money(product.price * qty)}
            </strong>
          </article>
        `;
      }).join('');
    }

    saveCart();
  }

  function openCart() {
    renderCart();

    cartDrawer.classList.add('is-open');
    cartDrawer.setAttribute('aria-hidden', 'false');

    cartOverlay.style.display = 'block';

    document.body.classList.add('sona-cart-open');
    lenis?.stop();
  }

  function closeCart() {
    cartDrawer.classList.remove('is-open');
    cartDrawer.setAttribute('aria-hidden', 'true');

    cartOverlay.style.display = 'none';

    document.body.classList.remove('sona-cart-open');
    lenis?.start();
  }

  // Add products to cart
  document.querySelectorAll('[data-add]').forEach((button) => {
    button.addEventListener('click', () => {
      const name = button.dataset.add.trim();

      if (!CART_PRODUCTS[name]) {
        console.warn(`Cart product not configured: ${name}`);
        toast(`${name} is not configured in the cart yet.`);
        return;
      }

      cart[name] = (cart[name] || 0) + 1;

      renderCart();

      gsap.fromTo(
        '.cart',
        { scale: 1.18 },
        {
          scale: 1,
          duration: 0.45,
          ease: 'back.out(3)'
        }
      );

      toast(`${name} added to cart`);
    });
  });

  // Open and close cart
  document.querySelector('#cartBtn')?.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      openCart();
    }
  );

  document.querySelector('#sonaCartClose')
    .addEventListener('click', closeCart);

  cartOverlay.addEventListener('click', closeCart);

  // Quantity and remove controls
  cartItems.addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;

    if (button.dataset.cartPlus) {
      const name = button.dataset.cartPlus;
      cart[name] = (cart[name] || 0) + 1;

    } else if (button.dataset.cartMinus) {
      const name = button.dataset.cartMinus;
      cart[name] -= 1;

      if (cart[name] <= 0) delete cart[name];

    } else if (button.dataset.cartRemove) {
      delete cart[button.dataset.cartRemove];
    }

    renderCart();
  });

  // Checkout placeholder
  document.querySelector('#sonaCartCheckout')
    .addEventListener('click', () => {
      if (!Object.keys(cart).length) {
        toast('Your cart is empty!');
      } else {
        toast(
          'Your cart is ready. Connect a checkout/payment service to accept orders.'
        );
      }
    });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeCart();
  });

  renderCart();

  // Replace scroll arrow with a green leaf
  const leafMarkup = `
    <span class="sona-scroll-leaf" aria-hidden="true">
      <svg viewBox="0 0 32 32" width="25" height="25">
        <path fill="#4f9b55"
          d="M27.8 3.5C17.1 3.2 8.5 5.5 5.2 12.1c-2.1 4.2-.5 8.8 3.4 10.5 3.5 1.5 7.4-.1 9.8-3.7C21.5 14.3 25 8.7 27.8 3.5ZM5.2 28.5c3.2-8 8.4-13.2 16.1-17.8-5.3 5.1-9.4 10.4-13 18.1Z"/>
      </svg>
    </span>
  `;

  document.querySelectorAll(
    '.scroll-arrow, .scroll__arrow, .scroll-indicator, .scroll-cue, .scroll-down, .hero__scroll, [data-scroll-indicator]'
  ).forEach((el) => {
    el.innerHTML = leafMarkup;
    el.setAttribute('aria-label', 'Scroll down');
  });

  // Newsletter
  document.querySelector('#newsletter')?.addEventListener(
    'submit',
    (e) => {
      e.preventDefault();
      e.target.reset();
      toast('Welcome to the Sona circle ✦');
    }
  );

  // Footer year
  const yearEl = document.querySelector('#year');

  if (yearEl) {
    yearEl.textContent = new Date().getFullYear();
  }

  // Mouse movement parallax
  addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / innerWidth - 0.5) * 2;
    pointer.y = (e.clientY / innerHeight - 0.5) * 2;
  });
}

// Toast notification
let toastTimer;

function toast(msg) {
  const el = document.querySelector('#toast');

  if (!el) {
    console.info(msg);
    return;
  }

  el.textContent = msg;
  el.classList.add('show');

  clearTimeout(toastTimer);

  toastTimer = setTimeout(
    () => el.classList.remove('show'),
    2200
  );
}

/* ==========================================================
   8. INTRO
   ========================================================== */

function playIntro() {
  const tlIntro = gsap.timeline({
    defaults: { ease: 'power3.out' }
  });

  tlIntro
    .to('.loader', {
      yPercent: -100,
      duration: 1,
      ease: 'power4.inOut',
      delay: 0.2
    })
    .from('.nav', {
      y: -40,
      opacity: 0,
      duration: 0.9
    }, '-=0.5')
    .from('.hero .line > span', {
      yPercent: 110,
      duration: 1.1,
      stagger: 0.12
    }, '-=0.6')
    .from('.hero [data-intro]', {
      y: 30,
      opacity: 0,
      duration: 0.9,
      stagger: 0.1
    }, '-=0.8');

  if (tins[0]) {
    tlIntro
      .from(tins[0].inner.scale, {
        x: 0,
        y: 0,
        z: 0,
        duration: 1.4,
        ease: 'back.out(1.5)'
      }, 0.8)
      .from(tins[0].inner.rotation, {
        y: -Math.PI * 2,
        duration: 1.8
      }, 0.8);
  }

  tlIntro.add(() => {
    document.querySelector('.loader')?.remove();
  });
}

/* ==========================================================
   INIT
   ========================================================== */

async function init() {
  await Promise.race([
    document.fonts.ready,
    new Promise((r) => setTimeout(r, 1500))
  ]);

  setupSmoothScroll();

  if (renderer) {
    buildScene();
    gsap.ticker.add(tick);
    addEventListener('resize', onResize);
  } else {
    tins = [];
  }

  setupUI();

  if (renderer) setupScroll();

  ScrollTrigger.refresh();
  playIntro();
}

init();