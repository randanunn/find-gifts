import { T, CELL } from '../world/map.js';

const S = 5; // px per cell

export class Minimap {
  constructor(canvas, map) {
    this.c = canvas;
    this.map = map;
    canvas.width = map.W * S;
    canvas.height = map.H * S;
    this.g = canvas.getContext('2d');
    this.explored = new Uint8Array(map.W * map.H);
  }

  load(b64) {
    if (!b64) return;
    try {
      const bin = atob(b64);
      for (let i = 0; i < bin.length && i < this.explored.length * 1; i++) {
        const byte = bin.charCodeAt(i);
        for (let b = 0; b < 8; b++) if (byte & (1 << b)) this.explored[i * 8 + b] = 1;
      }
    } catch {
      /* ignore */
    }
  }

  dump() {
    let s = '';
    for (let i = 0; i < this.explored.length; i += 8) {
      let byte = 0;
      for (let b = 0; b < 8; b++) if (this.explored[i + b]) byte |= 1 << b;
      s += String.fromCharCode(byte);
    }
    return btoa(s);
  }

  reveal(gx, gy, r = 2) {
    const { W, H } = this.map;
    for (let y = gy - r; y <= gy + r; y++)
      for (let x = gx - r; x <= gx + r; x++) if (x >= 0 && y >= 0 && x < W && y < H) this.explored[y * W + x] = 1;
  }

  draw(player, st) {
    const { g, map } = this;
    const { W, H, get } = map;
    g.clearRect(0, 0, this.c.width, this.c.height);
    g.fillStyle = 'rgba(8,16,40,0.75)';
    g.fillRect(0, 0, this.c.width, this.c.height);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        if (!this.explored[y * W + x]) continue;
        const t = get(x, y);
        g.fillStyle = t === T.WALL ? '#1f5a35' : t === T.LAKE ? '#9fd6f5' : '#e8f0fb';
        g.fillRect(x * S, y * S, S, S);
      }
    const dot = (x, y, col, r = 2.4) => {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x * S + S / 2, y * S + S / 2, r, 0, Math.PI * 2);
      g.fill();
    };
    for (const gate of map.gates) if (this.explored[gate.y * W + gate.x]) dot(gate.x, gate.y, st.gates[gate.id] ? '#3fbf5f' : '#e0283c', 3);
    for (const s of map.stations) if (this.explored[s.y * W + s.x]) dot(s.x, s.y, st.games[s.id] ? '#3fbf5f' : '#ffd23c', 3.2);
    for (const o of map.ornaments) if (this.explored[o.y * W + o.x] && !st.ornaments.includes(o.id)) dot(o.x, o.y, '#ff66dd', 1.6);
    dot(map.elf.x, map.elf.y, '#3fbf5f', 2);

    // player arrow
    const px = (player.x / CELL) * S,
      pz = (player.z / CELL) * S;
    g.save();
    g.translate(px, pz);
    g.rotate(-player.yaw);
    g.fillStyle = '#ff3344';
    g.strokeStyle = '#fff';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(0, -6);
    g.lineTo(4.5, 4.5);
    g.lineTo(0, 2);
    g.lineTo(-4.5, 4.5);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}
