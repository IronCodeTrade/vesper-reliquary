import * as THREE from 'three';

export const ISLANDS = [
  { id: 'heart', x: 0, z: 0, r: 11, top: 0 },
  { id: 'north', x: 0, z: -30, r: 8.2, top: 0.4 },
  { id: 'south', x: 0, z: 30, r: 8.2, top: -0.2 },
  { id: 'east', x: 30, z: 0, r: 8.2, top: 0.25 },
  { id: 'west', x: -30, z: 0, r: 8.2, top: 0.15 },
];

export const BRIDGES = [
  { ax: 0, az: -11, bx: 0, bz: -22, w: 3.4 },
  { ax: 0, az: 11, bx: 0, bz: 22, w: 3.4 },
  { ax: 11, az: 0, bx: 22, bz: 0, w: 3.4 },
  { ax: -11, az: 0, bx: -22, bz: 0, w: 3.4 },
];

function hash(n) {
  const x = Math.sin(n * 127.1) * 43758.5453;
  return x - Math.floor(x);
}

export function groundHeight(x, z) {
  let best = null;
  for (const island of ISLANDS) {
    const d = Math.hypot(x - island.x, z - island.z);
    if (d <= island.r + 0.15) {
      const edge = THREE.MathUtils.smoothstep(d / island.r, 0.72, 1);
      const h = island.top - edge * 0.35;
      if (best === null || h > best) best = h;
    }
  }
  for (const b of BRIDGES) {
    const abx = b.bx - b.ax;
    const abz = b.bz - b.az;
    const len2 = abx * abx + abz * abz;
    let t = ((x - b.ax) * abx + (z - b.az) * abz) / len2;
    t = THREE.MathUtils.clamp(t, 0, 1);
    const px = b.ax + abx * t;
    const pz = b.az + abz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d <= b.w * 0.5) {
      const h = 0.05;
      if (best === null || h > best) best = h;
    }
  }
  return best;
}

export function isWalkable(x, z, radius = 0.38) {
  const samples = [
    [0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius],
  ];
  return samples.every(([ox, oz]) => groundHeight(x + ox, z + oz) !== null);
}

function rockMaterial(color) {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.02, flatShading: true });
}

function makeIslandMesh(island, index) {
  const group = new THREE.Group();
  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(island.r, island.r * 0.92, 1.1, 28, 1),
    new THREE.MeshStandardMaterial({ color: index === 0 ? 0x5c6b52 : 0x53644e, roughness: 0.95, flatShading: true }),
  );
  top.position.y = island.top - 0.55;
  top.receiveShadow = true;
  top.castShadow = true;
  group.add(top);

  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(island.r * 0.98, 0.18, 6, 36),
    new THREE.MeshStandardMaterial({ color: 0x6d5a3e, roughness: 0.8 }),
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = island.top + 0.02;
  group.add(rim);

  const under = new THREE.Mesh(
    new THREE.ConeGeometry(island.r * 0.78, island.r * 1.35, 9, 3),
    rockMaterial(0x2a2433),
  );
  under.rotation.x = Math.PI;
  under.position.y = island.top - 1.1 - island.r * 0.62;
  under.castShadow = true;
  group.add(under);

  // Hanging roots.
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + index;
    const root = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.015, 2.2 + hash(i + index) * 1.6, 5),
      new THREE.MeshStandardMaterial({ color: 0x3a2c24, roughness: 1 }),
    );
    root.position.set(Math.cos(a) * island.r * 0.45, island.top - 2.4, Math.sin(a) * island.r * 0.45);
    root.rotation.z = (hash(i * 3.1) - 0.5) * 0.4;
    group.add(root);
  }

  group.position.set(island.x, 0, island.z);
  return group;
}

function makeBridge(b) {
  const dx = b.bx - b.ax;
  const dz = b.bz - b.az;
  const len = Math.hypot(dx, dz);
  const group = new THREE.Group();
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(b.w, 0.28, len + 0.6),
    new THREE.MeshStandardMaterial({ color: 0x6a5340, roughness: 0.85 }),
  );
  deck.position.y = -0.08;
  deck.receiveShadow = true;
  deck.castShadow = true;
  group.add(deck);

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.55, len),
      new THREE.MeshStandardMaterial({ color: 0x8a7054, roughness: 0.8 }),
    );
    rail.position.set(side * (b.w * 0.5 - 0.08), 0.28, 0);
    group.add(rail);
  }
  group.position.set((b.ax + b.bx) / 2, 0, (b.az + b.bz) / 2);
  group.rotation.y = Math.atan2(dx, dz);
  return group;
}

