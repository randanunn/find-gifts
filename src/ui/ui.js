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
