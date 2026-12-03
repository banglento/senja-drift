// Input: keyboard untuk mengemudi, mouse untuk tombol menu.
// Satu tempat membaca semua tombol, supaya main.js tidak menebak-nebak.
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  Space: 'drift',
  Enter: ACTION_CONFIRM, NumpadEnter: ACTION_CONFIRM,
  KeyP: ACTION_PAUSE, Escape: ACTION_PAUSE,
  KeyR: ACTION_RESTART,
  KeyM: ACTION_MUTE,
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // sekali tekan (menu), dibersihkan tiap frame
  let mouse = { x: 0, y: 0, clicked: false };

  function onKeyDown(event) {
    const action = KEYMAP[event.code];
    if (!action) return;
    event.preventDefault();
    if (!event.repeat) pressed.add(action);
    keys.add(action);
  }
  function onKeyUp(event) {
    const action = KEYMAP[event.code];
    if (action) keys.delete(action);
  }
  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  }
  function onMouseDown(event) {
    onMouseMove(event);
    mouse.clicked = true;
  }
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);

  return {
    /** Gas/rem/belok/drift untuk langkah fisika berikutnya. */
    drive() {
      return {
        throttle: keys.has('up'),
        brake: keys.has('down'),
        steer: (keys.has('left') ? -1 : 0) + (keys.has('right') ? 1 : 0),
        drift: keys.has('drift'),
      };
    },
    /** Apakah tombol sekali-tekan ini ditekan sejak frame lalu? */
    wasPressed(action) {
      return pressed.has(action);
    },
    mouse() {
      return mouse;
    },
    /** Dipanggil akhir tiap frame: tombol sekali-tekan hangus. */
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
    },
  };
}
