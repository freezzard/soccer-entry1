// Valley Cup Final — the crowd: stands of coloured dots that ripple when
// a goal goes in, plus the flags and the noise level the sound bank reads.
// Crowd members are seeded, so a screenshot scene keeps its faces.
import { CROWD_BOTTOM, CROWD_COLORS, CROWD_TOP, PITCH } from './config.js';
import { makeSeededRandom } from './util.js';

const TOP_ROWS = 3;
const DOT_GAP = 16;

export function createCrowd(seed) {
  const randomFn = makeSeededRandom(seed);
  const members = [];
  const topStrip = { y0: CROWD_TOP, rows: TOP_ROWS };
  const bottomStrip = { y0: CROWD_BOTTOM, rows: 1 };
  const strips = [topStrip, bottomStrip];
  for (let s = 0; s < strips.length; s += 1) {
    const strip = strips[s];
    for (let row = 0; row < strip.rows; row += 1) {
      const y = strip.y0 + 8 + row * 9;
      const offset = row % 2 === 0 ? 0 : DOT_GAP / 2;
      for (let x = 24 + offset; x < 1256; x += DOT_GAP) {
        const color = CROWD_COLORS[Math.floor(randomFn() * CROWD_COLORS.length)];
        const member = {
          x: x + (randomFn() - 0.5) * 5,
          y: y + (randomFn() - 0.5) * 3,
          r: 3 + randomFn() * 2.4,
          color,
          phase: randomFn() * Math.PI * 2,
          excite: 0,
        };
        members.push(member);
      }
    }
  }
  const crowd = { members, excitement: 0, wave: 0 };
  return crowd;
}

export function exciteCrowd(crowd, strength) {
  const excited = {
    members: crowd.members,
    excitement: Math.min(1, crowd.excitement + strength),
    wave: crowd.wave,
  };
  return excited;
}

export function calmCrowd(crowd, dt) {
  const settled = Math.max(0, crowd.excitement - dt * 0.25);
  const advanced = crowd.wave + dt * 2.2;
  const updated = { members: crowd.members, excitement: settled, wave: advanced };
  return updated;
}

export function crowdNoiseLevel(crowd) {
  const level = 0.12 + crowd.excitement * 0.88;
  return level;
}

export function drawCrowd(ctx, crowd, time) {
  const members = crowd.members;
  for (let i = 0; i < members.length; i += 1) {
    const member = members[i];
    const bounce = Math.sin(time * 6 + member.phase) * (1 + crowd.excitement * 3);
    const lift = crowd.excitement > 0.4 ? bounce : Math.sin(time * 1.4 + member.phase) * 0.8;
    const y = member.y + lift * 0.9;
    ctx.fillStyle = member.color;
    ctx.beginPath();
    ctx.arc(member.x, y, member.r, 0, Math.PI * 2);
    ctx.fill();
  }
  return null;
}

// Two team flags planted in the top stand, swaying gently. They sit in
// the margin above the pitch, clear of the play and the scoreboard.
export function drawStandFlags(ctx, crowd, time) {
  const flags = [
    { x: 150, color: '#e5484d', label: 'FOX' },
    { x: 1130, color: '#2f6fed', label: 'SHK' },
  ];
  for (let i = 0; i < flags.length; i += 1) {
    const flag = flags[i];
    const sway = Math.sin(time * 2 + i * 1.7) * 3;
    const y = CROWD_TOP + 4;
    ctx.fillStyle = '#10151d';
    ctx.fillRect(flag.x - 34 + sway, y, 68, 22);
    ctx.fillStyle = flag.color;
    ctx.fillRect(flag.x - 34 + sway, y, 68, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(flag.label, flag.x + sway, y + 11);
  }
  ctx.textAlign = 'center';
  return null;
}

export function crowdCount(crowd) {
  const count = crowd.members.length;
  return count;
}
