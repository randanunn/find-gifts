import EMOJI from './generated/emoji.js';

const cache = new Map();

export function emojiURL(name) {
  if (cache.has(name)) return cache.get(name);
  const svg = EMOJI[name];
  if (!svg) throw new Error(`Unknown emoji: ${name}`);
  const url = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
  cache.set(name, url);
  return url;
}

/** HTML <img> for an emoji, sized by CSS (defaults to 1.2em). */
export function emo(name, cls = '') {
  return `<img class="emo ${cls}" src="${emojiURL(name)}" alt="" draggable="false">`;
}

const imgCache = new Map();
/** Loaded HTMLImageElement for drawing to canvas. */
export function emojiImage(name) {
  if (imgCache.has(name)) return imgCache.get(name);
  const p = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = emojiURL(name);
  });
  imgCache.set(name, p);
  return p;
}
