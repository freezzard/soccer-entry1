// Valley Cup Final — wiring: the frame loop, meta keys, goal celebration,
// and the ?shot= stills. The loop never fetches, never evals, and never
// touches the network. Human play lives in human.js, AI turns in brain.js.
import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { makeSeededRandom } from './util.js';
import {
  attachInputListeners, consumeClick, consumePressed, createInput,
  readShotParams, wasPressed,
} from './input.js';
import { createSoundBank, playCheerSound, playClickSound, playWhistleSound, setMuted } from './audio.js';
import { createMatch, PHASE_FULL, PHASE_GOAL, PHASE_PAUSED, PHASE_PLAY, PHASE_TITLE, pauseMatch, resumeMatch, startMatch, stepMatch } from './match.js';
import { createCrowd, calmCrowd, exciteCrowd } from './crowd.js';
import { pickControlled, stepHuman } from './human.js';
import { stepAi } from './brain.js';
import { drawFrame } from './render.js';
import { stageShot } from './shots.js';

const FRAME_DT_MAX = 1 / 30;

function bootWorld(canvas) {
  const input = readShotParams(createInput());
  const seed = input.seed !== 0 ? input.seed : Math.floor(Date.now() % 2147483647);
  const randomFn = makeSeededRandom(seed);
  const world = {
    canvas,
    ctx: canvas.getContext('2d'),
    input,
    sound: createSoundBank(),
    match: createMatch(randomFn),
    crowd: createCrowd(seed),
    randomFn,
    controlled: null,
    time: 0,
    lastFrame: 0,
  };
  return world;
}

function handleMetaKeys(world) {
  const input = world.input;
  const titlePhase = world.match.phase === PHASE_TITLE;
  const fullPhase = world.match.phase === PHASE_FULL;
  const paused = wasPressed(input, 'KeyP') && titlePhase === false ? togglePause(world) : world;
  const muted = wasPressed(input, 'KeyM') ? toggleMute(paused) : paused;
  const restarted = wasPressed(input, 'KeyR') && fullPhase ? restartMatch(muted) : muted;
  const started = wasPressed(input, 'Enter') && restarted.match.phase === PHASE_TITLE ? beginMatch(restarted) : restarted;
  const clickStart = consumeClick(input);
  const clicked = clickStart.clicked && started.match.phase === PHASE_TITLE ? beginMatch(started) : started;
  return clicked;
}

function togglePause(world) {
  const pausing = world.match.phase !== PHASE_PAUSED;
  const next = pausing ? { ...world, match: pauseMatch(world.match) } : { ...world, match: resumeMatch(world.match) };
  return next;
}

function toggleMute(world) {
  const muted = world.sound.muted === false;
  const sound = setMuted(world.sound, muted);
  const next = { ...world, sound };
  return next;
}

function restartMatch(world) {
  const fresh = createMatch(world.randomFn);
  const started = startMatch(fresh);
  const next = { ...world, match: started, controlled: null };
  return next;
}

function beginMatch(world) {
  const started = startMatch(world.match);
  playWhistleSound(world.sound, 1);
  const next = { ...world, match: started };
  return next;
}

function celebrateGoal(world, previousPhase) {
  const justScored = world.match.phase === PHASE_GOAL && previousPhase !== PHASE_GOAL;
  const cheered = justScored ? { ...world, crowd: exciteCrowd(world.crowd, 1) } : world;
  const sounded = justScored ? cheerAndWhistle(cheered) : cheered;
  return sounded;
}

function cheerAndWhistle(world) {
  playCheerSound(world.sound, 1);
  playWhistleSound(world.sound, 1);
  return world;
}

function frameLoop(world, timestamp) {
  const dt = Math.min(FRAME_DT_MAX, Math.max(0.001, (timestamp - world.lastFrame) / 1000));
  const timed = { ...world, lastFrame: timestamp, time: world.time + dt };
  const meta = handleMetaKeys(timed);
  const phaseBefore = meta.match.phase;
  const controlled = meta.match.phase === PHASE_PLAY ? pickControlled(meta) : meta.controlled;
  const withControl = { ...meta, controlled };
  const human = withControl.match.phase === PHASE_PLAY ? stepHuman(withControl, dt) : withControl;
  const skipList = withControl.controlled !== null ? [{ team: 'home', number: withControl.controlled.number }] : [];
  const ai = human.match.phase === PHASE_PLAY || human.match.phase === PHASE_GOAL ? stepAi(human, dt, skipList) : human;
  const advanced = stepMatch(ai.match, dt);
  const stepped = { ...ai, match: advanced };
  const celebrated = celebrateGoal(stepped, phaseBefore);
  const calmed = { ...celebrated, crowd: calmCrowd(celebrated.crowd, dt) };
  const attached = { ...calmed, match: { ...calmed.match, controlled: calmed.controlled } };
  drawFrame(attached.ctx, attached, attached.time);
  consumePressed(attached.input);
  requestAnimationFrame((next) => frameLoop(attached, next));
  return null;
}

function stageShotWorld(world) {
  const scene = world.input.shotScene;
  const mutedSound = { ...world.sound, muted: true };
  const quiet = { ...world, sound: mutedSound };
  const staged = stageShot(scene, quiet);
  const shotWorld = { ...quiet, match: staged.match, crowd: staged.crowd, time: staged.time };
  drawFrame(shotWorld.ctx, shotWorld, shotWorld.time);
  window.__shotReady = true;
  window.__rendererInfo = { scene, seed: world.input.seed };
  return shotWorld;
}

function beginLoop(world) {
  const primed = { ...world, lastFrame: performance.now() };
  requestAnimationFrame((next) => frameLoop(primed, next));
  return primed;
}

export function bootGame(canvas) {
  const world = bootWorld(canvas);
  attachInputListeners(world.input, canvas);
  const shotMode = world.input.shotScene !== null;
  const started = shotMode ? stageShotWorld(world) : world;
  const looping = shotMode ? started : beginLoop(started);
  return looping;
}

const canvas = document.getElementById('pitch');
const booted = canvas !== null ? bootGame(canvas) : null;
const bootResult = booted;
export { bootResult };
