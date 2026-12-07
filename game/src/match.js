// Valley Cup Final — the match itself: clock, halves, score, kick-offs,
// goals, half time and full time. The state machine is small on purpose:
// title, playing, goal pause, half-time pause, full time, and paused.
// During a goal or half-time pause the ball is held still in the net.
import {
  BALL_RADIUS, CLOCK_RATE, GOAL_MOUTH_HALF, GOAL_PAUSE_SECONDS,
  HALF_PAUSE_SECONDS, HALF_REAL_SECONDS, MATCH_MINUTES_PER_HALF,
  PITCH, TEAM_AWAY, TEAM_HOME,
} from './config.js';
import { clampNumber, formatClock } from './util.js';
import { createBall, crossedGoalLine, resetBall, updateBall } from './physics.js';
import { createSquad, kickoffSpots } from './players.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_HALF = 'half';
export const PHASE_FULL = 'full';
export const PHASE_PAUSED = 'paused';

export function createMatch(randomFn) {
  const home = createSquad(TEAM_HOME, randomFn);
  const away = createSquad(TEAM_AWAY, randomFn);
  const centerX = (PITCH.left + PITCH.right) / 2;
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const match = {
    phase: PHASE_TITLE,
    phaseBeforePause: PHASE_TITLE,
    home,
    away,
    ball: createBall(centerX, centerY),
    homeScore: 0,
    awayScore: 0,
    elapsed: 0,
    half: 1,
    pauseTimer: 0,
    lastScorer: null,
    goalFlash: 0,
    events: [],
    randomFn,
    winner: null,
    kickoffTeam: 'home',
    controlled: null,
  };
  return match;
}

export function startMatch(match) {
  const kicked = resetForKickoff(match, 'home');
  const started = { ...kicked, phase: PHASE_PLAY, events: [...kicked.events, 'Kick-off: Ember Foxes start the Valley Cup Final'] };
  return started;
}

export function resetForKickoff(match, kickoffTeam) {
  const centerX = (PITCH.left + PITCH.right) / 2;
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const home = kickoffSpots(match.home, TEAM_HOME, kickoffTeam === 'away');
  const away = kickoffSpots(match.away, TEAM_AWAY, kickoffTeam === 'home');
  const reset = {
    ...match,
    home,
    away,
    ball: resetBall(match.ball, centerX, centerY),
    kickoffTeam,
  };
  return reset;
}

export function stepMatch(match, dt) {
  const frozen = match.phase === PHASE_TITLE || match.phase === PHASE_FULL || match.phase === PHASE_PAUSED;
  const held = frozen ? match : advanceMatch(match, dt);
  return held;
}

function advanceMatch(match, dt) {
  const ticked = { ...match, elapsed: match.elapsed + dt };
  const pausing = ticked.phase === PHASE_GOAL || ticked.phase === PHASE_HALF;
  const heldBall = { ...ticked.ball, vx: 0, vy: 0, moving: false };
  const ballMoved = pausing ? heldBall : updateBall(ticked.ball, dt);
  const withBall = { ...ticked, ball: ballMoved };
  const carrier = [...withBall.home, ...withBall.away].find((player) => player.hasBall);
  const freeBall = carrier === undefined;
  const scorer = withBall.phase === PHASE_PLAY && freeBall ? crossedGoalLine(withBall.ball) : null;
  const scored = scorer !== null ? registerGoal(withBall, scorer) : withBall;
  const timed = scored.phase === PHASE_PLAY ? checkClock(scored, dt) : scored;
  const paused = timed.phase === PHASE_GOAL || timed.phase === PHASE_HALF ? tickPause(timed, dt) : timed;
  const flashed = { ...paused, goalFlash: Math.max(0, paused.goalFlash - dt) };
  return flashed;
}

function registerGoal(match, scorer) {
  const homeScored = scorer === 'home';
  const homeScore = homeScored ? match.homeScore + 1 : match.homeScore;
  const awayScore = homeScored ? match.awayScore : match.awayScore + 1;
  const scorerName = homeScored ? TEAM_HOME.name : TEAM_AWAY.name;
  const eventText = 'GOAL! ' + scorerName + ' score — ' + homeScore + ' - ' + awayScore;
  const goaled = {
    ...match,
    homeScore,
    awayScore,
    phase: PHASE_GOAL,
    pauseTimer: GOAL_PAUSE_SECONDS,
    lastScorer: scorer,
    goalFlash: GOAL_PAUSE_SECONDS,
    events: [...match.events, eventText],
  };
  return goaled;
}

