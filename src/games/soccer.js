// Prescott's Snow Soccer: penalty kicks against Frosty the goalie.
// Press SPACE (or click) once to lock your aim, again to lock your power.
import { sfx } from '../audio.js';
import { emo, emojiImage } from '../emoji.js';

const GOALS_NEEDED = 5;

// ── The rules (simple + consistent) ─────────────────────────────────────────
// AIM:   a dotted line + ✕ shows exactly where the ball will cross the goal line.
//        ✕ inside the posts = on target. ✕ outside = wide.
// POWER: below SOFT_POWER it dribbles and Frosty just picks it up.
//        above OVER_POWER it always sails over the bar. In between = on target.
// SAVES: Frosty dives toward the ball and can reach a set distance from where
//        he was standing when you kicked. Inside his reach = saved, else GOAL.
//        Slower (softer) kicks give him time to reach farther.
// EXTRA: he always stops a 4th goal in a row, and he stops the winning goal
//        until Prescott has missed at least MIN_MISSES times (so 7+ kicks).
const SOFT_POWER = 0.3;
const OVER_POWER = 0.9;
const MAX_STREAK = 3;
const MIN_MISSES = 2;

export function mount(root, { onWin, kidName, fails = 0 }) {
  root.innerHTML = `
    <div class="mg-head">
      <h2>${emo('soccer')} ${kidName}'s Snow Soccer</h2>
      <p>Score <b>${GOALS_NEEDED} goals</b> past Frosty the Snowman goalie!
      Press <kbd>SPACE</kbd> (or click) to lock your <b>aim</b>, then again to lock your <b>power</b>.
      The <b>✕</b> shows where the ball will go. Kick it <b>far away from Frosty</b> and <b>hard</b> (slow kicks give him time to reach them),
      but not all the way to the top or it'll fly over!</p>
    </div>
    <div class="soccer-wrap"><canvas width="760" height="470"></canvas>
      <div class="soccer-score"></div></div>`;
  const canvas = root.querySelector('canvas');
  const g = canvas.getContext('2d');
  const scoreEl = root.querySelector('.soccer-score');

  const GOAL = { l: 230, r: 530, top: 95, line: 215 };
  const BALL0 = { x: 380, y: 420 };
  const DIST = BALL0.y - GOAL.line;
  const AIM_MAX = Math.atan(175 / DIST); // sweep reaches a little past each post
  const POST_IN = 6; // ball must cross at least this far inside a post
  let goals = 0,
    shots = 0,
    misses = 0,
    streak = 0;
  let phase = 'aim'; // aim → power → flying → result
  let t = 0,
    aim = 0,
    power = 0,
    lockedAim = 0,
    lockedPower = 0;
  let ball = { ...BALL0, s: 1, a: 1 };
  let flight = null;
  let keeper = { x: 380, dir: 1, dive: 0, diveDir: 0, from: 380, to: 380 };
  let resultText = '',
    resultT = 0;
  let alive = true;
  let won = false;
  // The aim sweep starts at a random spot/direction each kick, so it can't be
  // timed by counting; you have to watch the ✕.
  let aimPhase = 0,
    aimDir = 1;
  const randomizeAim = () => {
    aimPhase = Math.random() * Math.PI * 2;
    aimDir = Math.random() < 0.5 ? 1 : -1;
  };
  randomizeAim();

  const imgs = {};
  ['penguin', 'santa', 'elf', 'deer', 'snowman'].forEach((n) => emojiImage(n).then((i) => (imgs[n] = i)));

  // Gentle easing: every miss makes Frosty a touch slower and shorter-armed.
  const ease = () => Math.min(misses, 6) + fails * 2;
  const REACH = 125, REACH_MIN = 75, SLOW_BONUS = 40;
  const reach = (p = OVER_POWER) => {
    const slow = Math.max(0, Math.min(1, (OVER_POWER - p) / (OVER_POWER - SOFT_POWER)));
    return Math.max(REACH_MIN, REACH - ease() * 5) + slow * SLOW_BONUS;
  };
  const patrolSpeed = () => Math.max(40, 85 - ease() * 6);

  const targetX = (a) => BALL0.x + Math.tan(a) * DIST;
  const inside = (x) => x >= GOAL.l + POST_IN && x <= GOAL.r - POST_IN;

  function act() {
    if (phase === 'aim') {
      lockedAim = aim;
      phase = 'power';
      t = 0;
      sfx.click();
    } else if (phase === 'power') {
      lockedPower = power;
      shoot();
    }
  }

  function shoot() {
    phase = 'flying';
    shots++;
    sfx.kick();
    const tx = targetX(lockedAim);
    const p = lockedPower;
    let outcome;
    if (!inside(tx)) outcome = 'wide';
    else if (p > OVER_POWER) outcome = 'over';
    else if (p < SOFT_POWER) outcome = 'soft';
    else if (Math.abs(tx - keeper.x) <= reach(p)) outcome = 'saved';
    else if (streak >= MAX_STREAK || (goals + 1 >= GOALS_NEEDED && misses < MIN_MISSES)) outcome = 'super';
    else outcome = 'goal';

    // Height the ball crosses the line at (px above it; crossbar is 120 up).
    const height = outcome === 'over' ? 175 : outcome === 'soft' ? 0 : 15 + ((p - SOFT_POWER) / (OVER_POWER - SOFT_POWER)) * 95;
    const dur = outcome === 'soft' ? 1.4 : 1.05 - p * 0.5;
    flight = { tx, height, dur, t: 0, outcome };

    // Frosty always dives toward the ball. Normal dives stop at his reach.
    keeper.from = keeper.x;
    const dx = tx - keeper.x;
    const caught = outcome === 'saved' || outcome === 'super' || outcome === 'soft';
    const d = Math.sign(dx || 1);
    // On a catch, his body stops a little short and his arm stretches the rest
    // of the way, so the mitten meets the ball exactly where it crosses.
    keeper.catching = outcome === 'saved' || outcome === 'super';
    if (outcome === 'soft') keeper.to = tx; // walks over, ball rolls into him
    else if (keeper.catching) keeper.to = keeper.x + d * Math.max(0, Math.abs(dx) - 30);
    else if (outcome === 'goal') keeper.to = keeper.x + d * Math.max(0, Math.min(Math.abs(dx) - 60, reach(p))); // clearly short
    else keeper.to = keeper.x + d * Math.min(Math.abs(dx), reach(p)); // falls short
    keeper.to = Math.max(GOAL.l + 25, Math.min(GOAL.r - 25, keeper.to)); // never leaves the goal mouth
    keeper.diveDir = outcome === 'soft' ? 0 : d;
    keeper.tiltMax = keeper.catching ? 0.35 : 0.9;
    keeper.diveStart = outcome === 'soft' ? 0.5 : 0.08;
    keeper.glove = null;
  }

  function finish() {
    const o = flight.outcome;
    resultText = {
      goal: 'GOOOOAL!',
      saved: 'SAVED by Frosty!',
      super: 'WHAT A SAVE by Frosty!',
      soft: 'Too soft! Frosty scooped it up.',
      over: 'Over the bar! A little softer.',
      wide: 'Wide! Keep the ✕ inside the posts.',
    }[o];
    if (o === 'goal') {
      goals++;
      streak++;
      sfx.cheer();
    } else {
      misses++;
      streak = 0;
      sfx.wrong();
    }
    phase = 'result';
    resultT = 0;
    updateScore();
    if (goals >= GOALS_NEEDED && !won) {
      won = true;
      setTimeout(() => alive && onWin(), 1800);
    }
  }

  function reset() {
    phase = 'aim';
    t = 0;
    randomizeAim();
    ball = { ...BALL0, s: 1, a: 1 };
    flight = null;
    keeper.dive = 0;
    keeper.diveDir = 0;
    keeper.catching = false;
    keeper.glove = null;
  }

  function updateScore() {
    scoreEl.innerHTML = `Goals: ${'⚽'.repeat(goals)}${'○'.repeat(Math.max(0, GOALS_NEEDED - goals))} &nbsp; <small>shots: ${shots}</small>`;
  }
  updateScore();

  const onKey = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (e.repeat) return; // holding the key down shouldn't fire a surprise kick
      act();
    }
  };
  window.addEventListener('keydown', onKey);
  canvas.addEventListener('pointerdown', act);

  let last = performance.now();
  function frame(now) {
    if (!alive) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;

    // keeper patrols side to side while you line up
    if (phase === 'aim' || phase === 'power') {
      keeper.x += keeper.dir * patrolSpeed() * dt;
      if (keeper.x > GOAL.r - 55) keeper.dir = -1;
      if (keeper.x < GOAL.l + 55) keeper.dir = 1;
    }
    if (phase === 'aim') aim = Math.sin(t * 3.4 * aimDir + aimPhase) * AIM_MAX;
    if (phase === 'power') power = (1 - Math.cos(t * 2.6)) / 2;
    if (phase === 'flying') {
      const f = flight;
      f.t += dt;
      const k = Math.min(1, f.t / f.dur);
      ball.x = BALL0.x + (f.tx - BALL0.x) * k;
      ball.y = BALL0.y + (GOAL.line - f.height - BALL0.y) * k - Math.sin(k * Math.PI) * f.height * 0.15;
      ball.s = 1 - 0.45 * k;
      // Frosty's dive: lands exactly at keeper.to when the ball arrives
      const dk = Math.max(0, Math.min(1, (f.t - f.dur * keeper.diveStart) / (f.dur * (1 - keeper.diveStart))));
      keeper.x = keeper.from + (keeper.to - keeper.from) * (1 - Math.pow(1 - dk, 2));
      keeper.dive = keeper.diveDir ? dk : 0;
      if (keeper.catching) {
        // mitten reaches out from its resting spot and meets the ball at k = 1
        const rest = keeperPoint(52 * keeper.diveDir, -98);
        const s = Math.max(0, Math.min(1, (k - 0.45) / 0.55));
        const e = 1 - Math.pow(1 - s, 2);
        keeper.glove = { x: rest.x + (ball.x - rest.x) * e, y: rest.y + (ball.y - rest.y) * e };
      }
      if (k >= 1) finish();
    }
    if (phase === 'result') {
      resultT += dt;
      if (flight?.outcome === 'over') {
        ball.y -= dt * 160; // sails off over the crossbar
        ball.a = Math.max(0, 1 - resultT * 1.5);
      }
      if (resultT > 1.6 && !won) reset();
    }
    draw();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  function draw() {
    const W = canvas.width,
      H = canvas.height;
    const sky = g.createLinearGradient(0, 0, 0, 120);
    sky.addColorStop(0, '#0e1d45');
    sky.addColorStop(1, '#3a5694');
    g.fillStyle = sky;
    g.fillRect(0, 0, W, 120);
    // crowd
    const crowd = ['penguin', 'santa', 'elf', 'deer', 'snowman'];
    for (let i = 0; i < 19; i++) {
      const im = imgs[crowd[i % crowd.length]];
      const bounce = phase === 'result' && resultText.startsWith('GOO') ? Math.abs(Math.sin(t * 10 + i)) * 10 : 0;
      if (im) g.drawImage(im, 8 + i * 40, 40 - bounce + (i % 2) * 14, 34, 34);
    }
    // field
    const field = g.createLinearGradient(0, 110, 0, H);
    field.addColorStop(0, '#dfeaf7');
    field.addColorStop(1, '#ffffff');
    g.fillStyle = field;
    g.fillRect(0, 110, W, H - 110);
    g.strokeStyle = '#a9c4e6';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, GOAL.line);
    g.lineTo(W, GOAL.line);
    g.moveTo(150, GOAL.line);
    g.lineTo(90, 330);
    g.lineTo(670, 330);
    g.lineTo(610, GOAL.line);
    g.stroke();
    g.fillStyle = '#a9c4e6';
    g.beginPath();
    g.arc(BALL0.x, BALL0.y + 10, 5, 0, Math.PI * 2);
    g.fill();

    // net
    g.strokeStyle = 'rgba(120,140,170,0.5)';
    g.lineWidth = 1;
    for (let x = GOAL.l; x <= GOAL.r; x += 15) {
      g.beginPath();
      g.moveTo(x, GOAL.top);
      g.lineTo(x, GOAL.line);
      g.stroke();
    }
    for (let y = GOAL.top; y <= GOAL.line; y += 15) {
      g.beginPath();
      g.moveTo(GOAL.l, y);
      g.lineTo(GOAL.r, y);
      g.stroke();
    }
    // keeper (behind the posts visually)
    // On a goal, once the ball is near the goal it passes BEHIND Frosty into the
    // net (so it never looks like it bounced off him and still counted).
    const ballBehind =
      flight && flight.outcome === 'goal' && (phase === 'result' || flight.t / flight.dur > 0.55);
    if (ballBehind) drawBall(ball.x, ball.y, 16 * ball.s);
    drawKeeper();
    // posts
    g.strokeStyle = '#fff';
    g.lineWidth = 9;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(GOAL.l, GOAL.line);
    g.lineTo(GOAL.l, GOAL.top);
    g.lineTo(GOAL.r, GOAL.top);
    g.lineTo(GOAL.r, GOAL.line);
    g.stroke();
    g.strokeStyle = '#d4142a';
    g.lineWidth = 3;
    g.setLineDash([10, 10]);
    g.stroke();
    g.setLineDash([]);

    // aim guide: dotted line all the way to the goal, ✕ where the ball will cross
    if (phase === 'aim' || phase === 'power') {
      const a = phase === 'aim' ? aim : lockedAim;
      const tx = targetX(a);
      const ok = inside(tx);
      g.save();
      g.strokeStyle = phase === 'aim' ? 'rgba(255,210,60,0.95)' : 'rgba(224,168,0,0.95)';
      g.lineWidth = 4;
      g.setLineDash([10, 9]);
      g.beginPath();
      g.moveTo(BALL0.x, BALL0.y - 18);
      g.lineTo(tx, GOAL.line);
      g.stroke();
      g.setLineDash([]);
      g.lineWidth = 6;
      g.strokeStyle = ok ? '#1b2a4a' : '#e0283c';
      const s = 11;
      g.beginPath();
      g.moveTo(tx - s, GOAL.line - s);
      g.lineTo(tx + s, GOAL.line + s);
      g.moveTo(tx + s, GOAL.line - s);
      g.lineTo(tx - s, GOAL.line + s);
      g.stroke();
      g.restore();
    }
    // power bar
    if (phase === 'power' || phase === 'flying') {
      const p = phase === 'power' ? power : lockedPower;
      const x = 640,
        y = 260,
        h = 180;
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(x, y, 34, h);
      const grd = g.createLinearGradient(0, y + h, 0, y);
      grd.addColorStop(0, '#3fbf5f');
      grd.addColorStop(0.75, '#ffd23c');
      grd.addColorStop(0.86, '#ff8a00');
      grd.addColorStop(1, '#e0283c');
      g.fillStyle = grd;
      g.fillRect(x + 4, y + h - p * h, 26, p * h);
      g.strokeStyle = '#fff';
      g.lineWidth = 2;
      g.strokeRect(x, y, 34, h);
      g.fillStyle = '#334';
      g.font = 'bold 14px system-ui';
      g.fillText('POWER', x - 8, y + h + 20);
    }
    // ball
    drawCatch('arm');
    if (!ballBehind) {
      g.globalAlpha = ball.a ?? 1;
      drawBall(ball.x, ball.y, 16 * ball.s);
      g.globalAlpha = 1;
    }
    drawCatch('mitten');

    // prompt / result
    g.textAlign = 'center';
    if (phase === 'aim' || phase === 'power') {
      g.fillStyle = '#1b2a4a';
      g.font = 'bold 22px system-ui';
      g.fillText(phase === 'aim' ? 'Press SPACE to lock your AIM' : 'Press SPACE to KICK!', W / 2, H - 14);
    }
    if (phase === 'result') {
      const good = resultText.startsWith('GOO');
      g.font = `900 ${good ? 64 : 40}px "Trebuchet MS", system-ui`;
      g.lineWidth = 8;
      g.strokeStyle = '#fff';
      g.strokeText(resultText, W / 2, 300);
      g.fillStyle = good ? '#1f8a3e' : '#c0172b';
      g.fillText(resultText, W / 2, 300);
    }
    g.textAlign = 'left';
  }

  function drawBall(x, y, r) {
    g.fillStyle = 'rgba(0,0,0,0.15)';
    g.beginPath();
    g.ellipse(x, Math.max(y + r, phase === 'flying' ? y + r : y + r), r, r * 0.35, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#fff';
    g.strokeStyle = '#222';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = '#222';
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2 + (flight ? flight.t * 12 : 0);
      g.lineTo(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42);
    }
    g.fill();
  }

  const keeperTilt = () => keeper.diveDir * keeper.dive * (keeper.tiltMax ?? 0.9);
  /** World position of a point on Frosty (local coords, feet at 0,0). */
  function keeperPoint(lx, ly) {
    const a = keeperTilt();
    return { x: keeper.x + lx * Math.cos(a) - ly * Math.sin(a), y: GOAL.line + lx * Math.sin(a) + ly * Math.cos(a) };
  }

  /** The stretching arm + mitten that actually catches the ball (drawn over it). */
  function drawCatch(layer) {
    if (!keeper.glove) return;
    const d = keeper.diveDir || 1;
    const sh = keeperPoint(18 * d, -74);
    const gl = keeper.glove;
    if (layer === 'arm') {
      g.strokeStyle = '#6b3e1e';
      g.lineWidth = 5;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(sh.x, sh.y);
      g.lineTo(gl.x - d * 4, gl.y + 2);
      g.stroke();
    } else {
      g.fillStyle = '#d4142a';
      g.strokeStyle = '#8a0c1c';
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(gl.x + d * 6, gl.y - 2, 11, 9, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      g.beginPath(); // thumb
      g.arc(gl.x + d * 2, gl.y - 10, 4.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
  }

  function drawKeeper() {
    const x = keeper.x,
      base = GOAL.line;
    const catchSide = keeper.glove ? keeper.diveDir || 1 : 0;
    g.save();
    g.translate(x, base);
    g.rotate(keeperTilt());
    g.fillStyle = '#fff';
    g.strokeStyle = '#9bb0cc';
    g.lineWidth = 2;
    const circ = (cx, cy, r) => {
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    };
    circ(0, -26, 28);
    circ(0, -70, 21);
    circ(0, -104, 16);
    // arms (sticks) + mittens
    g.strokeStyle = '#6b3e1e';
    g.lineWidth = 4;
    g.beginPath();
    if (catchSide !== -1) {
      g.moveTo(-18, -74);
      g.lineTo(-50, -96);
    }
    if (catchSide !== 1) {
      g.moveTo(18, -74);
      g.lineTo(50, -96);
    }
    g.stroke();
    g.fillStyle = '#d4142a';
    if (catchSide !== -1) circ(-52, -98, 8);
    if (catchSide !== 1) circ(52, -98, 8);
    // face
    g.fillStyle = '#222';
    g.beginPath();
    g.arc(-6, -108, 2.5, 0, Math.PI * 2);
    g.arc(6, -108, 2.5, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#ff7a1a';
    g.beginPath();
    g.moveTo(0, -103);
    g.lineTo(14, -100);
    g.lineTo(0, -99);
    g.fill();
    // hat
    g.fillStyle = '#222';
    g.fillRect(-16, -122, 32, 5);
    g.fillRect(-11, -142, 22, 21);
    // scarf
    g.fillStyle = '#d4142a';
    g.fillRect(-20, -88, 40, 7);
    g.fillRect(8, -88, 7, 20);
    g.restore();
  }

  return () => {
    alive = false;
    window.removeEventListener('keydown', onKey);
  };
}
