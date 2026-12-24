import './style.css';
import { CONFIG } from './config.js';
import { state, save, resetState, addJournal, startStage, replaceState, KEY } from './state.js';
import { buildMap, CELL, T } from './world/map.js';
import { World, cellCenter, QUALITY } from './world/scene.js';
import { Player } from './world/player.js';
import { Minimap } from './ui/minimap.js';
import { openPanel, closePanel, panelOpen, toast, shake, confetti, fireworks, $, h } from './ui/ui.js';
import { sfx, unlockAudio, startMusic, toggleMusic, isMusicOff } from './audio.js';
import { emo } from './emoji.js';
import { ANSWERS, STAR_KEYS, normalize, kidName } from './puzzles.js';
import { currentStage, objective, hintStatus, revealHint, applyStage, hintsVisible, markHintsVisible } from './progress.js';
import * as paintGame from './games/paint.js';
import * as soccerGame from './games/soccer.js';
import * as chessGame from './games/chess.js';
import * as workshopGame from './games/workshop.js';
import { renderGrownups } from './grownups.js';

if (location.hash === '#grownups') {
  renderGrownups();
} else {
  boot();
}
window.addEventListener('hashchange', () => location.reload());

function boot() {
  // If the grown-up page (another tab) jumps to a stage or erases progress,
  // reload this tab so it doesn't overwrite that with its own autosave.
  const loadedRev = state.rev || 0;
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try {
      if ((JSON.parse(e.newValue).rev || 0) > loadedRev) location.reload();
    } catch {
      /* ignore */
    }
  });

  const map = buildMap();
  const app = document.getElementById('app');
  // Graphics level: remembered per computer; starts on Pretty and steps down
  // automatically if this computer can't keep up.
  const GFX_KEY = 'north-pole-maze-gfx';
  const params = new URLSearchParams(location.search);
  let gfx = params.get('gfx') || localStorage.getItem(GFX_KEY) || 'high';
  const world = new World(map, app, gfx);
  gfx = world.quality;
  const gpu = world.gpuInfo();
  console.info('[graphics]', gfx, gpu.name);
  const gateAt = new Map(map.gates.map((g) => [`${g.x},${g.y}`, g]));
  const isSolid = (x, y) => {
    const t = map.get(x, y);
    if (t === T.WALL) return true;
    const k = `${x},${y}`;
    if (map.blocked.has(k)) return true;
    const g = gateAt.get(k);
    return !!(g && !state.gates[g.id]);
  };
  const player = new Player(map, isSolid);
  player.attachMouseLook(world.renderer.domElement);
  player.onStep = () => sfx.step();

  // ── HUD ──────────────────────────────────────────────────────────────────
  const hud = $('#hud');
  hud.innerHTML = `
    <div class="hud-keys"></div>
    <div class="hud-obj"></div>
    <div class="hud-map"><canvas></canvas></div>
    <div class="hud-prompt hidden"></div>
    <div class="hud-btns">
      <button data-act="journal" title="Journal (J)">${emo('scroll')}<span>Journal</span></button>
      <button data-act="hint" title="Hints" class="hidden">${emo('bulb')}<span>Hint</span></button>
      <button data-act="help" title="Help (H)">${emo('map')}<span>Controls</span></button>
      <button data-act="music" title="Music on/off (M)" class="${isMusicOff() ? 'off' : ''}">${emo('notes')}<span>Music</span></button>
      <button data-act="fullscreen" title="Full screen (F)">${fsIcon()}<span>Full screen</span></button>
    </div>
    <div class="touchpad hidden">
      <button data-t="up">▲</button><button data-t="left">◀</button><button data-t="right">▶</button><button data-t="down">▼</button>
      <button data-t="act" class="tact">GO</button>
    </div>`;
  const minimap = new Minimap($('.hud-map canvas', hud), map);
  minimap.load(state.explored);

  hud.querySelector('.hud-btns').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    sfx.click();
    ({ journal: showJournal, hint: showHintsForStage, help: showHelp, music: doMusic, fullscreen: toggleFullscreen })[b.dataset.act]();
  });

  // The Hint button only shows when the kids seem stuck, or when a grown-up
  // holds H for 5 seconds.
  const hintBtn = hud.querySelector('[data-act=hint]');
  function updateHintButton() {
    const stage = currentStage();
    const show = hintsVisible(stage) && stage !== 'done';
    if (show && markHintsVisible(stage) && !state.hintsForced && mode === 'play') {
      toast(`${emo('bulb')} Need a little help? A <b>Hint</b> button just appeared!`, 5000);
      sfx.pop();
    }
    if (show && hintBtn.classList.contains('hidden')) {
      hintBtn.classList.remove('hidden');
      hintBtn.classList.add('glow');
      setTimeout(() => hintBtn.classList.remove('glow'), 6000);
    }
    if (!show) hintBtn.classList.add('hidden');
  }

  function toggleForcedHints() {
    state.hintsForced = !state.hintsForced;
    save();
    updateHintButton();
    sfx.click();
    toast(state.hintsForced ? `${emo('bulb')} Grown-up mode: Hint button <b>ON</b>` : `${emo('bulb')} Grown-up mode: Hint button <b>OFF</b>`, 3000);
  }

  // Tap H = controls screen. Hold H for 5 seconds = toggle the Hint button.
  const typing = (e) => e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
  let hHold = null;
  let hFired = false;
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() !== 'h' || e.repeat || typing(e)) return;
    hFired = false;
    clearTimeout(hHold);
    hHold = setTimeout(() => {
      hFired = true;
      toggleForcedHints();
    }, 5000);
  });
  window.addEventListener('keyup', (e) => {
    if (e.key.toLowerCase() !== 'h') return;
    const wasHolding = hHold !== null;
    clearTimeout(hHold);
    hHold = null;
    if (wasHolding && !hFired && mode === 'play' && !panelOpen() && !typing(e)) showHelp();
  });
  window.addEventListener('blur', () => {
    clearTimeout(hHold);
    hHold = null;
  });

  function doMusic() {
    const off = toggleMusic();
    hud.querySelector('[data-act=music]').classList.toggle('off', off);
    toast(`${emo('notes')} Music ${off ? 'off' : 'on'}`, 1500);
  }

  function updateHud() {
    const keys = ['paint', 'soccer', 'chess', 'workshop'];
    hud.querySelector('.hud-keys').innerHTML =
      `<div class="hk-title">${emo('key')} Star Keys</div>` +
      keys
        .map((g) => {
          const sk = STAR_KEYS[g];
          const has = state.games[g];
          return `<div class="hk ${has ? 'has' : ''}"><span class="hk-star"></span>${kidName(sk.kid)}</div>`;
        })
        .join('') +
      `<div class="hk-orn ${state.ornaments.length >= map.ornaments.length ? 'all' : ''}">${emo('sparkles')} Ornaments: ${state.ornaments.length}/${map.ornaments.length}</div>`;
    hud.querySelector('.hud-obj').innerHTML = `${emo('scroll')} <b>Goal:</b> ${objective()}`;
    updateHintButton();
  }

  // Touch controls for tablets
  if (matchMedia('(pointer: coarse)').matches) {
    const tp = hud.querySelector('.touchpad');
    tp.classList.remove('hidden');
    const set = (t, on) => {
      if (t === 'up') player.touch.fwd = on ? 1 : 0;
      if (t === 'down') player.touch.fwd = on ? -1 : 0;
      if (t === 'left') player.touch.turn = on ? 1 : 0;
      if (t === 'right') player.touch.turn = on ? -1 : 0;
      if (t === 'act' && on) interact();
    };
    tp.querySelectorAll('button').forEach((b) => {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        set(b.dataset.t, true);
      });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => b.addEventListener(ev, () => set(b.dataset.t, false)));
    });
  }

  // ── Restore world state ──────────────────────────────────────────────────
  for (const [id, open] of Object.entries(state.gates)) if (open) world.openGate(id, true);
  for (const [id, done] of Object.entries(state.games)) if (done) markStationDone(id);
  for (const id of state.ornaments) world.collectOrnament(id);
  if (state.finishedAt) {
    world.vault.lid.visible = false;
    map.openPassage();
    world.openPassage(true);
  }

  function revealPassage() {
    if (world.passageOpening > 0) return;
    map.openPassage();
    world.openPassage();
    sfx.door();
    toast(`${emo('sparkles')} A <b>secret passage</b> opened in the Vault, back to the courtyard!`, 6000);
    addJournal(
      'passage',
      'The Secret Passage',
      '<p>When the Great Gift opened, a hedge in the Vault sank into the snow. It\'s a shortcut straight back to the courtyard where you started. Keep exploring and find all the ornaments!</p>'
    );
  }

  function placeFromState() {
    const p = state.player;
    if (p?.grid) player.place(p.x, p.y, p.yaw);
    else if (p) {
      player.x = p.x;
      player.z = p.z;
      player.yaw = p.yaw;
    } else player.place(map.start.x, map.start.y, map.start.yaw);
  }
  placeFromState();

  // ── Interactables ────────────────────────────────────────────────────────
  const interactables = [
    { kind: 'elf', ...map.elf, label: () => 'Talk to Jingle the Elf', act: talkToElf },
    ...map.gates.map((g) => ({
      kind: 'gate',
      ...g,
      label: () => (g.id === 'vault' ? 'Open THE VAULT' : `Unlock ${g.label}`),
      active: () => !state.gates[g.id],
      act: () => openGate(g),
    })),
    ...map.stations.map((s) => ({
      kind: 'station',
      ...s,
      label: () => (state.games[s.id] ? `${stationTitle(s.id)}: clue / play again` : `Play ${stationTitle(s.id)}`),
      act: () => (state.games[s.id] ? showStationClue(s.id) : startMinigame(s.id)),
    })),
    {
      kind: 'present',
      ...map.vaultPresent,
      label: () => (state.finishedAt ? 'See your victory message' : 'Open the Great Gift!'),
      active: () => state.gates.vault,
      act: finale,
    },
  ];
  let nearby = null;

  function findNearby() {
    let best = null,
      bestD = 3.1;
    const fx = -Math.sin(player.yaw),
      fz = -Math.cos(player.yaw);
    for (const it of interactables) {
      if (it.active && !it.active()) continue;
      const c = cellCenter(it.x, it.y);
      const dx = c.x - player.x,
        dz = c.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d > bestD) continue;
      const facing = (dx * fx + dz * fz) / (d || 1);
      if (d > 1.2 && facing < 0.35) continue;
      best = it;
      bestD = d;
    }
    return best;
  }

  function interact() {
    if (mode !== 'play' || panelOpen()) return;
    if (nearby) {
      sfx.click();
      nearby.act();
    }
  }

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (mode !== 'play') return;
    const k = e.key.toLowerCase();
    if ((k === 'enter' || k === ' ') && !panelOpen()) {
      e.preventDefault();
      interact();
    } else if (k === 'j' && !panelOpen()) showJournal();
    else if (k === 'm') doMusic();
    else if (k === 'f' && !panelOpen()) toggleFullscreen();
  });

  // ── Elf ──────────────────────────────────────────────────────────────────
  function talkToElf() {
    const names = Object.values(CONFIG.kids).map((k) => k.name);
    const list = names.slice(0, -1).join(', ') + ' & ' + names.at(-1);
    const intro = `
      <p>Hi-ho, <b>${list}</b>! I'm <b>Jingle</b>, Santa's helper elf.</p>
      <p>Some silly elves played a prank: they locked up the <b>North Pole Ice Maze</b>, and the <b>Great Gift</b> is stuck in the Vault at the very end! Can you help me get it back?</p>
      <ul class="rules">
        <li>${emo('lock')} Some gates need secret codes that are hidden in your <b>REAL house</b>. Read the gate's riddle, then go hunting!</li>
        <li>${emo('key')} Each of you has a special challenge: <b>${kidName('coco')}'s Art Studio</b>, <b>${kidName('prescott')}'s Snow Soccer</b>, <b>${kidName('beck')}'s Chess Lodge</b> and <b>${kidName('gwen')}'s Elf Workshop</b>. Win one to earn a <b>Star Key</b> (a grown-up will hand it to you, so keep it secret!).</li>
        <li>${emo('envelope')} Keep your <b>Elf Alphabet</b> paper safe. You'll need it to read secret elf messages!</li>
        <li>${emo('scroll')} Everything you learn goes in your <b>Journal</b> (press <kbd>J</kbd>). If you get really stuck, a <b>Hint</b> button will appear.</li>
        <li>${emo('sparkles')} Grab any glowing <b>ornaments</b> you find. Can you find them all?</li>
      </ul>
      <p><b>Take turns driving!</b> Swap who's on the keyboard at every gate.</p>
      <p class="center"><b>Your first stop: GATE 1</b>, through the courtyard to the east! ${emo('elf')}</p>`;
    openPanel(`<h2>${emo('elf')} Jingle the Elf</h2>${intro}<p class="center"><button class="btn big ok">Let's go!</button></p>`, {
      cls: 'story',
      onClose: () => {
        if (!state.talkedToElf) {
          state.talkedToElf = true;
          startStage('g1');
          save();
          updateHud();
          toast(`${emo('scroll')} Jingle's instructions were added to your Journal`);
        }
      },
    }).querySelector('.ok').onclick = closePanel;
    addJournal('intro', "Jingle's Instructions", intro);
    sfx.jingle();
  }

  // ── Gates ────────────────────────────────────────────────────────────────
  const C = CONFIG.clues;
  const riddleHTML = (txt) => `<blockquote class="riddle">${txt.replace(/\n/g, '<br>')}</blockquote>`;

  function gateBody(g) {
    if (g.id === 'g1')
      return `<p>The password for Gate 1 is hidden in your <b>REAL house</b>! Solve this riddle to find it:</p>
        ${riddleHTML(C.fridge.riddle)}`;
    if (g.id === 'g2')
      return state.games.paint
        ? `<p>Gate 2 needs a <b>4-number code</b>.</p>
           <blockquote class="riddle">${kidName('coco')}'s painting showed a <b>Christmas tree with presents underneath</b>. The code is hiding in the same place in your real house!</blockquote>`
        : `<p>Gate 2 needs a <b>4-number code</b>... but where is it?</p>
           <blockquote class="riddle">Every masterpiece holds a clue! Find <b>${kidName('coco')}'s Art Studio</b> somewhere in this maze.</blockquote>`;
    if (g.id === 'g3')
      return state.games.chess
        ? `<p>Gate 3 needs a <b>secret word</b>. The Snow King's scroll said:</p>${riddleHTML(C.shoe.riddle)}`
        : `<p>Gate 3 needs a <b>secret word</b>.</p><blockquote class="riddle">Only a chess champion can learn where it's hidden. Win at <b>${kidName('beck')}'s Chess Lodge</b> first!</blockquote>`;
    if (g.id === 'vault') {
      // Never show the letters: each kid has their own printed Star Key.
      const keys = ['workshop', 'chess', 'paint', 'soccer']; // not in age order, on purpose
      const chips = keys
        .map((k) => `<div class="keychip ${state.games[k] ? '' : 'missing'}"><b>${state.games[k] ? '✓' : '?'}</b><span>${kidName(STAR_KEYS[k].kid)}</span></div>`)
        .join('');
      return `<p>The Vault opens with the <b>secret letters on your four Star Keys</b>. Each Star Key holder types their own letter. No peeking!</p>
        <div class="keychips">${chips}</div>
        ${
          state.games.workshop
            ? `<p>But who goes in which box? Twinkle's blanket note said:</p>${riddleHTML(C.mirror.riddle)}`
            : `<blockquote class="riddle">You need all four Star Keys first!</blockquote>`
        }`;
    }
  }

  function openGate(g) {
    const stage = g.id;
    if (g.id === 'g1') addJournal('g1', 'Gate 1 Riddle', riddleHTML(C.fridge.riddle));
    if (g.id === 'vault') return openVault(g);
    const body = openPanel(
      `<h2>${emo(g.id === 'vault' ? 'key' : 'lock')} ${g.label}</h2>
      ${gateBody(g)}
      <form class="codeform" autocomplete="off">
        <input class="code" placeholder="${g.id === 'g2' ? 'Type the 4 numbers' : 'Type the password'}" spellcheck="false" autocapitalize="characters">
        <button class="btn">Unlock ${emo('unlock')}</button>
      </form>
      <div class="gate-msg"></div>
      <div class="hints"></div>`,
      { cls: 'gate' }
    );
    const input = body.querySelector('.code');
    setTimeout(() => input.focus(), 50);
    renderHints(body.querySelector('.hints'), stage);
    body.querySelector('.codeform').addEventListener('submit', (e) => {
      e.preventDefault();
      const v = normalize(input.value);
      if (!v) return;
      if (v === ANSWERS[g.id] || v === normalize(CONFIG.masterCode)) {
        closePanel();
        unlockGate(g);
      } else {
        const msgs = ['Not quite! The elves giggle.', 'Nope! Try again.', 'Hmm, that\'s not it. Double-check your clue!', 'So close... or maybe not! Try again.'];
        body.querySelector('.gate-msg').textContent = msgs[Math.floor(Math.random() * msgs.length)];
        if (stage === currentStage()) {
          state.wrongTries[stage] = (state.wrongTries[stage] || 0) + 1;
          save();
          updateHintButton();
        }
        shake(input);
        input.select();
      }
    });
  }

  // The Vault: four secret boxes. Each kid types the letter from their own
  // printed Star Key; it shows as a star so nobody else sees it.
  function openVault(g) {
    const n = ANSWERS.vault.length;
    const body = openPanel(
      `<h2>${emo('key')} ${g.label}</h2>
      ${gateBody(g)}
      <form class="vaultform" autocomplete="off">
        <div class="skboxes">${Array.from({ length: n }, (_, i) => `<label class="skbox"><input data-i="${i}" maxlength="2" spellcheck="false" autocapitalize="characters" aria-label="Box ${i + 1}"><span>Box ${i + 1}</span></label>`).join('')}</div>
        <p class="center"><button class="btn big">Open the Vault ${emo('unlock')}</button></p>
      </form>
      <div class="gate-msg center"></div>
      <div class="hints"></div>
      <p class="center"><button class="linkish grownup-code">Grown-up code</button></p>`,
      { cls: 'gate' }
    );
    const inputs = [...body.querySelectorAll('.skbox input')];
    const letters = Array(n).fill('');
    const show = () => inputs.forEach((el, i) => (el.value = letters[i] ? '★' : ''));
    inputs.forEach((el, i) => {
      el.addEventListener('input', () => {
        const ch = normalize(el.value.replace(/★/g, '')).slice(-1);
        letters[i] = ch;
        show();
        if (ch && i < n - 1) inputs[i + 1].focus();
      });
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace') {
          e.preventDefault();
          if (letters[i]) letters[i] = '';
          else if (i > 0) {
            letters[i - 1] = '';
            inputs[i - 1].focus();
          }
          show();
        }
      });
      el.addEventListener('focus', () => el.select());
    });
    setTimeout(() => inputs[0].focus(), 50);
    renderHints(body.querySelector('.hints'), 'vault');
    body.querySelector('.vaultform').addEventListener('submit', (e) => {
      e.preventDefault();
      if (letters.some((l) => !l)) {
        body.querySelector('.gate-msg').textContent = 'Every box needs a letter!';
        return;
      }
      if (letters.join('') === ANSWERS.vault) {
        closePanel();
        unlockGate(g);
        return;
      }
      body.querySelector('.gate-msg').textContent = "The Vault didn't budge. Check the order in the backwards note!";
      if (currentStage() === 'vault') {
        state.wrongTries.vault = (state.wrongTries.vault || 0) + 1;
        save();
        updateHintButton();
      }
      shake(body.querySelector('.skboxes'));
      letters.fill('');
      show();
      inputs[0].focus();
    });
    body.querySelector('.grownup-code').addEventListener('click', () => {
      const v = prompt('Grown-ups: type the master code to open the Vault');
      if (v && normalize(v) === normalize(CONFIG.masterCode)) {
        closePanel();
        unlockGate(g);
      }
    });
  }

  function unlockGate(g) {
    state.gates[g.id] = true;
    save();
    world.openGate(g.id);
    sfx.door();
    sfx.success();
    toast(`${emo('unlock')} <b>${g.label}</b> is open!`);
    if (g.id === 'g1') startStage('paint');
    if (g.id === 'g2') startStage('soccer');
    if (g.id === 'vault') {
      confetti(2500);
      toast(`${emo('gift')} Walk inside and open the Great Gift!`, 5000);
    }
    updateHud();
  }

  function renderHints(el, stage) {
    const draw = () => {
      if (!el.isConnected) return clearInterval(timer);
      // Only show hints for the step they're actually on, and only once they seem stuck.
      if (stage !== currentStage() || !hintsVisible(stage)) {
        el.innerHTML = '';
        return;
      }
      markHintsVisible(stage);
      const st = hintStatus(stage);
      const shown = st.list.slice(0, st.shown);
      el.innerHTML =
        (shown.length ? `<ol class="hintlist">${shown.map((x) => `<li>${x}</li>`).join('')}</ol>` : '') +
        (st.shown < st.available
          ? `<button class="btn small ghost gethint">${emo('bulb')} Show a hint (${st.shown + 1} of ${st.list.length})</button>`
          : st.next !== null
            ? `<div class="hintwait">${emo('clock')} Next hint unlocks in ${fmt(st.next)}</div>`
            : '');
      el.querySelector('.gethint')?.addEventListener('click', () => {
        revealHint(stage);
        sfx.click();
        draw();
      });
    };
    const timer = setInterval(draw, 1000);
    draw();
  }

  function showHintsForStage() {
    const stage = currentStage();
    const named = { g1: 'Gate 1', g2: 'Gate 2', lake: 'The Frozen Lake', g3: 'Gate 3', vault: 'The Vault' };
    if (!named[stage]) {
      openPanel(
        `<h2>${emo('bulb')} Hints</h2><p><b>Goal:</b> ${objective()}</p>
         <p>Use the <b>map</b> in the top corner: yellow dots are challenges and red dots are locked gates. Every challenge has a big green sign and a warm glow, but you have to find your way to it!</p>`,
        { cls: 'small' }
      );
      return;
    }
    const body = openPanel(`<h2>${emo('bulb')} Hints: ${named[stage]}</h2><p><b>Goal:</b> ${objective()}</p><div class="hints"></div>`, {
      cls: 'small',
    });
    renderHints(body.querySelector('.hints'), stage);
  }

  // ── Stations / mini-games ────────────────────────────────────────────────
  function stationTitle(id) {
    return { paint: `${kidName('coco')}'s Art Studio`, soccer: `${kidName('prescott')}'s Snow Soccer`, chess: `${kidName('beck')}'s Chess Lodge`, workshop: `${kidName('gwen')}'s Elf Workshop` }[id];
  }

  const GAMES = { paint: paintGame, soccer: soccerGame, chess: chessGame, workshop: workshopGame };
  let destroyGame = null;

  function startMinigame(id) {
    const sk = STAR_KEYS[id];
    const name = kidName(sk.kid);
    mode = 'minigame';
    player.enabled = false;
    const wrap = h(`<div class="mg-wrap"><div class="mg-card">
      <div class="mg-bar"><span class="mg-who">${emo('star')} ${name}'s challenge! ${name} takes the controls. Everyone else can cheer!</span>
      <span><button class="btn small ghost mg-skip">Grown-up skip</button> <button class="btn small mg-close">✕ Leave</button></span></div>
      <div class="mg"></div></div></div>`);
    $('#overlay').appendChild(wrap);
    const root = wrap.querySelector('.mg');
    const close = () => {
      destroyGame?.();
      destroyGame = null;
      stopFit();
      wrap.remove();
      mode = 'play';
      player.enabled = true;
    };
    const replay = state.games[id]; // already won before: just for fun
    const win = () => {
      close();
      if (replay) {
        confetti(2500);
        sfx.success();
        toast(`${emo('trophy')} You did it again, ${name}! (Your Star Key is already earned.)`, 4000);
      } else completeStation(id);
    };
    destroyGame = GAMES[id].mount(root, {
      kidName: name,
      fails: state.gameFails[id] || 0,
      onWin: win,
      onFail: () => {
        state.gameFails[id] = (state.gameFails[id] || 0) + 1;
        save();
      },
    });
    const stopFit = fitToScreen(wrap.querySelector('.mg-card'));
    wrap.querySelector('.mg-close').onclick = close;
    wrap.querySelector('.mg-skip').onclick = () => {
      const v = prompt('Grown-ups: type the master code to skip this challenge');
      if (v && normalize(v) === normalize(CONFIG.masterCode)) win();
    };
    const esc = (e) => {
      if (e.key === 'Escape' && wrap.isConnected) {
        close();
        window.removeEventListener('keydown', esc);
      }
    };
    window.addEventListener('keydown', esc);
  }

  const STATION_CLUES = {
    paint: () => ({
      title: `${kidName('coco')}'s Magic Painting`,
      html: `<p>The magic painting is finished... it's a <b>Christmas tree with presents underneath!</b></p>
        <p>That's a clue! Look <b>under your REAL Christmas tree</b> for the code to <b>Gate 2</b>.</p>`,
    }),
    soccer: () => ({
      title: "Frosty's Soggy Note",
      html: `<p>Frosty the goalie was so surprised that a soggy note fell out of his hat:</p>${riddleHTML(C.bathtub.riddle)}
        <p>You'll need that map to cross the <b>Frozen Lake</b> (it's past this maze, through the opening at the top).</p>`,
    }),
    chess: () => ({
      title: "The Snow King's Scroll",
      html: `<p>The Snow King tipped over, and a tiny scroll rolled out:</p>${riddleHTML(C.shoe.riddle)}
        <p>It holds the secret word for <b>Gate 3</b>.</p>`,
    }),
    workshop: () => ({
      title: "Twinkle's Blanket Note",
      html: `<p>Baby Twinkle is fast asleep, and tucked in her blanket is a note:</p>${riddleHTML(C.mirror.riddle)}
        <p>It tells you how to open <b>THE VAULT</b> (west of the workshop).</p>`,
    }),
  };

  function markStationDone(id) {
    world.completeStation(id);
    if (id === 'paint') world.stationObjs.paint.group.userData.reveal?.();
  }

  function completeStation(id) {
    state.games[id] = true;
    const next = { paint: 'g2', soccer: 'lake', chess: 'g3', workshop: 'vault' }[id];
    startStage(next);
    save();
    markStationDone(id);
    const sk = STAR_KEYS[id];
    const clue = STATION_CLUES[id]();
    addJournal(id, clue.title, clue.html);
    confetti();
    sfx.bigWin();
    const body = openPanel(
      `<div class="starkey-reveal">
        <div class="big-star">${emo('sparkles')}</div>
        <h2>${kidName(sk.kid)} earned a Star Key!</h2>
        <p class="handoff">${emo('star')} <b>${kidName(sk.kid)}, go find a grown-up to get your Star Key!</b><br>
        It has a <b>secret letter</b> on it. Don't show anyone. You'll need it at the very end!</p>
      </div>
      <h3>${emo('scroll')} ${clue.title}</h3>${clue.html}
      <p class="center"><button class="btn big ok">Got it!</button></p>`,
      { cls: 'win' }
    );
    body.querySelector('.ok').onclick = closePanel;
    updateHud();
  }

  function showStationClue(id) {
    const clue = STATION_CLUES[id]();
    const body = openPanel(
      `<h2>${emo('scroll')} ${clue.title}</h2>${clue.html}
      <div class="panel-actions"><button class="btn big again">${emo('party')} Play ${stationTitle(id)} again</button>
      <button class="btn small ghost done">Close</button></div>`,
      { cls: 'small' }
    );
    body.querySelector('.again').onclick = () => {
      closePanel();
      startMinigame(id);
    };
    body.querySelector('.done').onclick = closePanel;
  }

  // ── Journal / help ───────────────────────────────────────────────────────
  function showJournal() {
    const entries = state.journal.length
      ? state.journal
          .slice()
          .reverse()
          .map((j) => `<details ${j === state.journal.at(-1) ? 'open' : ''}><summary>${j.title}</summary><div>${j.html}</div></details>`)
          .join('')
      : '<p>Nothing yet. Go talk to Jingle!</p>';
    openPanel(`<h2>${emo('scroll')} Elf Agent Journal</h2><p class="muted">Newest first. Click a title to open it.</p><div class="journal">${entries}</div>`, {
      cls: 'journal-panel',
    });
  }

  function showHelp() {
    openPanel(
      `<h2>${emo('map')} How to Play</h2>
      <table class="controls">
        <tr><td><kbd>↑</kbd> <kbd>W</kbd></td><td>Walk forward</td></tr>
        <tr><td><kbd>↓</kbd> <kbd>S</kbd></td><td>Walk backward</td></tr>
        <tr><td><kbd>←</kbd> <kbd>→</kbd> <kbd>A</kbd> <kbd>D</kbd></td><td>Turn left / right</td></tr>
        <tr><td><kbd>Q</kbd> <kbd>E</kbd></td><td>Step sideways</td></tr>
        <tr><td><kbd>Shift</kbd></td><td>Run</td></tr>
        <tr><td><kbd>Space</kbd> / <kbd>Enter</kbd></td><td>Talk, unlock, play</td></tr>
        <tr><td><kbd>J</kbd></td><td>Journal (all your clues)</td></tr>
        <tr><td><kbd>H</kbd></td><td>This help screen</td></tr>
        <tr><td><kbd>M</kbd></td><td>Music on/off</td></tr>
        <tr><td><kbd>F</kbd></td><td>Full screen on/off</td></tr>
        <tr><td>Click &amp; drag</td><td>Look around</td></tr>
      </table>
      <p>The <b>map</b> (top right) fills in as you explore. <span class="legend y"></span> challenge &nbsp; <span class="legend r"></span> locked gate &nbsp; <span class="legend g"></span> done &nbsp; <span class="legend p"></span> ornament</p>
      <div class="gfx-row"><b>Graphics:</b> ${Object.entries(QUALITY)
        .map(([k, q]) => `<button class="btn small ${k === gfx ? '' : 'ghost'}" data-gfx="${k}">${q.label}</button>`)
        .join('')}</div>
      <p class="muted">Choppy or laggy? Pick <b>Fast</b> or <b>Fastest</b>.</p>
      <p class="muted">Your progress saves automatically. You can close the browser and come back.</p>`,
      { cls: 'small' }
    );
    document.querySelectorAll('[data-gfx]').forEach((b) =>
      b.addEventListener('click', () => {
        setGfx(b.dataset.gfx, true);
        document.querySelectorAll('[data-gfx]').forEach((x) => x.classList.toggle('ghost', x.dataset.gfx !== gfx));
      })
    );
  }

  // ── Graphics level ───────────────────────────────────────────────────────
  function setGfx(level, manual = false) {
    gfx = level;
    world.setQuality(level);
    localStorage.setItem(GFX_KEY, level);
    if (manual) localStorage.setItem(GFX_KEY + '-manual', '1');
  }
  const gfxManual = () => localStorage.getItem(GFX_KEY + '-manual') === '1';

  // Watch the frame rate while playing; if this computer is struggling, step
  // down a graphics level (Pretty → Fast → Fastest) and remember it.
  const perf = { frames: 0, time: 0, bad: 0, warm: 0 };
  function watchPerformance(rawDt) {
    if (gfxManual() || gfx === 'lowest' || document.hidden) return;
    if (rawDt > 0.5) return; // tab was in the background / paused
    perf.warm += rawDt;
    if (perf.warm < 3) return; // let things settle after loading
    perf.frames++;
    perf.time += rawDt;
    if (perf.time < 2.5) return;
    const fps = perf.frames / perf.time;
    perf.frames = perf.time = 0;
    perf.bad = fps < 40 ? perf.bad + 1 : 0;
    if (perf.bad >= 2) {
      perf.bad = 0;
      perf.warm = 0;
      const next = gfx === 'high' ? 'low' : 'lowest';
      setGfx(next);
      toast(`${emo('sparkles')} Switched to <b>${QUALITY[next].label}</b> graphics so the game runs smoother.`, 4000);
    }
  }

  function softwareWarning() {
    if (!gpu.software || state.seen.swWarn) return;
    state.seen.swWarn = true;
    save();
    if (!gfxManual()) setGfx('lowest');
    openPanel(
      `<h2>${emo('bulb')} This browser is running slow mode</h2>
      <p>The browser is drawing the game <b>without the computer's graphics chip</b>, so it will be laggy. A grown-up can fix it in about a minute:</p>
      <ol>
        <li>Open <b>Settings</b> in Chrome or Edge.</li>
        <li>Go to <b>System</b> (Edge: <b>System and performance</b>).</li>
        <li>Turn ON <b>"Use graphics acceleration when available"</b>.</li>
        <li>Click <b>Relaunch</b>, then come back here. Your progress is saved!</li>
      </ol>
      <p class="muted">Until then I switched to the Fastest graphics. (Graphics reported: ${gpu.name})</p>`,
      { cls: 'small' }
    );
  }

  // ── Lake ─────────────────────────────────────────────────────────────────
  function fallThroughIce(tile) {
    player.fallT = 0.0001;
    state.falls++;
    save();
    world.setTileHidden(tile.x, tile.y, true);
    sfx.splash();
    const ov = $('#splash');
    ov.innerHTML = `<div>${emo('splash')}<h2>SPLASH!</h2><p>${
      state.falls >= 3 && !state.games.soccer
        ? `Brrr! You need the map! ${kidName('prescott')}'s soccer game knows where it is...`
        : state.falls >= 3
          ? 'Brrr! Use the map from your real house. Count the squares carefully!'
          : 'The ice cracked! Brrr... back to the shore!'
    }</p></div>`;
    ov.classList.add('show');
    setTimeout(() => {
      world.setTileHidden(tile.x, tile.y, false);
      player.fallT = 0;
      player.place(map.lake.entrance.x, map.lake.entrance.y, 0);
      ov.classList.remove('show');
    }, 2200);
  }

  function lakeEntered() {
    if (state.seen.lake) return;
    state.seen.lake = true;
    startStage('lake');
    save();
    const html = `<p>A blizzard is blowing across the <b>Frozen Lake</b>. Most of the ice is <b>too thin</b>! There's only <b>ONE safe path</b> across, and every square looks the same.</p>
      <p>${state.games.soccer ? 'Frosty\'s note told you where to find the map. Go get it!' : `Maybe someone knows where a map is... Have you played <b>${kidName('prescott')}'s Snow Soccer</b> yet?`}</p>
      <p class="muted">If you fall in, you'll pop back to the shore. No harm done (just cold toes!).</p>`;
    addJournal('lake', 'The Frozen Lake', html);
    const buttons = state.games.soccer
      ? `<button class="btn big found">${emo('map')} We found the map! Let's cross!</button>
         <button class="btn small ghost notyet">We still need to find it</button>`
      : `<button class="btn big notyet">OK! We'll find the soccer field first</button>`;
    const body = openPanel(`<h2>${emo('ice')} THIN ICE!</h2>${html}<div class="panel-actions">${buttons}</div>`, { cls: 'small' });
    body.querySelector('.found')?.addEventListener('click', () => {
      closePanel();
      sfx.jingle();
      toast(`${emo('footprints')} Hold the map with START at the bottom and count the squares!`, 5000);
    });
    body.querySelector('.notyet').addEventListener('click', () => {
      closePanel();
      toast(
        state.games.soccer
          ? `${emo('scroll')} Frosty's note tells you where the map is. Press <kbd>J</kbd> to read it again!`
          : `${emo('soccer')} Look for ${kidName('prescott')}'s Snow Soccer field in this maze.`,
        5000
      );
    });
  }

  // ── Bonus: every ornament found ──────────────────────────────────────────
  function bonusHTML() {
    const b = CONFIG.ornamentBonus;
    return `<p class="center">${b.message}</p>
      <div class="bonus-phrase">“${b.phrase}”</div>`;
  }

  function celebrateOrnaments() {
    if (state.seen.ornamentBonus) return;
    state.seen.ornamentBonus = true;
    save();
    addJournal('bonus', `${emo('sparkles')} Secret Bonus Phrase`, bonusHTML());
    hud.querySelector('.hk-orn')?.classList.add('all');
    sfx.bigWin();
    fireworks(
      8000,
      () => sfx.boom(),
      () => Math.random() < 0.5 && sfx.whistle()
    );
    setTimeout(() => confetti(4000), 600);
    setTimeout(() => {
      const n = map.ornaments.length;
      const body = openPanel(
        `<div class="bonus">
          <div class="bonus-orns">${Array.from({ length: n }, () => emo('sparkles')).join('')}</div>
          <h1>${CONFIG.ornamentBonus.headline}</h1>
          <p class="center"><b>All ${n} ornaments!</b> The whole North Pole is sparkling because of you!</p>
          ${bonusHTML()}
          <p class="center muted">(It's saved in your Journal too, so you won't forget it.)</p>
          <p class="center"><button class="btn big ok">We'll go say it!</button></p>
        </div>`,
        { cls: 'bonus-panel' }
      );
      body.querySelector('.ok').onclick = closePanel;
      sfx.cheer();
    }, 2600);
  }

  // ── Finale ───────────────────────────────────────────────────────────────
  function finale() {
    if (!state.finishedAt) {
      state.finishedAt = Date.now();
      save();
      world.openPresent();
      sfx.bigWin();
      setTimeout(() => sfx.cheer(), 800);
    }
    confetti(6000);
    setTimeout(() => {
      const mins = Math.round((state.finishedAt - state.startedAt) / 60000);
      const hints = Object.values(state.hintsShown).reduce((a, b) => a + b, 0);
      const body = openPanel(
        `<div class="finale">
          <div class="finale-emo">${emo('gift')}${emo('tree')}${emo('santa')}</div>
          <h1>${CONFIG.finale.headline}</h1>
          <p class="finale-msg">${CONFIG.finale.message}</p>
          <div class="stats">
            <div><b>${mins}</b><span>minutes</span></div>
            <div><b>${state.ornaments.length}/${map.ornaments.length}</b><span>ornaments</span></div>
            <div><b>${hints}</b><span>hints used</span></div>
            <div><b>${state.falls}</b><span>icy splashes</span></div>
          </div>
          <p class="center"><button class="btn big ok">Keep exploring</button></p>
        </div>`,
        { cls: 'finale-panel', onClose: revealPassage }
      );
      body.querySelector('.ok').onclick = closePanel;
      updateHud();
    }, 1500);
  }

  // ── Title screen ─────────────────────────────────────────────────────────
  let mode = 'title';
  const names = Object.values(CONFIG.kids).map((k) => k.name);
  const title = $('#title');
  title.innerHTML = `
    <div class="title-card">
      <div class="title-emo">${emo('tree')}${emo('snowman')}${emo('gift')}</div>
      <h1>${CONFIG.gameTitle}</h1>
      <p class="sub">A Christmas maze adventure for<br><b>${names.slice(0, -1).join(', ')} &amp; ${names.at(-1)}</b></p>
      <div class="title-btns">
        ${state.started ? '<button class="btn big go-continue">Continue the Adventure</button><button class="btn small ghost go-new">Start over from the beginning</button>' : '<button class="btn big go-new">Start the Adventure!</button>'}
      </div>
      ${fsSupported() ? `<p><button class="btn small ghost go-fs">${fsIcon()} Play in full screen</button></p>` : ''}
      <p class="title-keys"><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> or <kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> to walk &nbsp;·&nbsp; <kbd>Space</kbd> to interact</p>
      <p class="title-tip">${emo('envelope')} Make sure you have your <b>Elf Alphabet</b> paper from a grown-up!</p>
    </div>`;

  function begin(fresh) {
    unlockAudio();
    startMusic();
    if (fresh) {
      resetState();
      state.started = true;
      state.startedAt = Date.now();
      save();
      location.reload();
      return;
    }
    title.classList.add('hidden');
    hud.classList.remove('hidden');
    mode = 'play';
    player.enabled = true;
    updateHud();
    startStage('elf');
    setTimeout(softwareWarning, 800);
    if (!state.talkedToElf) toast(`${emo('elf')} Walk up to <b>Jingle the Elf</b> and press <kbd>Space</kbd>`, 6000);
  }
  title.querySelector('.go-continue')?.addEventListener('click', () => begin(false));
  title.querySelector('.go-fs')?.addEventListener('click', () => {
    toggleFullscreen();
    (title.querySelector('.go-continue') || title.querySelector('.go-new'))?.click();
  });
  syncFullscreenButton();
  title.querySelector('.go-new')?.addEventListener('click', () => {
    if (state.started && !confirm('Start over? All progress will be erased.')) return;
    begin(true);
  });
  // After a fresh start reload, jump straight in.
  if (state.started && !state.talkedToElf && Date.now() - state.startedAt < 5000) begin(false);

  // ── Main loop ────────────────────────────────────────────────────────────
  let last = performance.now();
  let saveT = 0,
    revealT = 0,
    hintT = 0;
  function frame(now) {
    const rawDt = (now - last) / 1000;
    const dt = Math.min(0.05, rawDt);
    last = now;
    if (mode === 'play') watchPerformance(rawDt);
    const playing = mode === 'play' && !panelOpen();
    player.enabled = playing;
    player.update(dt);
    player.inLakeZone = map.zone[map.idx(player.gx, player.gy)] === 4;

    if (playing && player.fallT === 0) {
      const thin = player.onThinIce();
      if (thin) fallThroughIce(thin);
      if (map.get(player.gx, player.gy) === T.LAKE || (player.gx === map.lake.entrance.x && player.gy === map.lake.entrance.y)) lakeEntered();
      if (!state.lakeCrossed && map.zone[map.idx(player.gx, player.gy)] === 5) {
        state.lakeCrossed = true;
        startStage('chess');
        save();
        sfx.success();
        toast(`${emo('ice')} You crossed the Frozen Lake! Brilliant map reading!`, 5000);
        updateHud();
      }
      // ornaments
      for (const o of map.ornaments) {
        if (state.ornaments.includes(o.id)) continue;
        const c = cellCenter(o.x, o.y);
        if (Math.hypot(c.x - player.x, c.z - player.z) < 1.3) {
          state.ornaments.push(o.id);
          world.collectOrnament(o.id);
          sfx.pickup();
          save();
          updateHud();
          if (state.ornaments.length >= map.ornaments.length) celebrateOrnaments();
          else
            toast(
              `${emo('sparkles')} Ornament found! <b>${state.ornaments.length}/${map.ornaments.length}</b> &nbsp;·&nbsp; Find all ${map.ornaments.length} for a secret surprise! ${emo('gift')}`,
              3500
            );
        }
      }
      nearby = findNearby();
    } else nearby = null;
    if (player.fallT > 0) player.fallT += dt;

    const prompt = hud.querySelector('.hud-prompt');
    if (nearby) {
      prompt.innerHTML = `<kbd>Space</kbd> ${nearby.label()}`;
      prompt.classList.remove('hidden');
    } else prompt.classList.add('hidden');

    revealT -= dt;
    if (revealT <= 0) {
      revealT = 0.15;
      minimap.reveal(player.gx, player.gy, 2);
      minimap.draw(player, state);
    }
    hintT -= dt;
    if (hintT <= 0 && mode === 'play') {
      hintT = 1;
      updateHintButton();
    }
    saveT -= dt;
    if (saveT <= 0 && mode === 'play') {
      saveT = 2;
      state.player = { x: player.x, z: player.z, yaw: player.yaw };
      state.explored = minimap.dump();
      save();
    }

    player.applyCamera(world.camera);
    world.update(dt, player);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  // Expose a tiny debug hook for grown-ups / testing.
  window.__npm = { state, map, play: (id) => startMinigame(id), applyStage: (s) => (replaceState(applyStage({ ...state }, s)), location.reload()) };
}