function checkClock(match, dt) {
  const halfOver = match.elapsed >= HALF_REAL_SECONDS * match.half;
  const matchOver = match.half === 2 && match.elapsed >= HALF_REAL_SECONDS * 2;
  const finished = matchOver ? endMatch(match) : halfOver ? startHalfTime(match) : match;
  return finished;
}

function startHalfTime(match) {
  const halved = {
    ...match,
    phase: PHASE_HALF,
    pauseTimer: HALF_PAUSE_SECONDS,
    half: 2,
    events: [...match.events, 'Half time: ' + match.homeScore + ' - ' + match.awayScore],
  };
  return halved;
}

function endMatch(match) {
  const homeWon = match.homeScore > match.awayScore;
  const awayWon = match.awayScore > match.homeScore;
  const winner = homeWon ? 'home' : awayWon ? 'away' : 'draw';
  const resultText = winner === 'draw'
    ? 'Full time: honours even at ' + match.homeScore + ' - ' + match.awayScore
    : 'Full time: ' + (winner === 'home' ? TEAM_HOME.name : TEAM_AWAY.name) + ' win ' + match.homeScore + ' - ' + match.awayScore;
  const ended = {
    ...match,
    phase: PHASE_FULL,
    winner,
    events: [...match.events, resultText],
  };
  return ended;
}

function tickPause(match, dt) {
  const remaining = match.pauseTimer - dt;
  const done = remaining <= 0;
  const resumed = done ? resumeFromPause(match) : { ...match, pauseTimer: remaining };
  return resumed;
}

function resumeFromPause(match) {
  const fromGoal = match.phase === PHASE_GOAL;
  const conceding = match.lastScorer === 'home' ? 'away' : 'home';
  const kicked = fromGoal ? resetForKickoff(match, conceding) : resetForKickoff(match, match.kickoffTeam);
  const resumed = { ...kicked, phase: PHASE_PLAY, pauseTimer: 0 };
  return resumed;
}

export function pauseMatch(match) {
  const pausable = match.phase === PHASE_PLAY || match.phase === PHASE_GOAL || match.phase === PHASE_HALF;
  const paused = pausable ? { ...match, phaseBeforePause: match.phase, phase: PHASE_PAUSED } : match;
  return paused;
}

export function resumeMatch(match) {
  const resumable = match.phase === PHASE_PAUSED;
  const resumed = resumable ? { ...match, phase: match.phaseBeforePause } : match;
  return resumed;
}

export function matchClockText(match) {
  const shown = clampNumber(match.elapsed * CLOCK_RATE, 0, MATCH_MINUTES_PER_HALF * 2 * 60);
  const text = formatClock(shown);
  return text;
}

export function halfLabel(match) {
  const label = match.phase === PHASE_FULL ? 'FULL TIME' : match.half === 1 ? '1ST HALF' : '2ND HALF';
  return label;
}

export function goalMouthCenter(teamKey) {
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const x = teamKey === 'home' ? PITCH.left : PITCH.right;
  const mouth = { x, y: centerY };
  return mouth;
}

export function attackGoalOf(teamKey) {
  const target = teamKey === 'home' ? goalMouthCenter('away') : goalMouthCenter('home');
  return target;
}

export function pitchCenter() {
  const center = { x: (PITCH.left + PITCH.right) / 2, y: (PITCH.top + PITCH.bottom) / 2 };
  return center;
}

export function ballInPlayArea(ball) {
  const inside = ball.x > PITCH.left - 30 && ball.x < PITCH.right + 30 && ball.y > PITCH.top - 10 && ball.y < PITCH.bottom + 10;
  return inside;
}

export function latestEvent(match) {
  const last = match.events.length > 0 ? match.events[match.events.length - 1] : '';
  return last;
}

export function goalFlashActive(match) {
  const active = match.goalFlash > 0;
  return active;
}

export function goalMouthTop() {
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const top = centerY - GOAL_MOUTH_HALF;
  return top;
}

export function goalMouthBottom() {
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const bottom = centerY + GOAL_MOUTH_HALF;
  return bottom;
}
