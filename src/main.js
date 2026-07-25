import * as THREE from "three";
import { TRACKS, trackById } from "./track/layouts.js";
import { buildTrack } from "./track/builder.js";
import { createCarMesh, CarPhysics } from "./car.js";
import { createInput } from "./input.js";
import { ChaseCamera } from "./chaseCamera.js";
import { TrackLocator } from "./progress.js";

// Temporary drivable harness for Task 6; the menu/game flow replaces this.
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
scene.fog = new THREE.Fog(layout.theme.fog, 250, 900);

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
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -90;
sun.shadow.camera.right = 90;
sun.shadow.camera.top = 90;
sun.shadow.camera.bottom = -90;
sun.shadow.camera.far = 500;
scene.add(sun, sun.target);

const car = createCarMesh();
scene.add(car.group);

const physics = new CarPhysics();
physics.place(track.spawn.position, track.spawn.heading);

const locator = new TrackLocator(track.samples, track.length);
locator.reset(track.spawn.index);

const input = createInput();

const camera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.3,
  3000
);
const chase = new ChaseCamera(camera);
chase.snapTo(physics.position, physics.heading);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const KERB_REACH = 1.4;
const clock = new THREE.Clock();

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05);
  const state = input.get();

  let at = locator.update(physics.position);

  if (state.reset) {
    physics.place(
      new THREE.Vector3(at.center.x, at.height, at.center.z),
      Math.atan2(at.tangent.x, at.tangent.z)
    );
    chase.snapTo(physics.position, physics.heading);
  }

  const absLat = Math.abs(at.lateral);
  const surface =
    absLat <= track.halfWidth
      ? "road"
      : absLat <= track.halfWidth + KERB_REACH
        ? "kerb"
        : "grass";

  physics.update(state, dt, surface);
  at = locator.update(physics.position);

  // Soft wall at the per-sample boundary: clamp position, kill outward velocity
  const bound = track.samples[at.index].bound - 0.9; // keep car body off the wall
  if (Math.abs(at.lateral) > bound) {
    const side = Math.sign(at.lateral);
    physics.position.set(
      at.center.x + at.normal.x * bound * side,
      physics.position.y,
      at.center.z + at.normal.z * bound * side
    );
    const outward = physics.velocity.dot(
      new THREE.Vector3(at.normal.x, 0, at.normal.z).multiplyScalar(side)
    );
    if (outward > 0) {
      physics.velocity.addScaledVector(
        new THREE.Vector3(at.normal.x, 0, at.normal.z),
        -outward * side
      );
      physics.velocity.multiplyScalar(0.96); // scrub a little speed on contact
    }
  }

  // Follow track elevation (Suzuka bridge)
  physics.position.y +=
    (at.height - physics.position.y) * Math.min(1, dt * 12);

  car.group.position.copy(physics.position);
  car.group.rotation.set(0, physics.heading, 0);
  car.group.rotation.z = physics.steerSmooth * Math.min(1, physics.speed / 40) * 0.07;

  const roll = (physics.forwardSpeed / 0.46) * dt;
  for (const w of car.wheels) w.rotation.x += roll;
  for (const p of car.frontPivots) p.rotation.y = physics.steerSmooth * 0.35;

  // Shadow camera follows the car
  sun.position.set(physics.position.x + 120, 200, physics.position.z + 60);
  sun.target.position.copy(physics.position);

  chase.update(physics.position, physics.heading, physics.speed, dt);
  renderer.render(scene, camera);
});
