// Golden Hour Cup — every tuning number, colour and match fact in one place.
// The pitch is a fixed 1280x800 logical frame; the renderer projects the world
// onto it, so no rule below depends on the screen size.

export const VIEW = { width: 1280, height: 800 };

// The world pitch: y runs from our own goal line (0) to the goal we attack (100),
// x runs across the pitch (0..64). The camera sits behind our striker and looks
// up the pitch, so the far goal is the small one at the top of the screen.
export const PITCH = { length: 100, width: 64, goalHalf: 7, goalY: 100, ownY: 0 };

export const STEP = 1 / 60; // fixed simulation step, seconds
export const MATCH_MINUTES = 90; // a full match, one game minute a real second
export const MINUTE_SECONDS = 1; // real seconds per game minute in live play

export const TEAMS = {
  home: { name: 'HARBOUR LIGHTS', short: 'HAR', kit: '#ffc93c', trim: '#12355b', shorts: '#12355b' },
  away: { name: 'EMBER ROVERS', short: 'EMB', kit: '#e5484d', trim: '#ffffff', shorts: '#5b1220' },
};

// The match story every shot agrees on: Lark's hat-trick, Okafor's equaliser,
// and a 3-1 full-time line. The numbers below are the only ones the game shows.
export const STORY = {
  goals: [
    { minute: 9, team: 'home', scorer: 'LARK', note: 'Lark opens the scoring' },
    { minute: 14, team: 'away', scorer: 'OKAFOR', note: 'Okafor levels it' },
    { minute: 78, team: 'home', scorer: 'LARK', note: 'Lark heads home' },
    { minute: 83, team: 'home', scorer: 'LARK', note: 'Lark completes the hat-trick' },
  ],
  finalScore: { home: 3, away: 1 },
  stats: { shots: [13, 10], passes: [15, 17], possession: [50, 50], saves: [9, 10], crowdPeak: 100 },
};

export const SQUAD = {
  home: [
    { id: 'lark', name: 'LARK', number: 11, role: 'ST', you: true, speed: 9.2 },
    { id: 'wren', name: 'WREN', number: 7, role: 'RW', speed: 8.8 },
    { id: 'diaz', name: 'DIAZ', number: 10, role: 'CAM', speed: 8.4 },
    { id: 'marlow', name: 'MARLOW', number: 8, role: 'CM', speed: 8.0 },
    { id: 'solberg', name: 'SOLBERG', number: 1, role: 'GK', speed: 6.5 },
  ],
  away: [
    { id: 'okafor', name: 'OKAFOR', number: 9, role: 'ST', speed: 9.0 },
    { id: 'petrov', name: 'PETROV', number: 11, role: 'LW', speed: 8.6 },
    { id: 'kovac', name: 'KOVAC', number: 10, role: 'CAM', speed: 8.3 },
    { id: 'ibrahim', name: 'IBRAHIM', number: 7, role: 'RB', speed: 8.5 },
    { id: 'volkov', name: 'VOLKOV', number: 1, role: 'GK', speed: 6.5 },
  ],
};

export const LARK = {
  speed: 9.2, sprint: 13.5, accel: 46, turn: 9,
  staminaMax: 100, sprintDrain: 9, dribbleDrain: 4, regen: 5,
  passRange: 46, shotRange: 42,
};

export const BALL = { radius: 0.55, friction: 2.6, passSpeed: 26, shotSpeed: 34, powerSpeed: 46 };

/** Camera tuning: how far up the pitch the lens reaches, and its lift. */
export const CAMERA = { reach: 72, wideReach: 132, lift: 1.0 };
export const TITLE = 'GOLDEN HOUR CUP';
export const CLOCK_GOLDEN = '90:00 + GG';

export const MOMENTUM = { need: 3 }; // three good passes fill the meter

export const PALETTE = {
  skyTop: '#2b1b4e', skyMid: '#b3406b', skyLow: '#ff9a3d', sun: '#ffd76e',
  standFar: '#241a3d', standNear: '#1c1430', standRoof: '#31204d',
  grassA: '#4d8f3a', grassB: '#438233', grassWarm: '#6fae4a',
  line: '#f4f8e8', flood: '#fff3c4',
  panel: 'rgba(12, 18, 38, 0.88)', panelEdge: '#ffd76e',
  text: '#fff8ea', muted: '#cfd6e4', gold: '#ffd76e', red: '#ff5d5d',
  you: '#ffd76e', button: '#12355b', buttonHot: '#ff9a3d',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const BEST_KEY = 'golden-hour-cup.best';
