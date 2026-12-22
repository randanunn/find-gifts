// Sanity checks for puzzle content. Run: npm run verify
import { Chess } from 'chess.js';
import { GAME_START, parseFEN, legalMoves, makeMove, epAfter, isMate, isStalemate, sqName, toFEN, snowKingMove, hintMove } from '../src/games/chessLogic.js';
import { JUMBLE, LAKE, ANSWERS, TREE_MATH, FRIDGE_MESSAGE, ALPHABET, STAR_KEYS } from '../src/puzzles.js';

let fail = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`);
  if (!cond) fail++;
};

// Chess engine vs chess.js: random games from the start position, comparing
// the full legal-move list (incl. en passant & promotion) every ply.
{
  let mismatches = 0, plies = 0, mates = 0, stales = 0;
  for (let g = 0; g < 150; g++) {
    let { board, ep } = parseFEN(GAME_START);
    let turn = 'w';
    for (let ply = 0; ply < 160; ply++) {
      const cj = new Chess(toFEN(board, turn, ep));
      const ours = legalMoves(board, turn, ep).map((m) => sqName(m.from) + sqName(m.to)).sort();
      const theirs = [...new Set(cj.moves({ verbose: true }).map((m) => m.from + m.to))].sort();
      plies++;
      if (ours.join() !== theirs.join()) {
        mismatches++;
        if (mismatches < 4) console.log('  mismatch at', toFEN(board, turn, ep), ours.length, theirs.length);
      }
      if (isMate(board, turn, ep) !== cj.isCheckmate()) mismatches++;
      if (isStalemate(board, turn, ep) !== cj.isStalemate()) mismatches++;
      if (cj.isCheckmate()) { mates++; break; }
      if (cj.isStalemate() || !ours.length) { stales++; break; }
      const moves = legalMoves(board, turn, ep);
      const m = moves[Math.floor(Math.random() * moves.length)];
      board = makeMove(board, m);
      ep = epAfter(m);
      turn = turn === 'w' ? 'b' : 'w';
    }
  }
  ok(mismatches === 0, `chess engine matches chess.js over ${plies} random positions (${mates} mates, ${stales} stalemates seen)`);
}

// Can a kid who just follows the Hint button beat the Snow King?
{
  let wins = 0, total = 40, moveCounts = [];
  for (let g = 0; g < total; g++) {
    let { board, ep } = parseFEN(GAME_START);
    for (let mv = 1; mv <= 80; mv++) {
      const m = hintMove(board, ep);
      board = makeMove(board, m); ep = epAfter(m);
      if (isMate(board, 'b', ep)) { wins++; moveCounts.push(mv); break; }
      if (isStalemate(board, 'b', ep)) break;
      const r = snowKingMove(board, ep, 0.5);
      board = makeMove(board, r); ep = epAfter(r);
    }
  }
  moveCounts.sort((a, b) => a - b);
  ok(wins >= total * 0.9, `following hints beats the Snow King in ${wins}/${total} games (median ${moveCounts[moveCounts.length >> 1]} moves)`);
}

// Jumble
let code = '';
for (const j of JUMBLE) {
  ok([...j.scrambled].sort().join() === [...j.answer].sort().join(), `jumble ${j.scrambled} is an anagram of ${j.answer}`);
  ok(j.scrambled !== j.answer, `jumble ${j.answer} is actually scrambled`);
  code += j.answer[j.circle];
}
ok(code === ANSWERS.g3, `jumble circled letters spell ${code} (want ${ANSWERS.g3})`);

// Tree math: tree=4 snowman=3 gift=2 bell=7
const v = { tree: 4, snowman: 3, gift: 2, bell: 7 };
for (const l of TREE_MATH.lines) {
  const expr = l.items.map((x) => (x in v ? v[x] : x === '×' ? '*' : x === '−' ? '-' : x)).join(' ');
  ok(eval(expr) === Number(l.result), `math ${expr} = ${l.result}`);
}
ok(TREE_MATH.code.map((x) => v[x]).join('') === ANSWERS.g2, `math code = ${ANSWERS.g2}`);

// Fridge
ok(FRIDGE_MESSAGE[1].replace(/ /g, '') === ANSWERS.g1, 'fridge message second line is the Gate 1 password');
ok(Object.keys(ALPHABET).length === 26 && new Set(Object.values(ALPHABET)).size === 26, 'alphabet has 26 unique emblems');

// Lake path is connected, unique steps, ends at entry/exit columns
const p = LAKE.path;
let connected = true;
for (let i = 1; i < p.length; i++) if (Math.abs(p[i][0] - p[i - 1][0]) + Math.abs(p[i][1] - p[i - 1][1]) !== 1) connected = false;
ok(connected, `lake path is connected (${p.length} tiles)`);
ok(p[0][0] === LAKE.enterCol && p[0][1] === LAKE.rows - 1, 'lake path starts at the entrance');
ok(p.at(-1)[0] === LAKE.exitCol && p.at(-1)[1] === 0, 'lake path ends at the exit');
ok(new Set(p.map(String)).size === p.length, 'lake path never repeats a tile');

// Vault: youngest → oldest
const order = ['paint', 'soccer', 'chess', 'workshop'].map((g) => STAR_KEYS[g].letter).join('');
ok(order === ANSWERS.vault, `star keys youngest→oldest spell ${order}`);

console.log(fail ? `\n${fail} FAILED` : '\nAll puzzle checks passed');
process.exit(fail ? 1 : 0);
