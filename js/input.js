'use strict';
// Tastatur: "down" = Taste wird gehalten, "pressed" = Taste wurde gerade gedrückt.
const Input = (() => {
  const down = {};
  let pressed = [];
  const BLOCK = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'];

  function init() {
    window.addEventListener('keydown', e => {
      if (BLOCK.includes(e.code)) e.preventDefault();
      if (!e.repeat) pressed.push(e.code);
      down[e.code] = true;
      Sound.init();
    });
    window.addEventListener('keyup', e => { down[e.code] = false; });
    window.addEventListener('blur', () => { for (const k in down) down[k] = false; });
  }

  return {
    init,
    isDown: code => !!down[code],
    shift: () => !!(down.ShiftLeft || down.ShiftRight),
    consume() { const p = pressed; pressed = []; return p; },
  };
})();
