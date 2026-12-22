// Beck's Chess Lodge: three checkmate puzzles. Any move that really mates is
// accepted (the engine checks), not just one "book" answer.
import { sfx } from '../audio.js';
import { emo } from '../emoji.js';
import {
  PUZZLES,
  parseFEN,
  legalMoves,
  makeMove,
  isMate,
  inCheck,
  mateIn1,
  forcesMateIn2,
  mateIn2Solutions,
  colorOf,
  sqName,
} from './chessLogic.js';

// Solid glyphs + text-presentation selector so they never turn into emoji.
const GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };

export function mount(root, { onWin, kidName }) {
  let pi = 0;
  let board, sel, moveNo, lastMove, busy, wrongTries;

  root.innerHTML = `
    <div class="mg-head">
      <h2>${emo('crown')} ${kidName}'s Chess Lodge</h2>
      <p>The Snow King has locked up the next clue! Solve <b>3 checkmate puzzles</b>. You play <b>White</b>.
      Click a piece, then click where it should go.</p>
    </div>
    <div class="chess-layout">
      <div class="chess-board"></div>
      <div class="chess-side">
        <div class="chess-progress"></div>
        <h3 class="chess-title"></h3>
        <p class="chess-text"></p>
        <div class="chess-msg"></div>
        <div class="row">
          <button class="btn small ghost chess-reset">↺ Start over</button>
          <button class="btn small ghost chess-hint">${emo('bulb')} Hint</button>
        </div>
      </div>
    </div>`;
  const boardEl = root.querySelector('.chess-board');
  const msg = root.querySelector('.chess-msg');

  function load(i) {
    pi = i;
    const p = PUZZLES[i];
    board = parseFEN(p.fen).board;
    sel = null;
    moveNo = 0;
    lastMove = null;
    busy = false;
    wrongTries = 0;
    root.querySelector('.chess-title').textContent = `Puzzle ${i + 1}: ${p.title}`;
    root.querySelector('.chess-text').textContent = p.text;
    root.querySelector('.chess-progress').innerHTML = PUZZLES.map(
      (_, k) => `<span class="pdot ${k < i ? 'done' : k === i ? 'now' : ''}">${k < i ? '✓' : k + 1}</span>`
    ).join('');
    say('');
    render();
  }

  function say(html, cls = '') {
    msg.className = 'chess-msg ' + cls;
    msg.innerHTML = html;
  }

  function render(hintSq = null) {
    const targets = sel !== null ? legalMoves(board, 'w').filter((m) => m.from === sel).map((m) => m.to) : [];
    const checkK = inCheck(board, 'b') ? board.indexOf('k') : -1;
    boardEl.innerHTML = '';
    for (let i = 0; i < 64; i++) {
      const r = Math.floor(i / 8),
        c = i % 8;
      const d = document.createElement('div');
      d.className = 'sq ' + ((r + c) % 2 ? 'dark' : 'light');
      if (i === sel) d.classList.add('sel');
      if (targets.includes(i)) d.classList.add(board[i] ? 'cap' : 'dot');
      if (lastMove && (i === lastMove.from || i === lastMove.to)) d.classList.add('last');
      if (i === checkK) d.classList.add('check');
      if (i === hintSq) d.classList.add('hint');
      const p = board[i];
      if (p) d.innerHTML = `<span class="pc ${colorOf(p)}">${GLYPH[p.toUpperCase()]}︎</span>`;
      if (c === 0) d.insertAdjacentHTML('beforeend', `<i class="rank">${8 - r}</i>`);
      if (r === 7) d.insertAdjacentHTML('beforeend', `<i class="file">${'abcdefgh'[c]}</i>`);
      d.onclick = () => click(i);
      boardEl.appendChild(d);
    }
  }

  function click(i) {
    if (busy) return;
    const p = board[i];
    if (sel === null) {
      if (p && colorOf(p) === 'w') {
        sel = i;
        sfx.click();
        render();
      }
      return;
    }
    if (p && colorOf(p) === 'w') {
      sel = i === sel ? null : i;
      render();
      return;
    }
    const m = legalMoves(board, 'w').find((mv) => mv.from === sel && mv.to === i);
    sel = null;
    if (!m) {
      render();
      return;
    }
    tryMove(m);
  }

  function tryMove(m) {
    const p = PUZZLES[pi];
    const before = board;
    const after = makeMove(board, m);
    sfx.click();
    if (isMate(after, 'b')) {
      board = after;
      lastMove = m;
      render();
      solved();
      return;
    }
    const good = p.mateIn === 2 && moveNo === 0 && forcesMateIn2(before, 'w', m);
    if (!good) {
      board = after;
      lastMove = m;
      render();
      busy = true;
      wrongTries++;
      const why = inCheck(after, 'b') ? 'Check, but the king can still escape!' : "That's not checkmate. The king is still free!";
      say(`${why} Let's try again...`, 'bad');
      sfx.wrong();
      setTimeout(() => {
        board = before;
        lastMove = null;
        busy = false;
        render();
        if (wrongTries >= 2) say('Stuck? Press <b>Hint</b> to see which piece to move.', '');
      }, 1500);
      return;
    }
    // Good first move in a mate-in-2: Black replies.
    board = after;
    lastMove = m;
    moveNo = 1;
    busy = true;
    say('Nice move! Black is thinking...', 'good');
    render();
    setTimeout(() => {
      const replies = legalMoves(board, 'b');
      const r = replies[Math.floor(Math.random() * replies.length)];
      board = makeMove(board, r);
      lastMove = r;
      busy = false;
      say(`Black played ${sqName(r.from)}→${sqName(r.to)}. Now finish it: checkmate in 1!`, '');
      render();
    }, 900);
  }

  function solved() {
    busy = true;
    sfx.success();
    say('CHECKMATE! ' + emo('trophy'), 'good');
    setTimeout(() => {
      if (pi + 1 < PUZZLES.length) load(pi + 1);
      else onWin();
    }, 1600);
  }

  root.querySelector('.chess-reset').onclick = () => load(pi);
  root.querySelector('.chess-hint').onclick = () => {
    if (busy) return;
    const p = PUZZLES[pi];
    const sols = p.mateIn === 1 || moveNo === 1 ? mateIn1(board, 'w') : mateIn2Solutions(board, 'w');
    if (!sols.length) return load(pi);
    render(sols[0].from);
    say('The glowing piece is the one to move!', '');
  };

  load(0);
  return () => {};
}
