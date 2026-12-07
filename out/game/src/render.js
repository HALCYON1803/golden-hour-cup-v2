// Golden Hour Cup — everything the eye sees, drawn on one canvas.
// The camera sits behind Lark and looks up the pitch at golden hour: a low sun,
// lit stands, long shadows, and a chibi striker big in the foreground. A wide
// "tactical" camera is used for the full-time frame so both goals show at once.

import { CAMERA, CLOCK_GOLDEN, MOMENTUM, PALETTE, PITCH, STORY, TEAMS, TITLE } from './config.js';
import { PHASE_FULLTIME, PHASE_GOAL, PHASE_TITLE } from './world.js';
import { makeRandom } from './random.js';

const W = 1280; const H = 800;
const HORIZON = 196; // screen y of the far touchline's vanishing band
const BOTTOM = 800;

// Crowd speckle, fixed per seed so frames do not shimmer between shots.
const crowdCache = new Map();
function crowdDots(seed) {
  if (!crowdCache.has(seed)) {
    const rnd = makeRandom(seed * 7919 + 13);
    const dots = [];
    const cols = ['#ffd76e', '#ff8a5c', '#7ec8ff', '#ffffff', '#ff5d8a', '#9dff8a', '#e8e4ff'];
    for (let i = 0; i < 900; i += 1) {
      dots.push({ x: rnd(), y: rnd(), c: cols[Math.floor(rnd() * cols.length)], r: 1 + rnd() * 1.6 });
    }
    crowdCache.set(seed, dots);
  }
  return crowdCache.get(seed);
}

let confetti = [];
let lastEventCount = 0;

function makeCamera(world, wide) {
  const me = world.players.find((p) => p.id === 'lark');
  if (wide) return { camX: 32, camY: -26, reach: CAMERA.wideReach, lift: CAMERA.lift };
  return { camX: me.x, camY: me.y - 8, reach: CAMERA.reach, lift: CAMERA.lift };
}

/** Project a world point onto the screen. Returns {x, y, s} (s = draw scale). */
function makeProject(cam) {
  return (wx, wy) => {
    const depth = wy - cam.camY;
    const t = Math.max(0, Math.min(1.08, depth / cam.reach));
    const y = BOTTOM - (1 - Math.pow(1 - t, 2)) * (BOTTOM - HORIZON);
    const s = (1.8 - 1.3 * t) * cam.lift;
    const x = W / 2 + (wx - cam.camX) * 9.5 * s;
    return { x, y, s, t };
  };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, world, baseY) {
  // Deep dusk first, so no band of the page ever shows through below the sky.
  ctx.fillStyle = '#241a3d';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, 0, 250);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyMid);
  g.addColorStop(1, PALETTE.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 260);
  // Low sun with a warm halo, left of the stands.
  const sunX = 218; const sunY = 148;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 130);
  halo.addColorStop(0, 'rgba(255, 215, 110, 0.95)');
  halo.addColorStop(0.35, 'rgba(255, 154, 61, 0.45)');
  halo.addColorStop(1, 'rgba(255, 154, 61, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 140, sunY - 140, 280, 280);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2); ctx.fill();
  // A few slow clouds, hatched edges so they are not flat fills.
  ctx.fillStyle = 'rgba(255, 214, 170, 0.55)';
  for (const [cx, cy, cw] of [[820, 66, 190], [1010, 108, 150], [520, 44, 120]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw / 2, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 214, 170, 0.3)';
    ctx.beginPath();
    ctx.ellipse(cx + 18, cy + 12, cw / 2.4, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 214, 170, 0.55)';
  }
  // Distant hills under the far stand, anchored to the goal line so the
  // stands always sit directly behind the goal, whatever the camera does.
  const base = baseY;
  ctx.fillStyle = '#3a2350';
  ctx.beginPath();
  ctx.moveTo(0, base - 118); ctx.quadraticCurveTo(320, base - 150, 660, base - 122);
  ctx.quadraticCurveTo(980, base - 104, 1280, base - 126);
  ctx.lineTo(1280, base - 96); ctx.lineTo(0, base - 96); ctx.closePath(); ctx.fill();
}

