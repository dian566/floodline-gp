// One car's motion: throttle and brake build speed, steering turns it, and the surface
// decides what the car can do — dry asphalt is fast, grass drags, flood water drags
// harder and throws spray, and a boost pad slingshots the car for a short burst.
// Steering bites less the faster the car goes, and hard steering at speed slides the
// tail out (a little drift smoke, a little lost speed): corners reward braking early.
import { CAR, TRACK_HALF_WIDTH } from './config.js';
import { boostPadAt, floodAt, nearestSample, onTrack, TRACK_HEADINGS, TRACK_POINTS } from './track.js';

export const EVENT_BOOST = 1;
export const EVENT_SPLASH = 2;

/**
 * Advance `car` one fixed step. `ctrl` is { throttle: -1..1, steer: -1..1, handbrake }.
 * Returns an event mask (boost picked up, splashed into water) for sound and particles.
 */
export function stepCar(car, ctrl, dt, lap) {
  let events = 0;
  const inWater = floodAt(car.x, car.y, lap) !== null;
  const asphalt = onTrack(car.x, car.y);
  const surface = inWater ? 'water' : (asphalt ? 'asphalt' : 'grass');

  // Top speed and grip follow the surface.
  let topSpeed = CAR.maxSpeed * car.pace * (car.paceBoost || 1);
  if (surface === 'grass') topSpeed = Math.min(topSpeed, CAR.grassMaxSpeed);
  if (surface === 'water') topSpeed = Math.min(topSpeed, CAR.waterMaxSpeed);
  if (car.boost > 0) {
    topSpeed += 190;
    car.boost -= dt;
  }

  if (ctrl.throttle > 0) {
    car.speed += CAR.accel * ctrl.throttle * dt * (car.speed < topSpeed ? 1 : 0.25);
  } else if (ctrl.throttle < 0) {
    if (car.speed > 12) car.speed -= CAR.brake * dt;
    else car.speed = Math.max(-CAR.reverseMax, car.speed + CAR.accel * 0.6 * dt);
  } else {
    // Rolling resistance and the water's drag when coasting.
    car.speed -= car.speed * (surface === 'water' ? 1.6 : 0.55) * dt;
  }
  if (surface === 'water') car.speed -= CAR.waterDrag * dt * 0.35;
  if (car.speed > topSpeed) car.speed = Math.max(topSpeed, car.speed - 320 * dt);
  if (car.speed < -CAR.reverseMax) car.speed = -CAR.reverseMax;
  if (Math.abs(car.speed) < 2 && ctrl.throttle === 0) car.speed = 0;

  // Steering: full lock only at low speed, and a handbrake flick breaks the tail loose.
  const speedFactor = 1 / (1 + Math.abs(car.speed) / 260);
  const steer = ctrl.steer * CAR.steerRate * speedFactor * (car.speed >= 0 ? 1 : -1);
  car.angle += steer * dt;
  if (ctrl.handbrake && Math.abs(car.speed) > 120) {
    car.angle += ctrl.steer * 1.4 * dt;
    car.speed -= Math.abs(car.speed) * 0.5 * dt;
    car.drifting = true;
  } else {
    car.drifting = false;
  }

  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;

  // The guard rail: a car that runs wide is held near the circuit, never lost in
  // the void past the field's edge. It slides along the rail, scrubbing speed, and
  // the nose is nudged back toward the direction of travel so the driver recovers.
  const near = nearestSample(car.x, car.y);
  const rail = TRACK_HALF_WIDTH + 110;
  if (near.dist > rail) {
    const [px, py] = TRACK_POINTS[near.index];
    let nx = car.x - px;
    let ny = car.y - py;
    const len = Math.hypot(nx, ny) || 1;
    nx /= len;
    ny /= len;
    car.x = px + nx * rail;
    car.y = py + ny * rail;
    let diff = TRACK_HEADINGS[near.index] - car.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    car.angle += diff * 0.18;
    car.speed *= 0.55;
    car.drifting = true;
  }

  if (surface === 'water' && !car.wasInWater) events |= EVENT_SPLASH;
  car.wasInWater = surface === 'water';
  car.surface = surface;

  const pad = boostPadAt(car.x, car.y);
  if (pad && car.boost <= 0 && car.speed > 60) {
    car.boost = 1.2;
    events |= EVENT_BOOST;
  }
  return events;
}

/** A fresh car on the grid, `slot` rows back from the start line. */
export function makeCar(driver, slot) {
  const row = Math.floor(slot / 2);
  const side = slot % 2 === 0 ? -1 : 1;
  return {
    name: driver.name,
    colour: driver.colour,
    dark: driver.dark,
    number: driver.number,
    player: driver.player,
    pace: driver.pace,
    gridSlot: slot,
    gridRow: row,
    gridSide: side,
    x: 0,
    y: 0,
    angle: 0,
    speed: 0,
    lap: 1,
    sample: 0,
    progress: 0,
    finished: false,
    finishMs: null,
    /** Set once the car has passed halfway round; only then does crossing the
     *  start line count as a lap — so the grid, which sits behind the line, never
     *  gifts a lap at the green light. */
    passedHalf: false,
    lapStartMs: 0,
    lapTimes: [],
    bestLapMs: null,
    boost: 0,
    drifting: false,
    wasInWater: false,
    surface: 'asphalt',
    lastBoostPad: null,
    stall: 0,
  };
}
