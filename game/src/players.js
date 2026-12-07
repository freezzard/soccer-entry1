// Valley Cup Final — the players: formation spots, sprint stamina, the
// chase for the ball, marking, support runs, tackles, and the goalkeeper.
// One side is driven by the human, the other by the same brain with a
// different shirt; in screenshot scenes both sides run the brain.
import {
  BALL_RADIUS, CARRIER_SPEED, CARRIER_SPRINT_SPEED, FORMATION,
  GK_SPEED, PITCH, PLAYER_NUMBERS, PLAYER_RADIUS, POSSESS_RADIUS,
  SPRINT_SPEED, STAMINA_DRAIN, STAMINA_MAX, STAMINA_REGEN,
  STAMINA_TIRED, TACKLE_COOLDOWN, TACKLE_RADIUS, TIRED_MULTIPLIER,
  WALK_SPEED,
} from './config.js';
import { clampNumber, distanceBetween, moveToward } from './util.js';
import { nearestToBall } from './physics.js';

export function createSquad(team, randomFn) {
  const squad = FORMATION.map((spot, index) => {
    const baseX = spot.x * (PITCH.right - PITCH.left) + PITCH.left;
    const baseY = spot.y * (PITCH.bottom - PITCH.top) + PITCH.top;
    const facingLeft = team.attackRight === false;
    const homeX = team.attackRight ? baseX : PITCH.right - (baseX - PITCH.left);
    const player = {
      team: team.key,
      kit: team.kit,
      kitDark: team.kitDark,
      trim: team.trim,
      gkKit: team.gkKit,
      role: spot.role,
      number: PLAYER_NUMBERS[index],
      x: homeX,
      y: baseY,
      homeX,
      homeY: baseY,
      vx: 0,
      vy: 0,
      facing: facingLeft ? Math.PI : 0,
      stamina: STAMINA_MAX,
      hasBall: false,
      tackleTimer: 0,
      kickTimer: 0,
      speedBoost: 0,
      wobble: randomFn() * Math.PI * 2,
    };
    return player;
  });
  return squad;
}

export function kickoffSpots(players, team, conceding) {
  const moved = players.map((player) => {
    const attacking = player.team === team.key;
    const forwardSpot = player.role === 'forward' && attacking && conceding === false;
    const spotX = forwardSpot ? (PITCH.left + PITCH.right) / 2 - (team.attackRight ? 26 : -26) : player.homeX;
    const spotY = forwardSpot ? (PITCH.top + PITCH.bottom) / 2 + (player.number === 9 ? 18 : -18) : player.homeY;
    const placed = {
      ...player,
      x: spotX,
      y: spotY,
      vx: 0,
      vy: 0,
      hasBall: false,
      tackleTimer: 0,
      kickTimer: 0,
    };
    return placed;
  });
  return moved;
}

export function drainStamina(player, sprinting, dt) {
  const draining = sprinting && player.stamina > 0;
  const next = draining ? player.stamina - STAMINA_DRAIN * dt : player.stamina + STAMINA_REGEN * dt;
  const bounded = clampNumber(next, 0, STAMINA_MAX);
  const updated = { ...player, stamina: bounded };
  return updated;
}

export function speedFor(player, sprinting, carrying) {
  const base = player.role === 'goalkeeper' ? GK_SPEED : carrying ? CARRIER_SPEED : WALK_SPEED;
  const sprint = player.role === 'goalkeeper' ? GK_SPEED : carrying ? CARRIER_SPRINT_SPEED : SPRINT_SPEED;
  const moving = sprinting && player.stamina > 1 ? sprint : base;
  const tired = player.stamina < STAMINA_TIRED ? TIRED_MULTIPLIER : 1;
  const speed = moving * tired;
  return speed;
}

function stepPlayer(player, targetX, targetY, speed, dt) {
  const step = speed * dt;
  const moved = moveToward(player.x, player.y, targetX, targetY, step);
  const heading = moved.done ? player.facing : Math.atan2(targetY - player.y, targetX - player.x);
  const updated = {
    ...player,
    x: clampNumber(moved.x, PITCH.left - 30, PITCH.right + 30),
    y: clampNumber(moved.y, PITCH.top - 6, PITCH.bottom + 6),
    facing: heading,
  };
  return updated;
}

// The brain: given the whole match picture, decide where one player runs.
// The carrier dribbles upfield, keepers hold the line and only charge a
// slow ball that is already close, the nearest outfield player presses the
// carrier, a team-mate drops into the passing lane, and the rest hold shape.
export function decideMove(player, picture, dt) {
  const carrierMove = player.hasBall ? carrierTarget(player, picture) : null;
  const isKeeper = player.role === 'goalkeeper';
  const keeperMove = isKeeper ? keeperTarget(player, picture) : null;
  const target = carrierMove || keeperMove || outfieldTarget(player, picture);
  const speed = speedFor(player, false, player.hasBall);
  const moved = stepPlayer(player, target.x, target.y, speed, dt);
  return moved;
}

function carrierTarget(player, picture) {
  const goalX = player.team === 'home' ? PITCH.right : PITCH.left;
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const wobble = Math.sin(player.wobble + picture.ball.x * 0.01) * 40;
  const keeperCarry = player.role === 'goalkeeper' ? { x: player.x + (player.team === 'home' ? 120 : -120), y: centerY } : null;
  const dribble = { x: goalX, y: clampNumber(centerY + wobble, PITCH.top + 40, PITCH.bottom - 40) };
  const target = keeperCarry || dribble;
  return target;
}

