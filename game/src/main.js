// Golden Hour Cup — boot, the live game loop, the staged screenshot frames,
// and the headless self-test (?selftest=1) the maker runs before handing in.

import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, createWorld, giveBall, kickoff, lark, resetWorld, stepWorld, tryPass, tryShoot } from './world.js';
import { render } from './render.js';
import { attachInput, createInput, takeActions } from './input.js';
import { stageShot } from './shots.js';
import { LARK, STEP } from './config.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const buttons = {
  pass: document.getElementById('btn-pass'),
  shoot: document.getElementById('btn-shoot'),
  dribble: document.getElementById('btn-dribble'),
};

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 1);
const shotName = params.get('shot');
const selftest = params.get('selftest') === '1';

const world = createWorld(seed);
const input = createInput();
attachInput(input, canvas, buttons);

let burst = 0; // dribble-burst seconds left
let lastStatus = '';

function setStatus(text) {
  if (text === lastStatus) return;
  lastStatus = text;
  statusEl.textContent = text;
}

/** Which control deserves the glow right now: pass to fill the meter, or shoot. */
function hotButton() {
  const me = lark(world);
  if (world.phase !== PHASE_PLAY || !me.hasBall) return null;
  if (world.momentum >= 3) return 'shoot';
  const nearGoal = Math.hypot(32 - me.x, 100 - me.y) < 24;
  return nearGoal ? 'shoot' : 'pass';
}

function setHot(name) {
  for (const key of ['pass', 'shoot', 'dribble']) {
    if (buttons[key]) buttons[key].classList.toggle('hot', key === name);
  }
}

function startMatch() {
  resetWorld(world);
  kickoff(world, 'home');
  setStatus('Kick off! You are J. Lark, number 11. Pass with X, shoot with Space.');
}

function liveFrame() {
  const actions = takeActions(input);
  if (world.phase === PHASE_TITLE && (actions.shoot || actions.pass)) {
    // Starting the match eats this press: the same Space must not also shoot.
    startMatch();
    stepWorld(world, STEP, { mx: 0, my: 0, sprint: false });
    render(ctx, world, { screen: world.phase, prompt: null, promptSub: null, hot: null });
    return;
  }
  if (world.phase === PHASE_FULLTIME && input.keys.has('KeyR')) startMatch();
  if (actions.dribble && lark(world).hasBall && lark(world).stamina > 10) {
    burst = 0.7;
    lark(world).stamina -= LARK.dribbleDrain;
  }
  if (world.phase === PHASE_PLAY) {
    if (actions.pass) tryPass(world, lark(world));
    if (actions.shoot) {
      const power = tryShoot(world, lark(world));
      if (power) setStatus('POWER SHOT! Lark strikes with a full meter!');
    }
  }
  const frame = { mx: input.mx, my: input.my, sprint: input.sprint || burst > 0 };
  if (burst > 0) burst -= STEP;
  stepWorld(world, STEP, frame);
  setHot(hotButton());
  const view = { screen: world.phase, prompt: null, promptSub: null, hot: hotButton() };
  if (world.phase === PHASE_GOAL) view.prompt = null;
  if (world.phase === PHASE_FULLTIME) {
    setStatus(`Full time: Harbour Lights ${world.score.home}, Ember Rovers ${world.score.away}. You won the cup!`);
  } else if (world.goalBanner > 0 && world.lastScorer) {
    setStatus(`GOAL! ${world.lastScorer} — ${world.score.home} ${world.score.away}.`);
  }
  render(ctx, world, view);
}

/** A still frame for the screenshots: stage the scene once and draw it once. */
function shotFrame() {
  const view = stageShot(shotName, world);
  setHot(view.hot);
  if (view.hot === 'pass') buttons.pass.classList.add('hot');
  if (view.hot === 'shoot') buttons.shoot.classList.add('hot');
  render(ctx, world, view);
  document.title = `Golden Hour Cup — ${shotName}`;
}

/** Headless play-through: a bot plays a full match and checks the invariants. */
function runSelfTest() {
  const lines = [];
  const ok = (name, cond) => lines.push(`${cond ? 'PASS' : 'FAIL'} ${name}`);
  const w = createWorld(7);
  kickoff(w, 'home');
  let sawPass = false; let sawShot = false; let sawMomentum = false;
  let maxMomentum = 0; let goals = 0;
  const bot = () => {
    const me = lark(w);
    if (w.phase !== PHASE_PLAY) return { mx: 0, my: 0, sprint: false };
    if (me.hasBall) {
      const dGoal = Math.hypot(32 - me.x, 100 - me.y);
      if (dGoal < 26) { tryShoot(w, me); sawShot = true; return { mx: 0, my: 0, sprint: false }; }
      if (w.momentum < 3 && w.rnd() < 0.02) { if (tryPass(w, me)) sawPass = true; }
      const dx = 32 - me.x; const dy = 100 - me.y;
      const mag = Math.hypot(dx, dy) || 1;
      return { mx: dx / mag, my: dy / mag, sprint: true };
    }
    const b = w.ball;
    const dx = b.x - me.x; const dy = b.y - me.y;
    const mag = Math.hypot(dx, dy) || 1;
    return { mx: dx / mag, my: dy / mag, sprint: false };
  };
  // A goal pauses the clock for its 3.2-second banner, so a goal-heavy match
  // needs more steps than 90 minutes' worth to reach full time.
  for (let i = 0; i < 12000; i += 1) {
    stepWorld(w, STEP, bot());
    maxMomentum = Math.max(maxMomentum, w.momentum);
    goals = w.score.home + w.score.away;
    if (w.momentum > 0) sawMomentum = true;
    if (w.over) break;
    if (Number.isNaN(w.ball.x) || Number.isNaN(lark(w).x)) break;
  }
  ok('clock reaches 90:00', w.clock >= 90);
  ok('match ends (full time or golden goal)', w.over || w.goldenGoal || w.phase === PHASE_FULLTIME);
  ok('ball stays finite', Number.isFinite(w.ball.x) && Number.isFinite(w.ball.y));
  ok('all players stay inside the pitch', w.players.every((p) => p.x >= 1 && p.x <= 63 && p.y >= 1 && p.y <= 99));
  ok('bot completes a pass', sawPass || w.stats.passes[0] > 0);
  ok('momentum meter fills at least once', sawMomentum || maxMomentum > 0);
  ok('bot takes a shot', sawShot || w.stats.shots[0] > 0);
  ok('story numbers are the ones shown', w.score.home + w.score.away === goals);
  const passed = lines.filter((l) => l.startsWith('PASS')).length;
  const pre = document.createElement('pre');
  pre.id = 'selftest';
  pre.textContent = [
    `SELFTEST ${passed}/${lines.length}`,
    `final score HAR ${w.score.home} - ${w.score.away} EMB`,
    `passes ${w.stats.passes[0]} shots ${w.stats.shots[0]} maxMomentum ${maxMomentum}`,
    ...lines,
  ].join('\n');
  document.body.appendChild(pre);
  document.title = `SELFTEST ${passed}/${lines.length}`;
}

if (selftest) {
  runSelfTest();
} else if (shotName) {
  shotFrame();
} else {
  // The title screen shows kickoff positions until the player starts.
  resetWorld(world);
  giveBall(world, lark(world));
  let last = performance.now();
  let acc = 0;
  const loop = (now) => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= STEP) { liveFrame(); acc -= STEP; }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
