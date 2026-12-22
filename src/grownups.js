// Grown-up page (open the game with #grownups at the end of the URL).
// Setup checklist, answers, testing tools, and the printable clue cards.
import { CONFIG } from './config.js';
import { emo } from './emoji.js';
import { ALPHABET, FRIDGE_MESSAGE, TREE_MATH, JUMBLE, LAKE, MIRROR_MESSAGE, ANSWERS, STAR_KEYS, kidName } from './puzzles.js';
import { WAYPOINTS, applyWaypoint } from './progress.js';
import { buildMap } from './world/map.js';
import { state, replaceState, resetState } from './state.js';

const C = CONFIG.clues;
const names = Object.values(CONFIG.kids).map((k) => k.name);
const nameList = names.slice(0, -1).join(', ') + ' & ' + names.at(-1);

export function renderGrownups() {
  document.body.classList.add('grownups');
  document.getElementById('app').remove();
  document.getElementById('hud').remove();
  document.getElementById('title').remove();
  const root = document.getElementById('overlay');
  root.innerHTML = `${guide()}<div class="cards">${cards()}</div>`;

  root.querySelector('.print-all').onclick = () => window.print();
  root.querySelector('.reset').onclick = () => {
    if (confirm('Erase all saved progress on THIS computer?')) {
      resetState();
      alert('Progress erased.');
    }
  };
  root.querySelector('.jump').onclick = () => {
    const id = root.querySelector('.jump-stage').value;
    replaceState(applyWaypoint({ ...state }, buildMap(), id));
    window.open(location.pathname, '_blank'); // game in a new tab; this guide stays open
  };
  root.querySelector('.play').onclick = () => (location.href = location.pathname);
}