function keeperTarget(player, picture) {
  const ball = picture.ball;
  const goalX = player.team === 'home' ? PITCH.left : PITCH.right;
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const ballFast = ballSpeed > 300;
  const frozen = ballFast ? { x: player.x, y: player.y } : null;
  const tracking = clampNumber(ball.y, centerY - 62, centerY + 62);
  const charging = Math.abs(ball.x - goalX) < 120 && Math.abs(ball.y - centerY) < 130;
  const rushX = charging ? ball.x : goalX + (player.team === 'home' ? 26 : -26);
  const holdX = goalX + (player.team === 'home' ? 26 : -26);
  const moving = { x: charging ? rushX : holdX, y: charging ? ball.y : tracking };
  const target = frozen || moving;
  return target;
}

function outfieldTarget(player, picture) {
  const ball = picture.ball;
  const team = picture.teams[player.team];
  const nearest = nearestToBall(team, ball);
  const pressing = nearest !== null && nearest.number === player.number;
  const myTeamHasBall = ball.lastTouch !== null && ball.lastTouch.team === player.team;
  const pressingTarget = pressing ? { x: ball.x, y: ball.y } : null;
  const supportTarget = myTeamHasBall ? supportSpot(player, picture) : null;
  const markTarget = pressing === false && myTeamHasBall === false ? markSpot(player, picture) : null;
  const holding = { x: player.homeX, y: player.homeY };
  const target = pressingTarget || supportTarget || markTarget || holding;
  return target;
}

function supportSpot(player, picture) {
  const ball = picture.ball;
  const attackRight = picture.teams[player.team].attackRight;
  const ahead = attackRight ? 120 : -120;
  const lane = { x: clampNumber(ball.x + ahead * 0.6, PITCH.left + 40, PITCH.right - 40), y: clampNumber(player.homeY + (ball.y - player.homeY) * 0.35, PITCH.top + 30, PITCH.bottom - 30) };
  return lane;
}

function markSpot(player, picture) {
  const ball = picture.ball;
  const foes = picture.teams[player.team === 'home' ? 'away' : 'home'];
  const danger = [...foes].sort((a, b) => distanceBetween(a.x, a.y, ball.x, ball.y) - distanceBetween(b.x, b.y, ball.x, ball.y));
  const mark = danger.length > 1 ? danger[1] : danger[0];
  const goalX = player.team === 'home' ? PITCH.left : PITCH.right;
  const between = mark === undefined ? { x: player.homeX, y: player.homeY } : {
    x: (mark.x + goalX) / 2,
    y: (mark.y + (PITCH.top + PITCH.bottom) / 2) / 2,
  };
  return between;
}

export function tryTackle(player, ball, opponents, dt) {
  const cooled = player.tackleTimer > 0;
  const ticked = { ...player, tackleTimer: Math.max(0, player.tackleTimer - dt) };
  const carrier = opponents.find((foe) => foe.hasBall);
  const inRange = carrier !== undefined && distanceBetween(player.x, player.y, ball.x, ball.y) < TACKLE_RADIUS;
  const canSteal = cooled === false && inRange;
  const stolen = canSteal ? stealBall(ticked, carrier, ball) : { player: ticked, carrier, ball, stole: false };
  return stolen;
}

function stealBall(player, carrier, ball) {
  const tackler = { ...player, hasBall: true, tackleTimer: TACKLE_COOLDOWN };
  const dispossessed = { ...carrier, hasBall: false };
  const taken = { ...ball, lastTouch: tackler };
  const result = { player: tackler, carrier: dispossessed, ball: taken, stole: true };
  return result;
}

export function nearestTeamMate(player, mates) {
  const others = mates.filter((mate) => mate.number !== player.number);
  const ranked = [...others].sort((a, b) => distanceBetween(player.x, player.y, a.x, a.y) - distanceBetween(player.x, player.y, b.x, b.y));
  const nearest = ranked.length > 0 ? ranked[0] : null;
  return nearest;
}

export function bestPassTarget(player, mates, attackRight) {
  const others = mates.filter((mate) => mate.number !== player.number);
  const scored = others.map((mate) => {
    const forward = attackRight ? mate.x - player.x : player.x - mate.x;
    const openness = 120 - Math.min(120, distanceBetween(mate.x, mate.y, player.x, player.y) * 0.15);
    const score = forward * 1.4 + openness;
    const entry = { mate, score };
    return entry;
  });
  const ranked = scored.sort((a, b) => b.score - a.score);
  const best = ranked.length > 0 ? ranked[0].mate : null;
  return best;
}

export function attachBallToCarrier(ball, carrier) {
  const attached = {
    ...ball,
    x: carrier.x + Math.cos(carrier.facing) * (PLAYER_RADIUS + BALL_RADIUS - 2),
    y: carrier.y + Math.sin(carrier.facing) * (PLAYER_RADIUS + BALL_RADIUS - 2),
    vx: 0,
    vy: 0,
    moving: false,
    receiver: null,
  };
  return attached;
}

export function closestToPoint(players, x, y) {
  const ranked = [...players].sort((a, b) => distanceBetween(a.x, a.y, x, y) - distanceBetween(b.x, b.y, x, y));
  const closest = ranked.length > 0 ? ranked[0] : null;
  return closest;
}

export function spreadPlayers(players, randomFn) {
  const spread = players.map((player) => {
    const jitterX = (randomFn() - 0.5) * 14;
    const jitterY = (randomFn() - 0.5) * 14;
    const moved = { ...player, x: player.x + jitterX, y: player.y + jitterY };
    return moved;
  });
  return spread;
}
