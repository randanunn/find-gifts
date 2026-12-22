// Saved progress (localStorage) so a refresh or closed tab never loses work.
export const KEY = 'north-pole-maze-save-v1';

export function freshState() {
  return {
    started: false,
    startedAt: 0,
    finishedAt: 0,
    talkedToElf: false,
    gates: { g1: false, g2: false, g3: false, vault: false },
    games: { paint: false, soccer: false, chess: false, workshop: false },
    lakeCrossed: false,
    falls: 0,
    ornaments: [],
    hintsShown: {}, // stage -> count shown
    stageStart: {}, // stage -> timestamp
    journal: [], // {title, html}
    seen: {}, // misc flags
    explored: null, // base64 bitmap
    player: null, // {x, z, yaw}
    rev: 0, // bumped when progress is replaced/erased, so other open tabs reload
    gameFails: {}, // minigame -> losses (makes them easier)
    wrongTries: {}, // gate -> wrong codes typed
    hintsVisibleAt: {}, // stage -> when the Hint button first appeared
    hintsForced: false, // grown-up turned hints on (hold H for 5s)
  };
}

export let state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...freshState(), ...JSON.parse(raw) };
  } catch (e) {
    console.warn('Could not load save', e);
  }
  return freshState();
}

export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    /* storage full or blocked: keep playing anyway */
  }
}

export function resetState() {
  state = { ...freshState(), rev: Date.now() };
  save();
  return state;
}

export function replaceState(s) {
  state = { ...freshState(), ...s, rev: Date.now() };
  save();
}

export function addJournal(id, title, html) {
  if (state.journal.some((j) => j.id === id)) return false;
  state.journal.push({ id, title, html, at: Date.now() });
  save();
  return true;
}

export function startStage(stage) {
  if (!state.stageStart[stage]) {
    state.stageStart[stage] = Date.now();
    save();
  }
}
