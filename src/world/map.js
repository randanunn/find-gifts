// Builds the maze grid. Fixed seed, so the maze (and the printed Frozen Lake
// map) come out the same every time.
//
// Layout (grid cells, 49 × 35). The route loops around clockwise:
//
//   ┌─VAULT─┐G4┌──────── MAZE C (Gwen's workshop) ───────┐G3┌─CHESS─┐
//   │       │  │                                          │  │ lodge │
//   └───────┘  └──────────────────────────────────────────┘  ├───────┤
//                                                            │ FROZEN│
//                                                            │ LAKE  │
//   ┌─COURT─┐G1┌──── MAZE A (Coco) ─────┐G2┌──── MAZE B (Prescott) ─┐
//   │ start │  │                        │  │                        │
//   └───────┘  └────────────────────────┘  └────────────────────────┘

import { LAKE } from '../puzzles.js';

export const CELL = 3;
export const WALL_H = 3.2;
export const W = 49;
export const H = 35;

export const T = { WALL: 0, FLOOR: 1, LAKE: 2 };

function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

export function buildMap(seed = 1225) {
  const rng = mulberry32(seed);
  const grid = new Uint8Array(W * H); // all WALL
  const zone = new Uint8Array(W * H); // 0 none, 1 court, 2 A, 3 B, 4 lake, 5 chess, 6 C, 7 vault
  const idx = (x, y) => y * W + x;
  const get = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.WALL : grid[idx(x, y)]);
  const set = (x, y, v) => (grid[idx(x, y)] = v);

  const rect = (x0, y0, x1, y1, v, z) => {
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        set(x, y, v);
        if (z) zone[idx(x, y)] = z;
      }
  };
  const zoneRect = (x0, y0, x1, y1, z) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) zone[idx(x, y)] = z;
  };

  function carveMaze(r, z) {
    const cw = (r.x1 - r.x0) / 2 + 1;
    const ch = (r.y1 - r.y0) / 2 + 1;
    const seen = new Uint8Array(cw * ch);
    const stack = [[0, ch - 1]];
    seen[(ch - 1) * cw] = 1;
    set(r.x0, r.y1, T.FLOOR);
    while (stack.length) {
      const [cx, cy] = stack[stack.length - 1];
      const opts = DIRS.filter(([dx, dy]) => {
        const nx = cx + dx,
          ny = cy + dy;
        return nx >= 0 && ny >= 0 && nx < cw && ny < ch && !seen[ny * cw + nx];
      });
      if (!opts.length) {
        stack.pop();
        continue;
      }
      const [dx, dy] = opts[Math.floor(rng() * opts.length)];
      const nx = cx + dx,
        ny = cy + dy;
      seen[ny * cw + nx] = 1;
      set(r.x0 + cx * 2 + dx, r.y0 + cy * 2 + dy, T.FLOOR);
      set(r.x0 + nx * 2, r.y0 + ny * 2, T.FLOOR);
      stack.push([nx, ny]);
    }
    zoneRect(r.x0, r.y0, r.x1, r.y1, z);
  }

  const openNeighbors = (x, y) => DIRS.filter(([dx, dy]) => get(x + dx, y + dy) !== T.WALL).length;

  // Knock out some dead ends so younger players don't get stuck as often.
  function braid(r, chance) {
    for (let y = r.y0; y <= r.y1; y += 2)
      for (let x = r.x0; x <= r.x1; x += 2) {
        if (openNeighbors(x, y) !== 1 || rng() > chance) continue;
        const opts = DIRS.filter(([dx, dy]) => {
          const wx = x + dx,
            wy = y + dy,
            nx = x + dx * 2,
            ny = y + dy * 2;
          return nx >= r.x0 && nx <= r.x1 && ny >= r.y0 && ny <= r.y1 && get(wx, wy) === T.WALL;
        });
        if (opts.length) {
          const [dx, dy] = opts[Math.floor(rng() * opts.length)];
          set(x + dx, y + dy, T.FLOOR);
        }
      }
  }

  // ── Regions ───────────────────────────────────────────────────────────────
  const COURT = { x0: 1, y0: 25, x1: 9, y1: 33 };
  const A = { x0: 11, y0: 21, x1: 27, y1: 33 };
  const B = { x0: 29, y0: 21, x1: 45, y1: 33 };
  const LK = { x0: 37, y0: 7, x1: 37 + LAKE.cols - 1, y1: 7 + LAKE.rows - 1 };
  const CHESS = { x0: 37, y0: 1, x1: 45, y1: 5 };
  const C = { x0: 11, y0: 1, x1: 35, y1: 13 };
  const VAULT = { x0: 1, y0: 1, x1: 9, y1: 9 };

  rect(COURT.x0, COURT.y0, COURT.x1, COURT.y1, T.FLOOR, 1);
  carveMaze(A, 2);
  braid(A, 0.45);
  carveMaze(B, 3);
  braid(B, 0.45);
  carveMaze(C, 6);
  braid(C, 0.4);
  rect(CHESS.x0, CHESS.y0, CHESS.x1, CHESS.y1, T.FLOOR, 5);
  rect(VAULT.x0, VAULT.y0, VAULT.x1, VAULT.y1, T.FLOOR, 7);
  rect(LK.x0, LK.y0, LK.x1, LK.y1, T.LAKE, 4);

  // Open rooms inside the mazes
  const FIELD = { x0: 31, y0: 27, x1: 37, y1: 31 };
  rect(FIELD.x0, FIELD.y0, FIELD.x1, FIELD.y1, T.FLOOR);
  const SHOP = { x0: 13, y0: 3, x1: 19, y1: 9 };
  rect(SHOP.x0, SHOP.y0, SHOP.x1, SHOP.y1, T.FLOOR);

  // Doorways between regions
  const gates = [
    { id: 'g1', x: 10, y: 29, label: 'GATE 1' },
    { id: 'g2', x: 28, y: 23, label: 'GATE 2' },
    { id: 'g3', x: 36, y: 3, label: 'GATE 3' },
    { id: 'vault', x: 10, y: 5, label: 'THE VAULT' },
  ];
  for (const g of gates) {
    set(g.x, g.y, T.FLOOR);
    zone[idx(g.x, g.y)] = zone[idx(g.x + 1, g.y)];
  }
  const lakeEntrance = { x: LK.x0 + LAKE.enterCol, y: LK.y1 + 1 };
  const lakeExit = { x: LK.x0 + LAKE.exitCol, y: LK.y0 - 1 };
  set(lakeEntrance.x, lakeEntrance.y, T.FLOOR);
  zone[idx(lakeEntrance.x, lakeEntrance.y)] = 3;
  set(lakeExit.x, lakeExit.y, T.FLOOR);
  zone[idx(lakeExit.x, lakeExit.y)] = 5;

  const safe = new Set(LAKE.path.map(([c, r]) => `${LK.x0 + c},${LK.y0 + r}`));

  // ── Features ──────────────────────────────────────────────────────────────
  // Paint studio: the dead end in Maze A farthest from Gate 1.
  const distFrom = (sx, sy) => {
    const d = new Int32Array(W * H).fill(-1);
    const q = [[sx, sy]];
    d[idx(sx, sy)] = 0;
    while (q.length) {
      const [x, y] = q.shift();
      for (const [dx, dy] of DIRS) {
        const nx = x + dx,
          ny = y + dy;
        if (get(nx, ny) === T.FLOOR && d[idx(nx, ny)] < 0) {
          d[idx(nx, ny)] = d[idx(x, y)] + 1;
          q.push([nx, ny]);
        }
      }
    }
    return d;
  };
  const deadEnds = (r) => {
    const out = [];
    for (let y = r.y0; y <= r.y1; y += 2)
      for (let x = r.x0; x <= r.x1; x += 2) if (get(x, y) === T.FLOOR && openNeighbors(x, y) === 1) out.push({ x, y });
    return out;
  };

  const dA = distFrom(A.x0, 29);
  const aEnds = deadEnds(A).sort((p, q) => dA[idx(q.x, q.y)] - dA[idx(p.x, p.y)]);
  const paint = aEnds[0];

  const stations = [
    { id: 'paint', x: paint.x, y: paint.y },
    { id: 'soccer', x: 34, y: 27 },
    { id: 'chess', x: 41, y: 3 },
    { id: 'workshop', x: 16, y: 6 },
  ];

  // Ornaments: a handful of dead ends in each maze (rewards exploring).
  const ornaments = [];
  const used = new Set(stations.map((s) => `${s.x},${s.y}`));
  for (const [r, n] of [
    [A, 6],
    [B, 6],
    [C, 7],
  ]) {
    const ends = deadEnds(r).filter((p) => !used.has(`${p.x},${p.y}`));
    for (let i = ends.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [ends[i], ends[j]] = [ends[j], ends[i]];
    }
    for (const p of ends.slice(0, n)) {
      ornaments.push({ id: `o${ornaments.length}`, x: p.x, y: p.y });
      used.add(`${p.x},${p.y}`);
    }
  }

  // Cells you can't walk through (station props, decorations).
  const blocked = new Set([...stations.map((s) => `${s.x},${s.y}`), '5,28', '5,5']);

  // Secret passage from the Vault straight back to the courtyard. It's solid
  // hedge until the Great Gift is opened, then it sinks into the ground.
  const passage = [];
  for (let y = VAULT.y1 + 1; y < COURT.y0; y++) passage.push({ x: 5, y });
  const openPassage = () => {
    for (const p of passage) {
      set(p.x, p.y, T.FLOOR);
      zone[idx(p.x, p.y)] = 7;
    }
  };

  return {
    grid,
    zone,
    passage,
    openPassage,
    W,
    H,
    get,
    idx,
    gates,
    stations,
    ornaments,
    blocked,
    start: { x: 5, y: 32, yaw: 0 },
    elf: { x: 7, y: 30 },
    courtTree: { x: 5, y: 28 },
    vaultPresent: { x: 5, y: 5 },
    lake: { ...LK, safe, entrance: lakeEntrance, exit: lakeExit },
    regions: { COURT, A, B, C, CHESS, VAULT, FIELD, SHOP, LK },
  };
}
