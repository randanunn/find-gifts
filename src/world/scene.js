import * as THREE from 'three';
import { CELL, WALL_H, T } from './map.js';
import {
  hedgeTexture,
  snowTexture,
  iceTexture,
  giftWrapTexture,
  candyCaneTexture,
  checkerTexture,
  grassTexture,
  skyTexture,
  dotTexture,
  paintingTexture,
  makeLabel,
  emojiSprite,
} from './textures.js';
import { kidName } from '../puzzles.js';

export const cellCenter = (x, y) => new THREE.Vector3(x * CELL + CELL / 2, 0, y * CELL + CELL / 2);

const FOG_NORMAL = { color: new THREE.Color('#1c2c55'), near: 7, far: 42 };

// Graphics levels. Lower = fewer pixels + less snow, for slower computers.
export const QUALITY = {
  high: { label: 'Pretty', pixelRatio: 1.5, snow: 1400 },
  low: { label: 'Fast', pixelRatio: 1, snow: 600 },
  lowest: { label: 'Fastest', pixelRatio: 0.65, snow: 250 },
};
const FOG_LAKE = { color: new THREE.Color('#8ea7c9'), near: 3, far: 20 };

export class World {
  constructor(map, container, quality = 'high') {
    this.map = map;
    this.clock = 0;
    this.quality = QUALITY[quality] ? quality : 'high';
    this.renderer = new THREE.WebGLRenderer({
      antialias: this.quality === 'high' && window.devicePixelRatio < 1.5,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(this.renderer.domElement);
    this.applyPixelRatio();

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(FOG_NORMAL.color.clone(), FOG_NORMAL.near, FOG_NORMAL.far);
    this.scene.background = FOG_NORMAL.color.clone();
    this.camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 600);
    this.lakeBlend = 0;

    window.addEventListener('resize', () => this.resize());

    this.gateObjs = {};
    this.stationObjs = {};
    this.ornamentObjs = {};
    this.animated = [];

    this.buildSky();
    this.buildLights();
    this.buildFloor();
    this.buildWalls();
    this.buildLake();
    this.buildGates();
    this.buildStations();
    this.buildCourtyard();
    this.buildVault();
    this.buildOrnaments();
    this.buildSnow();
  }

  applyPixelRatio() {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, QUALITY[this.quality].pixelRatio));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  setQuality(level) {
    if (!QUALITY[level]) return;
    this.quality = level;
    this.applyPixelRatio();
    this.snowCount = QUALITY[level].snow;
    this.snow?.geometry.setDrawRange(0, this.snowCount);
  }

  /** Graphics chip name, and whether the browser is drawing in software (very slow). */
  gpuInfo() {
    const gl = this.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    return { name, software: /swiftshader|llvmpipe|software|basic render|microsoft basic/i.test(name) };
  }

