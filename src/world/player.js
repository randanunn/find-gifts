import { CELL, T } from './map.js';

const RADIUS = 0.6;
const EYE = 1.6;

export class Player {
  constructor(map, isSolid) {
    this.map = map;
    this.isSolid = isSolid; // (gx, gy) => bool
    this.x = 0;
    this.z = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.keys = new Set();
    this.enabled = false;
    this.bob = 0;
    this.stepAcc = 0;
    this.fallT = 0; // >0 while falling through the ice
    this.inLakeZone = false;
    this.touch = { fwd: 0, turn: 0 };
    this.onStep = null;

    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && this.enabled) e.preventDefault();
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  attachMouseLook(el) {
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    el.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener('pointerup', () => (dragging = false));
    window.addEventListener('pointermove', (e) => {
      if (!dragging || !this.enabled) return;
      this.yaw -= (e.clientX - lastX) * 0.005;
      this.pitch = Math.max(-0.6, Math.min(0.6, this.pitch - (e.clientY - lastY) * 0.003));
      lastX = e.clientX;
      lastY = e.clientY;
    });
  }

  place(gx, gy, yaw) {
    this.x = gx * CELL + CELL / 2;
    this.z = gy * CELL + CELL / 2;
    this.yaw = yaw;
    this.pitch = 0;
  }

  get gx() {
    return Math.floor(this.x / CELL);
  }
  get gy() {
    return Math.floor(this.z / CELL);
  }

  down(...names) {
    return names.some((n) => this.keys.has(n));
  }

  collides(x, z) {
    for (const [ox, oz] of [
      [-RADIUS, -RADIUS],
      [RADIUS, -RADIUS],
      [-RADIUS, RADIUS],
      [RADIUS, RADIUS],
    ]) {
      if (this.isSolid(Math.floor((x + ox) / CELL), Math.floor((z + oz) / CELL))) return true;
    }
    return false;
  }

  update(dt) {
    if (!this.enabled || this.fallT > 0) {
      this.keys.delete(' ');
      return;
    }
    const run = this.down('shift') ? 1.6 : 1;
    let turn = 0;
    if (this.down('arrowleft', 'a')) turn += 1;
    if (this.down('arrowright', 'd')) turn -= 1;
    turn += this.touch.turn;
    this.yaw += turn * 2.4 * dt;

    let fwd = 0;
    if (this.down('arrowup', 'w')) fwd += 1;
    if (this.down('arrowdown', 's')) fwd -= 1;
    fwd += this.touch.fwd;
    let strafe = 0;
    if (this.down('q')) strafe -= 1;
    if (this.down('e')) strafe += 1;

    const speed = 5.2 * run;
    const sx = -Math.sin(this.yaw),
      sz = -Math.cos(this.yaw);
    const rx = Math.cos(this.yaw),
      rz = -Math.sin(this.yaw);
    const dx = (sx * fwd + rx * strafe) * speed * dt;
    const dz = (sz * fwd + rz * strafe) * speed * dt;

    const moving = Math.abs(fwd) + Math.abs(strafe) > 0;
    if (!this.collides(this.x + dx, this.z)) this.x += dx;
    if (!this.collides(this.x, this.z + dz)) this.z += dz;

    if (moving) {
      this.bob += dt * 9 * run;
      this.stepAcc += dt * run;
      if (this.stepAcc > 0.36) {
        this.stepAcc = 0;
        this.onStep?.();
      }
    }
    // ease pitch back to level when not dragging
    this.pitch *= 1 - Math.min(1, dt * 0.8);
  }

  applyCamera(cam) {
    let y = EYE + Math.sin(this.bob) * 0.05;
    if (this.fallT > 0) y = EYE - Math.min(1, this.fallT) * 2.2;
    cam.position.set(this.x, y, this.z);
    cam.rotation.order = 'YXZ';
    cam.rotation.y = this.yaw;
    cam.rotation.x = this.pitch + (this.fallT > 0 ? Math.min(1, this.fallT) * 0.5 : 0);
    cam.rotation.z = 0;
  }

  /** Is the player standing on an unsafe ice tile (with a little forgiveness)? */
  onThinIce() {
    const { lake } = this.map;
    const gx = this.gx,
      gy = this.gy;
    if (this.map.get(gx, gy) !== T.LAKE) return null;
    if (lake.safe.has(`${gx},${gy}`)) return null;
    // forgiveness: if within 0.55 of an edge touching a safe tile or the shore, don't fall yet
    const lx = this.x - gx * CELL,
      lz = this.z - gy * CELL;
    const M = 0.55;
    const ok = (x, y) => lake.safe.has(`${x},${y}`) || this.map.get(x, y) === T.FLOOR;
    if (lx < M && ok(gx - 1, gy)) return null;
    if (lx > CELL - M && ok(gx + 1, gy)) return null;
    if (lz < M && ok(gx, gy - 1)) return null;
    if (lz > CELL - M && ok(gx, gy + 1)) return null;
    return { x: gx, y: gy };
  }
}
