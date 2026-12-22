// What the kids should be doing right now, plus hint text per stage.
import { state, save, startStage } from './state.js';
import { CONFIG } from './config.js';
import { kidName } from './puzzles.js';

export const STAGE_ORDER = ['elf', 'g1', 'paint', 'g2', 'soccer', 'lake', 'chess', 'g3', 'workshop', 'vault', 'present', 'done'];

export function currentStage(s = state) {
  if (!s.talkedToElf) return 'elf';
  if (!s.gates.g1) return 'g1';
  if (!s.games.paint) return 'paint';
  if (!s.gates.g2) return 'g2';
  if (!s.games.soccer) return 'soccer';
  if (!s.lakeCrossed) return 'lake';
  if (!s.games.chess) return 'chess';
  if (!s.gates.g3) return 'g3';
  if (!s.games.workshop) return 'workshop';
  if (!s.gates.vault) return 'vault';
  if (!s.finishedAt) return 'present';
  return 'done';
}

export function objective() {
  const k = kidName;
  return {
    elf: 'Talk to Jingle the Elf in the courtyard.',
    g1: 'Read the riddle at GATE 1, then hunt for the secret message in your REAL house!',
    paint: `Find ${k('coco')}'s Art Studio somewhere in this maze.`,
    g2: `${k('coco')}'s painting is a clue! Find the GATE 2 code in your real house.`,
    soccer: `Find ${k('prescott')}'s Snow Soccer field.`,
    lake: 'Find the map of the Frozen Lake in your real house, then cross the ice!',
    chess: `Beat the Snow King at ${k('beck')}'s Chess Lodge.`,
    g3: 'Find the GATE 3 code hidden in your real house (read the scroll!).',
    workshop: `Find ${k('gwen')}'s Elf Workshop in this maze.`,
    vault: 'Find the backwards note in your real house and open THE VAULT!',
    present: 'Walk into the Vault and open the Great Gift!',
    done: 'You did it! Merry Christmas!',
  }[currentStage()];
}

const C = CONFIG.clues;

export const HINTS = {
  g1: [
    ...C.fridge.hints,
    'Use your Elf Alphabet paper: every picture stands for one letter. Write the letters down in order.',
    'The second line of the message is the password: two words, 8 letters total.',
  ],
  g2: [
    `${kidName('coco')}'s painting showed a Christmas tree with presents under it. Look UNDER your real Christmas tree!`,
    'Line 1: three trees make 12. So what is ONE tree worth?',
    'Tree = 4. Line 2: 4 + snowman + snowman = 10, so snowman = 3.',
    'Snowman × gift = 6, so gift = 2. Bell − gift = 5, so bell = 7. Now read the code row left to right!',
  ],
  lake: [
    'There is only ONE safe path across the ice. You need a map!',
    `Did ${kidName('prescott')}'s soccer game tell you where the map is? Check your Journal (press J).`,
    ...C.bathtub.hints,
    'Hold the map with START at the bottom, the way you are walking. Count the squares as you go!',
  ],
  g3: [
    ...C.shoe.hints,
    'Unscramble each Christmas word and write it in the boxes. Start with the short ones!',
    'Read the letters in the CIRCLED boxes from top to bottom.',
    'Santa rides in it! It has 6 letters.',
  ],
  vault: [
    ...C.mirror.hints,
    'Each kid types the secret letter from their OWN Star Key. Youngest in box 1, oldest in box 4.',
    `${kidName('coco')} types in box 1, then ${kidName('prescott')} in box 2, ${kidName('beck')} in box 3, and ${kidName('gwen')} in box 4.`,
  ],
};

export function hintDelay(i) {
  const d = CONFIG.hintDelaysSec;
  if (i < d.length) return d[i];
  return d[d.length - 1] + (i - d.length + 1) * 120;
}

/** Do the kids seem stuck on this stage? */
export function isStuck(stage = currentStage()) {
  const s = CONFIG.stuckAfter;
  const start = state.stageStart[stage];
  if (start && Date.now() - start > s.minutes * 60000) return true;
  if ((state.wrongTries[stage] || 0) >= s.wrongAnswers) return true;
  if (stage === 'lake' && state.falls >= s.lakeFalls) return true;
  return false;
}

/** Should the Hint button / hint section show for this stage? */
export function hintsVisible(stage = currentStage()) {
  return state.hintsForced || isStuck(stage);
}

/** Record when hints first became visible (hint timers count from here). */
export function markHintsVisible(stage) {
  if (state.hintsVisibleAt[stage]) return false;
  state.hintsVisibleAt[stage] = Date.now();
  save();
  return true;
}

/** Hints already unlocked for a stage, and seconds until the next one. */
export function hintStatus(stage) {
  const list = HINTS[stage] || [];
  const since = state.hintsVisibleAt[stage] || Date.now();
  const elapsed = (Date.now() - since) / 1000;
  const shown = state.hintsShown[stage] || 0;
  let available = 0;
  while (available < list.length && hintDelay(available) <= elapsed) available++;
  const next = available < list.length ? Math.ceil(hintDelay(available) - elapsed) : null;
  return { list, shown, available, next };
}

export function revealHint(stage) {
  const st = hintStatus(stage);
  if (st.shown < st.available) {
    state.hintsShown[stage] = st.shown + 1;
    save();
    return true;
  }
  return false;
}

