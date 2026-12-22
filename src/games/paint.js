// Coco's Paint-by-Number. Pick a color, then click or drag over the squares
// with that number. Wrong colors are allowed but have to be fixed.
import { PAINT_COLORS, PAINT_PICTURE } from '../puzzles.js';
import { sfx } from '../audio.js';
import { emo } from '../emoji.js';

export function mount(root, { onWin, kidName }) {
  const byKey = Object.fromEntries(PAINT_COLORS.map((c) => [c.key, c]));
  const rows = PAINT_PICTURE.length;
  const cols = PAINT_PICTURE[0].length;
  let selected = PAINT_COLORS[0];
  let painting = false;
  let done = false;
  const painted = new Array(rows * cols).fill(null);

  root.innerHTML = `
    <div class="mg-head">
      <h2>${emo('palette')} ${kidName}'s Art Studio</h2>
      <p>Jingle's magic painting lost its colors! Pick a color, then click (or click and drag) every square with that number.
      When it's finished, the picture shows where the next clue is hiding!</p>
    </div>
    <div class="paint-layout">
      <div class="paint-grid" style="grid-template-columns: repeat(${cols}, 1fr)"></div>
      <div class="paint-side">
        <div class="palette"></div>
        <div class="paint-left"></div>
        <button class="btn small ghost paint-help">${emo('bulb')} Show me where</button>
      </div>
    </div>`;

  const grid = root.querySelector('.paint-grid');
  const pal = root.querySelector('.palette');
  const left = root.querySelector('.paint-left');

  PAINT_COLORS.forEach((c) => {
    const b = document.createElement('button');
    b.className = 'swatch';
    b.innerHTML = `<span class="dot" style="background:${c.hex}"></span><b>${c.n}</b><small>${c.name}</small>`;
    b.onclick = () => {
      selected = c;
      sfx.click();
      updatePalette();
    };
    c.btn = b;
    pal.appendChild(b);
  });

  const cells = [];
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const key = PAINT_PICTURE[y][x];
      const d = document.createElement('div');
      d.className = 'pcell';
      d.textContent = byKey[key].n;
      d.dataset.i = y * cols + x;
      grid.appendChild(d);
      cells.push({ el: d, key });
    }

  const paint = (i) => {
    if (done) return;
    const cell = cells[i];
    if (painted[i] === selected.key) return;
    painted[i] = selected.key;
    cell.el.style.background = selected.hex;
    const right = selected.key === cell.key;
    cell.el.classList.toggle('right', right);
    cell.el.classList.toggle('wrong', !right);
    check();
  };

  grid.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('.pcell');
    if (!t) return;
    painting = true;
    paint(+t.dataset.i);
    e.preventDefault();
  });
  grid.addEventListener('pointerover', (e) => {
    if (!painting) return;
    const t = e.target.closest('.pcell');
    if (t) paint(+t.dataset.i);
  });
  // touch dragging
  grid.addEventListener('pointermove', (e) => {
    if (!painting || e.pointerType === 'mouse') return;
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.pcell');
    if (t) paint(+t.dataset.i);
  });
  const stop = () => (painting = false);
  window.addEventListener('pointerup', stop);

  root.querySelector('.paint-help').onclick = () => {
    cells.forEach((c, i) => {
      if (c.key === selected.key && painted[i] !== c.key) {
        c.el.classList.remove('flash');
        void c.el.offsetWidth;
        c.el.classList.add('flash');
      }
    });
  };

  function updatePalette() {
    PAINT_COLORS.forEach((c) => {
      const remaining = cells.filter((cell, i) => cell.key === c.key && painted[i] !== c.key).length;
      c.btn.classList.toggle('sel', c === selected);
      c.btn.classList.toggle('finished', remaining === 0);
    });
  }

  function check() {
    const wrong = cells.filter((c, i) => painted[i] && painted[i] !== c.key).length;
    const todo = cells.filter((c, i) => painted[i] !== c.key).length;
    left.innerHTML =
      todo === 0
        ? ''
        : `<b>${todo}</b> squares to go${wrong ? `<br><span class="oops">${wrong} square${wrong > 1 ? 's have' : ' has'} the wrong color!</span>` : ''}`;
    updatePalette();
    if (todo === 0 && !done) {
      done = true;
      grid.classList.add('complete');
      sfx.success();
      setTimeout(onWin, 1400);
    }
  }
  check();

  return () => window.removeEventListener('pointerup', stop);
}
