// Valley Cup Final — the shared brain work: AI carriers shooting and
// passing, tackles that steal the ball, goalkeeper saves, trapping a loose
// ball, and gluing the ball to whoever carries it. Used by the live loop
// and by the screenshot autopilot alike, so both play the same game.
// Carriers do not shoot the instant they reach range: they size up the
// shot for about a second, and pressing defenders often get there first.
import { GOAL_MOUTH_HALF, PITCH } from './config.js';
import { playKickSound } from './audio.js';
import { attackGoalOf } from './match.js';
import { attachBallToCarrier, bestPassTarget, decideMove, tryTackle } from './players.js';
import { nearestToBall, passBall, shootBall } from './physics.js';

const SHOOT_RANGE = 170;
const PRESSURE_RANGE = 46;
const TRAP_RANGE = 30;
const TRAP_MAX_SPEED = 240;
const SAVE_RADIUS = 40;
const SAVE_MIN_SPEED = 120;
const SAVE_CHANCE = 0.7;
const SHOT_TRIGGER_RATE = 0.9;

export function placeAnyPlayer(world, player) {
  const home = world.match.home.map((mate) => mate.number === player.number && player.team === 'home' ? player : mate);
  const away = world.match.away.map((mate) => mate.number === player.number && player.team === 'away' ? player : mate);
  const next = { ...world, match: { ...world.match, home, away } };
  return next;
}

export function releaseAiBall(world, carrier, ball) {
  const freed = { ...carrier, hasBall: false, kickTimer: 0.6 };
  const placed = placeAnyPlayer(world, freed);
  const next = { ...placed, match: { ...placed.match, ball } };
  return next;
}

export function stepAi(world, dt, skipNumbers) {
  const picture = { ball: world.match.ball, teams: { home: world.match.home, away: world.match.away } };
  const skipped = skipNumbers || [];
  const homeMoved = world.match.home.map((player) => {
    const human = skipped.some((entry) => entry.team === 'home' && entry.number === player.number);
    const moved = human ? player : decideMove(player, picture, dt);
    return moved;
  });
  const awayMoved = world.match.away.map((player) => decideMove(player, picture, dt));
  const moved = { ...world, match: { ...world.match, home: homeMoved, away: awayMoved } };
  const acted = aiCarrierActions(moved, dt, skipped);
  const tackled = applyTackles(acted, dt);
  const trapped = trapLooseBall(tackled);
  const saved = goalkeeperSave(trapped);
  const glued = glueCarrierBall(saved);
  return glued;
}

function aiCarrierActions(world, dt, skipped) {
  const carriers = [...world.match.home, ...world.match.away].filter((player) => player.hasBall);
  const aiCarriers = carriers.filter((player) => skipped.some((entry) => entry.team === player.team && entry.number === player.number) === false);
  const acted = aiCarriers.reduce((current, carrier) => carrierAction(current, carrier, dt), world);
  return acted;
}

function carrierAction(world, carrier, dt) {
  const goal = attackGoalOf(carrier.team);
  const dist = Math.hypot(carrier.x - goal.x, carrier.y - goal.y);
  const inRange = dist < SHOOT_RANGE;
  const trigger = inRange && world.randomFn() < dt * SHOT_TRIGGER_RATE;
  const pressured = nearestFoeClose(world, carrier);
  const choice = trigger ? takeAiShot(world, carrier, goal, dist) : pressured ? takeAiPass(world, carrier) : world;
  return choice;
}

function nearestFoeClose(world, carrier) {
  const foes = carrier.team === 'home' ? world.match.away : world.match.home;
  const nearest = nearestToBall(foes, world.match.ball);
  const close = nearest !== null && Math.hypot(nearest.x - carrier.x, nearest.y - carrier.y) < PRESSURE_RANGE;
  return close;
}

function takeAiShot(world, carrier, goal, dist) {
  const spread = 90 + dist * 0.5;
  const jitter = (world.randomFn() - 0.5) * spread;
  const ball = shootBall(world.match.ball, carrier, goal.x, goal.y + jitter);
  const freed = releaseAiBall(world, carrier, ball);
  playKickSound(world.sound, 1);
  return freed;
}

function takeAiPass(world, carrier) {
  const mates = carrier.team === 'home' ? world.match.home : world.match.away;
  const attackRight = carrier.team === 'home';
  const target = bestPassTarget(carrier, mates, attackRight);
  const nobody = target === null ? world : passAiBall(world, carrier, target);
  return nobody;
}

