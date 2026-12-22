// Beck's Chess Lodge: Beck drops into the middle of a game, way ahead, and has
// to checkmate the Snow King, who plays real (but beatable) moves.
import { sfx } from '../audio.js';
import { emo } from '../emoji.js';
import {
  GAME_START,
  parseFEN,
  legalMoves,
  makeMove,
  epAfter,
  captured,
  isMate,
  isStalemate,
  inCheck,
  colorOf,
  sqName,
  material,
  snowKingMove,
  hintMove,
} from './chessLogic.js';

// Solid glyphs + text-presentation selector so they never turn into emoji.
const GLYPH = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
const NAME = { K: 'King', Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight', P: 'Pawn' };
const SAVE_KEY = 'north-pole-maze-chess-v1';

export function mount(root, { onWin, onFail, kidName, fails = 0 }) {
  let board, ep, sel, lastMove, busy, history, over, hint;
  let sharpness = Math.max(0.15, 0.5 - fails * 0.1);

  root.innerHTML = `
    <div class="mg-head">
      <h2>${emo('crown')} ${kidName}'s Chess Lodge</h2>
      <p>The <b>Snow King</b> started a game and got stuck, so ${kidName} jumps in as <b>White</b>. You're way ahead,
      but the Snow King won't give up! <b>Checkmate him to win.</b> Click a piece, then click where it should go.</p>
    </div>
    <div class="chess-layout">
      <div class="chess-board"></div>
      <div class="chess-side">
        <div class="chess-score"></div>
        <div class="chess-msg"></div>
        <div class="row">
          <button class="btn small ghost chess-undo">↶ Take back</button>
          <button class="btn small ghost chess-hint">${emo('bulb')} Hint</button>
        </div>
        <p class="row"><button class="btn small ghost chess-reset">↺ Start over</button></p>
        <p class="muted chess-tip">Tip: the Snow King's king is stuck in the middle. Bring your queen and rooks in for the attack, and watch out for stalemate!</p>
      </div>
    </div>`;
  const boardEl = root.querySelector('.chess-board');
  const msg = root.querySelector('.chess-msg');

  function fresh() {
    const p = parseFEN(GAME_START);
    board = p.board;
    ep = p.ep;
    history = [];
    lastMove = null;
    over = false;
  }

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (s && Array.isArray(s.board) && s.board.length === 64) {
        ({ board, ep, history } = s);
        lastMove = null;
        over = false;
        return true;
      }
    } catch {
      /* ignore */
    }
    fresh();
    return false;
  }

  const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify({ board, ep, history }));
  const clearSave = () => localStorage.removeItem(SAVE_KEY);

  function say(html, cls = '') {
    msg.className = 'chess-msg ' + cls;
    msg.innerHTML = html;
  }

  function render() {
    const targets = sel !== null ? legalMoves(board, 'w', ep).filter((m) => m.from === sel).map((m) => m.to) : [];
    const checkSq = inCheck(board, 'b') ? board.indexOf('k') : inCheck(board, 'w') ? board.indexOf('K') : -1;
    boardEl.innerHTML = '';
    for (let i = 0; i < 64; i++) {
      const r = Math.floor(i / 8),
        c = i % 8;
      const d = document.createElement('div');
      d.className = 'sq ' + ((r + c) % 2 ? 'dark' : 'light');
      if (i === sel) d.classList.add('sel');
      if (targets.includes(i)) d.classList.add(board[i] ? 'cap' : 'dot');
      if (lastMove && (i === lastMove.from || i === lastMove.to)) d.classList.add('last');
      if (i === checkSq) d.classList.add('check');
      if (hint && (i === hint.from || i === hint.to)) d.classList.add('hint');
      const p = board[i];
      if (p) d.innerHTML = `<span class="pc ${colorOf(p)}">${GLYPH[p.toUpperCase()]}︎</span>`;
      if (c === 0) d.insertAdjacentHTML('beforeend', `<i class="rank">${8 - r}</i>`);
      if (r === 7) d.insertAdjacentHTML('beforeend', `<i class="file">${'abcdefgh'[c]}</i>`);
      d.onclick = () => click(i);
      boardEl.appendChild(d);
    }
    const lead = material(board, 'w') - material(board, 'b');
    root.querySelector('.chess-score').innerHTML = `<b>You're ahead by ${lead} point${lead === 1 ? '' : 's'}</b> <span class="muted">(pawn 1, knight/bishop 3, rook 5, queen 9)</span>`;
    root.querySelector('.chess-undo').disabled = !history.length || busy;
  }

  function click(i) {
    if (busy || over) return;
    hint = null;
    const p = board[i];
    if (p && colorOf(p) === 'w') {
      sel = i === sel ? null : i;
      sfx.click();
      render();
      return;
    }
    if (sel === null) return;
    const m = legalMoves(board, 'w', ep).find((mv) => mv.from === sel && mv.to === i);
    sel = null;
    if (!m) return render();
    play(m);
  }

  function describe(b, m) {
    const piece = NAME[b[m.from].toUpperCase()];
    const cap = captured(b, m);
    return `${piece} to ${sqName(m.to)}${cap ? ` (takes your ${NAME[cap.toUpperCase()]}!)` : ''}${m.promo ? ', and becomes a Queen!' : ''}`;
  }

  function play(m) {
    history.push({ board, ep });
    const cap = captured(board, m);
    board = makeMove(board, m);
    ep = epAfter(m);
    lastMove = m;
    cap ? sfx.pop() : sfx.click();

    if (isMate(board, 'b', ep)) return win();
    if (isStalemate(board, 'b', ep)) {
      over = true;
      onFail?.();
      sharpness = Math.max(0.15, sharpness - 0.1);
      render();
      say(`<b>Stalemate!</b> The Snow King has no legal moves, but he's NOT in check, so it's a tie.
        Press <b>Take back</b> and try a different move. Leave his king a square to breathe!`, 'bad');
      root.querySelector('.chess-undo').disabled = false;
      sfx.wrong();
      return;
    }
    persist();
    busy = true;
    say(inCheck(board, 'b') ? '<b>Check!</b> The Snow King is thinking...' : 'The Snow King is thinking...', inCheck(board, 'b') ? 'good' : '');
    render();
    setTimeout(snowKingTurn, 700);
  }

  function snowKingTurn() {
    if (!root.isConnected) return;
    const r = snowKingMove(board, ep, sharpness);
    const text = describe(board, r);
    board = makeMove(board, r);
    ep = epAfter(r);
    lastMove = r;
    busy = false;
    sfx.click();
    if (isMate(board, 'w', ep)) {
      over = true;
      onFail?.();
      sharpness = Math.max(0.15, sharpness - 0.15);
      render();
      say(`Oh no, the Snow King checkmated YOU! Press <b>Take back</b> or <b>Start over</b>.`, 'bad');
      root.querySelector('.chess-undo').disabled = false;
      return;
    }
    if (isStalemate(board, 'w', ep)) {
      over = true;
      render();
      say(`Stalemate! You have no legal moves. Press <b>Take back</b> and try something else.`, 'bad');
      root.querySelector('.chess-undo').disabled = false;
      return;
    }
    persist();
    render();
    say(`Snow King: ${text}${inCheck(board, 'w') ? ' <b>Check!</b> Protect your king!' : ''}<br>Your move!`, inCheck(board, 'w') ? 'bad' : '');
  }

  function win() {
    over = true;
    busy = true;
    clearSave();
    render();
    sfx.success();
    say(`<b>CHECKMATE!</b> ${emo('trophy')} The Snow King bows to the champion!`, 'good');
    setTimeout(onWin, 1800);
  }

  root.querySelector('.chess-undo').onclick = () => {
    if (busy || !history.length) return;
    ({ board, ep } = history.pop());
    lastMove = null;
    sel = null;
    hint = null;
    over = false;
    sharpness = Math.max(0.15, sharpness - 0.03);
    persist();
    render();
    say('Move taken back. Your turn!');
  };
  root.querySelector('.chess-hint').onclick = () => {
    if (busy || over) return;
    hint = hintMove(board, ep);
    sel = null;
    render();
    if (hint) say(`Try moving the glowing <b>${NAME[board[hint.from].toUpperCase()]}</b> to the other glowing square!`);
  };
  root.querySelector('.chess-reset').onclick = () => {
    if (history.length && !confirm('Start the chess game over from the beginning?')) return;
    fresh();
    clearSave();
    sel = null;
    hint = null;
    busy = false;
    render();
    say('Fresh start! Your move.');
  };

  sel = null;
  busy = false;
  hint = null;
  const resumed = load();
  render();
  say(resumed ? 'Welcome back! Your game was saved. Your move!' : 'Your move!');
  return () => {};
}
