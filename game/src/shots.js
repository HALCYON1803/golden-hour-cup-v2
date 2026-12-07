// The four screenshot scenes behind ?shot=cover|momentum|powershot|fulltime.
// Each scene builds the real world, puts it in the match state the story says
// it is in, then plays a few real steps with a small autopilot so the frame is
// a live moment — a dribble mid-stride, a ball mid-flight — never a posed doll.

import { PHASE_FULLTIME, PHASE_GOAL, PHASE_PLAY, PHASE_TITLE, createWorld, faceToward, giveBall, lark, placeAt, playerById, registerGoal, setClock, setMomentum, setScore, stepWorld, tryShoot } from './world.js';
import { STORY } from './config.js';

const STEP = 1 / 60;

/** Steer Lark toward (tx, ty) for `seconds`, teammates and rivals reacting. */
function autopilot(world, tx, ty, seconds) {
  const me = lark(world);
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const dx = tx - me.x; const dy = ty - me.y;
    const mag = Math.hypot(dx, dy) || 1;
    stepWorld(world, STEP, { mx: dx / mag, my: dy / mag, sprint: dy > 0 });
  }
}

/** Let the ball fly for `seconds` with nobody touching the controls. */
function letItFly(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) stepWorld(world, STEP, { mx: 0, my: 0, sprint: false });
}

/** Write the goals that have already happened into the book, in order. */
function replayGoals(world, uptoMinute) {
  for (const g of STORY.goals) {
    if (g.minute > uptoMinute) break;
    setClock(world, g.minute);
    registerGoal(world, g.team, g.scorer);
    world.phase = PHASE_PLAY;
    world.goalBanner = 0;
  }
}

/** 1 — Cover. Kickoff, golden hour, Lark on the ball, the whole game ahead. */
function stageCover(world) {
  world.phase = PHASE_TITLE;
  setClock(world, 0.2);
  setScore(world, 0, 0);
  giveBall(world, lark(world));
  placeAt(world, 'wren', 48, 66);
  placeAt(world, 'diaz', 34, 52);
  placeAt(world, 'okafor', 40, 72);
  placeAt(world, 'petrov', 16, 66);
  faceToward(world, 'lark', 32, 90);
  world.phase = PHASE_PLAY;
  autopilot(world, 30, 74, 1.4);
  world.phase = PHASE_TITLE;
  setClock(world, 0.2);
  return { screen: PHASE_TITLE, prompt: 'YOU ARE J. LARK 11', promptSub: 'Move with WASD — pass with X, shoot with SPACE', hot: null };
}

/** 2 — Momentum. 77:41, 1–1, two good passes banked, Diaz open ahead. */
function stageMomentum(world) {
  replayGoals(world, 14);
  setScore(world, 1, 1);
  setClock(world, 77.7);
  setMomentum(world, 2);
  world.phase = PHASE_PLAY;
  placeAt(world, 'lark', 24, 58);
  placeAt(world, 'diaz', 38, 74);
  placeAt(world, 'wren', 52, 70);
  placeAt(world, 'marlow', 14, 52);
  placeAt(world, 'okafor', 30, 66);
  placeAt(world, 'ibrahim', 44, 62);
  giveBall(world, lark(world));
  faceToward(world, 'lark', 38, 74);
  faceToward(world, 'diaz', 32, 92);
  autopilot(world, 30, 66, 0.7);
  setClock(world, 77.7);
  setMomentum(world, 2); // the dribble must not have spent or filled the meter
  return { screen: PHASE_PLAY, prompt: 'PASS NOW', promptSub: 'Third pass fills the meter — Diaz is open', hot: 'pass' };
}

/** 3 — Power shot. 83:05, meter full, Lark strikes for the hat-trick. */
function stagePowerShot(world) {
  replayGoals(world, 78);
  setScore(world, 2, 1);
  setClock(world, 83.1);
  setMomentum(world, 3);
  world.phase = PHASE_PLAY;
  placeAt(world, 'lark', 30, 86);
  placeAt(world, 'diaz', 40, 78);
  placeAt(world, 'wren', 50, 82);
  placeAt(world, 'volkov', 33, 95);
  giveBall(world, lark(world));
  faceToward(world, 'lark', 37, 100);
  tryShoot(world, lark(world));
  setMomentum(world, 3); // the frame is the strike itself: the meter was full
  letItFly(world, 0.18); // short flight: ball still rising, keeper mid-dive
  setClock(world, 83.1);
  return { screen: PHASE_PLAY, prompt: 'POWER SHOT!', promptSub: "Lark 83' — the hat-trick strike", hot: 'shoot' };
}

/** 4 — Full time. 3–1, hat-trick hero, the board tells the whole match. */
function stageFullTime(world) {
  replayGoals(world, 83);
  setScore(world, 3, 1);
  setClock(world, 90);
  world.phase = PHASE_FULLTIME;
  world.over = true;
  world.crowd = 100; world.crowdTarget = 96;
  placeAt(world, 'lark', 32, 52);
  placeAt(world, 'wren', 44, 56);
  placeAt(world, 'diaz', 22, 56);
  placeAt(world, 'marlow', 32, 42);
  for (const p of world.players) {
    if (p.team === 'home' && p.role !== 'GK') p.celebrating = true;
    p.moving = false;
  }
  giveBall(world, lark(world));
  world.stats.shots = [...STORY.stats.shots];
  world.stats.passes = [...STORY.stats.passes];
  world.stats.saves = [...STORY.stats.saves];
  return { screen: PHASE_FULLTIME, prompt: null, promptSub: null, hot: null };
}

const STAGES = { cover: stageCover, momentum: stageMomentum, powershot: stagePowerShot, fulltime: stageFullTime };

/**
 * Set `world` to the named scene and return the view the renderer should use.
 * Any other name stages the cover.
 */
export function stageShot(name, world) {
  const stage = STAGES[name] || STAGES.cover;
  return stage(world);
}

export function shotNames() {
  return Object.keys(STAGES);
}
