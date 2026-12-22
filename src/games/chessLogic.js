// Minimal chess rules for checkmate puzzles (no castling / en passant needed).
// Board: 64-length array, index = row*8 + col, row 0 = rank 8 (top of board).
// Pieces: 'KQRBNP' white, 'kqrbnp' black, null = empty.

export const isWhite = (p) => p && p === p.toUpperCase();
export const colorOf = (p) => (p ? (isWhite(p) ? 'w' : 'b') : null);
export const sqName = (i) => 'abcdefgh'[i % 8] + (8 - Math.floor(i / 8));
export const sqIndex = (name) => (8 - Number(name[1])) * 8 + 'abcdefgh'.indexOf(name[0]);

export function parseFEN(fen) {
  const [placement, turn] = fen.split(' ');
  const board = [];
  for (const ch of placement.replace(/\//g, '')) {
    if (/\d/.test(ch)) for (let i = 0; i < Number(ch); i++) board.push(null);
    else board.push(ch);
  }
  return { board, turn: turn || 'w' };
}

const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const KG = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const ORTH = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const on = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;

function pseudo(board, color) {
  const moves = [];
  for (let i = 0; i < 64; i++) {
    const p = board[i];
    if (!p || colorOf(p) !== color) continue;
    const r = Math.floor(i / 8),
      c = i % 8;
    const t = p.toUpperCase();
    const add = (rr, cc) => {
      const j = rr * 8 + cc;
      const promo = t === 'P' && (rr === 0 || rr === 7) ? (color === 'w' ? 'Q' : 'q') : null;
      moves.push({ from: i, to: j, promo });
    };
    if (t === 'P') {
      const d = color === 'w' ? -1 : 1;
      const start = color === 'w' ? 6 : 1;
      if (on(r + d, c) && !board[(r + d) * 8 + c]) {
        add(r + d, c);
        if (r === start && !board[(r + 2 * d) * 8 + c]) add(r + 2 * d, c);
      }
      for (const dc of [-1, 1]) {
        if (!on(r + d, c + dc)) continue;
        const q = board[(r + d) * 8 + c + dc];
        if (q && colorOf(q) !== color) add(r + d, c + dc);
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
  return b;
}

const opp = (c) => (c === 'w' ? 'b' : 'w');

export function inCheck(board, color) {
  const k = board.indexOf(color === 'w' ? 'K' : 'k');
  return k >= 0 && attacked(board, k, opp(color));
}

export function legalMoves(board, color) {
  return pseudo(board, color).filter((m) => !inCheck(makeMove(board, m), color));
}

export function isMate(board, color) {
  return inCheck(board, color) && legalMoves(board, color).length === 0;
}

export function mateIn1(board, color) {
  return legalMoves(board, color).filter((m) => isMate(makeMove(board, m), opp(color)));
}

/** Does move m (by color) force checkmate within 2 moves? */
export function forcesMateIn2(board, color, m) {
  const after = makeMove(board, m);
  if (isMate(after, opp(color))) return true;
  const replies = legalMoves(after, opp(color));
  if (!replies.length) return false; // stalemate
  return replies.every((r) => mateIn1(makeMove(after, r), color).length > 0);
}

export function mateIn2Solutions(board, color) {
  return legalMoves(board, color).filter((m) => forcesMateIn2(board, color, m));
}

export const PUZZLES = [
  {
    title: 'The Back-Row Blizzard',
    text: 'White to move. Checkmate in 1 move!',
    fen: '6k1/5ppp/8/8/8/8/5PPP/R5K1 w',
    mateIn: 1,
  },
  {
    title: 'The Snowed-In King',
    text: 'White to move. Checkmate in 1! (The king is boxed in by his own pieces...)',
    fen: '6rk/6pp/8/6N1/8/8/8/1K6 w',
    mateIn: 1,
  },
  {
    title: 'The Reindeer Ladder',
    text: 'White to move. Checkmate in 2 moves! Your rooks work as a team.',
    fen: '4k3/8/R7/1R6/8/8/8/6K1 w',
    mateIn: 2,
  },
];
