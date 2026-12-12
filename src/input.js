// Keyboard state: WASD + arrows, R to reset, C for camera, Escape to pause.
export function createInput(controls) {
  const down = new Set();
  const pointers = new Map();
  let pauseCb, cameraCb;

  const onKeyDown = (e) => {
    if (e.repeat) return;
    if (e.key === "Escape" && pauseCb) pauseCb();
    if (e.key.toLowerCase() === "c" && !e.ctrlKey && !e.metaKey) cameraCb?.();
    down.add(e.key.toLowerCase());
  };
  const onKeyUp = (e) => down.delete(e.key.toLowerCase());
  const clear = () => {
    down.clear();
    pointers.clear();
  };
  const press = e => {
    const button = e.target.closest("[data-control]");
    if (!button) return;
    const key = button.dataset.control;
    if (key === "camera") return cameraCb?.();
    if (key === "pause") return pauseCb?.();
    button.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, key);
  };
  const release = e => pointers.delete(e.pointerId);
  controls?.addEventListener("pointerdown", press);
  controls?.addEventListener("lostpointercapture", release);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  window.addEventListener("blur", clear);

  const has = (...keys) => {
    if (keys.some(k => down.has(k))) return true;
    for (const key of pointers.values()) if (keys.includes(key)) return true;
    return false;
  };

  return {
    clear,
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
    onCamera(cb) {
      cameraCb = cb;
    },
    dispose() {
      controls?.removeEventListener("pointerdown", press);
      controls?.removeEventListener("lostpointercapture", release);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clear);
    },
  };
}
