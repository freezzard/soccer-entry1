// Valley Cup Final — ball physics: rolling friction, wall bounces, kicks,
// passes, shots, and the goal-line test. The ball never leaves the pitch:
// touchlines bounce it back, and only the mouth of a goal lets it through.
// Friction is a per-second retention: a kicked ball still travels. A pass
// names its receiver, so the intended team-mate can trap a moving ball.
import {
  BALL_FRICTION, BALL_RADIUS, BALL_STOP_SPEED, CLEAR_SPEED,
  GOAL_DEPTH, GOAL_MOUTH_HALF, PASS_SPEED, PITCH, SHOT_SPEED,
} from './config.js';
import { clampNumber, distanceBetween } from './util.js';

export function createBall(x, y) {
  const ball = {
    x, y,
    vx: 0, vy: 0,
    spin: 0,
    trail: [],
    lastTouch: null,
    moving: false,
    receiver: null,
  };
  return ball;
}

export function resetBall(ball, x, y) {
  const settled = {
    x, y,
    vx: 0, vy: 0,
    spin: 0,
    trail: [],
    lastTouch: ball.lastTouch,
    moving: false,
    receiver: null,
  };
  return settled;
}

export function kickBall(ball, fromX, fromY, toX, toY, speed, kicker) {
  const dist = distanceBetween(fromX, fromY, toX, toY);
  const safeDist = dist < 1 ? 1 : dist;
  const dirX = (toX - fromX) / safeDist;
  const dirY = (toY - fromY) / safeDist;
  const kicked = {
    x: ball.x,
    y: ball.y,
    vx: dirX * speed,
    vy: dirY * speed,
    spin: clampNumber(speed / 900, 0.2, 1) * (dirX >= 0 ? 1 : -1),
    trail: ball.trail,
    lastTouch: kicker,
    moving: true,
    receiver: null,
  };
  return kicked;
}

export function passBall(ball, passer, receiver) {
  const passed = kickBall(ball, passer.x, passer.y, receiver.x, receiver.y, PASS_SPEED, passer);
  const addressed = { ...passed, receiver };
  return addressed;
}

export function shootBall(ball, shooter, goalX, goalY) {
  const shot = kickBall(ball, shooter.x, shooter.y, goalX, goalY, SHOT_SPEED, shooter);
  return shot;
}

export function clearBall(ball, clearer, attackRight) {
  const targetX = attackRight ? PITCH.right : PITCH.left;
  const targetY = PITCH.top + (PITCH.bottom - PITCH.top) * 0.5;
  const cleared = kickBall(ball, clearer.x, clearer.y, targetX, targetY, CLEAR_SPEED, clearer);
  return cleared;
}

export function updateBall(ball, dt) {
  const decay = Math.pow(BALL_FRICTION, dt);
  const vx = ball.vx * decay;
  const vy = ball.vy * decay;
  const speed = Math.sqrt(vx * vx + vy * vy);
  const stopped = speed < BALL_STOP_SPEED;
  const settledVx = stopped ? 0 : vx;
  const settledVy = stopped ? 0 : vy;
  const nx = ball.x + settledVx * dt;
  const ny = ball.y + settledVy * dt;
  const moved = {
    x: nx,
    y: ny,
    vx: settledVx,
    vy: settledVy,
    spin: ball.spin + speed * dt * 0.02,
    trail: pushTrail(ball.trail, nx, ny),
    lastTouch: ball.lastTouch,
    moving: stopped === false,
    receiver: ball.receiver,
  };
  const bounced = bounceOffWalls(moved);
  return bounced;
}

function pushTrail(trail, x, y) {
  const next = [{ x, y }, ...trail];
  const trimmed = next.slice(0, 7);
  return trimmed;
}

function bounceOffWalls(ball) {
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const insideMouth = Math.abs(ball.y - centerY) < GOAL_MOUTH_HALF;
  const pastLeft = ball.x - BALL_RADIUS < PITCH.left - GOAL_DEPTH;
  const pastRight = ball.x + BALL_RADIUS > PITCH.right + GOAL_DEPTH;
  const throughGoal = (pastLeft || pastRight) && insideMouth;
  const kept = throughGoal ? ball : clampToPitch(ball, insideMouth);
  return kept;
}

function clampToPitch(ball, insideMouth) {
  const leftWall = insideMouth ? PITCH.left - GOAL_DEPTH : PITCH.left;
  const rightWall = insideMouth ? PITCH.right + GOAL_DEPTH : PITCH.right;
  const hitLeft = ball.x - BALL_RADIUS < leftWall;
  const hitRight = ball.x + BALL_RADIUS > rightWall;
  const hitTop = ball.y - BALL_RADIUS < PITCH.top;
  const hitBottom = ball.y + BALL_RADIUS > PITCH.bottom;
  const clampedX = hitLeft ? leftWall + BALL_RADIUS : hitRight ? rightWall - BALL_RADIUS : ball.x;
  const clampedY = hitTop ? PITCH.top + BALL_RADIUS : hitBottom ? PITCH.bottom - BALL_RADIUS : ball.y;
  const flippedVx = hitLeft || hitRight ? -ball.vx * 0.55 : ball.vx;
  const flippedVy = hitTop || hitBottom ? -ball.vy * 0.55 : ball.vy;
  const clamped = {
    x: clampedX,
    y: clampedY,
    vx: flippedVx,
    vy: flippedVy,
    spin: ball.spin,
    trail: ball.trail,
    lastTouch: ball.lastTouch,
    moving: ball.moving,
    receiver: ball.receiver,
  };
  return clamped;
}

// Returns 'home', 'away', or null: which goal the ball just crossed, judged
// from the ball's centre passing the goal line inside the mouth. Only a
// free ball can score: a carried ball glued to a player never counts.
export function crossedGoalLine(ball) {
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const insideMouth = Math.abs(ball.y - centerY) < GOAL_MOUTH_HALF;
  const crossedLeft = ball.x < PITCH.left - GOAL_DEPTH / 2 && insideMouth;
  const crossedRight = ball.x > PITCH.right + GOAL_DEPTH / 2 && insideMouth;
  const homeConceded = crossedLeft ? 'away' : null;
  const awayConceded = crossedRight ? 'home' : null;
  const scorer = crossedLeft ? homeConceded : crossedRight ? awayConceded : null;
  return scorer;
}

export function ballOwner(ball, players) {
  const near = players.filter((p) => distanceBetween(p.x, p.y, ball.x, ball.y) < 34);
  const sorted = near.sort((a, b) => distanceBetween(a.x, a.y, ball.x, ball.y) - distanceBetween(b.x, b.y, ball.x, ball.y));
  const owner = sorted.length > 0 ? sorted[0] : null;
  return owner;
}

export function nearestToBall(players, ball) {
  const ranked = [...players].sort((a, b) => distanceBetween(a.x, a.y, ball.x, ball.y) - distanceBetween(b.x, b.y, ball.x, ball.y));
  const nearest = ranked.length > 0 ? ranked[0] : null;
  return nearest;
}