export function makeTree(scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12 * scale, 0.2 * scale, 1.3 * scale, 6),
    new THREE.MeshStandardMaterial({ color: 0x4a3428, roughness: 1, flatShading: true }),
  );
  trunk.position.y = 0.65 * scale;
  trunk.castShadow = true;
  g.add(trunk);
  const colors = [0x1f4a3a, 0x27614a, 0x1a3d48];
  for (let i = 0; i < 3; i++) {
    const crown = new THREE.Mesh(
      new THREE.ConeGeometry((1.15 - i * 0.25) * scale, 1.3 * scale, 7),
      new THREE.MeshStandardMaterial({ color: colors[i], roughness: 0.85, flatShading: true }),
    );
    crown.position.y = (1.3 + i * 0.7) * scale;
    crown.castShadow = true;
    g.add(crown);
  }
  return g;
}

export function makeCrystal(color = 0x7fd7ff) {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color, emissive: color, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.1, flatShading: true,
  });
  for (let i = 0; i < 3; i++) {
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 + i * 0.08, 0), mat);
    c.scale.y = 1.8;
    c.position.set((i - 1) * 0.28, 0.45 + i * 0.05, (i % 2) * 0.15);
    c.rotation.z = (i - 1) * 0.25;
    c.castShadow = true;
    g.add(c);
  }
  return g;
}

export function makeWarden() {
  const g = new THREE.Group();
  const cloak = new THREE.Mesh(
    new THREE.ConeGeometry(0.52, 1.35, 8),
    new THREE.MeshStandardMaterial({ color: 0x6d7eb8, roughness: 0.65, flatShading: true, emissive: 0x1c2448, emissiveIntensity: 0.35 }),
  );
  cloak.position.y = 0.72;
  cloak.castShadow = true;
  g.add(cloak);

  const body = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xd8c2a0, roughness: 0.6 }),
  );
  body.position.y = 1.28;
  body.castShadow = true;
  g.add(body);

  const hood = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    new THREE.MeshStandardMaterial({ color: 0x4a5a8c, roughness: 0.65 }),
  );
  hood.position.y = 1.38;
  hood.castShadow = true;
  g.add(hood);

  const earL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 5), new THREE.MeshStandardMaterial({ color: 0xc9844a, flatShading: true }));
  const earR = earL.clone();
  earL.position.set(-0.16, 1.62, 0.02);
  earR.position.set(0.16, 1.62, 0.02);
  g.add(earL, earR);

  const lantern = new THREE.Group();
  const cage = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.15, 0.28, 6),
    new THREE.MeshStandardMaterial({ color: 0x3a2a1c, metalness: 0.4, roughness: 0.4 }),
  );
  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd27a, emissive: 0xffb347, emissiveIntensity: 2.2 }),
  );
  lantern.add(cage, flame);
  lantern.position.set(0.42, 0.85, 0.18);
  g.add(lantern);
  g.userData.lantern = lantern;
  g.userData.flame = flame;

  const light = new THREE.PointLight(0xffc46b, 6, 12, 1.6);
  light.position.set(0.42, 0.95, 0.18);
  light.castShadow = false;
  g.add(light);
  g.userData.light = light;
  return g;
}

export function makeWisp() {
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.42, 1),
    new THREE.MeshStandardMaterial({
      color: 0x1a1230, emissive: 0x6a3cff, emissiveIntensity: 0.8, roughness: 0.35, flatShading: true, transparent: true, opacity: 0.92,
    }),
  );
  core.castShadow = true;
  g.add(core);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0xff6ad5, emissive: 0xff4ec8, emissiveIntensity: 2 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), eyeMat);
  const eyeR = eyeL.clone();
  eyeL.position.set(-0.12, 0.06, 0.36);
  eyeR.position.set(0.12, 0.06, 0.36);
  g.add(eyeL, eyeR);
  const light = new THREE.PointLight(0x8a5cff, 2.2, 6, 2);
  g.add(light);
  g.userData.core = core;
  return g;
}

