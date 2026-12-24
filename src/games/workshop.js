// Gwen's Elf Workshop: the mischievous elves keep making a mess while Baby
// Twinkle the reindeer needs looking after. Sort the mess into the right bins
// AND keep Twinkle happy until the timer runs out.
import { sfx } from '../audio.js';
import { emo } from '../emoji.js';

const BINS = [
  { id: 'toys', label: 'Toy Chest', emoji: 'teddy', items: ['teddy', 'yoyo', 'train', 'kite', 'drum', 'puzzle', 'robot'] },
  { id: 'wrap', label: 'Wrapping Bin', emoji: 'ribbon', items: ['ribbon', 'tag', 'package', 'gift', 'scissors'] },
  { id: 'treats', label: 'Treat Tray', emoji: 'cookie', items: ['cookie', 'cupcake', 'candy', 'lollipop', 'chocolate'] },
];
const NEEDS = [
  { id: 'food', emoji: 'carrot', label: 'Carrot', ask: 'hungry' },
  { id: 'song', emoji: 'note', label: 'Lullaby', ask: 'sleepy' },
  { id: 'play', emoji: 'bell', label: 'Jingle Toy', ask: 'bored' },
];

export function mount(root, opts) {
  let current;
  const retry = (f) => (current = mountOnce(root, opts, f, retry));
  retry(opts.fails || 0);
  return () => current();
}

