// The brains: every rival follows the racing line with its own pace, and the same
// controller drives the player's car in the screenshot scenes, so the staged frames
// show a real race, not a posed one. A driver looks ahead down the track, steers
// toward a point on the line, lifts for tight corners, and — when the racing line is
// flooded — still goes through it, because that is where the time is.
import { CAR } from './config.js';
import { arcAt, nearestSample, pointAhead, SAMPLE_COUNT, TRACK_LENGTH } from './track.js';

/** How far ahead, in px, a driver aims: further when fast, so the line stays smooth. */
function lookAhead(speed) {
  return 90 + Math.abs(speed) * 0.42;
}

/**
 * The control for a car: { throttle, steer, handbrake }. `offset` is the car's lateral
 * place on the track (its own lane), `eagerness` how hard it chases its target speed.
 */
export function driveCar(car, offset, eagerness, dt) {
  const near = nearestSample(car.x, car.y);
  const target = pointAhead(near.index, lookAhead(car.speed));
  // Aim at the racing line with this car's lateral offset, not at the centre.
  const tx = target.x + -Math.sin(target.heading) * offset;
  const ty = target.y + Math.cos(target.heading) * offset;
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Lift for the corner ahead: the tighter the turn coming up, the earlier the lift.
  const ahead = pointAhead(near.index, lookAhead(car.speed) + 130);
  let turn = ahead.heading - target.heading;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  const cornerSharpness = Math.abs(turn);
  let targetSpeed = CAR.maxSpeed * car.pace * eagerness;
  if (cornerSharpness > 0.35) targetSpeed = Math.min(targetSpeed, 235);
  else if (cornerSharpness > 0.18) targetSpeed = Math.min(targetSpeed, 320);

  let throttle = 0;
  if (car.speed < targetSpeed) throttle = 1;
  else if (car.speed > targetSpeed + 40) throttle = -0.6;

  // Stuck against a wall or spun around: reverse out, then carry on.
  if (Math.abs(car.speed) < 25 && car.stall > 1.2) {
    throttle = -1;
    car.stall = 0;
  }
  return { throttle, steer, handbrake: false };
}

/** Each rival's lane across the asphalt, so the field does not drive in single file. */
export function laneOffset(slot) {
  return [-24, 24, -10, 12][slot % 4];
}

/** Total race progress of a car, in px: laps completed plus arc along the current lap.
 *  Sorting by it gives the running order at any moment. */
export function raceProgress(car) {
  return (car.lap - 1) * TRACK_LENGTH + arcAt(car.sample);
}

/** Arc distance from a car to the car ahead of it, for rubber-banding and gaps. */
export function gapToLeader(car, leaderProgress) {
  return leaderProgress - raceProgress(car);
}

export { SAMPLE_COUNT };
