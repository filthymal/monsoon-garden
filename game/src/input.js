// MONSOON GARDEN — input: pointer clicks (canvas coordinates) and keys.
// Clicking is the game's verb: click a bed to work it, a snail to flick
// it, the stall to sell, the barrel to refill. Keys 1-4 pick a seed,
// F picks the compost, M mutes.
'use strict';

const Input = (() => {
  const keys = new Set();
  let clicks = [];       // queued {x, y} in canvas coordinates
  let pressed = false;   // any-confirm flag for menus

  function attach(canvas) {
    const toCanvas = (clientX, clientY) => {
      const r = canvas.getBoundingClientRect();
      return { x: ((clientX - r.left) / r.width) * canvas.width, y: ((clientY - r.top) / r.height) * canvas.height };
    };
    canvas.addEventListener('mousedown', (e) => {
      clicks.push(toCanvas(e.clientX, e.clientY));
      pressed = true;
      AudioSys.unlock();
    });
    canvas.addEventListener('touchstart', (e) => {
      clicks.push(toCanvas(e.touches[0].clientX, e.touches[0].clientY));
      pressed = true;
      AudioSys.unlock();
      e.preventDefault();
    }, { passive: false });
    window.addEventListener('keydown', (e) => {
      if (!e.repeat) pressed = true;
      keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      AudioSys.unlock();
    });
    window.addEventListener('keyup', (e) => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  }

  return {
    attach,
    takeClicks() { const c = clicks; clicks = []; return c; },
    consumePress() { const p = pressed; pressed = false; return p; },
    keyHit(k) { const hit = keys.has(k); if (hit) keys.delete(k); return hit; },
    down(k) { return keys.has(k); },
  };
})();