/**
 * The stands, anchored to the projected far goal line (`baseY`): roof, tiers,
 * crowd, name board and floodlights all sit directly behind the goal, so the
 * camera can follow Lark without the stands floating away from the pitch.
 * The name board is skipped on the title screen, where the big title owns
 * that band of the frame.
 */
function drawStands(ctx, world, baseY, showBoard) {
  const base = baseY;
  const dots = crowdDots(world.seed);
  const jump = world.crowd > 88 ? Math.sin(world.time * 14) * 2.2 : 0;
  // Stand block behind the far goal: roof, tiers, crowd, hoardings.
  ctx.fillStyle = PALETTE.standRoof;
  ctx.fillRect(0, base - 136, W, 24);
  const g = ctx.createLinearGradient(0, base - 112, 0, base - 32);
  g.addColorStop(0, '#2c2150'); g.addColorStop(1, '#1a1233');
  ctx.fillStyle = g;
  ctx.fillRect(0, base - 112, W, 80);
  for (const d of dots) {
    const x = 14 + d.x * (W - 28);
    const y = (base - 104) + d.y * 66 + (d.y > 0.5 ? jump : 0);
    ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.arc(x, y, d.r, 0, Math.PI * 2); ctx.fill();
  }
  // Stand name board, lit by the floodlights.
  if (showBoard) {
    ctx.fillStyle = '#0e0a1e';
    ctx.fillRect(430, base - 106, 420, 30);
    ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 2;
    ctx.strokeRect(430, base - 106, 420, 30);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = '700 21px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('LANTERN BAY ARENA', 640, base - 91);
  }
  // Floodlight towers, two, with glow.
  for (const fx of [72, 1208]) {
    ctx.fillStyle = '#241a3d';
    ctx.fillRect(fx - 5, base - 190, 10, 78);
    ctx.fillStyle = '#3a2a5e';
    ctx.fillRect(fx - 26, base - 202, 52, 20);
    ctx.fillStyle = PALETTE.flood;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath(); ctx.arc(fx - 18 + i * 12, base - 192, 4, 0, Math.PI * 2); ctx.fill();
    }
    const glow = ctx.createRadialGradient(fx, base - 192, 2, fx, base - 192, 90);
    glow.addColorStop(0, 'rgba(255, 243, 196, 0.5)');
    glow.addColorStop(1, 'rgba(255, 243, 196, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 90, base - 282, 180, 180);
  }
  // Hoardings along the far touchline, just in front of the stands.
  const boards = ['GOLDEN HOUR CUP', 'HARBOUR LIGHTS', 'LANTERN BAY', 'EMBER ROVERS'];
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i % 2 ? '#12355b' : '#ffc93c';
    ctx.fillRect(40 + i * 310, base - 30, 290, 24);
    ctx.fillStyle = i % 2 ? '#ffffff' : '#12355b';
    ctx.font = '700 15px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(boards[i], 40 + i * 310 + 145, base - 14);
  }
}

