// Valley Cup Final — keyboard and mouse state, plus the ?shot= scene switch
// the screenshot maker uses. Input never reaches into match logic: it only
// reports which keys are held, where the pointer is, and which discrete
// actions were pressed since the last frame.
import { clampNumber } from './util.js';

const KEY_UP = ['ArrowUp', 'KeyW'];
const KEY_DOWN = ['ArrowDown', 'KeyS'];
const KEY_LEFT = ['ArrowLeft', 'KeyA'];
const KEY_RIGHT = ['ArrowRight', 'KeyD'];
const ACTION_KEYS = ['Space', 'KeyX', 'KeyP', 'KeyM', 'KeyR', 'Enter', 'ShiftLeft', 'ShiftRight'];

export function createInput() {
  const input = {
    keys: new Set(),
    pressed: new Set(),
    pointerX: 640,
    pointerY: 360,
    pointerDown: false,
    pointerClicked: false,
    pointerClickedX: 0,
    pointerClickedY: 0,
    shotScene: null,
    seed: 0,
  };
  return input;
}

export function readShotParams(input) {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seedText = params.get('seed');
  const parsedSeed = seedText === null ? 0 : Number(seedText);
  const seed = Number.isFinite(parsedSeed) ? parsedSeed : 0;
  const updated = {
    keys: input.keys,
    pressed: input.pressed,
    pointerX: input.pointerX,
    pointerY: input.pointerY,
    pointerDown: input.pointerDown,
    pointerClicked: input.pointerClicked,
    pointerClickedX: input.pointerClickedX,
    pointerClickedY: input.pointerClickedY,
    shotScene: shot,
    seed,
  };
  return updated;
}

export function attachInputListeners(input, canvas) {
  const onKeyDown = (event) => {
    const gameKey = isGameKey(event.code);
    const handled = gameKey ? preventDefaultKey(event) : null;
    input.keys.add(event.code);
    input.pressed.add(event.code);
    return handled;
  };
  const onKeyUp = (event) => {
    input.keys.delete(event.code);
    return null;
  };
  const onPointerMove = (event) => {
    const point = canvasPoint(canvas, event.clientX, event.clientY);
    input.pointerX = point.x;
    input.pointerY = point.y;
    return null;
  };
  const onPointerDown = (event) => {
    const point = canvasPoint(canvas, event.clientX, event.clientY);
    input.pointerX = point.x;
    input.pointerY = point.y;
    input.pointerDown = true;
    input.pointerClicked = true;
    input.pointerClickedX = point.x;
    input.pointerClickedY = point.y;
    return null;
  };
  const onPointerUp = () => {
    input.pointerDown = false;
    return null;
  };
  const onBlur = () => {
    input.keys.clear();
    input.pointerDown = false;
    return null;
  };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('blur', onBlur);
  const handles = { onKeyDown, onKeyUp, onPointerMove, onPointerDown, onPointerUp, onBlur };
  return handles;
}

function canvasPoint(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const point = {
    x: clampNumber((clientX - rect.left) * scaleX, 0, canvas.width),
    y: clampNumber((clientY - rect.top) * scaleY, 0, canvas.height),
  };
  return point;
}

function isGameKey(code) {
  const listed = KEY_UP.includes(code) || KEY_DOWN.includes(code);
  const sideways = KEY_LEFT.includes(code) || KEY_RIGHT.includes(code);
  const action = ACTION_KEYS.includes(code);
  const gameKey = listed || sideways || action;
  return gameKey;
}

function preventDefaultKey(event) {
  const scrollKey = event.code === 'Space' || event.code.startsWith('Arrow');
  const prevented = scrollKey ? event.preventDefault() : null;
  return prevented;
}

export function moveVector(input) {
  const up = KEY_UP.some((code) => input.keys.has(code)) ? -1 : 0;
  const down = KEY_DOWN.some((code) => input.keys.has(code)) ? 1 : 0;
  const left = KEY_LEFT.some((code) => input.keys.has(code)) ? -1 : 0;
  const right = KEY_RIGHT.some((code) => input.keys.has(code)) ? 1 : 0;
  const rawX = left + right;
  const rawY = up + down;
  const length = Math.sqrt(rawX * rawX + rawY * rawY);
  const normalized = length > 0 ? { x: rawX / length, y: rawY / length } : { x: 0, y: 0 };
  return normalized;
}

export function sprintHeld(input) {
  const held = input.keys.has('ShiftLeft') || input.keys.has('ShiftRight');
  return held;
}

export function wasPressed(input, code) {
  const pressed = input.pressed.has(code);
  return pressed;
}

export function consumePressed(input) {
  input.pressed.clear();
  return null;
}

export function consumeClick(input) {
  const clicked = input.pointerClicked;
  const point = { x: input.pointerClickedX, y: input.pointerClickedY };
  input.pointerClicked = false;
  const result = { clicked, point };
  return result;
}
