import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { AudioBus } from './audio.js';
import { instantiate, loadManifest, loadSlots } from './assets.js';
import {
  buildWorld, groundHeight, isWalkable, makeReliquary, makeSeed, makeWarden, makeWisp, updateWorld,
} from './world.js';

const SEED_TOTAL = 12;
const CARRY_MAX = 3;
const SEED_SPOTS = [
  [3.2, -27.5], [-3.4, -32.2], [1.2, -24.6],
  [-2.6, 27.2], [3.6, 32.4], [-4.2, 31.0],
  [27.4, -3.2], [32.6, 2.8], [28.0, 4.4],
  [-27.6, 3.4], [-32.4, -2.6], [-28.4, -4.6],
];

const WISP_HOMES = [
  { x: 0, z: -16, r: 5 },
  { x: 16, z: 0, r: 5 },
  { x: 0, z: 16, r: 5 },
  { x: -16, z: 0, r: 5 },
  { x: 6, z: -6, r: 4 },
];

function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return m + ':' + String(s % 60).padStart(2, '0');
}

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.audio = new AudioBus();
    this.keys = new Set();
    this.state = 'title';
    this.time = 0;
    this.elapsed = 0;
    this.score = 0;
    this.deposited = 0;
    this.carrying = 0;
    this.lantern = 100;
    this.combo = 0;
    this.comboTimer = 0;
    this.invuln = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.stepTimer = 0;
    this.toastTimer = 0;
    this.cameraYaw = 0.6;
    this.cameraPitch = 0.48;
    this.cameraDist = 9.5;
    this.dragging = false;
    this.lastPointer = null;
    this.touchMove = { x: 0, z: 0 };
    this.loaded = {};
    this.mixers = [];

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 400);
    this.world = buildWorld(this.scene);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.7, 0.82);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.player = makeWarden();
    this.player.position.set(0, 0, 6.5);
    this.scene.add(this.player);
    this.playerVel = new THREE.Vector3();
    this.facing = Math.PI;

    this.reliquary = makeReliquary();
    this.reliquary.position.set(0, 0, 0);
    this.scene.add(this.reliquary);

    this.seeds = [];
    this.wisps = [];
    this.spawnPickups();
    this.spawnWisps();

    this.bindUi();
    this.bindInput();
    window.addEventListener('resize', () => this.resize());

    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  async loadModels() {
    const manifest = await loadManifest();
    this.loaded = await loadSlots(manifest);
    this.applyModels();
    const names = Object.keys(this.loaded);
    this.modelSlotsLoaded = names;
    return names;
  }

  swapVisual(parent, slot, keep = []) {
    const model = instantiate(this.loaded, slot);
    if (!model) return false;
    for (const child of [...parent.children]) {
      if (keep.includes(child)) continue;
      if (child.isLight) continue;
      parent.remove(child);
    }
    parent.add(model);
    if (model.userData.mixer) this.mixers.push(model.userData.mixer);
    return true;
  }

  applyModels() {
    if (this.loaded.player) {
      const hideLantern = this.loaded.player.slot.hidePlaceholderLantern;
      const keep = [this.player.userData.light, hideLantern ? null : this.player.userData.lantern].filter(Boolean);
      this.swapVisual(this.player, 'player', keep);
    }
    if (this.loaded.reliquary) {
      const hideFlame = this.loaded.reliquary.slot.hidePlaceholderFlame;
      const keep = [this.reliquary.userData.light, hideFlame ? null : this.reliquary.userData.flame, this.reliquary.userData.ring].filter(Boolean);
      this.swapVisual(this.reliquary, 'reliquary', keep);
    }
    if (this.loaded.wisp) {
      for (const w of this.wisps) this.swapVisual(w.mesh, 'wisp');
    }
    if (this.loaded.seed) {
      for (const s of this.seeds) this.swapVisual(s.mesh, 'seed');
    }
    if (this.loaded.tree || this.loaded.crystal) {
      for (const child of [...this.world.decor.children]) {
        const slot = child.userData.slot;
        if (!slot || !this.loaded[slot]) continue;
        const model = instantiate(this.loaded, slot);
        if (!model) continue;
        model.position.copy(child.position);
        model.rotation.y = child.rotation.y;
        this.world.decor.remove(child);
        this.world.decor.add(model);
      }
    }
  }

  spawnPickups() {
    for (const s of this.seeds) this.scene.remove(s.mesh);
    this.seeds = SEED_SPOTS.map(([x, z], i) => {
      const mesh = makeSeed();
      const y = (groundHeight(x, z) ?? 0) + 0.7;
      mesh.position.set(x, y, z);
      mesh.userData.baseY = y;
      mesh.userData.phase = i * 0.7;
      this.scene.add(mesh);
      return { mesh, taken: false };
    });
  }

  spawnWisps() {
    for (const w of this.wisps) this.scene.remove(w.mesh);
    this.wisps = WISP_HOMES.map((home, i) => {
      const mesh = makeWisp();
      mesh.position.set(home.x, 1.1, home.z);
      this.scene.add(mesh);
      return { mesh, home, angle: i * 1.3, stun: 0 };
    });
  }

  bindUi() {
    this.ui = {
      hud: document.getElementById('hud'),
      title: document.getElementById('title'),
      end: document.getElementById('end'),
      loading: document.getElementById('loading'),
      lantern: document.getElementById('lantern-fill'),
      seeds: document.getElementById('seeds-count'),
      carrying: document.getElementById('carrying'),
      timer: document.getElementById('timer'),
      score: document.getElementById('score'),
      toast: document.getElementById('toast'),
      compass: document.getElementById('compass-arrow'),
      start: document.getElementById('start-btn'),
      again: document.getElementById('again-btn'),
      mute: document.getElementById('mute-btn'),
      touch: document.getElementById('touch'),
      stick: document.getElementById('stick'),
      knob: document.getElementById('knob'),
      dashBtn: document.getElementById('dash-btn'),
      endEyebrow: document.getElementById('end-eyebrow'),
      endTitle: document.getElementById('end-title'),
      endText: document.getElementById('end-text'),
      endSeeds: document.getElementById('end-seeds'),
      endTime: document.getElementById('end-time'),
      endScore: document.getElementById('end-score'),
    };
    this.ui.start.addEventListener('click', () => this.start());
    this.ui.again.addEventListener('click', () => this.start());
    this.ui.mute.addEventListener('click', () => this.toggleMute());
    if (window.matchMedia('(pointer: coarse)').matches) this.ui.touch.classList.remove('hidden');
  }

  bindInput() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      this.keys.add(e.key.toLowerCase());
      if (e.key.toLowerCase() === 'm') this.toggleMute();
      if ((e.key === 'Enter' || e.key === ' ') && this.state !== 'play') this.start();
      if (e.key === 'Shift' && this.state === 'play') this.tryDash();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));

    this.canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' && e.clientX < window.innerWidth * 0.45 && e.clientY > window.innerHeight * 0.55) return;
      this.dragging = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.canvas.setPointerCapture?.(e.pointerId);
    });
    window.addEventListener('pointermove', (e) => {
      if (!this.dragging || !this.lastPointer) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.lastPointer = { x: e.clientX, y: e.clientY };
      this.cameraYaw -= dx * 0.005;
      this.cameraPitch = THREE.MathUtils.clamp(this.cameraPitch + dy * 0.004, 0.18, 1.05);
    });
    window.addEventListener('pointerup', () => { this.dragging = false; this.lastPointer = null; });
    this.canvas.addEventListener('wheel', (e) => {
      this.cameraDist = THREE.MathUtils.clamp(this.cameraDist + e.deltaY * 0.01, 6, 18);
    }, { passive: true });

    const stick = this.ui.stick;
    const knob = this.ui.knob;
    let stickId = null;
    const setStick = (e) => {
      const rect = stick.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = e.clientX - cx;
      let dy = e.clientY - cy;
      const len = Math.hypot(dx, dy) || 1;
      const max = 42;
      if (len > max) { dx = dx / len * max; dy = dy / len * max; }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      this.touchMove.x = dx / max;
      this.touchMove.z = dy / max;
    };
    stick.addEventListener('pointerdown', (e) => {
      stickId = e.pointerId;
      stick.setPointerCapture(e.pointerId);
      setStick(e);
    });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === stickId) setStick(e); });
    const endStick = (e) => {
      if (e.pointerId !== stickId) return;
      stickId = null;
      knob.style.transform = 'translate(0, 0)';
      this.touchMove.x = 0;
      this.touchMove.z = 0;
    };
    stick.addEventListener('pointerup', endStick);
    stick.addEventListener('pointercancel', endStick);
    this.ui.dashBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); this.tryDash(); });
  }

  toggleMute() {
    this.audio.unlock();
    const muted = this.audio.toggleMute();
    this.ui.mute.textContent = muted ? '×' : '♪';
  }

  start() {
    this.audio.unlock();
    this.state = 'play';
    this.elapsed = 0;
    this.score = 0;
    this.deposited = 0;
    this.carrying = 0;
    this.lantern = 100;
    this.combo = 0;
    this.invuln = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.player.position.set(0, 0, 6.5);
    this.playerVel.set(0, 0, 0);
    this.spawnPickups();
    this.spawnWisps();
    if (this.loaded.seed || this.loaded.wisp) this.applyModels();
    this.ui.title.classList.add('hidden');
    this.ui.end.classList.add('hidden');
    this.ui.hud.classList.remove('hidden');
    this.toast('Gather the star-seeds');
    this.syncHud();
  }

  finish(won) {
    this.state = won ? 'won' : 'lost';
    const timeBonus = won ? Math.max(0, Math.round(900 - this.elapsed * 4)) : 0;
    const lanternBonus = won ? Math.round(this.lantern * 4) : 0;
    this.score += timeBonus + lanternBonus;
    this.ui.hud.classList.add('hidden');
    this.ui.end.classList.remove('hidden');
    this.ui.endEyebrow.textContent = won ? 'The isles remember the light' : 'The lantern went out';
    this.ui.endTitle.textContent = won ? 'Dawn returns' : 'Night holds';
    this.ui.endText.textContent = won
      ? 'Every star-seed is home. The reliquary burns, and the aurora answers.'
      : 'The hollow wisps drank the last of the flame. The seeds are still out there.';
    this.ui.endSeeds.textContent = this.deposited + ' / ' + SEED_TOTAL;
    this.ui.endTime.textContent = formatTime(this.elapsed);
    this.ui.endScore.textContent = String(this.score);
    if (won) this.audio.win(); else this.audio.lose();
  }

  toast(text) {
    this.ui.toast.textContent = text;
    this.ui.toast.classList.add('show');
    this.toastTimer = 2.2;
  }

  tryDash() {
    if (this.state !== 'play' || this.dashCooldown > 0) return;
    this.dashTimer = 0.18;
    this.dashCooldown = 1.15;
    this.invuln = Math.max(this.invuln, 0.28);
    this.audio.dash();
  }

  inputVector() {
    let x = 0;
    let z = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) z -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) z += 1;
    x += this.touchMove.x;
    z += this.touchMove.z;
    const len = Math.hypot(x, z);
    if (len > 1) { x /= len; z /= len; }
    // Camera-relative movement.
    const sin = Math.sin(this.cameraYaw);
    const cos = Math.cos(this.cameraYaw);
    return { x: x * cos + z * sin, z: -x * sin + z * cos, moving: len > 0.08 };
  }

  movePlayer(dt) {
    const input = this.inputVector();
    const speed = this.dashTimer > 0 ? 16 : 7.2;
    const targetX = input.x * speed;
    const targetZ = input.z * speed;
    const accel = this.dashTimer > 0 ? 40 : 18;
    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, targetX, accel, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, targetZ, accel, dt);

    const nx = this.player.position.x + this.playerVel.x * dt;
    const nz = this.player.position.z + this.playerVel.z * dt;
    if (isWalkable(nx, this.player.position.z)) this.player.position.x = nx;
    else this.playerVel.x = 0;
    if (isWalkable(this.player.position.x, nz)) this.player.position.z = nz;
    else this.playerVel.z = 0;

    const gy = groundHeight(this.player.position.x, this.player.position.z) ?? 0;
    this.player.position.y = THREE.MathUtils.damp(this.player.position.y, gy, 14, dt);

    if (input.moving) {
      this.facing = Math.atan2(this.playerVel.x, this.playerVel.z);
      this.stepTimer -= dt;
      if (this.stepTimer <= 0 && this.dashTimer <= 0) {
        this.audio.step();
        this.stepTimer = 0.32;
      }
    }
    this.player.rotation.y = this.facing;
    const bob = input.moving ? Math.sin(this.time * 10) * 0.04 : 0;
    this.player.children.forEach((c) => {
      if (c.userData && c === this.player.userData.lantern) return;
    });
    this.player.position.y += bob * 0.15;
  }

  updateSeeds(dt) {
    for (const seed of this.seeds) {
      if (seed.taken) continue;
      seed.mesh.rotation.y += dt * 1.6;
      seed.mesh.position.y = seed.mesh.userData.baseY + Math.sin(this.time * 2.2 + seed.mesh.userData.phase) * 0.16;
      const d = Math.hypot(seed.mesh.position.x - this.player.position.x, seed.mesh.position.z - this.player.position.z);
      if (d < 1.15 && this.carrying < CARRY_MAX) {
        seed.taken = true;
        seed.mesh.visible = false;
        this.carrying += 1;
        this.combo = this.comboTimer > 0 ? this.combo + 1 : 1;
        this.comboTimer = 4;
        this.score += 50 + (this.combo - 1) * 15;
        this.audio.pickup(this.combo);
        this.toast(this.carrying >= CARRY_MAX ? 'Arms full — return to the reliquary' : 'Star-seed gathered');
      } else if (d < 1.15 && this.carrying >= CARRY_MAX) {
        if (this.toastTimer <= 0.2) this.toast('You can carry only three');
      }
    }
  }

  dropSeedNear(x, z) {
    const mesh = makeSeed();
    let px = x;
    let pz = z;
    if (!isWalkable(px, pz, 0.3)) {
      px = this.player.position.x;
      pz = this.player.position.z;
    }
    const y = (groundHeight(px, pz) ?? 0) + 0.7;
    mesh.position.set(px, y, pz);
    mesh.userData.baseY = y;
    mesh.userData.phase = Math.random() * 6;
    this.scene.add(mesh);
    const seed = { mesh, taken: false };
    this.seeds.push(seed);
    if (this.loaded.seed) this.swapVisual(mesh, 'seed');
  }

  updateReliquary(dt) {
    const d = Math.hypot(this.player.position.x, this.player.position.z);
    if (d < 2.6 && this.carrying > 0) {
      const n = this.carrying;
      this.deposited += n;
      this.carrying = 0;
      this.score += n * 120;
      this.audio.deposit();
      this.toast(n === 1 ? 'A seed returns home' : n + ' seeds return home');
      if (this.deposited >= SEED_TOTAL) this.finish(true);
    }
    const lit = this.deposited / SEED_TOTAL;
    const flame = this.reliquary.userData.flame;
    flame.scale.setScalar(0.7 + lit * 1.1 + Math.sin(this.time * 3) * 0.04);
    flame.material.emissiveIntensity = 1.1 + lit * 2.2;
    this.reliquary.userData.light.intensity = 6 + lit * 14;
    this.reliquary.userData.ring.rotation.z += dt * (0.3 + lit);
  }

  updateWisps(dt) {
    for (const wisp of this.wisps) {
      wisp.stun = Math.max(0, wisp.stun - dt);
      const px = this.player.position.x;
      const pz = this.player.position.z;
      const dx = px - wisp.mesh.position.x;
      const dz = pz - wisp.mesh.position.z;
      const dist = Math.hypot(dx, dz);
      const homeDist = Math.hypot(wisp.mesh.position.x - wisp.home.x, wisp.mesh.position.z - wisp.home.z);
      let vx = 0;
      let vz = 0;
      const chasing = dist < 9 && this.state === 'play' && wisp.stun <= 0;
      if (chasing) {
        vx = dx / (dist || 1);
        vz = dz / (dist || 1);
      } else {
        wisp.angle += dt * 0.55;
        const tx = wisp.home.x + Math.cos(wisp.angle) * wisp.home.r;
        const tz = wisp.home.z + Math.sin(wisp.angle) * wisp.home.r;
        const hx = tx - wisp.mesh.position.x;
        const hz = tz - wisp.mesh.position.z;
        const hl = Math.hypot(hx, hz) || 1;
        vx = hx / hl;
        vz = hz / hl;
      }
      const speed = chasing ? 4.3 : 2.2;
      const nx = wisp.mesh.position.x + vx * speed * dt;
      const nz = wisp.mesh.position.z + vz * speed * dt;
      if (isWalkable(nx, nz, 0.2) || homeDist < 8) {
        wisp.mesh.position.x = nx;
        wisp.mesh.position.z = nz;
      }
      const gy = groundHeight(wisp.mesh.position.x, wisp.mesh.position.z);
      wisp.mesh.position.y = (gy ?? 0) + 1.05 + Math.sin(this.time * 3 + wisp.angle) * 0.18;
      wisp.mesh.rotation.y = Math.atan2(vx, vz);

      if (this.state === 'play' && dist < 1.15 && this.invuln <= 0 && wisp.stun <= 0) {
        this.lantern -= 18;
        this.invuln = 1.15;
        wisp.stun = 1.4;
        if (this.carrying > 0) {
          this.carrying -= 1;
          this.score = Math.max(0, this.score - 30);
          this.dropSeedNear(wisp.mesh.position.x, wisp.mesh.position.z);
          this.toast('A wisp knocked a star-seed loose');
        } else {
          this.toast('The wisp drains your lantern');
        }
        this.audio.hurt();
        const push = 2.2;
        const bx = this.player.position.x - (dx / (dist || 1)) * push;
        const bz = this.player.position.z - (dz / (dist || 1)) * push;
        if (isWalkable(bx, bz)) {
          this.player.position.x = bx;
          this.player.position.z = bz;
        }
        if (this.lantern <= 0) {
          this.lantern = 0;
          this.finish(false);
        }
      }
    }
  }

  updateCamera(dt) {
    if (this.state === 'title') this.cameraYaw += dt * 0.08;
    const target = this.player.position;
    const cp = Math.cos(this.cameraPitch);
    const ox = Math.sin(this.cameraYaw) * this.cameraDist * cp;
    const oz = Math.cos(this.cameraYaw) * this.cameraDist * cp;
    const oy = Math.sin(this.cameraPitch) * this.cameraDist + 1.4;
    const desired = new THREE.Vector3(target.x + ox, target.y + oy, target.z + oz);
    this.camera.position.lerp(desired, 1 - Math.exp(-dt * 4));
    this.camera.lookAt(target.x, target.y + 1.1, target.z);

    // Compass points toward the reliquary relative to camera yaw.
    const toX = -target.x;
    const toZ = -target.z;
    const angle = Math.atan2(toX, toZ) - this.cameraYaw;
    this.ui.compass.style.transform = `rotate(${-angle}rad)`;
  }

  syncHud() {
    this.ui.lantern.style.width = Math.max(0, this.lantern) + '%';
    this.ui.seeds.textContent = this.deposited + ' / ' + SEED_TOTAL;
    this.ui.carrying.textContent = 'Carrying ' + this.carrying + ' / ' + CARRY_MAX;
    this.ui.timer.textContent = formatTime(this.elapsed);
    this.ui.score.textContent = 'Score ' + this.score;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.time += dt;
    updateWorld(this.world, this.time);
    for (const mixer of this.mixers) mixer.update(dt);

    if (this.state === 'play') {
      this.elapsed += dt;
      this.invuln = Math.max(0, this.invuln - dt);
      this.dashTimer = Math.max(0, this.dashTimer - dt);
      this.dashCooldown = Math.max(0, this.dashCooldown - dt);
      this.comboTimer = Math.max(0, this.comboTimer - dt);
      this.lantern = Math.min(100, this.lantern + dt * 1.6);
      this.movePlayer(dt);
      this.updateSeeds(dt);
      this.updateReliquary(dt);
      this.updateWisps(dt);
      this.player.visible = this.invuln <= 0 || Math.floor(this.time * 12) % 2 === 0;
    } else {
      this.player.visible = true;
      this.updateWisps(dt);
      for (const seed of this.seeds) {
        if (!seed.taken) {
          seed.mesh.rotation.y += dt * 1.2;
          seed.mesh.position.y = seed.mesh.userData.baseY + Math.sin(this.time * 2 + seed.mesh.userData.phase) * 0.16;
        }
      }
    }

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.ui.toast.classList.remove('show');
    }

    const flame = this.player.userData.flame;
    if (flame) {
      const pulse = 0.85 + this.lantern / 140;
      flame.scale.setScalar(pulse + Math.sin(this.time * 8) * 0.05);
    }
    if (this.player.userData.light) {
      this.player.userData.light.intensity = 2 + (this.lantern / 100) * 6;
    }

    this.updateCamera(dt);
    if (this.state === 'play') this.syncHud();
    this.composer.render();
  }

  snapshot() {
    return {
      state: this.state,
      deposited: this.deposited,
      carrying: this.carrying,
      lantern: Math.round(this.lantern),
      score: this.score,
      elapsed: Number(this.elapsed.toFixed(2)),
      seedsLeft: this.seeds.filter((s) => !s.taken).length,
      models: this.modelSlotsLoaded || [],
      player: {
        x: Number(this.player.position.x.toFixed(2)),
        z: Number(this.player.position.z.toFixed(2)),
      },
    };
  }
}
