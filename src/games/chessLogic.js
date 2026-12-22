// Small chess engine for Beck's Chess Lodge.
// Board: 64-length array, index = row*8 + col, row 0 = rank 8 (top of board).
// Pieces: 'KQRBNP' white, 'kqrbnp' black, null = empty.
// Supports everything except castling (neither side can castle in our game).
// `ep` = en-passant target square index (or null).

export const isWhite = (p) => p && p === p.toUpperCase();
export const colorOf = (p) => (p ? (isWhite(p) ? 'w' : 'b') : null);
export const sqName = (i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
export const sqIndex = (name) => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);
export const opp = (c) => (c === 'w' ? 'b' : 'w');
export const VALUE = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };

export function parseFEN(fen) {
  const [placement, turn = 'w', , epStr = '-'] = fen.split(' ');
  const board = [];
  for (const ch of placement.replace(/\//g, '')) {
    if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) board.push(null);
    else board.push(ch);
  }
  return { board, turn, ep: epStr === '-' ? null : sqIndex(epStr) };
}

export function toFEN(board, turn, ep) {
  let s = '';
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    for (let c = 0; c < 8; c++) {
      const p = board[r * 8 + c];
      if (!p) empty++;
      else {
        if (empty) s += empty;
        empty = 0;
        s += p;
      }
    }
    if (empty) s += empty;
    if (r < 7) s += '/';
  }
  return `${s} ${turn} - ${ep === null || ep === undefined ? '-' : sqName(ep)} 0 1`;
}

const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

function pseudo(board, color, ep) {
  const moves = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || colorOf(p) !== color) continue;
    const r = Math.floor(i / 8),
      c = i % 8;
    const t = p.toUpperCase();
    const add = (rr, cc, extra = {}) => {
      const j = rr * 8 + cc;
      const promo = t === 'P' && (rr === 0 || rr === 7) ? (color === 'w' ? 'Q' : 'q') : null;
      moves.push({ from: i, to: j, promo, ...extra });
    };
    if (t === 'P') {
      const d = color === 'w' ? -1 : 1;
      const start = color === 'w' ? 6 : 1;
      if (on(r + d, c) && !board[(r + d) * 8 + c]) {
        add(r + d, c);
        if (r === start && !board[(r + 2 * d) * 8 + c]) add(r + 2 * d, c, { double: true });
      }
      for (const dc of [-1, 1]) {
        if (!on(r + d, c + dc)) continue;
        const j = (r + d) * 8 + c + dc;
        const q = board[j];
        if (q && colorOf(q) !== color) add(r + d, c + dc);
        else if (j === ep) add(r + d, c + dc, { ep: true });
      }
    } else if (t === 'N' || t === 'K') {
      for (const [dr, dc] of t === 'N' ? KN : KG) {
        const rr = r + dr,
          cc = c + dc;
        if (!on(rr, cc)) continue;
        const q = board[rr * 8 + cc];
        if (!q || colorOf(q) !== color) add(rr, cc);
      }
    } else {
      const dirs = t === 'R' ? ORTH : t === 'B' ? DIAG : [...ORTH, ...DIAG];
      for (const [dr, dc] of dirs) {
        let rr = r + dr,
          cc = c + dc;
        while (on(rr, cc)) {
          const q = board[rr * 8 + cc];
          if (!q) add(rr, cc);
          else {
            if (colorOf(q) !== color) add(rr, cc);
            break;
          }
          rr += dr;
          cc += dc;
        }
      }
    }
  }
  return moves;
}

export function attacked(board, sq, by) {
  const r = Math.floor(sq / 8),
    c = sq % 8;
  const is = (rr, cc, types) => {
    if (!on(rr, cc)) return false;
    const p = board[rr * 8 + cc];
    return p && colorOf(p) === by && types.includes(p.toUpperCase());
  };
  const pd = by === 'w' ? 1 : -1; // white pawns attack upward (from higher row)
  if (is(r + pd, c - 1, 'P') || is(r + pd, c + 1, 'P')) return true;
  for (const [dr, dc] of KN) if (is(r + dr, c + dc, 'N')) return true;
  for (const [dr, dc] of KG) if (is(r + dr, c + dc, 'K')) return true;
  for (const [dirs, types] of [
    [ORTH, 'RQ'],
    [DIAG, 'BQ'],
  ]) {
    for (const [dr, dc] of dirs) {
      let rr = r + dr,
        cc = c + dc;
      while (on(rr, cc)) {
        const p = board[rr * 8 + cc];
        if (p) {
          if (colorOf(p) === by && types.includes(p.toUpperCase())) return true;
          break;
        }
        rr += dr;
        cc += dc;
      }
    }
  }
  return false;
}

