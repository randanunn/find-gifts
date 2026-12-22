import * as THREE from 'three';
import { emojiImage } from '../emoji.js';
import { PAINT_COLORS, PAINT_PICTURE } from '../puzzles.js';

function canvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export function hedgeTexture() {
  const [c, g] = canvas(256);
  const r = seeded(7);
  g.fillStyle = '#123d22';
  g.fillRect(0, 0, 256, 256);
  const greens = ['#1a5230', '#1f6338', '#2a7442', '#174a2a', '#2f8049', '#0f3a1f'];
  for (let i = 0; i < 1400; i++) {
    const x = r() * 256,
      y = r() * 256;
    g.fillStyle = greens[Math.floor(r() * greens.length)];
    g.beginPath();
    g.ellipse(x, y, 4 + r() * 6, 2 + r() * 3, r() * Math.PI, 0, Math.PI * 2);
    g.fill();
  }
  // a few holly berries
  for (let i = 0; i < 30; i++) {
    const x = r() * 256,
      y = r() * 256;
    g.fillStyle = '#c81e2c';
    for (let k = 0; k < 3; k++) {
      g.beginPath();
      g.arc(x + (k - 1) * 3, y + (k === 1 ? -3 : 0), 2.2, 0, Math.PI * 2);
      g.fill();
    }
  }
  // dusting of snow
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.5})`;
    g.fillRect(r() * 256, r() * 256, 2, 2);
  }
  return tex(c);
}

export function snowTexture() {
  const [c, g] = canvas(256);
  const r = seeded(3);
  g.fillStyle = '#e9f1fb';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const v = 200 + Math.floor(r() * 55);
    g.fillStyle = `rgba(${v - 15},${v - 5},${v + 10},0.5)`;
    g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(180,200,230,0.18)';
    g.beginPath();
    g.ellipse(r() * 256, r() * 256, 8 + r() * 20, 4 + r() * 8, r() * 3, 0, Math.PI * 2);
    g.fill();
  }
  return tex(c);
}

export function iceTexture() {
  const [c, g] = canvas(256);
  const r = seeded(11);
  const grd = g.createLinearGradient(0, 0, 256, 256);
  grd.addColorStop(0, '#bfe8ff');
  grd.addColorStop(0.5, '#9fd6f5');
  grd.addColorStop(1, '#c9eeff');
  g.fillStyle = grd;
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  for (let i = 0; i < 14; i++) {
    g.lineWidth = 0.5 + r() * 1.5;
    g.beginPath();
    let x = r() * 256,
      y = r() * 256;
    g.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += (r() - 0.5) * 80;
      y += (r() - 0.5) * 80;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 250, 250);
  return tex(c, false);
}

export function giftWrapTexture(base = '#c0172b', dot = '#ffffff') {
  const [c, g] = canvas(128);
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = dot;
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      const ox = x * 32 + (y % 2) * 16 + 8,
        oy = y * 32 + 16;
      // little snowflake star
      g.save();
      g.translate(ox, oy);
      for (let k = 0; k < 6; k++) {
        g.rotate(Math.PI / 3);
        g.fillRect(-1, 0, 2, 7);
      }
      g.restore();
    }
  return tex(c);
}

export function candyCaneTexture() {
  const [c, g] = canvas(64);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#d4142a';
  for (let i = -64; i < 128; i += 22) {
    g.beginPath();
    g.moveTo(i, 0);
    g.lineTo(i + 11, 0);
    g.lineTo(i + 11 + 64, 64);
    g.lineTo(i + 64, 64);
    g.fill();
  }
  return tex(c);
}

export function checkerTexture(a = '#f4ead5', b = '#2c6b47', n = 8) {
  const [c, g] = canvas(256);
  const s = 256 / n;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      g.fillStyle = (x + y) % 2 ? b : a;
      g.fillRect(x * s, y * s, s, s);
    }
  return tex(c, false);
}

export function grassTexture() {
  const [c, g] = canvas(256);
  const r = seeded(5);
  g.fillStyle = '#e9f3ff';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(160,190,230,0.9)';
  g.lineWidth = 4;
  g.strokeRect(8, 8, 240, 240);
  g.beginPath();
  g.moveTo(128, 8);
  g.lineTo(128, 248);
  g.stroke();
  g.beginPath();
  g.arc(128, 128, 36, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 800; i++) {
    g.fillStyle = 'rgba(190,210,240,0.4)';
    g.fillRect(r() * 256, r() * 256, 2, 2);
  }
  return tex(c, false);
}

export function skyTexture() {
  const [c, g] = canvas(16, 512);
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, '#050a1f');
  grd.addColorStop(0.45, '#0e1d45');
  grd.addColorStop(0.75, '#28407a');
  grd.addColorStop(1, '#4a5f96');
  g.fillStyle = grd;
  g.fillRect(0, 0, 16, 512);
  const t = tex(c, false);
  return t;
}

export function dotTexture() {
  const [c, g] = canvas(64);
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.4, 'rgba(255,255,255,0.8)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  return tex(c, false);
}

export function paintingTexture() {
  // The finished picture on Coco's easel.
  const [c, g] = canvas(130, 150);
  const col = Object.fromEntries(PAINT_COLORS.map((p) => [p.key, p.hex]));
  PAINT_PICTURE.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      g.fillStyle = col[ch];
      g.fillRect(x * 10, y * 10, 10, 10);
    })
  );
  return tex(c, false);
}

/**
 * A billboard text label. Returns a THREE.Sprite. `lines` can be a string or
 * array; optional emoji name drawn to the left of the first line.
 */
export function makeLabel(lines, { emoji, color = '#fff', bg = 'rgba(120,10,25,0.92)', border = '#ffd76a', scale = 1 } = {}) {
  if (!Array.isArray(lines)) lines = [lines];
  const [c, g] = canvas(512, 128 + (lines.length - 1) * 70);
  const texture = tex(c, false);
  const draw = (img) => {
    g.clearRect(0, 0, c.width, c.height);
    g.fillStyle = bg;
    g.strokeStyle = border;
    g.lineWidth = 8;
    roundRect(g, 6, 6, c.width - 12, c.height - 12, 28);
    g.fill();
    g.stroke();
    g.fillStyle = color;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((line, i) => {
      let size = i === 0 ? 54 : 40;
      g.font = `800 ${size}px "Trebuchet MS", system-ui, sans-serif`;
      const room = c.width - 48 - (i === 0 && img ? 68 : 0);
      const measured = g.measureText(line).width;
      if (measured > room) {
        size = Math.floor((size * room) / measured);
        g.font = `800 ${size}px "Trebuchet MS", system-ui, sans-serif`;
      }
      let x = c.width / 2;
      const y = 64 + i * 70;
      if (i === 0 && img) {
        const w = g.measureText(line).width;
        const ix = x - (w + 64) / 2;
        g.drawImage(img, ix, y - 30, 60, 60);
        x = ix + 68 + w / 2;
      }
      g.fillText(line, x, y, c.width - 40);
    });
    texture.needsUpdate = true;
  };
  draw(null);
  if (emoji) emojiImage(emoji).then(draw);
  const mat = new THREE.SpriteMaterial({ map: texture, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  const aspect = c.width / c.height;
  sprite.scale.set(2.2 * scale, (2.2 * scale) / aspect, 1);
  sprite.userData.redraw = (newLines) => {
    lines = Array.isArray(newLines) ? newLines : [newLines];
    if (emoji) emojiImage(emoji).then(draw);
    else draw(null);
  };
  return sprite;
}

/** Plain emoji sprite. */
export function emojiSprite(name, size = 1) {
  const [c, g] = canvas(128);
  const texture = tex(c, false);
  emojiImage(name).then((img) => {
    g.drawImage(img, 4, 4, 120, 120);
    texture.needsUpdate = true;
  });
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false, transparent: true }));
  sprite.scale.set(size, size, 1);
  return sprite;
}

export function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
