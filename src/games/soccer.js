// Prescott's Snow Soccer: penalty kicks against Frosty the goalie.
// Press SPACE (or click) once to lock your aim, again to lock your power.
import { sfx } from '../audio.js';
import { emo, emojiImage } from '../emoji.js';

const GOALS_NEEDED = 5;
// Frosty is no pushover: he always stops a hot streak, and Prescott has to
// miss (save / over / wide) at least this many times before the winning goal.
const MAX_STREAK = 3;
const MIN_MISSES = 2;
// Kick strength (0..1): below SOFT is always saved; below MEDIUM Frosty always
// dives the right way. Above 0.857 the ball flies over the bar.
const SOFT_POWER = 0.4;
const MEDIUM_POWER = 0.55;

export function mount(root, { onWin, kidName, fails = 0 }) {
  root.innerHTML = `
    <div class="mg-head">
      <h2>${emo('soccer')} ${kidName}'s Snow Soccer</h2>
      <p>Score <b>${GOALS_NEEDED} goals</b> past Frosty the Snowman goalie!
      Press <kbd>SPACE</kbd> (or click) to lock your <b>aim</b>, then again to lock your <b>power</b>.
      Tip: aim for the corners and kick it hard, but not SO hard that it flies over!</p>
    </div>
    <div class="soccer-wrap"><canvas width="760" height="470"></canvas>
      <div class="soccer-score"></div></div>`;
  const canvas = root.querySelector('canvas');
  const g = canvas.getContext('2d');
  const scoreEl = root.querySelector('.soccer-score');

  const GOAL = { l: 230, r: 530, top: 95, line: 215 };
  const BALL0 = { x: 380, y: 420 };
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
  let ball = { ...BALL0, s: 1 };
  let flight = null;
  let keeper = { x: 380, dir: 1, dive: 0, diveDir: 0 };
  let resultText = '',
    resultT = 0;
  let alive = true;
  let won = false;

  const imgs = {};
  ['penguin', 'santa', 'elf', 'deer', 'snowman'].forEach((n) => emojiImage(n).then((i) => (imgs[n] = i)));

  const diff = () => Math.min(misses, 8) + fails * 2;
  const keeperSpeed = () => Math.max(50, 120 - diff() * 8);
  const diveSpeed = () => Math.max(90, 230 - diff() * 18);
  const reach = () => Math.max(26, 44 - diff() * 2);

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
    const dist = BALL0.y - GOAL.line;
    const tx = BALL0.x + Math.tan(lockedAim) * dist;
    const height = lockedPower * 150; // px above the goal line; bar is at 120
    const dur = 1.05 - lockedPower * 0.55;
    const onTarget = height <= 120 && tx >= GOAL.l + 8 && tx <= GOAL.r - 8;
    const soft = lockedPower < SOFT_POWER; // slow rollers are always saved
    const mustSave =
      onTarget &&
      (soft ||
        streak >= MAX_STREAK ||
        (misses < MIN_MISSES && (goals + 1 >= GOALS_NEEDED || Math.random() < 0.3)));
    flight = { tx, height, dur, t: 0, mustSave, soft };
    // keeper guesses: mostly toward the ball, sometimes the wrong way
    // medium-power shots give Frosty time to read them, so he always dives the right way
    const guessRight = mustSave || lockedPower < MEDIUM_POWER || Math.random() < Math.max(0.25, 0.6 - diff() * 0.05);
    keeper.diveDir = guessRight ? Math.sign(tx - keeper.x) || 1 : -(Math.sign(tx - keeper.x) || 1);
    keeper.target = guessRight ? tx : keeper.x + keeper.diveDir * 80;
    // a "must save" dive is fast enough to get there in time
    keeper.speed = mustSave ? Math.max(diveSpeed(), (Math.abs(tx - keeper.x) / Math.max(0.15, dur - 0.12)) * 1.15) : diveSpeed();
  }

  function finish() {
    const f = flight;
    const over = f.height > 120;
    const wide = f.tx < GOAL.l + 8 || f.tx > GOAL.r - 8;
    const saved = !over && !wide && (f.mustSave || Math.abs(keeper.x - f.tx) < reach() + (keeper.dive > 0.5 ? 22 : 0));
    if (over) resultText = 'Over the bar! Not so hard!';
    else if (wide) resultText = 'Wide! Aim a little more inside.';
    else if (saved && f.soft) resultText = 'Too soft! Frosty scooped it up.';
    else if (saved) resultText = 'SAVED by Frosty!';
    else resultText = 'GOOOOAL!';
    if (!over && !wide && !saved) {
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
    ball = { ...BALL0, s: 1 };
    flight = null;
    keeper.dive = 0;
    keeper.diveDir = 0;
  }

  function updateScore() {
    scoreEl.innerHTML = `Goals: ${'⚽'.repeat(goals)}${'○'.repeat(Math.max(0, GOALS_NEEDED - goals))} &nbsp; <small>shots: ${shots}</small>`;
  }
  updateScore();

  const onKey = (e) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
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

    // keeper patrols
    if (phase === 'aim' || phase === 'power') {
      keeper.x += keeper.dir * keeperSpeed() * dt;
      if (keeper.x > GOAL.r - 50) keeper.dir = -1;
      if (keeper.x < GOAL.l + 50) keeper.dir = 1;
    }
    if (phase === 'aim') aim = Math.sin(t * 3.4) * 0.62; // sweep speed (faster = harder to time)
    if (phase === 'power') power = (1 - Math.cos(t * 2.6)) / 2;
    if (phase === 'flying') {
      const f = flight;
      f.t += dt;
      const k = Math.min(1, f.t / f.dur);
      ball.x = BALL0.x + (f.tx - BALL0.x) * k;
      ball.y = BALL0.y + (GOAL.line - f.height - BALL0.y) * k - Math.sin(k * Math.PI) * f.height * 0.25;
      ball.s = 1 - 0.45 * k;
      if (f.t > 0.12) {
        const dx = keeper.target - keeper.x;
        keeper.x += Math.sign(dx) * Math.min(Math.abs(dx), keeper.speed * dt);
        keeper.dive = Math.min(1, keeper.dive + dt * 4);
      }
      if (k >= 1) finish();
    }
    if (phase === 'result') {
      resultT += dt;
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

    // aim arrow
    if (phase === 'aim' || phase === 'power') {
      const a = phase === 'aim' ? aim : lockedAim;
      g.save();
      g.translate(BALL0.x, BALL0.y);
      g.rotate(a);
      g.strokeStyle = phase === 'aim' ? '#ffd23c' : '#e0a800';
      g.fillStyle = g.strokeStyle;
      g.lineWidth = 6;
      g.beginPath();
      g.moveTo(0, -20);
      g.lineTo(0, -110);
      g.stroke();
      g.beginPath();
      g.moveTo(-12, -105);
      g.lineTo(0, -128);
      g.lineTo(12, -105);
      g.fill();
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
    drawBall(ball.x, ball.y, 16 * ball.s);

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

  function drawKeeper() {
    const x = keeper.x,
      base = GOAL.line;
    g.save();
    g.translate(x, base);
    g.rotate(keeper.diveDir * keeper.dive * 0.9);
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
    g.moveTo(-18, -74);
    g.lineTo(-50, -96);
    g.moveTo(18, -74);
    g.lineTo(50, -96);
    g.stroke();
    g.fillStyle = '#d4142a';
    circ(-52, -98, 8);
    circ(52, -98, 8);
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
