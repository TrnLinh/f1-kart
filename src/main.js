import * as THREE from "three";
import { TRACKS, trackById } from "./track/layouts.js";
import { Game } from "./game.js";

const app = document.getElementById("app");
const ui = document.getElementById("ui");

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

// Menu arrives in Task 8; for now boot straight into a session.
const params = new URLSearchParams(location.search);
const layout = trackById(params.get("track")) ?? TRACKS[0];

let game = new Game(ui, renderer, layout, {
  onExit: () => {
    game.dispose();
    game = new Game(ui, renderer, layout, { onExit: () => {} });
  },
});

// Dev autopilot (?auto=1): follows the centerline, brakes for corners.
// Used by scripts to verify full laps; not part of the shipped game UI.
if (params.get("auto") === "1") {
  const attach = (g) => {
    const { samples } = g.track;
    const n = samples.length;
    let lastDist = 0;
    let lastMove = performance.now();
    let recoverUntil = 0;
    let recoverSide = 0;
    g.input.get = () => {
      if (g.state !== "running")
        return { throttle: 0, brake: 0, steer: 0, reset: false };
      const i = g.locator.prev;
      const at = g.locator.update(g.physics.position);
      const now = performance.now();

      // Wall-stuck recovery: no progress for a while -> back off toward center
      const advanced =
        ((at.dist - lastDist) % g.track.length + g.track.length) % g.track.length;
      if (advanced > 3) {
        lastDist = at.dist;
        lastMove = now;
      }
      if (now < recoverUntil) {
        return {
          throttle: 0,
          brake: 1,
          steer: recoverSide,
          reset: false,
        };
      }
      if (now - lastMove > 2500) {
        recoverUntil = now + 1100;
        recoverSide = Math.sign(at.lateral); // reverse steering away from wall
        lastMove = now;
      }

      // Speed-scaled pure pursuit
      const lookM = Math.min(36, Math.max(9, 6 + g.physics.fwd * 0.35));
      const look = samples[(i + Math.round(lookM / 3)) % n];
      const dx = look.pos.x - g.physics.position.x;
      const dz = look.pos.z - g.physics.position.z;
      let dh = Math.atan2(dx, dz) - g.physics.heading;
      while (dh > Math.PI) dh -= 2 * Math.PI;
      while (dh < -Math.PI) dh += 2 * Math.PI;
      const steer = Math.max(-1, Math.min(1, dh * 2.5));
      let cMax = 0;
      for (let k = 5; k < 80; k++)
        cMax = Math.max(cMax, samples[(i + k) % n].curvature * (1 - k / 170));
      let vTarget = 78;
      for (let v = 78; v > 6; v -= 2) {
        const yaw = 2.6 / (1 + (v / 26) ** 1.4);
        if (yaw / v >= cMax * 1.15) {
          vTarget = v;
          break;
        }
      }
      return {
        throttle: g.physics.fwd < vTarget ? 1 : 0,
        brake: g.physics.fwd > vTarget + 2 ? 1 : 0,
        steer,
        reset: false,
      };
    };
  };
  attach(game);
  window.__game = () => game;
}

window.addEventListener("resize", () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  game?.resize();
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  game.update(dt);
});