export function makeMove(board, m) {
  const b = board.slice();
  b[m.to] = m.promo || b[m.from];
  b[m.from] = null;
  if (m.ep) {
    // the captured pawn sits beside the mover, on the mover's starting row
    b[Math.floor(m.from / 8) * 8 + (m.to % 8)] = null;
  }
  return b;
}

/** En-passant square created by move m (or null). */
export const epAfter = (m) => (m.double ? (m.from + m.to) / 2 : null);

/** What a move captures (piece letter or null), including en passant. */
export function captured(board, m) {
  if (m.ep) return board[Math.floor(m.from / 8) * 8 + (m.to % 8)];
  return board[m.to];
}

export function inCheck(board, color) {
  const k = board.indexOf(color === 'w' ? 'K' : 'k');
  return k >= 0 && attacked(board, k, opp(color));
}

export function legalMoves(board, color, ep = null) {
  return pseudo(board, color, ep).filter((m) => !inCheck(makeMove(board, m), color));
}

export function isMate(board, color, ep = null) {
  return inCheck(board, color) && legalMoves(board, color, ep).length === 0;
}

export function isStalemate(board, color, ep = null) {
  return !inCheck(board, color) && legalMoves(board, color, ep).length === 0;
}

export function mateIn1(board, color, ep = null) {
  return legalMoves(board, color, ep).filter((m) => isMate(makeMove(board, m), opp(color), epAfter(m)));
}

export function material(board, color) {
  let s = 0;
  for (const p of board) if (p && colorOf(p) === color) s += VALUE[p.toUpperCase()];
  return s;
}

// ── The game ────────────────────────────────────────────────────────────────
// Middle of a game: Beck (White) is way ahead. Queen, 2 rooks, bishop and knight
// against the Snow King's rook and knight, and Black's king is stuck in the middle.
export const GAME_START = '1n2k2r/ppp3pp/8/8/2B1P3/2N5/PPP2PPP/R2Q1RK1 w - - 0 1';

/**
 * The Snow King's move. Deliberately weak: about half the time he plays a
 * "sensible" move (grab free material, step out of danger, give check),
 * otherwise a random legal one. `sharpness` 0..1 lowers as Beck has trouble.
 */
export function snowKingMove(board, ep, sharpness = 0.5) {
  const moves = legalMoves(board, 'b', ep);
  if (!moves.length) return null;
  if (Math.random() > sharpness) return moves[Math.floor(Math.random() * moves.length)];
  let best = null,
    bestScore = -Infinity;
  for (const m of moves) {
    const after = makeMove(board, m);
    const cap = captured(board, m);
    let score = cap ? VALUE[cap.toUpperCase()] : 0;
    const mover = VALUE[board[m.from].toUpperCase()];
    if (attacked(after, m.to, 'w') && !attacked(after, m.to, 'b')) score -= mover;
    if (inCheck(after, 'w')) score += 0.5;
    score += Math.random() * 0.8;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}

/** A good move for White (used by the Hint button). Two-ply material search. */
export function hintMove(board, ep) {
  const mates = mateIn1(board, 'w', ep);
  if (mates.length) return mates[0];
  let best = null,
    bestScore = -Infinity;
  for (const m of legalMoves(board, 'w', ep)) {
    const after = makeMove(board, m);
    const nep = epAfter(m);
    const replies = legalMoves(after, 'b', nep);
    let score;
    if (!replies.length) score = inCheck(after, 'b') ? 1000 : -1000; // never suggest stalemate
    else {
      score = Infinity;
      for (const r of replies) {
        const a2 = makeMove(after, r);
        const s = material(a2, 'w') - material(a2, 'b');
        if (s < score) score = s;
      }
      if (inCheck(after, 'b')) score += 0.3; // nudge toward attacking the king
      // squeeze the black king: fewer king moves is better
      score -= replies.filter((r) => after[r.from] === 'k').length * 0.05;
    }
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}
