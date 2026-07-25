// Keyboard state: WASD + arrows, R to reset, Escape via callback.
export function createInput() {
  const down = new Set();
  let pauseCb = null;

  const onKeyDown = (e) => {
    if (e.repeat) return;
    if (e.key === "Escape" && pauseCb) pauseCb();
    down.add(e.key.toLowerCase());
  };
  const onKeyUp = (e) => down.delete(e.key.toLowerCase());
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);

  const has = (...keys) => keys.some((k) => down.has(k));

  return {
    get() {
      return {
        throttle: has("arrowup", "w") ? 1 : 0,
        brake: has("arrowdown", "s") ? 1 : 0,
        steer: (has("arrowleft", "a") ? 1 : 0) - (has("arrowright", "d") ? 1 : 0),
        reset: has("r"),
      };
    },
    onPause(cb) {
      pauseCb = cb;
    },
    dispose() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    },
  };
}