// ── Grown-up testing helper: jump to the start of any stage ──────────────────
export const STAGE_SPOTS = {
  elf: { x: 5, y: 32, yaw: 0 },
  g1: { x: 9, y: 29, yaw: -Math.PI / 2 },
  paint: { x: 11, y: 29, yaw: -Math.PI / 2 },
  g2: { x: 27, y: 23, yaw: -Math.PI / 2 },
  soccer: { x: 29, y: 23, yaw: -Math.PI / 2 },
  lake: { x: 41, y: 20, yaw: 0 },
  chess: { x: 38, y: 5, yaw: 0 },
  g3: { x: 37, y: 3, yaw: Math.PI / 2 },
  workshop: { x: 35, y: 3, yaw: Math.PI / 2 },
  vault: { x: 11, y: 5, yaw: Math.PI / 2 },
  present: { x: 9, y: 5, yaw: Math.PI / 2 },
  done: { x: 9, y: 5, yaw: Math.PI / 2 },
};

// Grown-up "jump to" list. `stage` sets progress (everything before it done);
// `at` is a grid spot, or { station } to stand right in front of a challenge.
const W_ = -Math.PI / 2; // facing east
export const WAYPOINTS = [
  { id: 'start', label: 'Start: courtyard (talk to Jingle)', stage: 'elf', at: { x: 5, y: 32, yaw: 0 } },
  { id: 'g1', label: 'In front of Gate 1', stage: 'g1', at: { x: 9, y: 29, yaw: W_ } },
  { id: 'inside-g1', label: 'Inside Gate 1 (Maze A)', stage: 'paint', at: { x: 11, y: 29, yaw: W_ } },
  { id: 'paint', label: `${kidName('coco')}'s Art Studio (paint-by-number)`, stage: 'paint', at: { station: 'paint' } },
  { id: 'g2', label: 'In front of Gate 2', stage: 'g2', at: { x: 27, y: 23, yaw: W_ } },
  { id: 'inside-g2', label: 'Inside Gate 2 (Maze B)', stage: 'soccer', at: { x: 29, y: 23, yaw: W_ } },
  { id: 'soccer', label: `${kidName('prescott')}'s Snow Soccer`, stage: 'soccer', at: { station: 'soccer' } },
  { id: 'lake', label: 'Frozen Lake shore', stage: 'lake', at: { x: 41, y: 20, yaw: 0 } },
  { id: 'after-lake', label: 'After the Frozen Lake (Chess Lodge room)', stage: 'chess', at: { x: 38, y: 5, yaw: 0 } },
  { id: 'chess', label: `${kidName('beck')}'s Chess Lodge`, stage: 'chess', at: { station: 'chess' } },
  { id: 'g3', label: 'In front of Gate 3', stage: 'g3', at: { x: 37, y: 3, yaw: Math.PI / 2 } },
  { id: 'inside-g3', label: 'Inside Gate 3 (Maze C)', stage: 'workshop', at: { x: 35, y: 3, yaw: Math.PI / 2 } },
  { id: 'workshop', label: `${kidName('gwen')}'s Elf Workshop`, stage: 'workshop', at: { station: 'workshop' } },
  { id: 'vault', label: 'In front of the Vault', stage: 'vault', at: { x: 11, y: 5, yaw: Math.PI / 2 } },
  { id: 'present', label: 'Inside the Vault (open the Great Gift)', stage: 'present', at: { x: 6, y: 5, yaw: Math.PI / 2 } },
  { id: 'done', label: 'After the finale (secret passage open)', stage: 'done', at: { x: 5, y: 8, yaw: Math.PI } },
];

/** Grid spot for a waypoint. Challenges: the open cell the prop faces, looking at it. */
export function waypointSpot(map, wp) {
  if (!wp.at.station) return wp.at;
  const st = map.stations.find((s) => s.id === wp.at.station);
  // same neighbor order the 3D prop uses to pick which way it faces
  for (const [dx, dy] of [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ]) {
    const x = st.x + dx,
      y = st.y + dy;
    if (map.get(x, y) !== 0 && !map.blocked.has(`${x},${y}`)) {
      return { x, y, yaw: Math.atan2(dx, dy) }; // face back toward the station
    }
  }
  return { x: st.x, y: st.y + 1, yaw: 0 };
}

export function applyWaypoint(s, map, id) {
  const wp = WAYPOINTS.find((w) => w.id === id);
  applyStage(s, wp.stage);
  s.player = { ...waypointSpot(map, wp), grid: true };
  return s;
}

export function applyStage(s, stage) {
  const i = STAGE_ORDER.indexOf(stage);
  const reached = (st) => STAGE_ORDER.indexOf(st) < i;
  s.started = true;
  s.startedAt = s.startedAt || Date.now();
  s.talkedToElf = reached('elf');
  s.gates = { g1: reached('g1'), g2: reached('g2'), g3: reached('g3'), vault: reached('vault') };
  s.games = { paint: reached('paint'), soccer: reached('soccer'), chess: reached('chess'), workshop: reached('workshop') };
  s.lakeCrossed = reached('lake');
  s.finishedAt = reached('present') ? Date.now() : 0;
  s.player = { ...STAGE_SPOTS[stage], grid: true };
  s.stageStart = {};
  s.hintsShown = {};
  s.hintsVisibleAt = {};
  s.wrongTries = {};
  return s;
}
