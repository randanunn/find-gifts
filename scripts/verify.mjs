// Sanity checks for puzzle content. Run: npm run verify
import { Chess } from 'chess.js';
import { PUZZLES, parseFEN, mateIn1, mateIn2Solutions, sqName, legalMoves } from '../src/games/chessLogic.js';
import { JUMBLE, LAKE, ANSWERS, TREE_MATH, FRIDGE_MESSAGE, ALPHABET, STAR_KEYS } from '../src/puzzles.js';

let fail = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? '✓' : '✗'} ${msg}`);
  if (!cond) fail++;
};

// Chess: compare our engine with chess.js
for (const p of PUZZLES) {
  const { board } = parseFEN(p.fen);
  const fen = p.fen + ' - - 0 1';
  const cj = new Chess(fen);
  const ours = legalMoves(board, 'w').length;
  ok(ours === cj.moves().length, `${p.title}: legal move count ${ours} matches chess.js ${cj.moves().length}`);
  if (p.mateIn === 1) {
    const sols = mateIn1(board, 'w').map((m) => sqName(m.from) + sqName(m.to));
    const cjSols = cj.moves({ verbose: true }).filter((m) => {
      const c = new Chess(fen);
      c.move(m);
      return c.isCheckmate();
    }).map((m) => m.from + m.to);
    ok(sols.length >= 1 && sols.sort().join() === cjSols.sort().join(), `${p.title}: mate-in-1 solutions ${sols} (chess.js: ${cjSols})`);
  } else {
    const sols = mateIn2Solutions(board, 'w').map((m) => sqName(m.from) + sqName(m.to));
    ok(sols.length >= 1, `${p.title}: mate-in-2 first moves: ${sols.join(', ')}`);
    ok(mateIn1(board, 'w').length === 0, `${p.title}: no mate in 1 shortcut`);
    // cross-check each claimed solution with chess.js
    for (const s of sols) {
      const c = new Chess(fen);
      c.move({ from: s.slice(0, 2), to: s.slice(2, 4) });
      const allMate = c.moves({ verbose: true }).every((r) => {
        const c2 = new Chess(c.fen());
        c2.move(r);
        return c2.moves({ verbose: true }).some((m2) => {
          const c3 = new Chess(c2.fen());
          c3.move(m2);
          return c3.isCheckmate();
        });
      });
      ok(allMate && c.moves().length > 0, `  chess.js confirms ${s} forces mate in 2`);
    }
  }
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
