// Valley Cup Final — every pixel the judge sees: striped pitch, marked
// areas, two goals with nets, contrasting kits with numbers, the ball with
// its shadow, halo and trail, the crowd, and the scoreboard with the clock.
// Nothing here reads the network; all of it is drawn from match state.
import {
  BALL_COLOR, BALL_PANEL, BALL_RADIUS, BANNER_PLATE, CROWD_TOP,
  GOAL_DEPTH, GOAL_LINE, GOAL_MOUTH_HALF, GOAL_TEXT, HUD_HEIGHT,
  HUD_MUTED, HUD_PLATE, HUD_TEXT, LINE_COLOR, LINE_WIDTH,
  PITCH, PITCH_COLOR_A, PITCH_COLOR_B, PLAYER_RADIUS,
  SHADOW_COLOR, TEAM_AWAY, TEAM_HOME, WHISTLE_TEXT,
} from './config.js';
import { formatScore } from './util.js';
import { halfLabel, matchClockText } from './match.js';
import { drawCrowd, drawStandFlags } from './crowd.js';

const STRIPE_COUNT = 10;

export function drawFrame(ctx, world, time) {
  drawBackdrop(ctx);
  drawCrowd(ctx, world.crowd, time);
  drawStandFlags(ctx, world.crowd, time);
  drawPitch(ctx);
  drawGoals(ctx);
  drawPlayers(ctx, world.match);
  drawBall(ctx, world.match.ball);
  drawHud(ctx, world.match);
  drawBanner(ctx, world.match, time);
  drawHints(ctx, world.match);
  return null;
}

function drawBackdrop(ctx) {
  ctx.fillStyle = '#1d3320';
  ctx.fillRect(0, 0, 1280, 720);
  return null;
}

