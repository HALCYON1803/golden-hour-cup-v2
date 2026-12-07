// Golden Hour Cup — the match itself: players, ball, clock, momentum and goals.
// The world is pure simulation with no drawing in it, so the same code drives the
// playable game, the staged screenshots and the headless self-test.

import { BALL, LARK, MATCH_MINUTES, MINUTE_SECONDS, MOMENTUM, PITCH, SQUAD, STEP, TEAMS } from './config.js';
import { makeRandom, range } from './random.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';
export const PHASE_GOLDEN = 'golden';

const GOAL_X = PITCH.width / 2;

/** Formation spots for a kickoff: five-a-side, Lark up top on the left channel. */
const SPOTS = {
  home: {
    lark: [26, 62], wren: [50, 58], diaz: [32, 46], marlow: [16, 40], solberg: [32, 4],
  },
  away: {
    okafor: [38, 62], petrov: [14, 58], kovac: [32, 46], ibrahim: [48, 40], volkov: [32, 96],
  },
};

function makePlayer(team, spec, spot) {
  return {
    team, id: spec.id, name: spec.name, number: spec.number, role: spec.role,
    you: !!spec.you, speed: spec.speed,
    x: spot[0], y: spot[1], vx: 0, vy: 0, face: team === 'home' ? 1 : -1,
    run: 0, moving: false, stamina: 100, hasBall: false, dive: 0, celebrating: false,
  };
}

export function createWorld(seed = 1) {
  const rnd = makeRandom(seed);
  const world = {
    seed, rnd,
    clock: 0, // game minutes, float
    score: { home: 0, away: 0 },
    phase: PHASE_TITLE,
    players: [],
    ball: { x: 32, y: 50, z: 0, vx: 0, vy: 0, vz: 0, owner: null, travel: null, kind: 'dead' },
    momentum: 0,
    crowd: 55, crowdTarget: 55,
    stats: { shots: [0, 0], passes: [0, 0], saves: [0, 0] },
    events: [], // {minute, text} goal log, newest last
    goalBanner: 0, // seconds left to show the GOAL banner
    lastScorer: null,
    goldenGoal: false,
    over: false,
    time: 0, // real seconds simulated
  };
  resetWorld(world);
  return world;
}

export function resetWorld(world) {
  world.players = [];
  for (const team of ['home', 'away']) {
    for (const spec of SQUAD[team]) {
      world.players.push(makePlayer(team, spec, SPOTS[team][spec.id]));
    }
  }
  world.ball = { x: 32, y: 50, z: 0, vx: 0, vy: 0, vz: 0, owner: null, travel: null, kind: 'dead' };
  world.clock = 0; world.score = { home: 0, away: 0 };
  world.phase = PHASE_TITLE; world.momentum = 0;
  world.crowd = 55; world.crowdTarget = 55;
  world.stats = { shots: [0, 0], passes: [0, 0], saves: [0, 0] };
  world.events = []; world.goalBanner = 0; world.lastScorer = null;
  world.goldenGoal = false; world.over = false; world.time = 0;
}

export function playerById(world, id) {
  return world.players.find((p) => p.id === id);
}

export function lark(world) {
  return playerById(world, 'lark');
}

export function ballCarrier(world) {
  return world.ball.owner ? playerById(world, world.ball.owner) : null;
}

/** Put the ball at a player's feet and mark them the carrier. */
export function giveBall(world, player) {
  if (world.ball.owner) playerById(world, world.ball.owner).hasBall = false;
  world.ball.owner = player.id;
  world.ball.travel = null;
  world.ball.kind = 'owned';
  world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
  player.hasBall = true;
  placeBallAtFeet(world, player);
}

export function placeBallAtFeet(world, player) {
  world.ball.x = player.x + player.face * 0.9;
  world.ball.y = player.y + 0.9;
  world.ball.z = 0;
}

