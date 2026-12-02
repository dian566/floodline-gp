// The screenshot scenes behind ?shot=start|play|flood|end. Each one plays the real
// rules forward from a fresh race for a fixed number of seconds, the player's car
// driven by the same autopilot as the rivals, so the frame is what a real race looks
// like and the same seed always gives the same frame. No scene is posed: the flood,
// the spray, the lap counter and the speed readout are all the game running.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 2;
const PLAY_SECONDS = 16;
const FLOOD_SECONDS = 22;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/**
 * Set `world` to the named scene and return the screen to draw over it and the best
 * race time to show. Any name that is not play, flood or end is the title scene.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'flood' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) world.step(SAMPLE, null, true);
    return { screen: SCREEN_TITLE, best: null };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : (name === 'flood' ? FLOOD_SECONDS : PLAY_SECONDS);
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    world.step(SAMPLE, null, true);
    if (world.state.finished) break;
  }
  const over = world.state.finished;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: null };
}