  /** Cheap glowing halo (stands in for an expensive point light). */
  halo(color, size, x, y, z) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: dotTexture(), color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    s.scale.set(size, size, 1);
    s.position.set(x, y, z);
    this.scene.add(s);
    return s;
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  buildSky() {
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(400, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTexture(), side: THREE.BackSide, fog: false, depthWrite: false })
    );
    sky.renderOrder = -10;
    this.sky = sky;
    this.scene.add(sky);

    const n = 900;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * Math.PI * 0.42;
      pos[i * 3] = Math.cos(th) * Math.sin(ph) * 380;
      pos[i * 3 + 1] = Math.cos(ph) * 380;
      pos[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * 380;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.stars = new THREE.Points(
      g,
      new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, color: 0xffffff, fog: false, map: dotTexture(), transparent: true, depthWrite: false })
    );
    this.scene.add(this.stars);

    const moon = new THREE.Mesh(new THREE.CircleGeometry(14, 32), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }));
    moon.position.set(-150, 230, -200);
    moon.lookAt(0, 0, 0);
    this.moon = moon;
    this.scene.add(moon);
  }

  buildLights() {
    this.scene.add(new THREE.HemisphereLight(0xc8dcff, 0x8090b0, 1.6));
    const moonLight = new THREE.DirectionalLight(0xd6e4ff, 1.1);
    moonLight.position.set(-30, 60, -20);
    this.scene.add(moonLight);
    // warm lantern that follows the player
    this.lantern = new THREE.PointLight(0xffc27a, 18, 14, 1.4);
    this.scene.add(this.lantern);
  }

  buildFloor() {
    const { W, H } = this.map;
    const t = snowTexture();
    t.repeat.set(W, H);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W * CELL, H * CELL), new THREE.MeshLambertMaterial({ map: t }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set((W * CELL) / 2, 0, (H * CELL) / 2);
    this.scene.add(floor);
  }

  buildWalls() {
    const { W, H, get } = this.map;
    const walls = [];
    // The secret passage counts as "open" so the hedges lining it get built,
    // but its own blocks live in a separate mesh that can sink away later.
    const passageSet = new Set(this.map.passage.map((p) => `${p.x},${p.y}`));
    const isPassage = (x, y) => passageSet.has(`${x},${y}`);
    const isOpen = (x, y) => get(x, y) !== T.WALL || isPassage(x, y);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (get(x, y) !== T.WALL || isPassage(x, y)) continue;
        let near = false;
        for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) if (isOpen(x + dx, y + dy)) near = true;
        if (near) walls.push([x, y]);
      }

    const hedgeTex = hedgeTexture();
    hedgeTex.repeat.set(2, 2);
    const hedge = new THREE.MeshLambertMaterial({ map: hedgeTex });
    const box = new THREE.BoxGeometry(CELL, WALL_H, CELL);
    const mesh = new THREE.InstancedMesh(box, hedge, walls.length);
    const cap = new THREE.InstancedMesh(
      new THREE.BoxGeometry(CELL + 0.12, 0.28, CELL + 0.12),
      new THREE.MeshLambertMaterial({ color: 0xf4f8ff }),
      walls.length
    );
    const m = new THREE.Matrix4();
    walls.forEach(([x, y], i) => {
      const c = cellCenter(x, y);
      m.makeTranslation(c.x, WALL_H / 2, c.z);
      mesh.setMatrixAt(i, m);
      m.makeTranslation(c.x, WALL_H + 0.1, c.z);
      cap.setMatrixAt(i, m);
    });
    this.scene.add(mesh, cap);

    const pass = this.map.passage;
    const pMesh = new THREE.InstancedMesh(box, hedge, pass.length);
    const pCap = new THREE.InstancedMesh(cap.geometry, cap.material, pass.length);
    pass.forEach((p, i) => {
      const c = cellCenter(p.x, p.y);
      m.makeTranslation(c.x, WALL_H / 2, c.z);
      pMesh.setMatrixAt(i, m);
      m.makeTranslation(c.x, WALL_H + 0.1, c.z);
      pCap.setMatrixAt(i, m);
    });
    this.passageGroup = new THREE.Group();
    this.passageGroup.add(pMesh, pCap);
    this.passageOpening = 0;
    this.scene.add(this.passageGroup);

    // String lights along every wall face that touches a corridor.
    const bulbs = [];
    for (const [x, y] of walls) {
      const c = cellCenter(x, y);
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        if (!isOpen(x + dx, y + dy)) continue;
        for (let k = 0; k < 3; k++) {
          const along = (k - 1) * (CELL / 3);
          const sag = k === 1 ? -0.12 : 0;
          bulbs.push(
            new THREE.Vector3(
              c.x + dx * (CELL / 2 + 0.04) + (dy !== 0 ? along : 0),
              WALL_H - 0.25 + sag,
              c.z + dy * (CELL / 2 + 0.04) + (dx !== 0 ? along : 0)
            )
          );
        }
      }
    }
    const palette = [0xff3344, 0x33ff66, 0xffd23c, 0x44aaff, 0xff66dd].map((h) => new THREE.Color(h));
    const bulbMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 8, 6), new THREE.MeshBasicMaterial(), bulbs.length);
    bulbs.forEach((p, i) => {
      m.makeTranslation(p.x, p.y, p.z);
      bulbMesh.setMatrixAt(i, m);
      bulbMesh.setColorAt(i, palette[i % palette.length]);
    });
    this.bulbs = { mesh: bulbMesh, palette, count: bulbs.length, base: bulbs.map((_, i) => i % palette.length) };
    this.scene.add(bulbMesh);
  }

  buildLake() {
    const { lake } = this.map;
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry((lake.x1 - lake.x0 + 1) * CELL, (lake.y1 - lake.y0 + 1) * CELL),
      new THREE.MeshBasicMaterial({ color: 0x0a2140 })
    );
    water.rotation.x = -Math.PI / 2;
    const c0 = cellCenter(lake.x0, lake.y0);
    const c1 = cellCenter(lake.x1, lake.y1);
    water.position.set((c0.x + c1.x) / 2, 0.01, (c0.z + c1.z) / 2);
    this.scene.add(water);

    const count = (lake.x1 - lake.x0 + 1) * (lake.y1 - lake.y0 + 1);
    const tiles = new THREE.InstancedMesh(
      new THREE.BoxGeometry(CELL - 0.16, 0.12, CELL - 0.16),
      new THREE.MeshLambertMaterial({ map: iceTexture() }),
      count
    );
    const m = new THREE.Matrix4();
    let i = 0;
    this.lakeTileIndex = {};
    for (let y = lake.y0; y <= lake.y1; y++)
      for (let x = lake.x0; x <= lake.x1; x++) {
        const c = cellCenter(x, y);
        m.makeTranslation(c.x, 0.06, c.z);
        tiles.setMatrixAt(i, m);
        this.lakeTileIndex[`${x},${y}`] = i;
        i++;
      }
    this.lakeTiles = tiles;
    this.scene.add(tiles);

    // Warning sign at the shore
    const s = makeLabel(['THIN ICE!', 'Only ONE safe path...'], { emoji: 'ice', bg: 'rgba(20,60,120,0.92)' });
    const e = cellCenter(lake.entrance.x, lake.entrance.y);
    s.position.set(e.x, 2.55, e.z + 0.8); // below hedge tops: only visible once you're in line of sight
    this.scene.add(s);
  }

  /** Hide a tile while the player "falls through", then put it back. */
  setTileHidden(x, y, hidden) {
    const i = this.lakeTileIndex[`${x},${y}`];
    if (i === undefined) return;
    const c = cellCenter(x, y);
    const m = new THREE.Matrix4().makeTranslation(c.x, hidden ? -5 : 0.06, c.z);
    this.lakeTiles.setMatrixAt(i, m);
    this.lakeTiles.instanceMatrix.needsUpdate = true;
  }

  buildGates() {
    const wrap = new THREE.MeshLambertMaterial({ map: giftWrapTexture() });
    const gold = new THREE.MeshLambertMaterial({ color: 0xffc933, emissive: 0x553300 });
    const cane = new THREE.MeshLambertMaterial({ map: candyCaneTexture() });
    const vaultMat = new THREE.MeshLambertMaterial({ map: giftWrapTexture('#1d6b3a', '#ffd76a') });
    for (const g of this.map.gates) {
      const group = new THREE.Group();
      const c = cellCenter(g.x, g.y);
      group.position.copy(c);
      const door = new THREE.Group();
      const isVault = g.id === 'vault';
      // Everything on a gate stays below the hedge tops so it can't be spotted from afar.
      const DOOR_H = WALL_H - 0.75;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(0.5, DOOR_H, CELL), isVault ? vaultMat : wrap);
      slab.position.y = DOOR_H / 2;
      door.add(slab);
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.54, DOOR_H, 0.35), gold);
      r1.position.y = DOOR_H / 2;
      const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.35, CELL), gold);
      r2.position.y = DOOR_H / 2;
      door.add(r1, r2);
      for (const side of [-1, 1]) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.1, 8, 16), gold);
        loop.position.set(0, DOOR_H + 0.25, side * 0.35);
        loop.rotation.y = Math.PI / 2;
        loop.rotation.x = side * 0.5;
        door.add(loop);
      }
      // padlock emoji on both faces
      for (const side of [-1, 1]) {
        const lock = emojiSprite('lock', 0.9);
        lock.position.set(side * 0.45, DOOR_H / 2 - 0.3, 0);
        door.add(lock);
      }
      group.add(door);
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, WALL_H - 0.1, 12), cane);
        post.position.set(0, (WALL_H - 0.1) / 2, side * (CELL / 2 - 0.05));
        group.add(post);
      }
      const label = makeLabel(g.label, { emoji: isVault ? 'key' : 'lock', bg: isVault ? 'rgba(20,90,45,0.95)' : undefined });
      const plaqueMat = new THREE.MeshBasicMaterial({ map: label.material.map, transparent: true });
      for (const side of [-1, 1]) {
        const plaque = new THREE.Mesh(new THREE.PlaneGeometry(label.scale.x * 0.95, label.scale.y * 0.95), plaqueMat);
        plaque.position.set(side * 0.28, DOOR_H - 0.45, 0);
        plaque.rotation.y = side * Math.PI / 2;
        door.add(plaque);
      }
      this.scene.add(group);
      this.gateObjs[g.id] = { group, door, label, opening: 0, open: false };
    }
  }

  openGate(id, instant = false) {
    const g = this.gateObjs[id];
    if (!g || g.open) return;
    g.open = true;
    if (instant) {
      g.door.visible = false;
      g.opening = 1;
    }
  }

  buildStations() {
    const S = {
      paint: () => this.makeEasel(),
      soccer: () => this.makeGoal(),
      chess: () => this.makeChessTable(),
      workshop: () => this.makeWorkbench(),
    };
    const meta = {
      paint: { title: `${kidName('coco')}'s Art Studio`, emoji: 'palette' },
      soccer: { title: `${kidName('prescott')}'s Snow Soccer`, emoji: 'soccer' },
      chess: { title: `${kidName('beck')}'s Chess Lodge`, emoji: 'crown' },
      workshop: { title: `${kidName('gwen')}'s Elf Workshop`, emoji: 'gift' },
    };
    for (const s of this.map.stations) {
      const group = S[s.id]();
      const c = cellCenter(s.x, s.y);
      group.position.copy(c);
      // face toward the most open neighbor
      group.rotation.y = this.faceOpen(s.x, s.y);
      this.scene.add(group);
      const label = makeLabel(meta[s.id].title, { emoji: meta[s.id].emoji, bg: 'rgba(20,70,40,0.94)', scale: 1.1 });
      label.position.set(c.x, 2.85, c.z); // below hedge tops
      this.scene.add(label);
      const glow = this.halo(0xffd27a, 4.5, c.x, 1.4, c.z);
      this.stationObjs[s.id] = { group, label, glow, title: meta[s.id].title };
    }
  }

  completeStation(id) {
    const o = this.stationObjs[id];
    if (!o || o.done) return;
    o.done = true;
    o.label.userData.redraw(['✓ ' + o.title]);
  }

  faceOpen(x, y) {
    const { get } = this.map;
    // rotation so the prop's +z side faces an open neighbor
    const opts = [
      [0, 1, 0],
      [1, 0, Math.PI / 2],
      [0, -1, Math.PI],
      [-1, 0, -Math.PI / 2],
    ];
    for (const [dx, dy, rot] of opts) if (get(x + dx, y + dy) !== T.WALL) return rot;
    return 0;
  }

  makeEasel() {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a2b });
    for (const [x, z, rx, rz] of [
      [-0.5, 0.2, -0.12, 0.15],
      [0.5, 0.2, -0.12, -0.15],
      [0, -0.4, 0.3, 0],
    ]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), wood);
      leg.position.set(x, 1.15, z);
      leg.rotation.set(rx, 0, rz);
      g.add(leg);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.5, 0.06), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    board.position.set(0, 1.55, 0.3);
    board.rotation.x = -0.12;
    g.add(board);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.33), new THREE.MeshBasicMaterial({ map: paintingTexture() }));
    pic.position.set(0, 1.55, 0.335);
    pic.rotation.x = -0.12;
    pic.visible = false;
    g.add(pic);
    const q = emojiSprite('palette', 0.9);
    q.position.set(0, 1.6, 0.6);
    g.add(q);
    g.userData.reveal = () => {
      pic.visible = true;
      q.visible = false;
    };
    return g;
  }

  makeGoal() {
    const g = new THREE.Group();
    const white = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const post = (x, h) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, h, 8), white);
      p.position.set(x, h / 2, 0);
      return p;
    };
    g.add(post(-1.3, 1.9), post(1.3, 1.9));
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 8), white);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 1.9;
    g.add(bar);
    const net = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 1.9, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xdddddd, wireframe: true, transparent: true, opacity: 0.6 })
    );
    net.position.set(0, 0.95, -0.6);
    g.add(net);
    const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.25, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }));
    ball.position.set(0.3, 0.25, 1.1);
    g.add(ball);
    const snowman = this.makeSnowman(0.8);
    snowman.position.set(-0.4, 0, -0.2);
    g.add(snowman);
    return g;
  }

  makeSnowman(s = 1) {
    const g = new THREE.Group();
    const snow = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.5 * s, 16, 12), snow);
    b1.position.y = 0.45 * s;
    const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.36 * s, 16, 12), snow);
    b2.position.y = 1.1 * s;
    const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.26 * s, 16, 12), snow);
    b3.position.y = 1.6 * s;
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05 * s, 0.25 * s, 8), new THREE.MeshLambertMaterial({ color: 0xff7a1a }));
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.6 * s, 0.3 * s);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.17 * s, 0.17 * s, 0.3 * s, 12), new THREE.MeshLambertMaterial({ color: 0x222222 }));
    hat.position.y = 1.9 * s;
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.28 * s, 0.07 * s, 8, 16), new THREE.MeshLambertMaterial({ color: 0xd4142a }));
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.38 * s;
    g.add(b1, b2, b3, nose, hat, scarf);
    return g;
  }

  makeChessTable() {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x6b3e1e });
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 1.8), wood);
    top.position.y = 0.9;
    g.add(top);
    const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.6), new THREE.MeshLambertMaterial({ map: checkerTexture() }));
    board.rotation.x = -Math.PI / 2;
    board.position.y = 0.965;
    g.add(board);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.3, 0.9, 10), wood);
    leg.position.y = 0.45;
    g.add(leg);
    const w = new THREE.MeshLambertMaterial({ color: 0xfaf3e0 });
    const b = new THREE.MeshLambertMaterial({ color: 0x8b1020 });
    const piece = (mat, x, z, h) => {
      const p = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, h, 10), mat);
      base.position.y = h / 2;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), mat);
      head.position.y = h + 0.03;
      p.add(base, head);
      p.position.set(x, 0.97, z);
      return p;
    };
    g.add(piece(w, -0.3, 0.5, 0.35), piece(w, 0.1, 0.3, 0.25), piece(b, 0.3, -0.5, 0.4), piece(b, -0.1, -0.3, 0.25));
    return g;
  }

  makeWorkbench() {
    const g = new THREE.Group();
    const wood = new THREE.MeshLambertMaterial({ color: 0x9a6431 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 1.2), wood);
    top.position.y = 0.95;
    g.add(top);
    for (const [x, z] of [
      [-1.05, -0.45],
      [1.05, -0.45],
      [-1.05, 0.45],
      [1.05, 0.45],
    ]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.95, 0.12), wood);
      leg.position.set(x, 0.47, z);
      g.add(leg);
    }
    const colors = ['#c0172b', '#1d6b3a', '#2a5bd7', '#8a2be2', '#d48a00'];
    for (let i = 0; i < 7; i++) {
      const s = 0.25 + (i % 3) * 0.1;
      const box = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), new THREE.MeshLambertMaterial({ map: giftWrapTexture(colors[i % 5], '#fff') }));
      box.position.set(-0.9 + i * 0.3, 1.03 + s / 2, ((i * 37) % 5) * 0.12 - 0.25);
      box.rotation.y = i;
      g.add(box);
    }
    // messy stuff on the floor
    const mess = ['teddy', 'ribbon', 'cookie', 'yoyo'];
    mess.forEach((e, i) => {
      const s = emojiSprite(e, 0.5);
      s.position.set(-1 + i * 0.7, 0.25, 0.9 + (i % 2) * 0.3);
      g.add(s);
    });
    return g;
  }

  buildCourtyard() {
    // Big Christmas tree
    const c = cellCenter(this.map.courtTree.x, this.map.courtTree.y);
    const tree = new THREE.Group();
    tree.position.copy(c);
    const green = new THREE.MeshLambertMaterial({ color: 0x1b6b34 });
    for (let i = 0; i < 4; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(1.4 - i * 0.28, 1.6, 16), green);
      cone.position.y = 1.1 + i * 0.9;
      tree.add(cone);
    }
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.6, 8), new THREE.MeshLambertMaterial({ color: 0x5a3510 }));
    trunk.position.y = 0.3;
    tree.add(trunk);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.35), new THREE.MeshBasicMaterial({ color: 0xffe066 }));
    star.position.y = 4.6;
    tree.add(star);
    this.animated.push((t) => (star.rotation.y = t * 1.5));
    const cols = [0xff3344, 0xffd23c, 0x44aaff, 0xffffff, 0xff66dd];
    for (let i = 0; i < 26; i++) {
      const h = 0.6 + Math.random() * 3.2;
      const r = (1.45 - (h / 4.2) * 1.2) * 0.95;
      const a = Math.random() * Math.PI * 2;
      const orn = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: cols[i % cols.length] }));
      orn.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
      tree.add(orn);
    }
    const colors = ['#c0172b', '#2a5bd7', '#d48a00'];
    for (let i = 0; i < 3; i++) {
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.5), new THREE.MeshLambertMaterial({ map: giftWrapTexture(colors[i], '#fff') }));
      box.position.set(Math.cos(i * 2.1 + 1) * 1.2, 0.2, Math.sin(i * 2.1 + 1) * 1.2);
      box.rotation.y = i;
      tree.add(box);
    }
    this.scene.add(tree);
    this.halo(0xffd59a, 6, c.x, 1.6, c.z);

    // Jingle the elf
    const e = cellCenter(this.map.elf.x, this.map.elf.y);
    const elf = this.makeElf();
    elf.position.copy(e);
    elf.rotation.y = -Math.PI / 4; // face the start position
    this.elf = elf;
    this.scene.add(elf);
    this.animated.push((t) => {
      elf.position.y = Math.abs(Math.sin(t * 3)) * 0.12;
    });
    const label = makeLabel('Jingle the Elf', { emoji: 'elf', bg: 'rgba(20,90,45,0.95)' });
    label.position.set(e.x, 2.7, e.z);
    this.scene.add(label);

    const welcome = makeLabel(['START HERE', 'Talk to Jingle!'], { emoji: 'wave' });
    const st = cellCenter(this.map.start.x, this.map.start.y - 3);
    welcome.position.set(st.x - 2.4, 2.4, st.z);
    this.scene.add(welcome);
  }

  makeElf() {
    const g = new THREE.Group();
    const green = new THREE.MeshLambertMaterial({ color: 0x1f8a3e });
    const red = new THREE.MeshLambertMaterial({ color: 0xd4142a });
    const skin = new THREE.MeshLambertMaterial({ color: 0xf5c9a0 });
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.0, 12), green);
    body.position.y = 0.75;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.33, 0.1, 12), new THREE.MeshLambertMaterial({ color: 0x222222 }));
    belt.position.y = 0.65;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), skin);
    head.position.y = 1.45;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.7, 12), red);
    hat.position.set(0, 1.9, -0.05);
    hat.rotation.x = -0.3;
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshLambertMaterial({ color: 0xffffff }));
    pom.position.set(0, 2.2, -0.18);
    const eyeM = new THREE.MeshBasicMaterial({ color: 0x111111 });
    const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 6), eyeM);
    e1.position.set(-0.09, 1.5, 0.25);
    const e2 = e1.clone();
    e2.position.x = 0.09;
    const ears = [-1, 1].map((s) => {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.25, 6), skin);
      ear.position.set(s * 0.3, 1.5, 0);
      ear.rotation.z = -s * 1.2;
      return ear;
    });
    const shoes = [-1, 1].map((s) => {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 6), red);
      sh.scale.set(1, 0.6, 1.6);
      sh.position.set(s * 0.15, 0.08, 0.08);
      return sh;
    });
    g.add(body, belt, head, hat, pom, e1, e2, ...ears, ...shoes);
    return g;
  }

  buildVault() {
    const c = cellCenter(this.map.vaultPresent.x, this.map.vaultPresent.y);
    const g = new THREE.Group();
    g.position.copy(c);
    const wrap = new THREE.MeshLambertMaterial({ map: giftWrapTexture('#c0172b', '#ffd76a') });
    const gold = new THREE.MeshLambertMaterial({ color: 0xffc933, emissive: 0x553300 });
    const box = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.8, 2.2), wrap);
    box.position.y = 0.9;
    const lid = new THREE.Group();
    const lidBox = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.4, 2.4), wrap);
    lid.add(lidBox);
    const rb1 = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.42, 0.3), gold);
    const rb2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.42, 2.42), gold);
    lid.add(rb1, rb2);
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.13, 8, 16), gold);
      loop.position.set(s * 0.4, 0.5, 0);
      loop.rotation.z = s * 0.6;
      lid.add(loop);
    }
    lid.position.y = 2.0;
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(2.22, 1.8, 0.3), gold);
    r1.position.y = 0.9;
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.8, 2.22), gold);
    r2.position.y = 0.9;
    g.add(box, r1, r2, lid);
    this.scene.add(g);
    this.halo(0xffd27a, 7, c.x, 1.8, c.z);
    this.vault = { group: g, lid, opening: 0 };
    const label = makeLabel(['The Great Gift', 'of the North Pole'], { emoji: 'gift' });
    label.position.set(c.x + 1.8, 2.7, c.z); // in front of the present, below hedge tops
    this.scene.add(label);
  }

  openPassage(instant = false) {
    if (this.passageOpening > 0) return;
    this.passageOpening = instant ? 1 : 0.0001;
    if (instant) this.passageGroup.visible = false;
    const p = this.map.passage[0];
    const c = cellCenter(p.x, p.y - 1);
    const sign = makeLabel(['SECRET PASSAGE', 'back to the start!'], { emoji: 'sparkles', bg: 'rgba(20,90,45,0.95)' });
    sign.position.set(c.x, 2.5, c.z + 0.6);
    this.scene.add(sign);
  }

  openPresent() {
    this.vault.opening = 0.0001;
  }

  buildOrnaments() {
    const cols = [0xff3344, 0xffd23c, 0x44aaff, 0xff66dd, 0x33ff88, 0xffffff];
    const capMat = new THREE.MeshLambertMaterial({ color: 0xd4af37 });
    this.map.ornaments.forEach((o, i) => {
      const g = new THREE.Group();
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), new THREE.MeshBasicMaterial({ color: cols[i % cols.length] }));
      const shine = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      shine.position.set(-0.1, 0.1, 0.2);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.1, 8), capMat);
      cap.position.y = 0.3;
      g.add(ball, shine, cap);
      const c = cellCenter(o.x, o.y);
      g.position.set(c.x, 1.2, c.z);
      this.scene.add(g);
      this.ornamentObjs[o.id] = g;
    });
  }

  collectOrnament(id) {
    const g = this.ornamentObjs[id];
    if (g) g.visible = false;
  }

  buildSnow() {
    const n = 1400;
    const pos = new Float32Array(n * 3);
    this.snowVel = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 40;
      pos[i * 3 + 1] = Math.random() * 14;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 40;
      this.snowVel[i] = 0.6 + Math.random() * 0.9;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.snow = new THREE.Points(
      g,
      new THREE.PointsMaterial({ size: 0.11, map: dotTexture(), transparent: true, depthWrite: false, color: 0xffffff, opacity: 0.9 })
    );
    this.snow.frustumCulled = false;
    this.snowCount = QUALITY[this.quality].snow;
    g.setDrawRange(0, this.snowCount);
    this.scene.add(this.snow);
  }

  update(dt, player) {
    this.clock += dt;
    const t = this.clock;
    const cam = this.camera;

    // snow follows the camera (wraps around it)
    const p = this.snow.geometry.attributes.position;
    const arr = p.array;
    const lakeBoost = 1 + this.lakeBlend * 1.5;
    for (let i = 0; i < this.snowCount; i++) {
      let x = arr[i * 3],
        y = arr[i * 3 + 1],
        z = arr[i * 3 + 2];
      y -= this.snowVel[i] * dt * lakeBoost;
      x += Math.sin(t * 0.7 + i) * dt * 0.3 + this.lakeBlend * dt * 2.5;
      if (y < 0) y += 14;
      const dx = x - cam.position.x,
        dz = z - cam.position.z;
      if (dx > 20) x -= 40;
      if (dx < -20) x += 40;
      if (dz > 20) z -= 40;
      if (dz < -20) z += 40;
      arr[i * 3] = x;
      arr[i * 3 + 1] = y;
      arr[i * 3 + 2] = z;
    }
    p.needsUpdate = true;

    this.sky.position.copy(cam.position);
    this.stars.position.copy(cam.position);
    this.moon.position.set(cam.position.x - 150, 230, cam.position.z - 200);
    this.lantern.position.set(cam.position.x, 2.6, cam.position.z);

    // twinkle lights
    if (Math.floor(t * 6) !== this._tw) {
      this._tw = Math.floor(t * 6);
      const b = this.bulbs;
      const dim = new THREE.Color();
      for (let k = 0; k < 60; k++) {
        const i = Math.floor(Math.random() * b.count);
        const base = b.palette[b.base[i]];
        if (Math.random() < 0.5) b.mesh.setColorAt(i, dim.copy(base).multiplyScalar(0.35));
        else b.mesh.setColorAt(i, base);
      }
      b.mesh.instanceColor.needsUpdate = true;
    }

    // fog: thicker blizzard over the Frozen Lake
    const target = player.inLakeZone ? 1 : 0;
    this.lakeBlend += (target - this.lakeBlend) * Math.min(1, dt * 1.5);
    const f = this.scene.fog;
    f.color.copy(FOG_NORMAL.color).lerp(FOG_LAKE.color, this.lakeBlend);
    f.near = FOG_NORMAL.near + (FOG_LAKE.near - FOG_NORMAL.near) * this.lakeBlend;
    f.far = FOG_NORMAL.far + (FOG_LAKE.far - FOG_NORMAL.far) * this.lakeBlend;
    this.scene.background.copy(f.color);

    for (const [id, g] of Object.entries(this.gateObjs)) {
      if (g.open && g.opening < 1) {
        g.opening = Math.min(1, g.opening + dt / 1.8);
        const e = 1 - Math.pow(1 - g.opening, 3);
        g.door.position.y = -e * (WALL_H + 0.6);
        if (g.opening >= 1) g.door.visible = false;
      }
    }

    for (const o of Object.values(this.stationObjs)) {
      o.glow.material.opacity = o.done ? 0.2 : 0.45 + Math.sin(t * 3) * 0.12;
    }

    for (const g of Object.values(this.ornamentObjs)) {
      if (!g.visible) continue;
      g.rotation.y = t * 1.6;
      g.position.y = 1.2 + Math.sin(t * 2 + g.position.x) * 0.15;
    }

    if (this.passageOpening > 0 && this.passageOpening < 1) {
      this.passageOpening = Math.min(1, this.passageOpening + dt / 2.5);
      const e = 1 - Math.pow(1 - this.passageOpening, 3);
      this.passageGroup.position.y = -e * (WALL_H + 0.4);
      if (this.passageOpening >= 1) this.passageGroup.visible = false;
    }

    if (this.vault.opening > 0 && this.vault.opening < 1) {
      this.vault.opening = Math.min(1, this.vault.opening + dt / 1.5);
      const e = this.vault.opening;
      this.vault.lid.position.y = 2.0 + e * 4;
      this.vault.lid.rotation.x = e * 1.2;
      this.vault.lid.rotation.z = e * 0.6;
    }

    for (const fn of this.animated) fn(t);

    this.renderer.render(this.scene, cam);
  }
}