function guide() {
  const rows = [
    ['0', 'Agent Envelope (letter + Elf Alphabet)', 'Hand it to the kids when they start', 'Needed to decode the fridge message', ''],
    ['1', 'Secret Elf Message', C.fridge.hideAt, 'Gate 1', ANSWERS.g1],
    ['2', "Santa's Sack Math", C.tree.hideAt, 'Gate 2', ANSWERS.g2],
    ['3', 'Map of the Frozen Lake', C.bathtub.hideAt, 'Crossing the Frozen Lake', '(follow the map)'],
    ['4', 'Elf Word Jumble', C.shoe.hideAt, 'Gate 3', ANSWERS.g3],
    ['5', 'Backwards Note', C.mirror.hideAt, 'The Vault (which order)', ''],
    ['6', 'Star Keys (cut into 4)', 'Keep them in your pocket. Hand each kid theirs when their challenge says to', 'The Vault (each kid types their letter)', ANSWERS.vault],
  ];
  return `<div class="gu">
    <header class="gu-head">
      <h1>${emo('santa')} Grown-Up Guide: ${CONFIG.gameTitle}</h1>
      <p>For ${nameList}. Plan on about <b>45–75 minutes</b> of play. Setup takes about 15 minutes.</p>
      <div class="row">
        <button class="btn print-all">${emo('printer')} Print all clue cards</button>
        <button class="btn ghost play">${emo('tree')} Open the game</button>
      </div>
    </header>

    <section>
      <h2>Setup checklist</h2>
      <ol class="checklist">
        <li>Click <b>Print all clue cards</b> (8 pages, color is best but not required). Turn on <i>"Background graphics"</i> in the print dialog.</li>
        <li>Hide cards 1–5 in the spots below. Card 3 goes in a zip-top bag so it stays dry.</li>
        <li>Tape <b>card 5 (the backwards note)</b> to a bathroom mirror. The kids hold it up to the mirror to read it.</li>
        <li>Cut out the 4 <b>Star Keys</b> (page 6) and keep them on you. When a kid wins their challenge, the game tells them to come get their Star Key from a grown-up. Hand it over and tell them not to show anyone!</li>
        <li>Hide the real presents, and set the finale message in <code>src/config.js</code> (it currently says: <i>"${CONFIG.finale.message}"</i>).</li>
        <li>Open the game on the computer, hand the kids the <b>Agent Envelope</b> (pages 0a + 0b), and click <b>Start the Adventure!</b></li>
      </ol>
      <table class="gu-table">
        <thead><tr><th>#</th><th>Card</th><th>Hide it...</th><th>Unlocks</th><th>Answer</th></tr></thead>
        <tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
      <p>Want different hiding spots? Edit <code>clues</code> in <code>src/config.js</code>: change <code>hideAt</code> and the matching <code>riddle</code>. (The <b>tree</b> spot is fixed, because ${kidName('coco')}'s painting shows a tree.)</p>
    </section>

    <section>
      <h2>How the adventure flows</h2>
      <ol class="flow">
        <li><b>Courtyard:</b> talk to Jingle the elf. Gate 1's riddle sends them to the <b>fridge</b>, where they decode the emblem message with the Elf Alphabet → <code>${ANSWERS.g1}</code>.</li>
        <li><b>Maze A:</b> find <b>${kidName('coco')}'s Art Studio</b> (paint-by-number). The finished picture is a Christmas tree with presents, so they look <b>under the tree</b> → Santa's Sack Math → Gate 2 <code>${ANSWERS.g2}</code>.</li>
        <li><b>Maze B:</b> <b>${kidName('prescott')}'s Snow Soccer</b> (score 5 penalty kicks). Frosty's note points to the <b>bathtub</b>, where the <b>Frozen Lake map</b> is.</li>
        <li><b>Frozen Lake:</b> a 9×13 grid of identical ice. Only the path on the map is safe. Falling in just sends them back to the shore.</li>
        <li><b>Chess Lodge:</b> <b>${kidName('beck')}</b> jumps into the middle of a chess game as White, way ahead (queen, 2 rooks, bishop, knight vs. rook and knight), and has to checkmate the Snow King, who plays weak but real moves. Take-back and Hint buttons help, and the game saves as he goes. The scroll points to a <b>shoe by the front door</b> → word jumble → Gate 3 <code>${ANSWERS.g3}</code>.</li>
        <li><b>Maze C:</b> <b>${kidName('gwen')}'s Elf Workshop</b>: sort the elves' mess into bins while keeping Baby Twinkle happy for 70 seconds. Her note points to the <b>mirror</b>.</li>
        <li><b>Bonus:</b> if they find every glowing ornament, fireworks go off and they get a secret phrase to come say to you: <code>${CONFIG.ornamentBonus.phrase}</code>. The game doesn't mention a reward. Change the phrase in <code>src/config.js</code>.</li>
        <li><b>The Vault:</b> each kid types the secret letter from their own printed Star Key into a box (it shows as ★). The mirror note says youngest goes in box 1, oldest in box 4: ${['paint', 'soccer', 'chess', 'workshop'].map((g) => `${kidName(STAR_KEYS[g].kid)} <b>${STAR_KEYS[g].letter}</b>`).join(', ')} → <code>${ANSWERS.vault}</code>. Walk in and open the Great Gift!</li>
      </ol>
    </section>

    <section>
      <h2>If they get stuck</h2>
      <ul>
        <li>The <b>Hint button is hidden</b> until the kids seem stuck: ${CONFIG.stuckAfter.minutes}+ minutes on one step, ${CONFIG.stuckAfter.wrongAnswers} wrong codes at a gate, or ${CONFIG.stuckAfter.lakeFalls} splashes on the Frozen Lake. Once it appears, more hints unlock after ${CONFIG.hintDelaysSec.slice(1).map((s) => Math.round((s / 60) * 10) / 10 + ' min').join(' and ')}.</li>
        <li><b>Secret hotkey:</b> press and <b>hold H for 5 seconds</b> to turn the Hint button on (hold again to turn it off). A quick tap of H just opens the controls screen.</li>
        <li><b>Master code:</b> <code>${CONFIG.masterCode}</code> opens any gate. In mini-games, click <i>Grown-up skip</i> and type it.</li>
        <li>The Elf Workshop and Snow Soccer get <b>easier automatically</b> each time they lose.</li>
        <li>Progress saves automatically in this browser. Refreshing or closing is fine.</li>
        <li>Word jumble answers: ${JUMBLE.map((j) => j.answer).join(', ')} (circled letters spell <b>${ANSWERS.g3}</b>).</li>
        <li>Chess: just pressing <b>Hint</b> every move wins in about 10 moves. If he stalemates the Snow King, <b>Take back</b> fixes it.</li>
      </ul>
    </section>

    <section>
      <h2>Testing tools</h2>
      <div class="row">
        <select class="jump-stage">${WAYPOINTS.map((w, i) => `<option value="${w.id}">${i + 1}. ${w.label}</option>`).join('')}</select>
        <button class="btn small jump">Jump here (opens a new tab)</button>
        <button class="btn small ghost reset">Erase saved progress</button>
      </div>
      <p class="muted">Jumping marks everything before that point as done. <b>Erase progress before the kids play!</b></p>
    </section>

    <section><h2>Card previews</h2><p class="muted">These are the pages that print.</p></section>
  </div>`;
}

