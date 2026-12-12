import * as THREE from "three";
import { TRACKS, trackById } from "./track/layouts.js";
import { loadCrossSections } from "./track/sections.js";
import { Game } from "./game.js";
import { createMenu } from "./menu.js";
import { createPipeline } from "./render/pipeline.js";
import { loadQuality, saveQuality } from "./settings.js";

const app = document.getElementById("app");
const ui = document.getElementById("ui");

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const params = new URLSearchParams(location.search);
// ?gfx= is a non-persisted override for scripted screenshots
const gfxParam = params.get("gfx");
const pipeline = createPipeline(renderer, {
  quality: gfxParam === "high" || gfxParam === "low" ? gfxParam : loadQuality(),
});

let game = null;
let menu = null;

function setQuality(q) {
  saveQuality(q);
  pipeline.setQuality(q);
  game?.setShadowQuality(pipeline.quality);
}

function showMenu() {
  game?.dispose();
  game = null;
  renderer.clear();
  renderer.domElement.style.display = "none";
  menu = createMenu(ui, startGame, {
    quality: pipeline.quality,
    onQualityChange: setQuality,
  });
}

function startGame(layout, paint) {
  menu?.dispose();
  menu = null;
  renderer.domElement.style.display = "";
  game = new Game(ui, renderer, layout, {
    onExit: showMenu,
    paint,
    pipeline,
    quality: pipeline.quality,
    onQualityChange: setQuality,
  });
  if (params.get("auto") === "1") attachAutopilot(game);
}

// Dev autopilot (?track=<id>&auto=1 boots straight into a session): follows
// the centerline, brakes for corners, recovers off walls. Used by
// scripts/lap.mjs to verify full laps; not part of the shipped game UI.
function attachAutopilot(g) {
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

    const advanced =
      (((at.dist - lastDist) % g.track.length) + g.track.length) %
      g.track.length;
    if (advanced > 3) {
      lastDist = at.dist;
      lastMove = now;
    }
    if (now < recoverUntil)
      return { throttle: 0, brake: 1, steer: recoverSide, reset: false };
    if (now - lastMove > 2500) {
      recoverUntil = now + 1100;
      recoverSide = Math.sign(at.lateral);
      lastMove = now;
    }

    const lookM = Math.min(36, Math.max(9, 6 + g.physics.fwd * 0.35));
    const look = samples[(i + Math.round(lookM / 3)) % n];
    const dx = look.pos.x - g.physics.position.x;
    const dz = look.pos.z - g.physics.position.z;
    let dh = Math.atan2(dx, dz) - g.physics.heading;
    while (dh > Math.PI) dh -= 2 * Math.PI;
    while (dh < -Math.PI) dh += 2 * Math.PI;
    const steer = Math.max(-1, Math.min(1, dh * 2.5));
    let cMax = 0;
    // Keep the apex speed until the rear has cleared the corner. Previously
    // the test driver accelerated 15m before the apex and rode the outer wall.
    for (let k = -5; k < 65; k++)
      cMax = Math.max(cMax, samples[(i + k + n) % n].curvature * (1 - Math.max(0, k) / 125));
    let vTarget = 6;
    for (let v = 78; v > 6; v -= 2) {
      const yaw = 2.6 / (1 + (v / 26) ** 1.4);
      if (yaw / v >= cMax * 1.55) {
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
}

window.addEventListener("resize", () => {
  pipeline.setSize(window.innerWidth, window.innerHeight);
  game?.resize();
});

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  game?.update(dt);
});

window.__game = () => game;

loadCrossSections(TRACKS).then(() => {
  const bootTrack = trackById(params.get("track"));
  if (bootTrack) startGame(bootTrack);
  else showMenu();
});