function drawPitch(ctx, project) {
  // Mow stripes in perspective: alternating bands down the pitch.
  const bands = 12;
  for (let i = 0; i < bands; i += 1) {
    const t0 = i / bands; const t1 = (i + 1) / bands;
    const y0 = PITCH.length * t0; const y1 = PITCH.length * t1;
    const a = project(0, y0); const b = project(PITCH.width, y0);
    const c = project(PITCH.width, y1); const d = project(0, y1);
    ctx.fillStyle = i % 2 ? PALETTE.grassA : PALETTE.grassB;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
  }
  // Warm golden-hour wash over the grass, stronger near the sun side.
  const wash = ctx.createLinearGradient(0, HORIZON, 0, H);
  wash.addColorStop(0, 'rgba(255, 154, 61, 0.10)');
  wash.addColorStop(0.6, 'rgba(255, 154, 61, 0.22)');
  wash.addColorStop(1, 'rgba(255, 154, 61, 0.30)');
  ctx.fillStyle = wash;
  ctx.beginPath();
  const p0 = project(0, 0); const p1 = project(PITCH.width, 0);
  const p2 = project(PITCH.width, PITCH.length); const p3 = project(0, PITCH.length);
  ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
  ctx.closePath(); ctx.fill();

  // Chalk lines: touchlines, halfway, centre circle, far penalty box and goal area.
  ctx.strokeStyle = PALETTE.line; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  const line = (pts) => {
    ctx.beginPath();
    pts.forEach((pt, i) => { const q = project(pt[0], pt[1]); if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); });
    ctx.closePath(); ctx.stroke();
  };
  line([[0, 0], [PITCH.width, 0], [PITCH.width, PITCH.length], [0, PITCH.length]]);
  line([[0, 50], [PITCH.width, 50]]);
  line([[18, 82], [46, 82], [46, 100], [18, 100]]);
  line([[25, 92], [39, 92], [39, 100], [25, 100]]);
  // Centre circle as a projected ellipse.
  ctx.beginPath();
  for (let a = 0; a <= Math.PI * 2 + 0.01; a += 0.15) {
    const q = project(32 + Math.cos(a) * 9, 50 + Math.sin(a) * 9);
    if (a === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
  }
  ctx.stroke();
  // Penalty spot.
  const spot = project(32, 89);
  ctx.fillStyle = PALETTE.line;
  ctx.beginPath(); ctx.arc(spot.x, spot.y, 3.5 * spot.s, 0, Math.PI * 2); ctx.fill();
}

function drawGoal(ctx, project) {
  // The far goal: posts, crossbar and a net with a light crosshatch.
  const left = project(25, 100); const right = project(39, 100);
  const topY = left.y - 46 * left.s;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 5 * left.s;
  ctx.beginPath();
  ctx.moveTo(left.x, left.y); ctx.lineTo(left.x, topY);
  ctx.lineTo(right.x, topY); ctx.lineTo(right.x, right.y);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(left.x, topY, right.x - left.x, left.y - topY);
  ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1;
  for (let i = 1; i < 6; i += 1) {
    const x = left.x + ((right.x - left.x) * i) / 6;
    ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x, left.y); ctx.stroke();
  }
  for (let i = 1; i < 4; i += 1) {
    const y = topY + ((left.y - topY) * i) / 4;
    ctx.beginPath(); ctx.moveTo(left.x, y); ctx.lineTo(right.x, y); ctx.stroke();
  }
}

function drawShadow(ctx, x, y, s, wide) {
  ctx.fillStyle = 'rgba(20, 10, 30, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 10 * s, y, 26 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
}

