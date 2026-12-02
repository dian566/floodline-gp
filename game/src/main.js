// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the renderer paints what is
// there. The game moves between four screens: title, play, paused and results.
// The countdown runs first; the cars may not move until the lights go out.
//
// ?seed=N fixes the race. ?shot=start|play|flood|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_FINISH, EVENT_FLOOD, EVENT_LAP } from './world.js';
import { raceProgress } from './ai.js';
import { EVENT_SPLASH } from './physics.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();
// Read-only handle for play-testing: lap, speed and position of every car.
window.__floodline = {
  snapshot: () => ({
    timeMs: world.state.timeMs,
    started: world.state.started,
    finished: world.state.finished,
    cars: world.state.cars.map((c) => ({
      name: c.name, lap: c.lap, x: Math.round(c.x), y: Math.round(c.y),
      speed: Math.round(c.speed), surface: c.surface, progress: Math.round(raceProgress(c)),
    })),
  }),
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastCountdownSecond = 4;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    lastCountdownSecond = 4;
    announce('Floodline GP. Three laps. The tide rises every lap.');
  }

  function endRace() {
    screen = SCREEN_OVER;
    const player = world.state.cars.find((c) => c.player);
    if (player.finishMs && (!best || player.finishMs < best)) {
      best = player.finishMs;
      saveBest(best);
    }
    audio.fanfare();
    announce(`Race over. You finished ${world.playerPosition() === 1 ? 'first' : `P${world.playerPosition()}`}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startRace();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_OVER || screen === SCREEN_PAUSED)) startRace();
  }

  function step() {
    if (screen === SCREEN_TITLE) return;
    const second = Math.ceil(world.state.countdownMs / 1000);
    if (!world.state.started && second !== lastCountdownSecond && second > 0) {
      lastCountdownSecond = second;
      audio.beep(440, 0.12);
    }
    const events = world.step(STEP, input.control(), false);
    if (events & EVENT_SPLASH) audio.splash();
    if (events & EVENT_LAP) {
      const player = world.state.cars.find((c) => c.player);
      announce(`Lap ${player.lap} of 3.`);
      audio.beep(660, 0.1);
    }
    if (events & EVENT_FLOOD) audio.beep(330, 0.25);
    if (events & EVENT_FINISH) endRace();
    const player = world.state.cars.find((c) => c.player);
    audio.engine(player.speed, player.boost > 0);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Floodline GP. Press Space or click Start to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