export function makeSeed() {
  const g = new THREE.Group();
  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.28, 0),
    new THREE.MeshStandardMaterial({ color: 0xffe6a3, emissive: 0xffc46b, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0.15 }),
  );
  gem.castShadow = true;
  g.add(gem);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.025, 6, 24),
    new THREE.MeshBasicMaterial({ color: 0xffe1a0, transparent: true, opacity: 0.7 }),
  );
  halo.rotation.x = Math.PI / 2;
  g.add(halo);
  g.userData.gem = gem;
  return g;
}

export function makeReliquary() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.5, 1.8, 0.45, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c5348, roughness: 0.85, flatShading: true }),
  );
  base.position.y = 0.22;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const bowl = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 0.7, 0.7, 8, 1, true),
    new THREE.MeshStandardMaterial({ color: 0x8d7a5c, roughness: 0.6, metalness: 0.2, side: THREE.DoubleSide }),
  );
  bowl.position.y = 0.75;
  bowl.castShadow = true;
  g.add(bowl);

  const flame = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 12),
    new THREE.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffb14a, emissiveIntensity: 1.4, transparent: true, opacity: 0.95 }),
  );
  flame.position.y = 1.25;
  g.add(flame);
  g.userData.flame = flame;

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.06, 8, 48),
    new THREE.MeshStandardMaterial({ color: 0xffd089, emissive: 0xffb347, emissiveIntensity: 0.6 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.08;
  g.add(ring);
  g.userData.ring = ring;

  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 2.2, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x6e6558, roughness: 0.8, flatShading: true }),
    );
    pillar.position.set(Math.cos(a) * 2.3, 1.1, Math.sin(a) * 2.3);
    pillar.castShadow = true;
    g.add(pillar);
  }

  const light = new THREE.PointLight(0xffc46b, 8, 18, 1.5);
  light.position.y = 1.6;
  g.add(light);
  g.userData.light = light;
  return g;
}