/** One chibi footballer. `toward` faces the camera (face visible); `away` shows the back and number. */
function drawChibi(ctx, p, sx, sy, s, toward) {
  const kit = TEAMS[p.team].kit; const trim = TEAMS[p.team].trim;
  const swing = p.moving ? Math.sin(p.run * 2.2) * 0.35 : 0;
  const bob = p.moving ? Math.abs(Math.sin(p.run * 2.2)) * 2.5 * s : 0;
  // A diving keeper leans hard and throws his body sideways — a 10-degree
  // tilt reads as standing still at this size, so the dive is drawn big.
  const diveShift = (p.dive || 0) * 11 * s;
  const diveTilt = (p.dive || 0) * 0.45;
  ctx.save();
  ctx.translate(sx + diveShift, sy - bob);
  ctx.rotate(diveTilt);
  drawShadow(ctx, 0, 0, s, false);
  const legH = 15 * s;
  // Legs and boots, mid-stride.
  ctx.strokeStyle = TEAMS[p.team].shorts; ctx.lineWidth = 6 * s; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-4 * s, -legH); ctx.lineTo((-4 - swing * 14) * s, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4 * s, -legH); ctx.lineTo((4 + swing * 14) * s, 0); ctx.stroke();
  ctx.fillStyle = '#1c1c22';
  ctx.beginPath(); ctx.ellipse((-4 - swing * 14) * s, -1, 5 * s, 3 * s, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse((4 + swing * 14) * s, -1, 5 * s, 3 * s, 0, 0, Math.PI * 2); ctx.fill();
  // Torso: kit shirt with trim collar and shorts band.
  ctx.fillStyle = kit;
  roundRect(ctx, -13 * s, -legH - 20 * s, 26 * s, 22 * s, 7 * s); ctx.fill();
  ctx.fillStyle = trim;
  ctx.fillRect(-13 * s, -legH - 20 * s, 26 * s, 4 * s);
  // Arms, pumping with the run.
  ctx.strokeStyle = kit; ctx.lineWidth = 5 * s;
  ctx.beginPath(); ctx.moveTo(-12 * s, -legH - 16 * s); ctx.lineTo((-17 - swing * 8) * s, -legH - 4 * s); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(12 * s, -legH - 16 * s); ctx.lineTo((17 + swing * 8) * s, -legH - 4 * s); ctx.stroke();
  // Big chibi head.
  const headY = -legH - 34 * s;
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath(); ctx.arc(0, headY, 14 * s, 0, Math.PI * 2); ctx.fill();
  // Hair: dark swoop for Harbour, ember-red for Rovers, keeper's cap band.
  ctx.fillStyle = p.team === 'home' ? '#2b2118' : '#7a1f1f';
  ctx.beginPath(); ctx.arc(0, headY - 3 * s, 14 * s, Math.PI, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(6 * s, headY - 12 * s, 9 * s, 5 * s, 0.5, 0, Math.PI * 2); ctx.fill();
  if (toward) {
    // Face: big shining eyes, smile, blush.
    ctx.fillStyle = '#1c1c22';
    ctx.beginPath(); ctx.arc(-5 * s, headY - 1 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5 * s, headY - 1 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(-4.2 * s, headY - 1.8 * s, 0.9 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5.8 * s, headY - 1.8 * s, 0.9 * s, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#8a4a2a'; ctx.lineWidth = 1.6 * s;
    ctx.beginPath(); ctx.arc(0, headY + 4 * s, 5 * s, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    ctx.fillStyle = 'rgba(255, 120, 120, 0.55)';
    ctx.beginPath(); ctx.arc(-9 * s, headY + 4 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(9 * s, headY + 4 * s, 2.6 * s, 0, Math.PI * 2); ctx.fill();
  } else {
    // Back of the shirt: the number, big and readable.
    ctx.fillStyle = trim === '#ffffff' ? '#ffffff' : '#12355b';
    ctx.font = `800 ${Math.round(15 * s)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(p.number), 0, -legH - 9 * s);
  }
  ctx.restore();
}

function drawBall(ctx, world, project) {
  const b = world.ball;
  const q = project(b.x, b.y);
  const lift = b.z * 6 * q.s;
  // Trail while it flies: a pass travels, a shot rises.
  if ((b.kind === 'travel' || b.kind === 'shot') && Math.hypot(b.vx, b.vy) > 4) {
    for (let i = 1; i <= 5; i += 1) {
      const tq = project(b.x - b.vx * i * 0.03, b.y - b.vy * i * 0.03);
      ctx.fillStyle = `rgba(255,255,255,${0.35 - i * 0.06})`;
      ctx.beginPath(); ctx.arc(tq.x, tq.y - (b.z - i * 0.4) * 4 * tq.s, 7 * q.s * (1 - i * 0.12), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(20, 10, 30, 0.35)';
  ctx.beginPath(); ctx.ellipse(q.x, q.y, 10 * q.s, 3 * q.s, 0, 0, Math.PI * 2); ctx.fill();
  const r = 8.5 * q.s;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(q.x, q.y - lift, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#222'; ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(q.x, q.y - lift, r * 0.32, 0, Math.PI * 2); ctx.fill();
  if (b.kind === 'shot' && b.travel && b.travel.power) {
    ctx.strokeStyle = 'rgba(255, 215, 110, 0.9)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(q.x, q.y - lift, r + 5, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawYouMarker(ctx, world, project) {
  const me = world.players.find((p) => p.id === 'lark');
  const q = project(me.x, me.y);
  const top = q.y - 78 * q.s;
  const bounce = Math.sin(world.time * 5) * 4;
  ctx.fillStyle = PALETTE.you;
  ctx.beginPath();
  ctx.moveTo(q.x, top + 16 + bounce);
  ctx.lineTo(q.x - 11, top + bounce);
  ctx.lineTo(q.x + 11, top + bounce);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.font = '800 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,10,30,0.85)';
  ctx.strokeText('YOU', q.x, top - 12 + bounce);
  ctx.fillStyle = PALETTE.you;
  ctx.fillText('YOU', q.x, top - 12 + bounce);
}

function drawScoreboard(ctx, world) {
  const { home, away } = world.score;
  const mins = Math.floor(world.clock);
  const clock = world.goldenGoal ? CLOCK_GOLDEN : `${String(mins).padStart(2, '0')}:00`;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 390, 14, 500, 64, 12); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  roundRect(ctx, 390, 14, 500, 64, 12); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '700 13px "Trebuchet MS", sans-serif';
  ctx.fillText('GOLDEN HOUR CUP  •  LANTERN BAY ARENA', 640, 30);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 26px "Trebuchet MS", sans-serif';
  ctx.fillText(`${TEAMS.home.short} ${home} – ${away} ${TEAMS.away.short}`, 640, 56);
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '800 20px "Trebuchet MS", sans-serif';
  ctx.fillText(clock, 852, 56);
}

function drawMomentum(ctx, world) {
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 24, 14, 240, 64, 12); ctx.fill();
  ctx.strokeStyle = world.momentum >= MOMENTUM.need ? PALETTE.gold : 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 2;
  roundRect(ctx, 24, 14, 240, 64, 12); ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('MOMENTUM', 40, 32);
  for (let i = 0; i < MOMENTUM.need; i += 1) {
    const x = 44 + i * 44; const y = 58;
    ctx.fillStyle = i < world.momentum ? PALETTE.gold : 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.arc(x, y, 13, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    if (i < world.momentum) {
      ctx.fillStyle = '#7a4d00';
      ctx.font = '800 13px "Trebuchet MS", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), x, y + 1);
    }
  }
  ctx.fillStyle = world.momentum >= MOMENTUM.need ? PALETTE.gold : PALETTE.muted;
  ctx.font = '700 13px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(world.momentum >= MOMENTUM.need ? 'POWER SHOT READY!' : `${world.momentum}/3 passes`, 172, 58);
}

function drawStamina(ctx, world) {
  const me = world.players.find((p) => p.id === 'lark');
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, 1016, 14, 240, 64, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2;
  roundRect(ctx, 1016, 14, 240, 64, 12); ctx.stroke();
  ctx.fillStyle = PALETTE.text;
  ctx.font = '800 14px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.fillText('STAMINA — LARK 11', 1032, 32);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 1032, 48, 208, 14, 7); ctx.fill();
  const w = 208 * (me.stamina / 100);
  ctx.fillStyle = me.stamina > 35 ? '#7ed957' : '#ff5d5d';
  roundRect(ctx, 1032, 48, Math.max(8, w), 14, 7); ctx.fill();
}

function drawRadar(ctx, world) {
  // Mini pitch, bottom-left: both goals, both teams, the ball — the whole game at a glance.
  const x0 = 24; const y0 = 640; const w = 150; const h = 118;
  ctx.fillStyle = PALETTE.panel;
  roundRect(ctx, x0, y0, w, h, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.lineWidth = 1.5;
  roundRect(ctx, x0, y0, w, h, 10); ctx.stroke();
  const px = x0 + 14; const py = y0 + 12; const pw = w - 28; const ph = h - 30;
  ctx.fillStyle = '#2f6b2a';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1;
  ctx.strokeRect(px, py, pw, ph);
  ctx.beginPath(); ctx.moveTo(px, py + ph / 2); ctx.lineTo(px + pw, py + ph / 2); ctx.stroke();
  // Both goals: the one we attack at the top, ours at the bottom.
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px + pw / 2 - 14, py - 3, 28, 4);
  ctx.fillRect(px + pw / 2 - 14, py + ph - 1, 28, 4);
  for (const p of world.players) {
    ctx.fillStyle = p.team === 'home' ? TEAMS.home.kit : TEAMS.away.kit;
    ctx.beginPath();
    ctx.arc(px + (p.x / PITCH.width) * pw, py + (p.y / PITCH.length) * ph, p.you ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fill();
    if (p.you) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke(); }
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(px + (world.ball.x / PITCH.width) * pw, py + (world.ball.y / PITCH.length) * ph, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '700 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PITCH RADAR', x0 + 8, y0 + h - 6);
}

function drawPrompt(ctx, text, sub) {
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '800 30px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 7; ctx.strokeStyle = 'rgba(20,10,30,0.9)';
  ctx.strokeText(text, 640, 120);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText(text, 640, 120);
  if (sub) {
    ctx.font = '700 17px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeText(sub, 640, 150);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(sub, 640, 150);
  }
}

function drawGoalBanner(ctx, world) {
  const scorer = world.lastScorer || 'LARK';
  ctx.fillStyle = 'rgba(18, 53, 91, 0.92)';
  roundRect(ctx, 340, 300, 600, 120, 16); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 3;
  roundRect(ctx, 340, 300, 600, 120, 16); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = '800 52px "Trebuchet MS", sans-serif';
  ctx.fillText('GOAL!', 640, 340);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px "Trebuchet MS", sans-serif';
  ctx.fillText(`${scorer}  •  ${world.score.home}–${world.score.away}`, 640, 388);
}

function drawFullTime(ctx, world) {
  ctx.fillStyle = 'rgba(10, 8, 26, 0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fdf6e3';
  roundRect(ctx, 330, 92, 620, 616, 18); ctx.fill();
  ctx.strokeStyle = PALETTE.gold; ctx.lineWidth = 4;
  roundRect(ctx, 330, 92, 620, 616, 18); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#12355b';
  ctx.font = '800 30px "Trebuchet MS", sans-serif';
  ctx.fillText('FULL TIME — YOU WON THE CUP', 640, 132);
  ctx.fillStyle = '#b3406b';
  ctx.font = '800 64px "Trebuchet MS", sans-serif';
  ctx.fillText('3 – 1', 640, 196);
  ctx.fillStyle = '#12355b';
  ctx.font = '700 17px "Trebuchet MS", sans-serif';
  ctx.fillText('HARBOUR LIGHTS  vs  EMBER ROVERS', 640, 240);
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(390, 264); ctx.lineTo(890, 264); ctx.stroke();
  ctx.fillStyle = '#12355b';
  ctx.font = '800 20px "Trebuchet MS", sans-serif';
  ctx.fillText('HAT-TRICK HERO: J. LARK 11', 640, 292);
  ctx.font = '700 18px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#333a4d';
  const lines = ["9'  LARK", "14'  OKAFOR", "78'  LARK", "83'  LARK  —  POWER SHOT"];
  lines.forEach((l, i) => ctx.fillText(l, 640, 322 + i * 26));
  ctx.strokeStyle = '#e8dcc0';
  ctx.beginPath(); ctx.moveTo(390, 442); ctx.lineTo(890, 442); ctx.stroke();
  const s = STORY.stats;
  const rows = [
    ['SHOTS', `${s.shots[0]} – ${s.shots[1]}`], ['PASSES', `${s.passes[0]} – ${s.passes[1]}`],
    ['POSSESSION', `${s.possession[0]}% – ${s.possession[1]}%`],
    ['SAVES', `${s.saves[0]} – ${s.saves[1]}`], ['CROWD PEAK', `${s.crowdPeak}`],
  ];
  rows.forEach((r, i) => {
    const y = 474 + i * 34;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#5a6274';
    ctx.font = '700 17px "Trebuchet MS", sans-serif';
    ctx.fillText(r[0], 420, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#12355b';
    ctx.font = '800 19px "Trebuchet MS", sans-serif';
    ctx.fillText(r[1], 860, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b3406b';
  ctx.font = '800 19px "Trebuchet MS", sans-serif';
  ctx.fillText('PRESS R TO PLAY AGAIN', 640, 672);
}

function spawnConfetti(world) {
  const rnd = makeRandom((world.seed + world.events.length * 101) >>> 0);
  const cols = ['#ffd76e', '#ff8a5c', '#7ec8ff', '#ffffff', '#ff5d8a'];
  for (let i = 0; i < 130; i += 1) {
    confetti.push({
      x: 200 + rnd() * 880, y: 180 + rnd() * 120,
      vx: (rnd() - 0.5) * 60, vy: 40 + rnd() * 90,
      c: cols[Math.floor(rnd() * cols.length)], s: 3 + rnd() * 4, a: 1,
    });
  }
}

function drawConfetti(ctx, dt) {
  confetti = confetti.filter((c) => c.a > 0);
  for (const c of confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.a -= dt * 0.45;
    ctx.globalAlpha = Math.max(0, c.a);
    ctx.fillStyle = c.c;
    ctx.fillRect(c.x, c.y, c.s, c.s * 0.6);
  }
  ctx.globalAlpha = 1;
}

/**
 * Draw one frame. `view` picks the overlay language:
 * title (cover), play (live HUD), goal (banner), fulltime (board).
 * `hot` names the control button to glow: 'pass' | 'shoot' | null.
 * `prompt` is an optional big centre hint, e.g. "PASS NOW".
 */
export function render(ctx, world, view) {
  const wide = view.screen === PHASE_FULLTIME;
  const cam = makeCamera(world, wide);
  const project = makeProject(cam);
  // The far goal line's screen row anchors the sky, hills and stands.
  const baseY = project(32, PITCH.goalY).y;
  // Confetti only for a goal that has just happened, or the full-time party:
  // replayed goals in the staged scenes must not rain on later frames.
  if (world.events.length > lastEventCount && (world.phase === PHASE_GOAL || view.screen === PHASE_FULLTIME)) {
    spawnConfetti(world);
  }
  lastEventCount = world.events.length;

  drawSky(ctx, world, baseY);
  drawStands(ctx, world, baseY, view.screen !== PHASE_TITLE);
  drawPitch(ctx, project);
  drawGoal(ctx, project);
  // Players, far first so near ones overlap them.
  const sorted = [...world.players].sort((a, b) => b.y - a.y);
  for (const p of sorted) {
    const q = project(p.x, p.y);
    const toward = p.team === 'away' || p.role === 'GK' || p.celebrating;
    drawChibi(ctx, p, q.x, q.y, q.s, toward);
  }
  drawBall(ctx, world, project);
  if (view.screen !== PHASE_FULLTIME) drawYouMarker(ctx, world, project);
  drawConfetti(ctx, 1 / 60);

  drawScoreboard(ctx, world);
  drawMomentum(ctx, world);
  drawStamina(ctx, world);
  drawRadar(ctx, world);

  if (view.screen === PHASE_TITLE) {
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 64px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(20,10,30,0.9)';
    ctx.strokeText(TITLE, 640, 250);
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(TITLE, 640, 250);
    ctx.font = '700 22px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText('HARBOUR LIGHTS  vs  EMBER ROVERS', 640, 296);
    ctx.fillStyle = '#ffffff';
    ctx.fillText('HARBOUR LIGHTS  vs  EMBER ROVERS', 640, 296);
    drawPrompt(ctx, 'YOU ARE J. LARK 11', 'Move with WASD — pass with X, shoot with SPACE');
  } else if (view.screen === PHASE_GOAL || world.goalBanner > 0) {
    drawGoalBanner(ctx, world);
  } else if (view.screen === PHASE_FULLTIME) {
    drawFullTime(ctx, world);
  }
  if (view.prompt && view.screen !== PHASE_TITLE && view.screen !== PHASE_FULLTIME) {
    drawPrompt(ctx, view.prompt, view.promptSub || null);
  }
}
