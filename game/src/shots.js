// Valley Cup Final — the four screenshot scenes. Each one plays the real
// rules forward from a fresh match, with the same brain driving both sides,
// so the frame is what a real game looks like and the same seed always
// gives the same frame. The goal scene is staged from a shooting spot and
// stops mid-celebration, while the attack scene keeps its deepest
// attacking frame from live play only.
import { PITCH, SHOT_SECONDS, SHOT_SEEDS } from './config.js';
import { makeSeededRandom } from './util.js';
import { createMatch, PHASE_FULL, PHASE_GOAL, PHASE_PLAY, startMatch, stepMatch } from './match.js';
import { createCrowd, exciteCrowd } from './crowd.js';
import { stepAi } from './brain.js';
import { shootBall } from './physics.js';
import { releaseAiBall } from './brain.js';

const STEP = 1 / 60;
const SCENES = ['kickoff', 'attack', 'goal', 'fulltime'];
const GOAL_TRIES = 5;
const GOAL_CELEBRATION_SECONDS = 0.8;

function sceneSeed(name) {
  const seed = name === 'kickoff' ? SHOT_SEEDS.kickoff : name === 'attack' ? SHOT_SEEDS.attack : name === 'goal' ? SHOT_SEEDS.goal : SHOT_SEEDS.fulltime;
  return seed;
}

function sceneSeconds(name) {
  const seconds = name === 'kickoff' ? SHOT_SECONDS.kickoff : name === 'attack' ? SHOT_SECONDS.attack : name === 'goal' ? SHOT_SECONDS.goal : SHOT_SECONDS.fulltime;
  return seconds;
}

function worldStep(world, dt) {
  const ai = stepAi(world, dt, []);
  const advanced = stepMatch(ai.match, dt);
  const stepped = { ...ai, match: advanced, time: world.time + dt };
  return stepped;
}

function simulate(world, seconds, keepBest) {
  let current = world;
  let best = null;
  let bestDepth = -1;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const stepped = worldStep(current, STEP);
    const goalJustScored = stepped.match.phase === PHASE_GOAL && current.match.phase !== PHASE_GOAL;
    const cheered = goalJustScored ? { ...stepped, crowd: exciteCrowd(stepped.crowd, 1) } : stepped;
    current = cheered;
    const livePlay = current.match.phase === PHASE_PLAY;
    const depth = keepBest && livePlay ? attackDepth(current.match) : -1;
    const better = keepBest && depth > bestDepth;
    const recorded = better ? { match: current.match, crowd: current.crowd, time: current.time } : best;
    best = recorded;
    bestDepth = better ? depth : bestDepth;
    const ended = current.match.phase === PHASE_FULL;
    if (ended) break;
  }
  const result = keepBest && best !== null ? best : { match: current.match, crowd: current.crowd, time: current.time };
  return result;
}

function attackDepth(match) {
  const ball = match.ball;
  const centerX = (PITCH.left + PITCH.right) / 2;
  const depth = Math.abs(ball.x - centerX);
  return depth;
}

// The goal scene: a Fox forward receives the ball at the edge of the box
// and shoots. Aim points are tried in order until one beats the keeper.
// The returned frame is caught mid-celebration, inside the goal pause,
// so the GOAL banner and the roaring crowd are in the picture.
function stageGoalScene(world, seed) {
  const randomFn = makeSeededRandom(seed);
  for (let attempt = 0; attempt < GOAL_TRIES; attempt += 1) {
    const scored = tryGoalAttempt(world, randomFn, attempt);
    const found = scored !== null ? scored : null;
    if (found !== null) return found;
  }
  const fallback = simulate(world, SHOT_SECONDS.goal, false);
  return fallback;
}

function tryGoalAttempt(world, randomFn, attempt) {
  const fresh = createMatch(randomFn);
  const started = startMatch(fresh);
  const placed = placeShootingSpot({ ...world, match: started });
  const shooter = placed.match.home.find((player) => player.number === 9);
  const jitter = (attempt - 2) * 26;
  const goalY = (PITCH.top + PITCH.bottom) / 2 + jitter;
  const ball = shootBall(placed.match.ball, shooter, PITCH.right, goalY);
  const struck = releaseAiBall(placed, shooter, ball);
  const scoreBefore = struck.match.homeScore;
  const played = simulateUntilGoal(struck, 4.0);
  const scored = played.match.homeScore > scoreBefore ? played : null;
  return scored;
}

function simulateUntilGoal(world, seconds) {
  let current = world;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const stepped = worldStep(current, STEP);
    const goalJustScored = stepped.match.phase === PHASE_GOAL && current.match.phase !== PHASE_GOAL;
    const cheered = goalJustScored ? { ...stepped, crowd: exciteCrowd(stepped.crowd, 1) } : stepped;
    current = cheered;
    const scored = current.match.phase === PHASE_GOAL;
    if (scored) break;
  }
  const celebrated = celebrateGoalFrame(current);
  return celebrated;
}

function celebrateGoalFrame(world) {
  const scored = world.match.phase === PHASE_GOAL;
  const framed = scored ? simulate(world, GOAL_CELEBRATION_SECONDS, false) : world;
  return framed;
}

function placeShootingSpot(world) {
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const home = world.match.home.map((player) => {
    const shooter = player.number === 9 ? { ...player, x: PITCH.right - 260, y: centerY + 30, hasBall: true, facing: 0 } : player;
    return shooter;
  });
  const away = world.match.away.map((player) => {
    const keeper = player.role === 'goalkeeper' ? { ...player, x: PITCH.right - 30, y: centerY - 40 } : player;
    return keeper;
  });
  const placed = {
    ...world,
    match: {
      ...world.match,
      home,
      away,
      ball: { ...world.match.ball, x: PITCH.right - 232, y: centerY + 30, vx: 0, vy: 0, lastTouch: home.find((p) => p.number === 9) },
    },
  };
  return placed;
}

// Stage one named scene and return the world to draw over it.
export function stageShot(name, world) {
  const known = SCENES.includes(name) ? name : 'kickoff';
  const seed = sceneSeed(known);
  const randomFn = makeSeededRandom(seed);
  const fresh = createMatch(randomFn);
  const started = startMatch(fresh);
  const crowd = createCrowd(seed);
  const base = { ...world, match: started, crowd, time: 0 };
  const seconds = sceneSeconds(known);
  const played = known === 'goal' ? stageGoalScene(base, seed) : simulate(base, seconds, known === 'attack');
  const staged = { match: played.match, crowd: played.crowd, time: played.time };
  return staged;
}

export function shotSceneNames() {
  const names = [...SCENES];
  return names;
}
