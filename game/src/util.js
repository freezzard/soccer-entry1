// Valley Cup Final — small math and chance helpers shared by every module.
// The seeded generator keeps screenshot scenes and the autopilot identical
// on every run; live play seeds it from the clock instead.
export function makeSeededRandom(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = state;
    mixed = Math.imul(mixed ^ (mixed >>> 15), mixed | 1);
    mixed = mixed ^ (mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61));
    const result = ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    return result;
  };
  return next;
}

export function clampNumber(value, low, high) {
  const boundedLow = value < low ? low : value;
  const bounded = boundedLow > high ? high : boundedLow;
  return bounded;
}

export function clampInt(value, low, high) {
  const rounded = Math.round(value);
  const bounded = clampNumber(rounded, low, high);
  return bounded;
}

export function lerpNumber(from, to, fraction) {
  const safeFraction = clampNumber(fraction, 0, 1);
  const moved = from + (to - from) * safeFraction;
  return moved;
}

export function easeOutCubic(fraction) {
  const safe = clampNumber(fraction, 0, 1);
  const eased = 1 - Math.pow(1 - safe, 3);
  return eased;
}

export function distanceBetween(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const dist = Math.sqrt(dx * dx + dy * dy);
  return dist;
}

export function angleBetween(ax, ay, bx, by) {
  const heading = Math.atan2(by - ay, bx - ax);
  return heading;
}

export function angleDifference(from, to) {
  const raw = to - from;
  const wrapped = Math.atan2(Math.sin(raw), Math.cos(raw));
  return wrapped;
}

export function turnToward(current, target, maxStep) {
  const diff = angleDifference(current, target);
  const step = clampNumber(diff, -maxStep, maxStep);
  const turned = current + step;
  return turned;
}

export function moveToward(fromX, fromY, toX, toY, maxStep) {
  const dist = distanceBetween(fromX, fromY, toX, toY);
  const arrived = { x: toX, y: toY, done: true };
  const ratio = dist < 0.001 ? 0 : maxStep / dist;
  const steppedX = fromX + (toX - fromX) * ratio;
  const steppedY = fromY + (toY - fromY) * ratio;
  const moved = { x: steppedX, y: steppedY, done: false };
  const nearEnough = dist <= maxStep || dist < 0.001;
  const final = nearEnough ? arrived : moved;
  return final;
}

export function randomInRange(randomFn, low, high) {
  const value = low + randomFn() * (high - low);
  return value;
}

export function pickFromList(list, randomFn) {
  const index = Math.floor(randomFn() * list.length);
  const safeIndex = clampNumber(index, 0, list.length - 1);
  const picked = list[safeIndex];
  return picked;
}

export function shuffleSeeded(list, randomFn) {
  const shuffled = [...list];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = Math.floor(randomFn() * (i + 1));
    const held = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = held;
  }
  return shuffled;
}

export function formatClock(matchSeconds) {
  const total = Math.max(0, Math.floor(matchSeconds));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  const minuteText = minutes < 10 ? '0' + minutes : '' + minutes;
  const secondText = seconds < 10 ? '0' + seconds : '' + seconds;
  const text = minuteText + ':' + secondText;
  return text;
}

export function formatScore(homeScore, awayScore) {
  const text = homeScore + ' - ' + awayScore;
  return text;
}
