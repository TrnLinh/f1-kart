import * as THREE from "three";
import { TRACKS, trackById } from "./track/layouts.js";
import { buildTrack } from "./track/builder.js";

// Temporary track-viewer harness for Task 5 verification; replaced by the
// menu/game flow in later tasks. Pick a track with ?track=<id>.
const app = document.getElementById("app");

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
app.appendChild(renderer.domElement);

const params = new URLSearchParams(location.search);
const layout = trackById(params.get("track")) ?? TRACKS[0];

const scene = new THREE.Scene();
scene.background = new THREE.Color(layout.theme.sky);

const track = buildTrack(layout);
scene.add(track.group);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(2600, 48),
  new THREE.MeshLambertMaterial({ color: layout.theme.grass })
);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.08;
ground.receiveShadow = true;
scene.add(ground);

scene.add(new THREE.HemisphereLight(0xffffff, 0x667755, 0.9));
const sun = new THREE.DirectionalLight(0xfff4e0, 1.6);
sun.position.set(200, 300, 100);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(
  55,
  window.innerWidth / window.innerHeight,
  0.5,
  6000
);

// Fit the whole track in view, slowly orbiting; ?low=1 for a close-up
const box = new THREE.Box3().setFromObject(track.group);
const center = box.getCenter(new THREE.Vector3());
const size = box.getSize(new THREE.Vector3());
const radius = Math.max(size.x, size.z) * 0.72;
const low = params.get("low") === "1";

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

let angle = Math.PI / 4;
renderer.setAnimationLoop(() => {
  angle += 0.0012;
  if (low) {
    const frac = Number(params.get("at") ?? "0");
    const p = frac
      ? track.samples[Math.floor(frac * track.samples.length)].pos
      : track.spawn.position;
    camera.position.set(p.x + 40 * Math.cos(angle), p.y + 1.5, p.z + 40 * Math.sin(angle));
    camera.lookAt(p.x, p.y, p.z);
  } else {
    camera.position.set(
      center.x + radius * Math.cos(angle),
      radius * 0.85,
      center.z + radius * Math.sin(angle)
    );
    camera.lookAt(center.x, 0, center.z);
  }
  renderer.render(scene, camera);
});