// ── Printable cards ─────────────────────────────────────────────────────────

const card = (num, title, body, cls = '') => `
  <section class="card ${cls}">
    <div class="card-inner">
      <div class="card-num">${num}</div>
      <h1 class="card-title">${title}</h1>
      ${body}
    </div>
  </section>`;

function cards() {
  return [agentLetter(), alphabetCard(), fridgeCard(), treeCard(), lakeCard(), jumbleCard(), mirrorCard(), starKeysCard()].join('');
}

function agentLetter() {
  return card(
    '0a',
    `${emo('envelope')} TOP SECRET ${emo('envelope')}`,
    `<div class="letter">
      <p>Dear Elf Agents <b>${nameList}</b>,</p>
      <p>This is <b>Jingle the Elf</b> writing from the North Pole! Some silly elves played a prank and locked up the
      <b>North Pole Ice Maze</b>. The <b>Great Gift</b> is stuck inside the Vault, and only YOU can get it out!</p>
      <p>Some of the codes you'll need are hidden <b>right here in your house</b>. The maze will give you riddles
      to help you find them.</p>
      <p>Some clues are written in secret <b>Elf Alphabet</b>. Keep the alphabet page with you at all times!</p>
      <p>Each of you has a special challenge in the maze. Work together, take turns, and help each other.</p>
      <p class="sig">Good luck, agents!<br><b>Jingle</b> ${emo('sparkles')}</p>
      <div class="practice">
        <p><b>WARM-UP!</b> Practice with your Elf Alphabet page. Can you decode my name?</p>
        ${cipherRow(PRACTICE_WORD)}
      </div>
    </div>`,
    'card-letter'
  );
}

function alphabetCard() {
  const cells = Object.entries(ALPHABET)
    .map(([l, e]) => `<div class="ab"><b>${l}</b>${emo(e)}</div>`)
    .join('');
  return card('0b', 'THE ELF ALPHABET', `<p class="card-sub">Every picture is one letter. Keep this page safe!</p><div class="alphabet">${cells}</div>`, 'card-alpha');
}

// Practice word on the welcome letter (not an answer to anything).
const PRACTICE_WORD = 'JINGLE';

const cipherRow = (text) =>
  `<div class="cipher-row">${text
    .split(' ')
    .map((word) => `<div class="cipher-word">${[...word].map((ch) => `<div class="cipher-ch">${emo(ALPHABET[ch])}<span class="blank"></span></div>`).join('')}</div>`)
    .join('')}</div>`;

function fridgeCard() {
  const row = (text) =>
    `<div class="cipher-row">${text
      .split(' ')
      .map(
        (word) =>
          `<div class="cipher-word">${[...word].map((ch) => `<div class="cipher-ch">${emo(ALPHABET[ch])}<span class="blank"></span></div>`).join('')}</div>`
      )
      .join('')}</div>`;
  return card(
    '1',
    `${emo('scroll')} SECRET ELF MESSAGE`,
    `<p class="card-sub">Use your Elf Alphabet to decode it. Write each letter on the line under its picture.</p>
     ${FRIDGE_MESSAGE.map(row).join('')}
     <p class="card-foot">Type the password into <b>GATE 1</b>!</p>`
  );
}

function treeCard() {
  const item = (x) => (['+', '×', '−'].includes(x) ? `<span class="op">${x}</span>` : emo(x));
  return card(
    '2',
    `${emo('package')} SANTA'S SACK MATH`,
    `<p class="card-sub">Each picture stands for a number. Figure out what each one is worth!</p>
     <div class="math">${TREE_MATH.lines.map((l) => `<div class="math-line">${l.items.map(item).join('')}<span class="op">=</span><b>${l.result}</b></div>`).join('')}</div>
     <div class="math-code"><p>The code for <b>GATE 2</b> is:</p>
       <div class="code-boxes">${TREE_MATH.code.map((x) => `<div class="code-box">${emo(x)}<span class="blank"></span></div>`).join('')}</div>
     </div>`
  );
}