/** Kick off from the centre after a goal: teams walk back, Lark takes the ball. */
export function kickoff(world, teamWithBall) {
  for (const p of world.players) {
    const spot = SPOTS[p.team][p.id];
    p.x = spot[0]; p.y = spot[1]; p.vx = 0; p.vy = 0; p.dive = 0; p.celebrating = false;
  }
  giveBall(world, playerById(world, teamWithBall === 'home' ? 'lark' : 'okafor'));
  world.phase = PHASE_PLAY;
}

/** Direct staging helpers the screenshot scenes use: same state, no shortcuts. */
export function setClock(world, minutes) { world.clock = minutes; }
export function setScore(world, home, away) { world.score.home = home; world.score.away = away; }
export function setMomentum(world, n) { world.momentum = Math.max(0, Math.min(MOMENTUM.need, n)); }
export function placeAt(world, id, x, y) {
  const p = playerById(world, id);
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
}
export function faceToward(world, id, x, y) {
  const p = playerById(world, id);
  p.face = x >= p.x ? 1 : -1;
}

/** Register a goal in the book: score, log, crowd eruption, banner. */
export function registerGoal(world, team, scorerName) {
  world.score[team] += 1;
  world.lastScorer = scorerName;
  world.events.push({ minute: Math.floor(world.clock), team, scorer: scorerName });
  world.crowd = 100; world.crowdTarget = 92;
  world.goalBanner = 3.2;
  world.phase = PHASE_GOAL;
  world.ball.kind = 'dead';
  if (world.ball.owner) playerById(world, world.ball.owner).hasBall = false;
  world.ball.owner = null;
  const scorer = world.players.find((p) => p.name === scorerName);
  if (scorer) scorer.celebrating = true;
}