function passAiBall(world, carrier, target) {
  const ball = passBall(world.match.ball, carrier, target);
  const freed = releaseAiBall(world, carrier, ball);
  playKickSound(world.sound, 0.55);
  return freed;
}

export function applyTackles(world, dt) {
  const carriers = [...world.match.home, ...world.match.away].filter((player) => player.hasBall);
  const carrier = carriers.length > 0 ? carriers[0] : null;
  const tackled = carrier === null ? world : trySteal(world, carrier, dt);
  return tackled;
}

function trySteal(world, carrier, dt) {
  const foes = carrier.team === 'home' ? world.match.away : world.match.home;
  const nearest = nearestToBall(foes, world.match.ball);
  const nobody = nearest === null ? world : stealAttempt(world, nearest, carrier, dt);
  return nobody;
}

function stealAttempt(world, tackler, carrier, dt) {
  const result = tryTackle(tackler, world.match.ball, [carrier], dt);
  const stole = result.stole;
  const updated = stole ? applySteal(world, result) : placeAnyPlayer(world, result.player);
  return updated;
}

function applySteal(world, result) {
  const placedTackler = placeAnyPlayer(world, result.player);
  const placedCarrier = placeAnyPlayer(placedTackler, result.carrier);
  const next = { ...placedCarrier, match: { ...placedCarrier.match, ball: result.ball } };
  return next;
}

export function trapLooseBall(world) {
  const carrier = [...world.match.home, ...world.match.away].find((player) => player.hasBall);
  const owned = carrier !== undefined ? world : trapNearest(world);
  return owned;
}

function trapNearest(world) {
  const all = [...world.match.home, ...world.match.away];
  const nearest = nearestToBall(all, world.match.ball);
  const nobody = nearest === null ? world : trapCheck(world, nearest);
  return nobody;
}

function trapCheck(world, player) {
  const dist = Math.hypot(player.x - world.match.ball.x, player.y - world.match.ball.y);
  const speed = Math.hypot(world.match.ball.vx, world.match.ball.vy);
  const slow = speed < TRAP_MAX_SPEED;
  const addressed = world.match.ball.receiver !== null && world.match.ball.receiver.number === player.number && world.match.ball.receiver.team === player.team;
  const trapped = dist < TRAP_RANGE && (slow || addressed) ? markCarrier(world, player) : world;
  return trapped;
}

function markCarrier(world, player) {
  const marked = { ...player, hasBall: true };
  const placed = placeAnyPlayer(world, marked);
  const ball = { ...world.match.ball, vx: 0, vy: 0, lastTouch: player, receiver: null };
  const next = { ...placed, match: { ...placed.match, ball } };
  return next;
}

// A shot that reaches the keeper's gloves is parried more often than not:
// the ball deflects away from the goal with a random lateral kick, so
// goals need placement or a rebound instead of every shot scoring.
export function goalkeeperSave(world) {
  const ball = world.match.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  const fastEnough = speed > SAVE_MIN_SPEED;
  const keepers = [...world.match.home, ...world.match.away].filter((player) => player.role === 'goalkeeper');
  const saver = fastEnough ? keepers.find((keeper) => Math.hypot(keeper.x - ball.x, keeper.y - ball.y) < SAVE_RADIUS) : undefined;
  const lucky = saver !== undefined && world.randomFn() < SAVE_CHANCE;
  const saved = lucky ? parryBall(world, saver) : world;
  return saved;
}

function parryBall(world, keeper) {
  const ball = world.match.ball;
  const awayFromGoal = keeper.team === 'home' ? 1 : -1;
  const lateral = (world.randomFn() - 0.5) * 420;
  const parried = {
    ...ball,
    vx: awayFromGoal * (180 + world.randomFn() * 160),
    vy: lateral,
    lastTouch: keeper,
    moving: true,
    receiver: null,
  };
  const next = { ...world, match: { ...world.match, ball: parried } };
  return next;
}

export function glueCarrierBall(world) {
  const carrier = [...world.match.home, ...world.match.away].find((player) => player.hasBall);
  const glued = carrier === undefined ? world : { ...world, match: { ...world.match, ball: attachBallToCarrier(world.match.ball, carrier) } };
  return glued;
}

export function pitchBounds() {
  const bounds = { left: PITCH.left, top: PITCH.top, right: PITCH.right, bottom: PITCH.bottom };
  return bounds;
}

export function mouthHalf() {
  return GOAL_MOUTH_HALF;
}
