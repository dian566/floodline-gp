// Keyboard and mouse, read every frame: arrows/WASD drive, Space is the handbrake
// and also confirms, P pauses, R restarts after a race, and a click on the start
// button starts the race. The game never needs more than this.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'brake',
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let clicked = false;

  function onKeyDown(event) {
    if (KEYMAP[event.code]) {
      keys.add(KEYMAP[event.code]);
      event.preventDefault();
    }
    if (event.code === 'Space') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
  }
  function onKeyUp(event) {
    if (KEYMAP[event.code]) keys.delete(KEYMAP[event.code]);
  }
  function onPointerDown(event) {
    clicked = true;
    // A click anywhere on the title screen counts as "start", like Space does.
    actions |= ACTION_CONFIRM;
    event.preventDefault();
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);

  /** The driving control for this frame: throttle -1..1, steer -1..1, handbrake. */
  function control() {
    const throttle = (keys.has('up') ? 1 : 0) + (keys.has('down') ? -1 : 0);
    const steer = (keys.has('right') ? 1 : 0) + (keys.has('left') ? -1 : 0);
    return { throttle, steer, handbrake: keys.has('brake') && keys.has('down') };
  }

  /** Actions pressed since the last read, then cleared. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { control, takeActions };
}