function nearestOpponent(world, player, maxDist) {
  let best = null; let bestD = maxDist;
  for (const p of world.players) {
    if (p.team === player.team) continue;
    const d = Math.hypot(p.x - player.x, p.y - player.y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

function bestPassTarget(world, passer) {
  let best = null; let bestScore = -1e9;
  for (const p of world.players) {
    if (p.team !== passer.team || p.id === passer.id || p.role === 'GK') continue;
    const forward = p.y - passer.y;
    const dist = Math.hypot(p.x - passer.x, p.y - passer.y);
    if (dist > LARK.passRange || dist < 3) continue;
    const guard = nearestOpponent(world, p, 99);
    const space = guard ? Math.hypot(guard.x - p.x, guard.y - p.y) : 20;
    const score = forward * 1.6 + space * 2.2 - dist * 0.4;
    if (score > bestScore) { bestScore = score; best = p; }
  }
  return best;
}

/** Lark (or the autopilot) passes: the ball travels to the best open teammate. */
export function tryPass(world, passer) {
  if (!passer.hasBall || world.phase !== PHASE_PLAY) return false;
  const target = bestPassTarget(world, passer);
  if (!target) return false;
  passer.hasBall = false;
  world.ball.owner = null;
  world.ball.kind = 'travel';
  const dx = target.x - world.ball.x; const dy = target.y - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  world.ball.vx = (dx / dist) * BALL.passSpeed;
  world.ball.vy = (dy / dist) * BALL.passSpeed;
  world.ball.travel = { to: target.id, from: passer.id, fromTeam: passer.team };
  return true;
}

/** Shoot at the far corner of the goal this team attacks. A full meter makes it a power shot no keeper stops. */
export function tryShoot(world, shooter) {
  if (!shooter.hasBall || world.phase !== PHASE_PLAY) return false;
  const power = world.momentum >= MOMENTUM.need;
  const goalY = shooter.team === 'home' ? PITCH.goalY : PITCH.ownY;
  const corner = shooter.x < GOAL_X ? GOAL_X + 5.2 : GOAL_X - 5.2;
  const dx = corner - world.ball.x; const dy = goalY - world.ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const speed = power ? BALL.powerSpeed : BALL.shotSpeed;
  shooter.hasBall = false;
  world.ball.owner = null;
  world.ball.kind = 'shot';
  world.ball.vx = (dx / dist) * speed;
  world.ball.vy = (dy / dist) * speed;
  world.ball.vz = power ? 7.5 : 4.5;
  world.ball.travel = { to: null, from: shooter.id, fromTeam: shooter.team, power };
  world.stats.shots[shooter.team === 'home' ? 0 : 1] += 1;
  if (power) world.momentum = 0;
  return power;
}

function keeperSave(world, keeper, ball) {
  // The keeper dives toward the ball's line; only a power shot beats a set keeper.
  // Even then he dives — a power shot beats him, it does not freeze him.
  const travel = world.ball.travel;
  const reach = 2.4;
  if (Math.abs(ball.x - keeper.x) > reach) return false;
  keeper.dive = ball.x > keeper.x ? 1 : -1;
  if (travel && travel.power) return false;
  world.stats.saves[keeper.team === 'home' ? 0 : 1] += 1;
  return true;
}

function movePlayer(world, p, tx, ty, speed, dt) {
  const dx = tx - p.x; const dy = ty - p.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.2) { p.vx *= 0.8; p.vy *= 0.8; p.moving = false; return; }
  const want = Math.min(speed, (dist / dt) * 0.6);
  const ax = (dx / dist) * want - p.vx;
  const ay = (dy / dist) * want - p.vy;
  p.vx += ax * Math.min(1, LARK.accel * dt / 10);
  p.vy += ay * Math.min(1, LARK.accel * dt / 10);
  p.x += p.vx * dt; p.y += p.vy * dt;
  p.x = Math.max(1.5, Math.min(PITCH.width - 1.5, p.x));
  p.y = Math.max(1.5, Math.min(PITCH.length - 1.5, p.y));
  if (Math.abs(p.vx) > 0.4) p.face = p.vx > 0 ? 1 : -1;
  p.moving = Math.hypot(p.vx, p.vy) > 0.8;
  p.run += Math.hypot(p.vx, p.vy) * dt * 1.6;
}

/** Teammates find space ahead of the ball; opponents press the carrier. */
function aiMove(world, p, dt) {
  if (p.role === 'GK') {
    const ballX = world.ball.x;
    const home = p.team === 'home';
    const line = home ? 4 : 96;
    movePlayer(world, p, ballX * 0.7 + GOAL_X * 0.3, line, 6.5, dt);
    // A dive settles back to upright once the danger has passed.
    if (world.ball.kind !== 'shot') p.dive *= Math.max(0, 1 - dt * 2.5);
    return;
  }
  if (p.hasBall) {
    // The carrier drives at the goal their team attacks and shoots when close.
    const goalY = p.team === 'home' ? PITCH.goalY : PITCH.ownY;
    const dGoal = Math.hypot(GOAL_X - p.x, goalY - p.y);
    if (dGoal < 24 && world.rnd() < 0.06) { tryShoot(world, p); return; }
    movePlayer(world, p, GOAL_X + (p.x < GOAL_X ? -3 : 3), goalY, p.speed, dt);
    return;
  }
  const carrier = ballCarrier(world);
  const anchor = SPOTS[p.team][p.id];
  if (carrier && carrier.team === p.team && p.id !== carrier.id) {
    // Support run: push upfield and wide of the carrier.
    const side = p.x < 32 ? -1 : 1;
    movePlayer(world, p, anchor[0] + side * 4, Math.min(88, carrier.y + 10), p.speed * 0.82, dt);
  } else if (carrier && carrier.team !== p.team) {
    // Press: the nearest two close down, the rest hold their shape.
    const d = Math.hypot(p.x - carrier.x, p.y - carrier.y);
    const mates = world.players.filter((q) => q.team === p.team && q.role !== 'GK');
    mates.sort((a, b) => Math.hypot(a.x - carrier.x, a.y - carrier.y) - Math.hypot(b.x - carrier.x, b.y - carrier.y));
    if (mates[0] === p || mates[1] === p) movePlayer(world, p, carrier.x, carrier.y, p.speed, dt);
    else movePlayer(world, p, anchor[0], anchor[1], p.speed * 0.7, dt);
    void d;
  } else {
    movePlayer(world, p, anchor[0], anchor[1], p.speed * 0.7, dt);
  }
}

function stepBall(world, dt) {
  const b = world.ball;
  if (b.kind === 'owned' && b.owner) {
    placeBallAtFeet(world, playerById(world, b.owner));
    return;
  }
  if (b.kind === 'dead') return;
  b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
  if (b.z > 0) b.vz -= 22 * dt; else { b.z = 0; b.vz = 0; }
  const drag = Math.max(0, 1 - BALL.friction * dt * 0.35);
  b.vx *= drag; b.vy *= drag;

  // A travelling pass arrives, is cut out, or runs loose.
  if (b.kind === 'travel' && b.travel) {
    const target = playerById(world, b.travel.to);
    if (Math.hypot(target.x - b.x, target.y - b.y) < 1.4) {
      // giveBall clears travel, so keep the passer's team first.
      const fromTeam = b.travel.fromTeam;
      giveBall(world, target);
      if (fromTeam === 'home') {
        world.momentum = Math.min(MOMENTUM.need, world.momentum + 1);
        world.stats.passes[0] += 1;
      } else {
        world.stats.passes[1] += 1;
      }
      return;
    }
    const cut = nearestOpponent(world, target, 1.1);
    if (cut && Math.hypot(cut.x - b.x, cut.y - b.y) < 1.1) {
      if (b.travel.fromTeam === 'home') world.momentum = 0;
      giveBall(world, cut);
      return;
    }
    if (Math.hypot(b.vx, b.vy) < 2) { b.kind = 'loose'; b.travel = null; }
  }

  // A shot: the defending keeper, the goal it attacks, or wide.
  if (b.kind === 'shot') {
    const travel = b.travel;
    const attacking = travel ? travel.fromTeam : 'home';
    const goalY = attacking === 'home' ? PITCH.goalY : PITCH.ownY;
    const defending = attacking === 'home' ? 'away' : 'home';
    const keeper = world.players.find((p) => p.role === 'GK' && p.team === defending);
    const nearLine = attacking === 'home' ? (b.y >= 93 && b.y < 100) : (b.y <= 7 && b.y > 0);
    if (nearLine && keeperSave(world, keeper, b)) {
      b.vx = -b.vx * 0.3; b.vy = attacking === 'home' ? -4 : 4; b.vz = 3; b.kind = 'loose'; b.travel = null;
      return;
    }
    const crossed = attacking === 'home' ? b.y >= PITCH.goalY : b.y <= PITCH.ownY;
    if (crossed) {
      const scored = Math.abs(b.x - GOAL_X) <= PITCH.goalHalf && b.z < 3.2;
      if (scored) {
        const scorer = b.travel ? playerById(world, b.travel.from).name : 'LARK';
        registerGoal(world, attacking, scorer);
      } else {
        b.kind = 'dead';
        kickoff(world, attacking === 'home' ? 'away' : 'home');
      }
      return;
    }
  }

  // Loose ball: anyone close picks it up.
  if (b.kind === 'loose') {
    for (const p of world.players) {
      if (Math.hypot(p.x - b.x, p.y - b.y) < 1.2) { giveBall(world, p); return; }
    }
    if (b.x < 1 || b.x > PITCH.width - 1) { b.vx = -b.vx * 0.5; b.x = Math.max(1, Math.min(PITCH.width - 1, b.x)); }
    if (b.y < 1 || b.y > PITCH.length - 1) { b.vy = -b.vy * 0.5; b.y = Math.max(1, Math.min(PITCH.length - 1, b.y)); }
  }
}

function stepClock(world, dt) {
  if (world.phase !== PHASE_PLAY && world.phase !== PHASE_GOLDEN) return;
  if (world.goldenGoal) { world.clock = MATCH_MINUTES; return; }
  world.clock += (dt / MINUTE_SECONDS);
  if (world.clock >= MATCH_MINUTES && !world.goldenGoal) {
    if (world.score.home === world.score.away) {
      world.goldenGoal = true;
      world.phase = PHASE_GOLDEN;
      world.clock = MATCH_MINUTES;
    } else {
      world.phase = PHASE_FULLTIME;
      world.clock = MATCH_MINUTES;
      world.over = true;
    }
  }
}

/**
 * One fixed step. `input` drives Lark: {mx, my, sprint, pass, shoot}.
 * Pass and shoot are edge-triggered by the caller (main.js), so step only moves.
 */
export function stepWorld(world, dt, input) {
  world.time += dt;
  if (world.goalBanner > 0) {
    world.goalBanner -= dt;
    if (world.goalBanner <= 0 && world.phase === PHASE_GOAL) {
      if (world.goldenGoal) {
        // Golden goal: the goal that just went in ends the match outright.
        world.phase = PHASE_FULLTIME;
        world.over = true;
        return;
      }
      kickoff(world, world.lastScorer === 'OKAFOR' ? 'home' : 'away');
    }
  }
  if (world.phase === PHASE_TITLE || world.phase === PHASE_FULLTIME) return;
  stepClock(world, dt);
  if (world.phase === PHASE_FULLTIME) return;

  const me = lark(world);
  if (input && me.hasBall) {
    const sprinting = input.sprint && me.stamina > 1;
    const speed = sprinting ? LARK.sprint : LARK.speed;
    const mag = Math.hypot(input.mx, input.my) || 1;
    const tx = me.x + (input.mx / mag) * 6;
    const ty = me.y + (input.my / mag) * 6;
    movePlayer(world, me, tx, ty, speed, dt);
    if (sprinting) me.stamina = Math.max(0, me.stamina - LARK.sprintDrain * dt);
    else me.stamina = Math.min(LARK.staminaMax, me.stamina + LARK.regen * dt);
  } else if (input) {
    // Chasing without the ball: Lark still runs, just without the dribble.
    const mag = Math.hypot(input.mx, input.my) || 1;
    movePlayer(world, me, me.x + (input.mx / mag) * 6, me.y + (input.my / mag) * 6, LARK.speed, dt);
    me.stamina = Math.min(LARK.staminaMax, me.stamina + LARK.regen * dt);
  }
  for (const p of world.players) {
    if (p.id === 'lark') continue;
    if (p.celebrating) continue;
    aiMove(world, p, dt);
  }
  // The carrier's marker keeps the ball glued while everyone else settles.
  stepBall(world, dt);
  // A carrier tackled by touch loses the ball to the presser — checked at most
  // twice a second, so a dribble past a defender is a real chance, not a dice roll.
  // Either team can win it back: a stalled match is a dead game.
  const carrier = ballCarrier(world);
  if (carrier) {
    world.tackleClock = (world.tackleClock || 0) + dt;
    if (world.tackleClock > 0.5) {
      world.tackleClock = 0;
      const presser = nearestOpponent(world, carrier, 1.0);
      if (presser && world.rnd() < 0.3) {
        if (carrier.team === 'home') world.momentum = 0;
        giveBall(world, presser);
      }
    }
  }
  // Crowd drifts back toward its baseline after the roar.
  world.crowd += (world.crowdTarget - world.crowd) * dt * 0.5;
}

export function step(world, input) {
  stepWorld(world, STEP, input || { mx: 0, my: 0, sprint: false });
}

/** The match story, as the clock would tell it: "9' LARK" lines for the board. */
export function goalLines(world) {
  return world.events.map((e) => `${e.minute}' ${e.scorer}`);
}