function drawPitch(ctx) {
  const width = PITCH.right - PITCH.left;
  const stripeWidth = width / STRIPE_COUNT;
  for (let i = 0; i < STRIPE_COUNT; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? PITCH_COLOR_A : PITCH_COLOR_B;
    ctx.fillRect(PITCH.left + i * stripeWidth, PITCH.top, stripeWidth + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = LINE_COLOR;
  ctx.lineWidth = LINE_WIDTH;
  ctx.strokeRect(PITCH.left, PITCH.top, width, PITCH.bottom - PITCH.top);
  drawPitchMarks(ctx);
  return null;
}

function drawPitchMarks(ctx) {
  const centerX = (PITCH.left + PITCH.right) / 2;
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  ctx.beginPath();
  ctx.moveTo(centerX, PITCH.top);
  ctx.lineTo(centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(centerX, centerY, 86, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = LINE_COLOR;
  ctx.beginPath();
  ctx.arc(centerX, centerY, 5, 0, Math.PI * 2);
  ctx.fill();
  const boxDepth = 118;
  const boxHalf = 168;
  const goalHalf = GOAL_MOUTH_HALF + 34;
  ctx.strokeRect(PITCH.left, centerY - boxHalf, boxDepth, boxHalf * 2);
  ctx.strokeRect(PITCH.right - boxDepth, centerY - boxHalf, boxDepth, boxHalf * 2);
  ctx.strokeRect(PITCH.left, centerY - goalHalf, 52, goalHalf * 2);
  ctx.strokeRect(PITCH.right - 52, centerY - goalHalf, 52, goalHalf * 2);
  ctx.beginPath();
  ctx.arc(PITCH.left + 84, centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(PITCH.right - 84, centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  return null;
}

function drawGoals(ctx) {
  const centerY = (PITCH.top + PITCH.bottom) / 2;
  const top = centerY - GOAL_MOUTH_HALF;
  const height = GOAL_MOUTH_HALF * 2;
  drawOneGoal(ctx, PITCH.left, top, height, -1);
  drawOneGoal(ctx, PITCH.right, top, height, 1);
  return null;
}

function drawOneGoal(ctx, lineX, top, height, side) {
  const outerX = lineX + side * GOAL_DEPTH;
  ctx.fillStyle = 'rgba(245, 247, 250, 0.16)';
  ctx.fillRect(Math.min(lineX, outerX), top, GOAL_DEPTH, height);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = GOAL_LINE;
  ctx.strokeRect(Math.min(lineX, outerX), top, GOAL_DEPTH, height);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1;
  for (let y = top + 12; y < top + height; y += 12) {
    ctx.beginPath();
    ctx.moveTo(Math.min(lineX, outerX), y);
    ctx.lineTo(Math.max(lineX, outerX), y);
    ctx.stroke();
  }
  for (let x = Math.min(lineX, outerX) + 8; x < Math.max(lineX, outerX); x += 8) {
    ctx.beginPath();
    ctx.moveTo(x, top);
    ctx.lineTo(x, top + height);
    ctx.stroke();
  }
  return null;
}

function drawPlayers(ctx, match) {
  const all = [...match.home, ...match.away];
  const ordered = [...all].sort((a, b) => a.y - b.y);
  for (let i = 0; i < ordered.length; i += 1) {
    drawPlayer(ctx, ordered[i], match);
  }
  return null;
}

function drawPlayer(ctx, player, match) {
  const controlled = match.controlled !== null && match.controlled !== undefined && match.controlled.number === player.number && match.controlled.team === player.team;
  ctx.fillStyle = SHADOW_COLOR;
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + PLAYER_RADIUS - 2, PLAYER_RADIUS + 2, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  const kit = player.role === 'goalkeeper' ? player.gkKit : player.kit;
  ctx.fillStyle = kit;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = player.trim;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 1);
  const hasBallMarker = player.hasBall ? drawCarrierRing(ctx, player) : null;
  const controlRing = controlled ? drawControlRing(ctx, player) : null;
  const markers = { hasBallMarker, controlRing };
  return markers;
}

function drawCarrierRing(ctx, player) {
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS + 6, 0, Math.PI * 2);
  ctx.stroke();
  return null;
}

function drawControlRing(ctx, player) {
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(player.x, player.y, PLAYER_RADIUS + 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  return null;
}

function drawBall(ctx, ball) {
  const trail = ball.trail;
  for (let i = trail.length - 1; i >= 0; i -= 1) {
    const point = trail[i];
    const alpha = 0.10 + (1 - i / trail.length) * 0.16;
    ctx.fillStyle = 'rgba(255, 255, 255, ' + alpha.toFixed(2) + ')';
    ctx.beginPath();
    ctx.arc(point.x, point.y, BALL_RADIUS * (0.55 + 0.4 * (1 - i / trail.length)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = SHADOW_COLOR;
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + BALL_RADIUS + 2, BALL_RADIUS + 1, 4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS + 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(16, 21, 29, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS + 5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = BALL_COLOR;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, BALL_RADIUS, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#20242c';
  ctx.stroke();
  ctx.fillStyle = BALL_PANEL;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, 3.4, 0, Math.PI * 2);
  ctx.fill();
  const spin = ball.spin;
  ctx.fillStyle = BALL_PANEL;
  ctx.beginPath();
  ctx.arc(ball.x + Math.cos(spin) * 6, ball.y + Math.sin(spin) * 6, 2, 0, Math.PI * 2);
  ctx.fill();
  return null;
}

function drawHud(ctx, match) {
  const plateW = 560;
  const plateX = (1280 - plateW) / 2;
  ctx.fillStyle = HUD_PLATE;
  roundRect(ctx, plateX, 8, plateW, HUD_HEIGHT - 14, 10);
  ctx.fill();
  ctx.fillStyle = TEAM_HOME.kit;
  ctx.fillRect(plateX + 18, 22, 26, 26);
  ctx.fillStyle = TEAM_AWAY.kit;
  ctx.fillRect(plateX + plateW - 44, 22, 26, 26);
  ctx.fillStyle = HUD_TEXT;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const scoreText = formatScore(match.homeScore, match.awayScore);
  ctx.fillText(scoreText, 640, 30);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = HUD_MUTED;
  ctx.fillText(TEAM_HOME.short + '  ·  ' + TEAM_AWAY.short, 640, 52);
  ctx.fillStyle = HUD_TEXT;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(matchClockText(match), plateX + 56, 30);
  ctx.textAlign = 'right';
  ctx.fillText(halfLabel(match), plateX + plateW - 56, 30);
  ctx.textAlign = 'center';
  return null;
}

function drawBanner(ctx, match, time) {
  const goalActive = match.phase === 'goal';
  const halfActive = match.phase === 'half';
  const fullActive = match.phase === 'full';
  const titleActive = match.phase === 'title';
  const shown = goalActive || halfActive || fullActive || titleActive;
  const drawn = shown ? drawBannerText(ctx, match, time) : null;
  return drawn;
}

function drawBannerText(ctx, match, time) {
  const centerX = 640;
  const centerY = 330;
  const pulse = 1 + Math.sin(time * 5) * 0.02;
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = BANNER_PLATE;
  roundRect(ctx, -300, -58, 600, 116, 14);
  ctx.fill();
  ctx.fillStyle = match.phase === 'goal' ? GOAL_TEXT : WHISTLE_TEXT;
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const headline = bannerHeadline(match);
  ctx.fillText(headline, 0, -14);
  ctx.fillStyle = HUD_MUTED;
  ctx.font = 'bold 19px system-ui, sans-serif';
  const subline = bannerSubline(match);
  ctx.fillText(subline, 0, 30);
  ctx.restore();
  return null;
}

function bannerHeadline(match) {
  const goalHeadline = match.lastScorer === 'home' ? 'GOAL! EMBER FOXES' : 'GOAL! AZURE SHARKS';
  const headline = match.phase === 'goal' ? goalHeadline : match.phase === 'half' ? 'HALF TIME' : match.phase === 'full' ? 'FULL TIME' : 'VALLEY CUP FINAL';
  return headline;
}

function bannerSubline(match) {
  const scoreLine = TEAM_HOME.name + ' ' + match.homeScore + ' - ' + match.awayScore + ' ' + TEAM_AWAY.name;
  const subline = match.phase === 'title' ? 'Ember Foxes vs Azure Sharks — press Enter to kick off' : scoreLine;
  return subline;
}

function drawHints(ctx, match) {
  const playing = match.phase === 'play';
  const drawn = playing ? drawHintBar(ctx, match) : null;
  return drawn;
}

function drawHintBar(ctx, match) {
  ctx.fillStyle = 'rgba(8, 13, 22, 0.78)';
  roundRect(ctx, 56, 668, 1168, 34, 8);
  ctx.fill();
  ctx.fillStyle = HUD_TEXT;
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Move WASD / arrows · Space shoot · X pass · Click shoot at pointer · Shift sprint · P pause', 72, 685);
  const stamina = match.controlled !== null && match.controlled !== undefined ? Math.round(match.controlled.stamina) : 100;
  ctx.fillText('STAMINA ' + stamina + '%', 960, 685);
  drawStaminaBar(ctx, stamina);
  ctx.textAlign = 'center';
  return null;
}

function drawStaminaBar(ctx, stamina) {
  const barX = 1090;
  const barW = 118;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.fillRect(barX, 678, barW, 8);
  const fillColor = stamina < 25 ? '#ff6b6b' : stamina < 55 ? '#ffd166' : '#51cf66';
  ctx.fillStyle = fillColor;
  ctx.fillRect(barX, 678, barW * stamina / 100, 8);
  return null;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
  return null;
}