function mountOnce(root, { onWin, kidName, onFail }, fails, retry) {
  const ease = Math.min(fails, 4);
  const cfg = {
    duration: 70,
    spawnEvery: 1.75 + ease * 0.3, // seconds between mess items at start
    spawnMin: 1.05 + ease * 0.2,
    maxMess: 10 + ease * 2,
    needEvery: 6.5 + ease * 1,
    patience: 6.5 + ease * 1.2,
  };

  root.innerHTML = `
    <div class="mg-head">
      <h2>${emo('gift')} ${kidName}'s Elf Workshop</h2>
      <p>The silly elves are making a MESS, and Baby Twinkle the reindeer needs babysitting!
      <b>Drag</b> each mess onto the right bin, and when Twinkle asks for something, click the matching button fast.
      Make it to the end of the timer to win!</p>
      <button class="btn big ws-start">Start!</button>
    </div>
    <div class="ws">
      <div class="ws-top">
        <div class="ws-meter"><span>${emo('clock')} Time</span><div class="bar"><i class="ws-time"></i></div></div>
        <div class="ws-meter"><span>${emo('heart')} Twinkle</span><div class="bar"><i class="ws-mood"></i></div></div>
        <div class="ws-meter"><span>${emo('broom')} Mess</span><div class="bar mess"><i class="ws-mess"></i></div></div>
      </div>
      <div class="ws-main">
        <div class="ws-baby">
          <div class="ws-bubble hidden"></div>
          <div class="ws-deer">${emo('deer')}</div>
          <div class="ws-face">${emo('smile')}</div>
          <div class="ws-name">Baby Twinkle</div>
          <div class="ws-care">${NEEDS.map((n) => `<button class="btn small care" data-need="${n.id}">${emo(n.emoji)}<span>${n.label}</span></button>`).join('')}</div>
        </div>
        <div class="ws-floor"><div class="ws-elfrun"></div></div>
      </div>
      <div class="ws-bins">${BINS.map((b) => `<div class="ws-bin" data-bin="${b.id}">${emo(b.emoji)}<b>${b.label}</b><small>${b.items.map((i) => emo(i)).join('')}</small></div>`).join('')}</div>
      <div class="ws-over hidden"></div>
    </div>`;

  const floor = root.querySelector('.ws-floor');
  const bubble = root.querySelector('.ws-bubble');
  const face = root.querySelector('.ws-face');
  const over = root.querySelector('.ws-over');
  const elfRun = root.querySelector('.ws-elfrun');
  const ws = root.querySelector('.ws');

  let running = false,
    alive = true;
  let time = 0,
    mood = 75,
    spawnT = 0.5,
    needT = 3,
    need = null,
    needLeft = 0;
  const items = new Set();
  let raf;
  let selectedItem = null; // click-to-pick fallback

  root.querySelector('.ws-start').onclick = (e) => {
    e.target.remove();
    start();
  };

  function start() {
    running = true;
    ws.classList.add('on');
    let last = performance.now();
    const loop = (now) => {
      if (!alive || !running) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      tick(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }

  function tick(dt) {
    time += dt;
    const prog = time / cfg.duration;
    spawnT -= dt;
    if (spawnT <= 0) {
      spawn();
      spawnT = cfg.spawnEvery - (cfg.spawnEvery - cfg.spawnMin) * prog;
    }
    if (!need) {
      needT -= dt;
      if (needT <= 0) ask();
    } else {
      needLeft -= dt;
      bubble.style.setProperty('--p', Math.max(0, needLeft / cfg.patience));
      if (needLeft <= 0) {
        mood -= 22;
        sfx.wrong();
        bubble.classList.add('hidden');
        need = null;
        needT = cfg.needEvery * 0.6;
        flashFace('cry');
      }
    }
    mood = Math.min(100, mood - dt * 0.6);
    const mess = items.size;
    root.querySelector('.ws-time').style.width = `${Math.min(100, prog * 100)}%`;
    root.querySelector('.ws-mood').style.width = `${Math.max(0, mood)}%`;
    root.querySelector('.ws-mood').classList.toggle('low', mood < 35);
    root.querySelector('.ws-mess').style.width = `${Math.min(100, (mess / cfg.maxMess) * 100)}%`;
    if (!face.dataset.lock) face.innerHTML = emo(mood > 65 ? 'love' : mood > 40 ? 'smile' : mood > 20 ? 'neutral' : 'sad');

    if (mood <= 0) return end(false, 'Oh no, Baby Twinkle is crying!');
    if (mess >= cfg.maxMess) return end(false, 'The workshop is buried in mess!');
    if (time >= cfg.duration) return end(true);
  }

  function spawn() {
    const bin = BINS[Math.floor(Math.random() * BINS.length)];
    const e = bin.items[Math.floor(Math.random() * bin.items.length)];
    const el = document.createElement('div');
    el.className = 'ws-item';
    el.innerHTML = emo(e);
    el.dataset.bin = bin.id;
    const fw = floor.clientWidth,
      fh = floor.clientHeight;
    el.style.left = `${20 + Math.random() * (fw - 90)}px`;
    el.style.top = `${30 + Math.random() * (fh - 90)}px`;
    floor.appendChild(el);
    items.add(el);
    makeDraggable(el);
    sfx.pop();
    // elf runs by
    elfRun.innerHTML = emo('elf');
    elfRun.classList.remove('go');
    void elfRun.offsetWidth;
    elfRun.classList.add('go');
  }

  function makeDraggable(el) {
    el.addEventListener('pointerdown', (e) => {
      if (!running) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const rect = el.getBoundingClientRect();
      const offX = e.clientX - rect.left,
        offY = e.clientY - rect.top;
      const sx = e.clientX,
        sy = e.clientY;
      el.classList.add('drag');
      const fr = floor.getBoundingClientRect();
      // the mini-game window may be zoomed to fit the screen: convert screen px → layout px
      const z = fr.width / floor.offsetWidth || 1;
      const move = (ev) => {
        el.style.left = `${(ev.clientX - fr.left - offX) / z}px`;
        el.style.top = `${(ev.clientY - fr.top - offY) / z}px`;
        highlightBin(ev.clientX, ev.clientY);
      };
      const up = (ev) => {
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.classList.remove('drag');
        highlightBin(-1, -1);
        const moved = Math.hypot(ev.clientX - sx, ev.clientY - sy) > 8;
        if (!moved) {
          // click-to-select fallback: then click a bin
          selectedItem?.classList.remove('picked');
          selectedItem = el;
          el.classList.add('picked');
          return;
        }
        const bin = binAt(ev.clientX, ev.clientY);
        if (bin) drop(el, bin);
      };
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
    });
  }

  root.querySelectorAll('.ws-bin').forEach((b) =>
    b.addEventListener('click', () => {
      if (selectedItem && running) {
        drop(selectedItem, b);
        selectedItem = null;
      }
    })
  );

  function binAt(x, y) {
    return [...root.querySelectorAll('.ws-bin')].find((b) => {
      const r = b.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top - 30 && y <= r.bottom;
    });
  }
  function highlightBin(x, y) {
    const hit = binAt(x, y);
    root.querySelectorAll('.ws-bin').forEach((b) => b.classList.toggle('hover', b === hit));
  }

  function drop(el, bin) {
    el.classList.remove('picked');
    if (bin.dataset.bin === el.dataset.bin) {
      items.delete(el);
      el.remove();
      sfx.pickup();
      bin.classList.remove('yum');
      void bin.offsetWidth;
      bin.classList.add('yum');
      mood = Math.min(100, mood + 1.5);
    } else {
      sfx.wrong();
      bin.classList.add('nope');
      setTimeout(() => bin.classList.remove('nope'), 400);
      el.style.left = `${20 + Math.random() * (floor.clientWidth - 90)}px`;
      el.style.top = `${30 + Math.random() * (floor.clientHeight - 90)}px`;
    }
  }

  // Twinkle cycles through ALL her needs in a shuffled order and never asks
  // for the same thing twice in a row (pure random could repeat "hungry").
  let needBag = [];
  let lastNeed = null;
  function nextNeed() {
    if (!needBag.length) {
      needBag = NEEDS.slice().sort(() => Math.random() - 0.5);
      if (needBag[needBag.length - 1] === lastNeed) needBag.reverse();
    }
    lastNeed = needBag.pop();
    return lastNeed;
  }

  function ask() {
    need = nextNeed();
    needLeft = cfg.patience;
    bubble.innerHTML = `${emo(need.emoji)}<small>I'm ${need.ask}!</small>`;
    bubble.classList.remove('hidden');
    sfx.click();
  }

  root.querySelectorAll('.care').forEach((b) =>
    b.addEventListener('click', () => {
      if (!running) return;
      if (need && b.dataset.need === need.id) {
        mood = Math.min(100, mood + 14);
        need = null;
        bubble.classList.add('hidden');
        needT = cfg.needEvery * (0.7 + Math.random() * 0.6);
        sfx.success();
        flashFace('love');
      } else {
        mood -= 5;
        sfx.wrong();
        flashFace('neutral');
      }
    })
  );

  function flashFace(e) {
    face.innerHTML = emo(e);
    face.dataset.lock = '1';
    clearTimeout(face._t);
    face._t = setTimeout(() => delete face.dataset.lock, 900);
  }

  function end(win, why) {
    running = false;
    cancelAnimationFrame(raf);
    over.classList.remove('hidden');
    if (win) {
      over.innerHTML = `<h2>${emo('sleepy')} Twinkle fell asleep!</h2><p>The workshop is tidy. Amazing babysitting, ${kidName}!</p>`;
      sfx.success();
      setTimeout(() => alive && onWin(), 1800);
    } else {
      onFail?.();
      over.innerHTML = `<h2>${why}</h2><p>So close! Twinkle believes in you. Give it another go!</p><button class="btn big ws-retry">Try again</button>`;
      over.querySelector('.ws-retry').onclick = () => {
        destroy();
        retry(fails + 1);
      };
    }
  }

  function destroy() {
    alive = false;
    running = false;
    cancelAnimationFrame(raf);
  }
  return destroy;
}
