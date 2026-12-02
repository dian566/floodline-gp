// The race itself: the grid, the countdown, laps and timing, the running order, the
// flood's arrival, and the little cloud of spray, dust and smoke each car leaves
// behind. The world advances in fixed steps and never reads the clock except through
// the milliseconds the loop hands it, so a staged screenshot replays identically.
import { CAR, DRIVERS, RACE, STEP } from './config.js';
import { driveCar, laneOffset, raceProgress } from './ai.js';
import { EVENT_BOOST, EVENT_SPLASH, makeCar, stepCar } from './physics.js';
import { activeFloodZones, arcAt, nearestSample, pointAhead, START_INDEX, TRACK_LENGTH } from './track.js';

export const EVENT_LAP = 4;
export const EVENT_FINISH = 8;
export const EVENT_FLOOD = 16;

/** A particle: spray off a flooded wheel, dust off the grass, smoke off a drifting tyre. */
function spawnParticle(pool, x, y, vx, vy, life, size, colour) {
  if (pool.length > 240) pool.shift();
  pool.push({ x, y, vx, vy, life, maxLife: life, size, colour });
}

export function createWorld(random) {
  const state = {
    cars: [],
    timeMs: 0,
    countdownMs: RACE.countdown * 1000,
    started: false,
    finished: false,
    winner: null,
    particles: [],
    floodBanner: null,
    floodBannerMs: 0,
    lastLapAnnounced: 1,
    seed: 0,
  };

  function placeOnGrid(car) {
    // Grid slots sit behind the start line, two abreast, facing down the straight.
    const back = 26 + car.gridRow * 46;
    const spot = pointAhead(START_INDEX, -back);
    const lateral = car.gridSide * 22;
    car.x = spot.x + -Math.sin(spot.heading) * lateral;
    car.y = spot.y + Math.cos(spot.heading) * lateral;
    car.angle = spot.heading;
    car.speed = 0;
    car.sample = nearestSample(car.x, car.y).index;
  }

  function reset() {
    state.cars = DRIVERS.map((d, i) => makeCar(d, i));
    state.cars.forEach(placeOnGrid);
    state.timeMs = 0;
    state.countdownMs = RACE.countdown * 1000;
    state.started = false;
    state.finished = false;
    state.winner = null;
    state.particles = [];
    state.floodBanner = null;
    state.floodBannerMs = 0;
    state.lastLapAnnounced = 1;
  }

  function order() {
    return [...state.cars].sort((a, b) => raceProgress(b) - raceProgress(a));
  }

  /** The player's position, 1-based, from the running order. */
  function playerPosition() {
    const ranked = order();
    return ranked.findIndex((c) => c.player) + 1;
  }

  function lapCrossed(car, prevArc, nextArc) {
    // Halfway round sets the flag; only then does crossing the start line count.
    // The grid sits behind the line, so without this the green light gifts a lap.
    if (!car.passedHalf && prevArc < TRACK_LENGTH * 0.5 && nextArc >= TRACK_LENGTH * 0.5) {
      car.passedHalf = true;
    }
    return car.passedHalf && prevArc > TRACK_LENGTH * 0.75 && nextArc < TRACK_LENGTH * 0.25;
  }

  function step(dt, playerCtrl, demo) {
    let events = 0;
    const stepMs = dt * 1000;

    if (!state.started) {
      state.countdownMs -= stepMs;
      if (state.countdownMs <= 0) {
        state.started = true;
        state.timeMs = 0;
        for (const car of state.cars) car.lapStartMs = 0;
      }
      return events;
    }
    if (state.finished) return events;
    state.timeMs += stepMs;
    if (state.floodBannerMs > 0) state.floodBannerMs -= stepMs;

    const leader = order()[0];
    const leaderProgress = raceProgress(leader);

    for (const car of state.cars) {
      const prevArc = arcAt(car.sample);
      // The player's car takes the human's controls in a real game, the autopilot in
      // a demo or a staged screenshot; rivals always drive themselves.
      const ctrl = car.player && !demo
        ? playerCtrl
        : driveCar(car, laneOffset(car.gridSlot), car.player ? 1.0 : 0.98, dt);
      // Rubber-banding: a rival a long way back finds a little extra pace, so the
      // field stays close for a whole race instead of spreading out.
      if (!car.player && leaderProgress - raceProgress(car) > 500) car.paceBoost = 1.05;
      else car.paceBoost = 1;
      const carEvents = stepCar(car, ctrl, dt, car.lap);
      car.sample = nearestSample(car.x, car.y).index;
      const nextArc = arcAt(car.sample);

      if (carEvents & EVENT_SPLASH) {
        for (let i = 0; i < 10; i += 1) {
          spawnParticle(state.particles,
            car.x + (random() - 0.5) * 20, car.y + (random() - 0.5) * 20,
            (random() - 0.5) * 160, -40 - random() * 120,
            0.5 + random() * 0.4, 2 + random() * 3, '#cfeeff');
        }
      }
      if (carEvents & EVENT_BOOST) {
        for (let i = 0; i < 8; i += 1) {
          spawnParticle(state.particles,
            car.x - Math.cos(car.angle) * 20, car.y - Math.sin(car.angle) * 20,
            -Math.cos(car.angle) * 120 + (random() - 0.5) * 60,
            -Math.sin(car.angle) * 120 + (random() - 0.5) * 60,
            0.4, 3, '#ffb02e');
        }
      }
      if (car.drifting) {
        spawnParticle(state.particles, car.x, car.y, (random() - 0.5) * 40, (random() - 0.5) * 40, 0.7, 4, '#c9cdd4');
      } else if (car.surface === 'grass' && Math.abs(car.speed) > 120) {
        spawnParticle(state.particles, car.x, car.y, (random() - 0.5) * 50, (random() - 0.5) * 50, 0.5, 3, '#d9c27a');
      } else if (car.surface === 'water' && Math.abs(car.speed) > 90) {
        spawnParticle(state.particles,
          car.x - Math.cos(car.angle) * 16, car.y - Math.sin(car.angle) * 16,
          -Math.cos(car.angle) * 90 + (random() - 0.5) * 80,
          -Math.sin(car.angle) * 90 + (random() - 0.5) * 80,
          0.45, 2.5, '#9fd8ff');
      }

      // Lap counting, with the half-lap guard in lapCrossed.
      if (lapCrossed(car, prevArc, nextArc)) {
        car.passedHalf = false;
        const lapMs = state.timeMs - car.lapStartMs;
        car.lapTimes.push(lapMs);
        if (car.bestLapMs === null || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
        car.lapStartMs = state.timeMs;
        car.lap += 1;
        if (car.player) {
          events |= EVENT_LAP;
          const zones = activeFloodZones(car.lap);
          if (car.lap > state.lastLapAnnounced && zones.length > 0) {
            state.lastLapAnnounced = car.lap;
            const fresh = zones.filter((z) => z.fromLap === car.lap);
            if (fresh.length > 0) {
              state.floodBanner = `TIDE IN — ${fresh.map((z) => z.name).join(' + ')} FLOODED`;
              state.floodBannerMs = 2600;
              events |= EVENT_FLOOD;
            }
          }
        }
        if (car.lap > RACE.laps && !car.finished) {
          car.finished = true;
          car.finishMs = state.timeMs;
          if (!state.winner) state.winner = car;
          // The race ends when the PLAYER crosses the line, whoever won it.
          if (car.player && !state.finished) {
            state.finished = true;
            events |= EVENT_FINISH;
          }
        }
      }

      // A car that has barely moved for a while is spun around; the AI reverses out.
      if (Math.abs(car.speed) < 25) car.stall += dt;
      else car.stall = 0;
    }

    // When the player finishes, the race is over: give each rival a finish time from
    // the distance it still has to cover at its own pace, so the results read true.
    if (state.finished) {
      for (const car of state.cars) {
        if (car.finished) continue;
        const remaining = (RACE.laps - car.lap + 1) * TRACK_LENGTH - arcAt(car.sample);
        car.finishMs = state.timeMs + (remaining / (CAR.maxSpeed * car.pace)) * 1000;
        car.finished = true;
      }
    }

    // Age the particles out.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) state.particles.splice(i, 1);
    }
    return events;
  }

  reset();
  return { state, reset, step, order, playerPosition };
}

/** Format milliseconds as M:SS.mmm for the timing screens. */
export function formatTime(ms) {
  if (ms === null || ms === undefined) return '--:--.---';
  const total = Math.max(0, Math.round(ms));
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const millis = total % 1000;
  return `${minutes}:${String(seconds).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export { STEP };
