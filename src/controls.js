// Keyboard, touch and gamepad input, gathered into one set of pedals and a steering value.
// While a menu is open (actions.menu() is true) keys and buttons go to the menu instead of the car.
export function controls(actions) {
  const keys = {}, touch = { left: 0, right: 0, gas: 0, brake: 0 }; let held = [], fresh = [], stickHeld = '';
  const drive = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space']);
  addEventListener('keydown', (e) => { if (actions.menu() || e.ctrlKey || e.metaKey || e.altKey) return; if (drive.has(e.code)) e.preventDefault(); if (e.repeat) return; keys[e.code] = 1; if (e.code === 'Escape' || e.code === 'KeyP') e.stopImmediatePropagation(); /* or the menu would close again on the same key */ const n = /^(?:Digit|Numpad)([1-8])$/.exec(e.code); if (n) return actions.view(n[1] - 1); ({ KeyC: () => actions.view(), KeyR: actions.reset, KeyM: actions.sound, Escape: actions.pause, KeyP: actions.pause, KeyH: () => actions.horn(true) })[e.code]?.(); });
  addEventListener('keyup', (e) => { keys[e.code] = 0; if (e.code === 'KeyH') actions.horn(false); });
  const release = () => { for (const k in keys) keys[k] = 0; for (const k in touch) touch[k] = 0; actions.horn(false); };
  addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  document.querySelectorAll('[data-pad]').forEach((b) => {
    const k = b.dataset.pad, set = (v) => (e) => { e.preventDefault(); touch[k] = v; if (v) b.setPointerCapture(e.pointerId); };
    b.addEventListener('pointerdown', set(1)); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, set(0)); b.addEventListener('contextmenu', (e) => e.preventDefault());
  });
  const pad = () => [...(navigator.getGamepads?.() || [])].find((g) => g?.connected && g.mapping === 'standard');
  return {
    release,
    // Once a frame: acts on gamepad buttons that have just been pressed.
    poll() {
      const p = pad(); if (!p) { held = []; return; } const now = p.buttons.map((b) => b.pressed), horn = held[1]; fresh = now.map((v, i) => v && !held[i]); held = now;
      if (actions.menu()) {
        const [x, y] = p.axes, dir = Math.abs(y) > .6 ? (y < 0 ? 'up' : 'down') : Math.abs(x) > .6 ? (x < 0 ? 'left' : 'right') : '', stick = dir !== stickHeld && dir; stickHeld = dir;
        const m = { 12: 'up', 13: 'down', 14: 'left', 15: 'right', 0: 'ok', 1: 'back', 9: 'back' }, i = Object.keys(m).find((i) => fresh[i]); if (i || stick) actions.nav(i ? m[i] : stick);
      } else { stickHeld = ''; if (fresh[3]) actions.view(); if (fresh[8]) actions.reset(); if (now[1] !== !!horn) actions.horn(now[1]); if (fresh[9]) actions.pause(); }
    },
    read() {
      const on = (...c) => c.some((k) => keys[k]) ? 1 : 0;
      const o = { throttle: Math.max(on('KeyW', 'ArrowUp'), touch.gas), brake: Math.max(on('KeyS', 'ArrowDown'), touch.brake), steer: Math.max(on('KeyD', 'ArrowRight'), touch.right) - Math.max(on('KeyA', 'ArrowLeft'), touch.left), hand: !!on('Space'), analog: false };
      const p = pad();
      if (p) {
        const x = p.axes[0], b = p.buttons; if (Math.abs(x) > .1) { o.steer = Math.sign(x) * ((Math.abs(x) - .1) / .9) ** 1.5; o.analog = true; }
        o.throttle = Math.max(o.throttle, b[7].value); o.brake = Math.max(o.brake, b[6].value); o.hand ||= b[0].pressed;

      }
      return o;
    },
  };
}