function lakeCard() {
  const safe = new Set(LAKE.path.map(([c, r]) => `${c},${r}`));
  let grid = '';
  for (let r = 0; r < LAKE.rows; r++) {
    for (let c = 0; c < LAKE.cols; c++) {
      const s = safe.has(`${c},${r}`);
      grid += `<div class="lk ${s ? 'safe' : ''}">${s ? emo('footprints') : ''}</div>`;
    }
  }
  const marker = (col, text, cls) =>
    `<div class="lk-mark ${cls}" style="grid-template-columns: repeat(${LAKE.cols}, minmax(0, 1fr))">${Array.from({ length: LAKE.cols }, (_, c) => `<div>${c === col ? text : ''}</div>`).join('')}</div>`;
  return card(
    '3',
    `${emo('map')} MAP OF THE FROZEN LAKE`,
    `<p class="card-sub">Most of the ice is TOO THIN! Step only on the <b>footprint</b> squares.<br>
     The lake is <b>9 squares wide</b> and <b>13 squares long</b>. Count carefully!</p>
     <div class="lake-wrap">
       ${marker(LAKE.exitCol, '⬆<br><small>EXIT</small>', 'top')}
       <div class="lake" style="grid-template-columns: repeat(${LAKE.cols}, 1fr)">${grid}</div>
       ${marker(LAKE.enterCol, '⬆<br><small>START<br>(from the maze)</small>', 'bottom')}
     </div>`,
    'card-lake'
  );
}

function jumbleCard() {
  const rows = JUMBLE.map(
    (j) => `<div class="jw">
      <div class="jw-scr">${j.scrambled}</div>
      <div class="jw-boxes">${[...j.answer].map((_, i) => `<span class="jb ${i === j.circle ? 'circ' : ''}"></span>`).join('')}</div>
    </div>`
  ).join('');
  return card(
    '4',
    `${emo('puzzle')} ELF WORD JUMBLE`,
    `<p class="card-sub">The elves scrambled these Christmas words! Unscramble each one and write it in the boxes.</p>
     <div class="jumble">${rows}</div>
     <div class="jw-final"><p>Now read the <b>circled</b> letters from top to bottom. That's the secret word for <b>GATE 3</b>:</p>
     <div class="jw-boxes big">${[...ANSWERS.g3].map(() => '<span class="jb circ"></span>').join('')}</div></div>`
  );
}

function starKeysCard() {
  const where = {
    paint: `${kidName('coco')}'s Art Studio`,
    soccer: `${kidName('prescott')}'s Snow Soccer`,
    chess: `${kidName('beck')}'s Chess Lodge`,
    workshop: `${kidName('gwen')}'s Elf Workshop`,
  };
  const cells = ['paint', 'soccer', 'chess', 'workshop']
    .map(
      (g) => `<div class="starcard">
        <div class="sc-star">${STAR_KEYS[g].letter}</div>
        <div class="sc-title">SECRET STAR KEY</div>
        <div class="sc-name">${kidName(STAR_KEYS[g].kid)}</div>
        <div class="sc-note">Earned at ${where[g]}.<br>Don't show anyone until the Vault!</div>
      </div>`
    )
    .join('');
  return card(
    '6',
    `${emo('glowstar')} STAR KEYS ${emo('glowstar')}`,
    `<p class="card-sub">Grown-ups: cut along the dashed lines. Give each kid their Star Key when they win their challenge.</p>
     <div class="starcards">${cells}</div>`,
    'card-stars'
  );
}

function mirrorCard() {
  return card(
    '5',
    `<span class="mirror">${emo('mirror')} TOP SECRET ELF NOTE</span>`,
    `<div class="mirror mirror-body">
       ${MIRROR_MESSAGE.map((l) => `<p>${l}</p>`).join('')}
       <p class="sig">- Jingle</p>
     </div>`,
    'card-mirror'
  );
}
