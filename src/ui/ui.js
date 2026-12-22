// Small DOM helpers: modal panels, toasts.
import { sfx } from '../audio.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const h = (html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
};

const layer = () => document.getElementById('overlay');

let current = null;

/** Open a modal panel. Returns the panel element. onClose runs when closed. */
export function openPanel(html, { cls = '', onClose, closable = true } = {}) {
  closePanel();
  const el = h(`<div class="panel-wrap"><div class="panel ${cls}">
    ${closable ? '<button class="panel-x" title="Close (Esc)">✕</button>' : ''}
    <div class="panel-body">${html}</div></div></div>`);
  layer().appendChild(el);
  current = { el, onClose };
  el.querySelector('.panel-x')?.addEventListener('click', () => closePanel());
  requestAnimationFrame(() => el.classList.add('show'));
  return el.querySelector('.panel-body');
}

export function closePanel() {
  if (!current) return;
  const { el, onClose } = current;
  current = null;
  el.remove();
  onClose?.();
}

export const panelOpen = () => !!current;

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && current && current.el.querySelector('.panel-x')) {
    e.preventDefault();
    closePanel();
  }
});

export function toast(html, ms = 3500) {
  const el = h(`<div class="toast">${html}</div>`);
  document.getElementById('toasts').appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 400);
  }, ms);
}

export function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth;
  el.classList.add('shake');
  sfx.wrong();
}

/** Fireworks show on a full-screen canvas. onBurst() fires on each explosion. */
export function fireworks(duration = 7000, onBurst, onLaunch) {
  const c = document.createElement('canvas');
  c.className = 'confetti fireworks';
  c.width = innerWidth;
  c.height = innerHeight;
  document.body.appendChild(c);
  const g = c.getContext('2d');
  const palettes = [
    ['#ff3344', '#ff99a8', '#fff'],
    ['#33ff88', '#b6ffd3', '#fff'],
    ['#ffd23c', '#fff0a8', '#fff'],
    ['#44aaff', '#bfe3ff', '#fff'],
    ['#ff66dd', '#ffc2f2', '#fff'],
  ];
  const rockets = [];
  const sparks = [];
  let nextLaunch = 0;
  const t0 = performance.now();
  let last = t0;
  const launch = (now) => {
    rockets.push({
      x: c.width * (0.15 + Math.random() * 0.7),
      y: c.height + 10,
      vy: -(c.height * (0.9 + Math.random() * 0.35)),
      vx: (Math.random() - 0.5) * 120,
      fuse: 0.75 + Math.random() * 0.35,
      pal: palettes[Math.floor(Math.random() * palettes.length)],
    });
    onLaunch?.();
    nextLaunch = now + 220 + Math.random() * 380;
  };
  const burst = (r) => {
    const n = 90 + Math.floor(Math.random() * 60);
    const speed = 160 + Math.random() * 160;
    const ring = Math.random() < 0.3;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.05;
      const s = ring ? speed : speed * (0.3 + Math.random() * 0.7);
      sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1.2 + Math.random() * 0.8, age: 0, col: r.pal[i % r.pal.length] });
    }
    onBurst?.();
  };
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(0, 0, c.width, c.height);
    g.globalCompositeOperation = 'lighter';
    const running = now - t0 < duration;
    if (running && now >= nextLaunch) launch(now);
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += c.height * 0.55 * dt;
      r.fuse -= dt;
      g.fillStyle = '#ffe9b0';
      g.beginPath();
      g.arc(r.x, r.y, 3, 0, Math.PI * 2);
      g.fill();
      if (r.fuse <= 0) {
        burst(r);
        rockets.splice(i, 1);
      }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.age += dt;
      s.vx *= 1 - dt * 1.2;
      s.vy = s.vy * (1 - dt * 1.2) + 140 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const k = 1 - s.age / s.life;
      if (k <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      g.globalAlpha = k;
      g.fillStyle = s.col;
      g.beginPath();
      g.arc(s.x, s.y, 2.4 * k + 0.6, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    if (running || rockets.length || sparks.length) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}

/** Simple confetti burst on a full-screen canvas. */
export function confetti(duration = 3500) {
  const c = document.createElement('canvas');
  c.className = 'confetti';
  c.width = innerWidth;
  c.height = innerHeight;
  document.body.appendChild(c);
  const g = c.getContext('2d');
  const colors = ['#e0283c', '#1f8a3e', '#ffd23c', '#ffffff', '#44aaff'];
  const bits = Array.from({ length: 220 }, () => ({
    x: Math.random() * c.width,
    y: -20 - Math.random() * c.height * 0.5,
    vx: (Math.random() - 0.5) * 3,
    vy: 2 + Math.random() * 4,
    r: Math.random() * Math.PI,
    vr: (Math.random() - 0.5) * 0.3,
    s: 6 + Math.random() * 8,
    col: colors[Math.floor(Math.random() * colors.length)],
  }));
  const t0 = performance.now();
  const frame = (t) => {
    g.clearRect(0, 0, c.width, c.height);
    for (const b of bits) {
      b.x += b.vx;
      b.y += b.vy;
      b.r += b.vr;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.r);
      g.fillStyle = b.col;
      g.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2);
      g.restore();
    }
    if (t - t0 < duration) requestAnimationFrame(frame);
    else c.remove();
  };
  requestAnimationFrame(frame);
}
