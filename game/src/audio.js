// Valley Cup Final — every sound is synthesized with WebAudio, so the game
// ships no audio files and makes no network request. Whistles, kicks and
// the crowd are short oscillator and noise envelopes built on demand.
import { clampNumber } from './util.js';

const WHISTLE_HIGH = 2350;
const WHISTLE_LOW = 1980;
const KICK_TONE = 150;
const CHEER_DURATION = 2.4;

export function createSoundBank() {
  const bank = {
    context: null,
    master: null,
    muted: false,
    cheerLevel: 0,
  };
  return bank;
}

function ensureContext(bank) {
  const ready = bank.context !== null;
  const built = ready ? bank : buildContext(bank);
  return built;
}

function buildContext(bank) {
  const context = new AudioContext();
  const master = context.createGain();
  master.gain.value = bank.muted ? 0 : 0.5;
  master.connect(context.destination);
  bank.context = context;
  bank.master = master;
  return bank;
}

function toneBurst(bank, frequency, duration, kind, volume, slideTo) {
  const live = ensureContext(bank);
  const started = live.context.currentTime;
  const oscillator = live.context.createOscillator();
  const gain = live.context.createGain();
  oscillator.type = kind;
  oscillator.frequency.setValueAtTime(frequency, started);
  const hasSlide = slideTo !== null && slideTo !== undefined;
  const slid = hasSlide ? slideTone(oscillator, slideTo, started, duration) : oscillator;
  gain.gain.setValueAtTime(volume, started);
  gain.gain.exponentialRampToValueAtTime(0.001, started + duration);
  oscillator.connect(gain);
  gain.connect(live.master);
  oscillator.start(started);
  oscillator.stop(started + duration);
  return slid;
}

function slideTone(oscillator, slideTo, started, duration) {
  oscillator.frequency.exponentialRampToValueAtTime(slideTo, started + duration);
  return oscillator;
}

function noiseBurst(bank, duration, volume, lowpass) {
  const live = ensureContext(bank);
  const started = live.context.currentTime;
  const length = Math.floor(live.context.sampleRate * duration);
  const buffer = live.context.createBuffer(1, length, live.context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = live.context.createBufferSource();
  source.buffer = buffer;
  const filter = live.context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = live.context.createGain();
  gain.gain.setValueAtTime(volume, started);
  gain.gain.exponentialRampToValueAtTime(0.001, started + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(live.master);
  source.start(started);
  return source;
}

export function playKickSound(bank, power) {
  const silent = bank.muted;
  const volume = 0.5 + clampNumber(power, 0, 1) * 0.4;
  const played = silent ? null : toneBurst(bank, KICK_TONE, 0.12, 'sine', volume, 60);
  return played;
}

export function playWhistleSound(bank, blasts) {
  const silent = bank.muted;
  const played = silent ? null : whistleBlasts(bank, blasts);
  return played;
}

function whistleBlasts(bank, blasts) {
  const live = ensureContext(bank);
  const gap = 0.32;
  for (let i = 0; i < blasts; i += 1) {
    const started = live.context.currentTime + i * gap;
    const oscillator = live.context.createOscillator();
    const gain = live.context.createGain();
    oscillator.type = 'square';
    oscillator.frequency.setValueAtTime(WHISTLE_HIGH, started);
    oscillator.frequency.setValueAtTime(WHISTLE_LOW, started + 0.09);
    oscillator.frequency.setValueAtTime(WHISTLE_HIGH, started + 0.18);
    gain.gain.setValueAtTime(0.0001, started);
    gain.gain.exponentialRampToValueAtTime(0.16, started + 0.02);
    gain.gain.setValueAtTime(0.16, started + 0.22);
    gain.gain.exponentialRampToValueAtTime(0.001, started + 0.26);
    oscillator.connect(gain);
    gain.connect(live.master);
    oscillator.start(started);
    oscillator.stop(started + 0.27);
  }
  return blasts;
}

export function playCheerSound(bank, strength) {
  const silent = bank.muted;
  const volume = 0.25 + clampNumber(strength, 0, 1) * 0.45;
  const noise = silent ? null : noiseBurst(bank, CHEER_DURATION, volume, 1400);
  const lift = silent ? null : toneBurst(bank, 620, 0.5, 'triangle', 0.12, 940);
  const result = { noise, lift };
  return result;
}

export function playClickSound(bank) {
  const silent = bank.muted;
  const played = silent ? null : toneBurst(bank, 880, 0.07, 'triangle', 0.2, 660);
  return played;
}

export function setMuted(bank, muted) {
  bank.muted = muted;
  const live = bank.context !== null ? applyMute(bank) : bank;
  return live;
}

function applyMute(bank) {
  const target = bank.muted ? 0 : 0.5;
  bank.master.gain.setTargetAtTime(target, bank.context.currentTime, 0.05);
  return bank;
}

export function updateCrowdBed(bank, level, dt) {
  const target = clampNumber(level, 0, 1);
  const moved = bank.cheerLevel + (target - bank.cheerLevel) * Math.min(1, dt * 2);
  bank.cheerLevel = moved;
  return bank;
}
