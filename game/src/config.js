// Valley Cup Final — shared tuning table for the whole game.
// One place holds every number that shapes the pitch, the teams, the ball,
// the clock and the feel, so a balance pass touches this file alone.
export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

export const HUD_HEIGHT = 64;
export const CROWD_TOP = 62;
export const CROWD_BOTTOM = 706;

// The pitch rectangle, in canvas pixels. Goals sit on the left and right
// edges, so play runs horizontally and both goals fit in one wide frame.
// The strip below the pitch holds the control hints; the crowd fills the
// margins above the pitch and the single row under the hints.
export const PITCH = {
  left: 56,
  top: 104,
  right: 1224,
  bottom: 660,
};

export const GOAL_MOUTH_HALF = 74;
export const GOAL_DEPTH = 26;
export const GOAL_LINE = 6;

export const PLAYER_RADIUS = 17;
export const BALL_RADIUS = 10;

export const TEAM_HOME = {
  key: 'home',
  name: 'Ember Foxes',
  short: 'FOX',
  kit: '#e5484d',
  kitDark: '#a92e33',
  trim: '#ffffff',
  gkKit: '#f5a524',
  attackRight: true,
};

export const TEAM_AWAY = {
  key: 'away',
  name: 'Azure Sharks',
  short: 'SHK',
  kit: '#2f6fed',
  kitDark: '#1d4cb0',
  trim: '#ffffff',
  gkKit: '#17a398',
  attackRight: false,
};

// Formation spots, as fractions of the pitch, for a 5-a-side side:
// goalkeeper, two defenders, one midfielder, one forward. Spots are given
// from the left goal, then mirrored for the side attacking left.
export const FORMATION = [
  { x: 0.05, y: 0.5, role: 'goalkeeper' },
  { x: 0.24, y: 0.28, role: 'defender' },
  { x: 0.24, y: 0.72, role: 'defender' },
  { x: 0.47, y: 0.5, role: 'midfielder' },
  { x: 0.66, y: 0.5, role: 'forward' },
];

export const PLAYER_NUMBERS = [1, 4, 5, 8, 9];

// Movement, in pixels per second, before stamina and role multipliers.
export const WALK_SPEED = 218;
export const SPRINT_SPEED = 318;
export const GK_SPEED = 252;
export const CARRIER_SPEED = 196;
export const CARRIER_SPRINT_SPEED = 286;

// Stamina: 0 to 100. Sprinting drains, jogging restores, and an empty tank
// slows the player until it recovers past the tired line.
export const STAMINA_MAX = 100;
export const STAMINA_DRAIN = 26;
export const STAMINA_REGEN = 13;
export const STAMINA_TIRED = 24;
export const TIRED_MULTIPLIER = 0.72;

// Ball feel: friction per second, kick powers, and the trap window after
// a pass arrives at a team-mate's feet.
export const BALL_FRICTION = 0.86;
export const BALL_STOP_SPEED = 12;
export const PASS_SPEED = 540;
export const SHOT_SPEED = 760;
export const CLEAR_SPEED = 620;
export const TRAP_RADIUS = 30;
export const POSSESS_RADIUS = 26;
export const TACKLE_RADIUS = 30;
export const TACKLE_COOLDOWN = 0.9;

// A match is two halves of 90 real seconds, shown as 45:00 each. The
// displayed clock runs at 30 match-seconds per real second.
export const HALF_REAL_SECONDS = 90;
export const MATCH_MINUTES_PER_HALF = 45;
export const CLOCK_RATE = MATCH_MINUTES_PER_HALF * 60 / HALF_REAL_SECONDS;
export const GOAL_PAUSE_SECONDS = 3.2;
export const HALF_PAUSE_SECONDS = 4.0;

// The camera is fixed: the whole pitch is always on screen.
export const VIEW = {
  width: CANVAS_WIDTH,
  height: CANVAS_HEIGHT,
};

// Colours for the pitch, lines and furniture. Stripes stay mid-bright so
// white lines and both kits read at thumbnail size.
export const PITCH_COLOR_A = '#43a047';
export const PITCH_COLOR_B = '#388e3c';
export const LINE_COLOR = '#f4f7f4';
export const LINE_WIDTH = 4;
export const CROWD_COLORS = [
  '#f6d365', '#fda085', '#84fab0', '#a18cd1', '#fccb90',
  '#e0c3fc', '#ff9a9e', '#a1c4fd', '#ffd1ff', '#fbc2eb',
];
export const BALL_COLOR = '#ffffff';
export const BALL_PANEL = '#1b1e24';
export const SHADOW_COLOR = 'rgba(10, 20, 12, 0.35)';
export const HUD_PLATE = 'rgba(8, 13, 22, 0.92)';
export const HUD_TEXT = '#f5f7fa';
export const HUD_MUTED = '#aeb8c6';
export const BANNER_PLATE = 'rgba(8, 13, 22, 0.82)';
export const GOAL_TEXT = '#ffd166';
export const WHISTLE_TEXT = '#ffffff';

// Shot scenes used by screenshots: each one is a fixed seed plus a fixed
// number of simulated seconds, so the same scene renders the same frame.
// The kickoff scene is staged almost at once, while the formation is
// still set and before the opening scramble piles players together.
export const SHOT_SEEDS = {
  kickoff: 7101,
  attack: 7102,
  goal: 7103,
  fulltime: 7104,
};
export const SHOT_SECONDS = {
  kickoff: 0.4,
  attack: 41.0,
  goal: 9.0,
  fulltime: HALF_REAL_SECONDS * 2 + 1.0,
};