// ── Fit mini-games on short screens (TVs with display scaling, laptops) ────
// Shrinks the whole mini-game card with CSS zoom so it fits without
// scrolling. Zoom (unlike transform) also keeps click/drag positions correct.
function fitToScreen(card) {
  const fit = () => {
    card.style.zoom = 1;
    card.style.maxHeight = 'none';
    const availH = window.innerHeight - 20;
    const availW = window.innerWidth - 20;
    const z = Math.max(0.5, Math.min(1, availH / card.scrollHeight, availW / card.scrollWidth));
    card.style.zoom = z;
    // if even half size doesn't fit, fall back to scrolling
    card.style.maxHeight = `${availH / z}px`;
  };
  fit();
  const t1 = setTimeout(fit, 150); // after emoji images / fonts settle
  const t2 = setTimeout(fit, 600);
  window.addEventListener('resize', fit);
  document.addEventListener('fullscreenchange', fit);
  return () => {
    clearTimeout(t1);
    clearTimeout(t2);
    window.removeEventListener('resize', fit);
    document.removeEventListener('fullscreenchange', fit);
  };
}

// ── Full screen ─────────────────────────────────────────────────────────────
// (a function, not a const: boot() runs before this line is reached)
function fsIcon() {
  return '<svg class="fs-icon" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
}
function fsElement() {
  return document.fullscreenElement || document.webkitFullscreenElement;
}
function fsSupported() {
  const el = document.documentElement;
  return !!(el.requestFullscreen || el.webkitRequestFullscreen) && document.fullscreenEnabled !== false;
}
function toggleFullscreen() {
  const el = document.documentElement;
  if (fsElement()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else (el.requestFullscreen || el.webkitRequestFullscreen).call(el)?.catch?.(() => {});
}
function syncFullscreenButton() {
  const b = document.querySelector('[data-act=fullscreen]');
  if (!b) return;
  b.classList.toggle('hidden', !fsSupported());
  b.querySelector('span').textContent = fsElement() ? 'Exit full' : 'Full screen';
}
document.addEventListener('fullscreenchange', syncFullscreenButton);
document.addEventListener('webkitfullscreenchange', syncFullscreenButton);

function fmt(s) {
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