function skyDome() {
  const geo = new THREE.SphereGeometry(220, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      top: { value: new THREE.Color(0x070816) },
      mid: { value: new THREE.Color(0x1a1840) },
      horizon: { value: new THREE.Color(0x3a2a55) },
      glow: { value: new THREE.Color(0xc46a4a) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vPos;
      uniform vec3 top;
      uniform vec3 mid;
      uniform vec3 horizon;
      uniform vec3 glow;
      void main() {
        float h = normalize(vPos).y;
        vec3 col = mix(horizon, mid, smoothstep(-0.05, 0.28, h));
        col = mix(col, top, smoothstep(0.25, 0.85, h));
        float band = exp(-pow((h + 0.02) * 6.0, 2.0));
        col += glow * band * 0.35;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

function starField() {
  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 160 + hash(i) * 40;
    const theta = hash(i + 2) * Math.PI * 2;
    const phi = hash(i + 5) * Math.PI * 0.48;
    positions[i * 3] = Math.cos(theta) * Math.sin(phi + 0.15) * r;
    positions[i * 3 + 1] = Math.cos(phi) * r * 0.7 + 10;
    positions[i * 3 + 2] = Math.sin(theta) * Math.sin(phi + 0.15) * r;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xfff4dc, size: 0.7, sizeAttenuation: true, transparent: true, opacity: 0.85 });
  return new THREE.Points(geo, mat);
}

function aurora() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.PlaneGeometry(90, 18, 40, 1);
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        time: { value: 0 },
        tint: { value: new THREE.Color(i === 1 ? 0x7dffd2 : 0x8f7dff) },
      },
      vertexShader: `
        uniform float time;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec3 p = position;
          p.y += sin(p.x * 0.08 + time * 0.4 + ${i}.0) * 1.6;
          p.z += cos(p.x * 0.05 + time * 0.25) * 2.0;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 tint;
        uniform float time;
        varying vec2 vUv;
        void main() {
          float wave = 0.5 + 0.5 * sin(vUv.x * 18.0 + time);
          float fade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
          float alpha = fade * (0.18 + 0.12 * wave);
          gl_FragColor = vec4(tint, alpha);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((i - 1) * 18, 38 + i * 3, -70 - i * 8);
    mesh.rotation.x = -0.25;
    g.add(mesh);
  }
  return g;
}

function sea() {
  const geo = new THREE.PlaneGeometry(420, 420, 80, 80);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      time: { value: 0 },
      deep: { value: new THREE.Color(0x07101c) },
      crest: { value: new THREE.Color(0x1c3d55) },
    },
    vertexShader: `
      uniform float time;
      varying float vWave;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float w = sin(p.x * 0.045 + time * 0.6) * 0.45 + cos(p.y * 0.035 + time * 0.45) * 0.35;
        p.z += w;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 deep;
      uniform vec3 crest;
      varying float vWave;
      varying vec2 vUv;
      void main() {
        float m = smoothstep(-0.6, 0.7, vWave);
        vec3 col = mix(deep, crest, m);
        float fog = smoothstep(0.15, 0.85, distance(vUv, vec2(0.5)));
        col = mix(col, vec3(0.08, 0.07, 0.14), fog * 0.65);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -16;
  return mesh;
}

export function buildWorld(scene) {
  scene.fog = new THREE.FogExp2(0x1a1830, 0.008);
  scene.add(skyDome());
  scene.add(starField());
  const auroraGroup = aurora();
  scene.add(auroraGroup);
  const seaMesh = sea();
  scene.add(seaMesh);

  const hemi = new THREE.HemisphereLight(0xb7c2ff, 0x3a2a22, 0.95);
  scene.add(hemi);
  const moon = new THREE.DirectionalLight(0xd5dcff, 1.7);
  moon.position.set(-18, 28, 12);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  moon.shadow.camera.near = 2;
  moon.shadow.camera.far = 80;
  moon.shadow.camera.left = -46;
  moon.shadow.camera.right = 46;
  moon.shadow.camera.top = 46;
  moon.shadow.camera.bottom = -46;
  moon.shadow.bias = -0.0004;
  scene.add(moon);
  const warm = new THREE.DirectionalLight(0xffb27a, 0.25);
  warm.position.set(20, 8, -16);
  scene.add(warm);

  ISLANDS.forEach((island, i) => scene.add(makeIslandMesh(island, i)));
  BRIDGES.forEach((b) => scene.add(makeBridge(b)));

  const decor = new THREE.Group();
  const treeSpots = [
    [-6.5, -5.5, 1.1], [6.2, -6.4, 0.9], [-7, 5.8, 1.2], [7.2, 5.2, 1],
    [-4.5, -32, 1], [4.8, -28.5, 1.15], [2.2, -34, 0.85],
    [-5, 32.5, 1.05], [5.2, 28, 0.95], [-1.5, 34.5, 1.2],
    [32, -4.6, 1.1], [28.2, 5, 0.9], [34.5, 2.4, 1.15],
    [-32.4, -4.2, 1], [-27.5, 4.8, 1.1], [-34.2, 2, 0.85],
  ];
  for (const [x, z, s] of treeSpots) {
    const tree = makeTree(s);
    tree.position.set(x, groundHeight(x, z) ?? 0, z);
    tree.userData.slot = 'tree';
    decor.add(tree);
  }
  const crystalSpots = [
    [4.2, -3.2], [-3.6, 4.4], [3.4, -27], [-26.5, -3], [27, 3.5], [-3.2, 27.4],
  ];
  for (const [x, z] of crystalSpots) {
    const c = makeCrystal();
    c.position.set(x, groundHeight(x, z) ?? 0, z);
    c.userData.slot = 'crystal';
    decor.add(c);
  }
  scene.add(decor);

  // Distant floating rocks.
  for (let i = 0; i < 14; i++) {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(1.2 + hash(i + 9) * 2.2, 0),
      rockMaterial(0x241e30),
    );
    const a = hash(i + 1) * Math.PI * 2;
    const r = 48 + hash(i + 4) * 40;
    rock.position.set(Math.cos(a) * r, -4 - hash(i + 7) * 8, Math.sin(a) * r);
    rock.rotation.set(hash(i) * 3, hash(i + 2) * 3, hash(i + 3) * 3);
    scene.add(rock);
  }

  return { auroraGroup, seaMesh, decor };
}

export function updateWorld(world, time) {
  world.seaMesh.material.uniforms.time.value = time;
  world.auroraGroup.children.forEach((mesh) => {
    mesh.material.uniforms.time.value = time;
  });
}
