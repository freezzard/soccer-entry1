// Valley Cup Final — the human side: moving the controlled player with
// keyboard or pointer, sprinting on stamina, shooting, passing, and the
// click-to-shoot aim. The human drives one shirt at a time; the loop
// switches the shirt to the Fox nearest the ball.
import { PITCH } from './config.js';
import { playKickSound } from './audio.js';
import { attackGoalOf } from './match.js';
import { bestPassTarget, drainStamina, speedFor } from './players.js';
import { nearestToBall, passBall, shootBall } from './physics.js';
import { consumeClick, moveVector, sprintHeld, wasPressed } from './input.js';
import { placeAnyPlayer, releaseAiBall } from './brain.js';

const SWITCH_DISTANCE = 220;

export function nearestHomeToBall(world) {
  const nearest = nearestToBall(world.match.home, world.match.ball);
  return nearest;
}

export function pickControlled(world) {
  const current = world.controlled;
  const nearest = nearestHomeToBall(world);
  const keepCurrent = current !== null && nearest !== null && Math.hypot(current.x - world.match.ball.x, current.y - world.match.ball.y) < SWITCH_DISTANCE;
  const picked = keepCurrent ? current : nearest;
  return picked;
}

export function stepHuman(world, dt) {
  const controlled = world.controlled;
  const idle = controlled === null ? world : moveHuman(world, controlled, dt);
  return idle;
}

function moveHuman(world, player, dt) {
  const input = world.input;
  const vector = moveVector(input);
  const sprinting = sprintHeld(input);
  const speed = speedFor(player, sprinting, player.hasBall);
  const drained = drainStamina(player, sprinting, dt);
  const nx = drained.x + vector.x * speed * dt;
  const ny = drained.y + vector.y * speed * dt;
  const facing = vector.x !== 0 || vector.y !== 0 ? Math.atan2(vector.y, vector.x) : drained.facing;
  const moved = {
    ...drained,
    x: Math.max(PITCH.left - 30, Math.min(PITCH.right + 30, nx)),
    y: Math.max(PITCH.top - 6, Math.min(PITCH.bottom + 6, ny)),
    facing,
    kickTimer: Math.max(0, drained.kickTimer - dt),
    tackleTimer: Math.max(0, drained.tackleTimer - dt),
  };
  const placed = placeAnyPlayer(world, moved);
  const acted = humanAction(placed, moved, dt);
  return acted;
}

function humanAction(world, player, dt) {
  const kicked = player.hasBall && player.kickTimer <= 0 ? humanKick(world, player) : world;
  const clicked = consumeClick(world.input);
  const shot = player.hasBall && clicked.clicked ? humanClickShot(kicked, player, clicked.point) : kicked;
  return shot;
}

function humanKick(world, player) {
  const input = world.input;
  const shotPressed = wasPressed(input, 'Space');
  const passPressed = wasPressed(input, 'KeyX');
  const shot = shotPressed ? takeShot(world, player) : passPressed ? takePass(world, player) : world;
  return shot;
}

function takeShot(world, player) {
  const goal = attackGoalOf('home');
  const jitter = (world.randomFn() - 0.5) * 60;
  const ball = shootBall(world.match.ball, player, goal.x, goal.y + jitter);
  const freed = releaseAiBall(world, player, ball);
  playKickSound(world.sound, 1);
  return freed;
}

function takePass(world, player) {
  const target = bestPassTarget(player, world.match.home, true);
  const nobody = target === null ? world : passToMate(world, player, target);
  return nobody;
}

function passToMate(world, player, target) {
  const ball = passBall(world.match.ball, player, target);
  const freed = releaseAiBall(world, player, ball);
  playKickSound(world.sound, 0.6);
  return freed;
}

function humanClickShot(world, player, point) {
  const ball = shootBall(world.match.ball, player, point.x, point.y);
  const freed = releaseAiBall(world, player, ball);
  playKickSound(world.sound, 0.9);
  return freed;
}

export function humanHasBall(world) {
  const controlled = world.controlled;
  const has = controlled !== null && controlled.hasBall;
  return has;
}
