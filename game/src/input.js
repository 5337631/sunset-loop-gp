// Keyboard and mouse: arrows/WASD to drive, Space for nitro (and to
// start), P/Esc to pause, R to restart, M to mute. On-screen pedals let a
// mouse drive too; clicks on them are read from the canvas each frame.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;
export const ACTION_MUTE = 8;

const KEYMAP = {
  ArrowUp: 'throttle', KeyW: 'throttle',
  ArrowDown: 'brake', KeyS: 'brake',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'nitro',
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  const pedals = { throttle: false, brake: false, left: false, right: false, nitro: false };
  let pointer = { x: -1, y: -1, down: false };

  function onKeyDown(event) {
    if (KEYMAP[event.code]) {
      keys.add(KEYMAP[event.code]);
      event.preventDefault();
    }
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
  }
  function onKeyUp(event) {
    keys.delete(KEYMAP[event.code]);
  }
  function onPointer(event, down) {
    const rect = canvas.getBoundingClientRect();
    pointer = {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
      down,
    };
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', (event) => onPointer(event, true));
  window.addEventListener('pointerup', (event) => onPointer(event, false));
  window.addEventListener('pointermove', (event) => {
    if (pointer.down) onPointer(event, true);
  });

  return {
    /** The drive input for this frame: steer -1..1 plus three pedals. */
    drive(pedalRects) {
      pedals.throttle = false;
      pedals.brake = false;
      pedals.left = false;
      pedals.right = false;
      pedals.nitro = false;
      if (pointer.down && pedalRects) {
        for (const [name, rect] of Object.entries(pedalRects)) {
          if (pointer.x >= rect.x && pointer.x <= rect.x + rect.w && pointer.y >= rect.y && pointer.y <= rect.y + rect.h) {
            pedals[name] = true;
          }
        }
      }
      const left = keys.has('left') || pedals.left;
      const right = keys.has('right') || pedals.right;
      return {
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        throttle: keys.has('throttle') || pedals.throttle,
        brake: keys.has('brake') || pedals.brake,
        nitro: keys.has('nitro') || pedals.nitro,
      };
    },
    /** One-shot actions since the last call (start, pause, restart, mute). */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A click anywhere (mouse start on the title screen). */
    clicked() {
      if (!pointer.down) return false;
      pointer.down = false;
      return true;
    },
    pointer() {
      return pointer;
    },
  };
}
