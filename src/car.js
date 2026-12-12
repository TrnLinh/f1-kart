import * as THREE from "three";

// Stylized modern F1 car built from primitives. The group's +z is forward.
// Contract used by game.js and carViewer.js: { group, wheels, frontPivots },
// front axle z=1.45, rear axle z=-1.75, wheel center y=0.46.
export function createCarMesh({ body = 0xe5322e, accent = 0xf7f4ec, number = 1 } = {}) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: body });
  const accentMat = new THREE.MeshLambertMaterial({ color: accent });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1b1d22 });
  const carbonMat = new THREE.MeshLambertMaterial({ color: 0x2a2d34 });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x141619 });
  const rimMat = new THREE.MeshLambertMaterial({ color: 0x3a3e46 });
  const ringMat = new THREE.MeshLambertMaterial({ color: 0xd8352a });

  const add = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };
  const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);

  // Floor plank + kicked-up diffuser
  add(box(1.7, 0.1, 4.7, carbonMat), 0, 0.3, -0.15);
  const diffuser = add(box(1.5, 0.28, 0.7, carbonMat), 0, 0.44, -2.4);
  diffuser.rotation.x = 0.35;

  // Monocoque: wide low rear half, narrow spine toward the cockpit
  add(box(1.05, 0.42, 2.4, bodyMat), 0, 0.56, -0.55);
  add(box(0.66, 0.34, 1.6, bodyMat), 0, 0.62, 1.0);

  // Raked nose: squashed cone drooping toward the front wing
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.28, 2.1, 10), bodyMat);
  nose.scale.set(1.3, 1, 0.75); // elliptical cross-section: wide, flat
  nose.rotation.x = Math.PI / 2 + 0.06;
  add(nose, 0, 0.52, 1.95);

  // Front wing: three swept elements + endplates
  for (let e = 0; e < 3; e++) {
    const el = box(2.0 - e * 0.12, 0.045, 0.5 - e * 0.1, e === 0 ? accentMat : carbonMat);
    el.rotation.x = -0.18 - e * 0.12;
    add(el, 0, 0.2 + e * 0.09, 2.72 - e * 0.1);
  }
  for (const side of [-1, 1]) add(box(0.05, 0.3, 0.62, accentMat), side * 1.0, 0.34, 2.62);

  // Suspension wishbones: two thin arms per wheel
  for (const [sx, z] of [[-1, 1.45], [1, 1.45], [-1, -1.75], [1, -1.75]]) {
    for (const arm of [{ y: 0.36, dz: 0.1 }, { y: 0.58, dz: -0.06 }]) {
      const a = box(0.75, 0.035, 0.14, carbonMat);
      a.rotation.y = sx * (z > 0 ? 0.18 : -0.18);
      add(a, sx * 0.55, arm.y, z + arm.dz);
    }
  }

  // Sidepods with undercut shadow line + dark inlets
  for (const side of [-1, 1]) {
    add(box(0.55, 0.4, 1.8, bodyMat), side * 0.78, 0.66, -0.45);
    add(box(0.56, 0.26, 0.18, darkMat), side * 0.78, 0.72, 0.48);
    add(box(0.4, 0.16, 1.2, carbonMat), side * 0.72, 0.4, -0.5);
  }

  // Cockpit, headrest, helmet + visor, halo with center pylon
  add(box(0.62, 0.3, 1.0, darkMat), 0, 0.86, 0.35);
  add(box(0.5, 0.16, 0.32, accentMat), 0, 0.9, -0.18);
  add(new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), accentMat), 0, 1.06, 0.28);
  add(box(0.26, 0.09, 0.05, darkMat), 0, 1.08, 0.5);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.045, 8, 18, Math.PI), carbonMat);
  halo.rotation.z = Math.PI;
  halo.rotation.y = Math.PI / 2;
  add(halo, 0, 1.16, 0.35);
  const haloPost = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.34, 6), carbonMat);
  haloPost.rotation.x = 0.25;
  add(haloPost, 0, 1.0, 0.72);

  // Airbox, engine cover, shark fin, mirrors
  add(box(0.42, 0.4, 0.8, bodyMat), 0, 1.02, -0.55);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.36, 1.7, 10), bodyMat);
  cover.scale.set(1.15, 1, 0.85);
  cover.rotation.x = -Math.PI / 2;
  add(cover, 0, 0.78, -1.55);
  add(box(0.045, 0.34, 1.1, accentMat), 0, 1.08, -1.7);
  for (const side of [-1, 1]) add(box(0.16, 0.09, 0.05, accentMat), side * 0.52, 0.95, 0.82);

  // Rear wing: main plane, steep flap, beam wing, endplates, pylon
  const wingMain = box(1.6, 0.05, 0.42, accentMat);
  wingMain.rotation.x = -0.12;
  add(wingMain, 0, 1.08, -2.3);
  const flap = box(1.6, 0.04, 0.3, carbonMat);
  flap.rotation.x = -0.45;
  add(flap, 0, 1.2, -2.42);
  add(box(1.4, 0.05, 0.3, carbonMat), 0, 0.72, -2.42);
  for (const side of [-1, 1]) add(box(0.05, 0.56, 0.66, bodyMat), side * 0.8, 1.0, -2.35);
  add(box(0.09, 0.4, 0.35, carbonMat), 0, 0.82, -2.15);

  // Race number decal on the nose (canvas — guarded so node tests pass)
  if (typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 64;
    const g = canvas.getContext("2d");
    g.fillStyle = "#ffffff";
    g.font = "900 52px 'Titillium Web', system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(String(number), 32, 36);
    const tex = new THREE.CanvasTexture(canvas);
    const decal = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.34),
      new THREE.MeshLambertMaterial({ map: tex, transparent: true })
    );
    decal.rotation.x = -Math.PI / 2 + 0.06;
    decal.position.set(0, 0.68, 1.55);
    group.add(decal);
  }

  // Wheels: tire + rim + soft-compound sidewall rings + hex nut.
  // Front pair on steering pivot groups, same transforms as before.
  const wheels = [];
  const frontPivots = [];
  const tireGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.4, 18);
  const rimGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.41, 12);
  const ringGeo = new THREE.TorusGeometry(0.38, 0.035, 6, 24);
  const makeWheel = () => {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.z = Math.PI / 2;
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.45, 6), accentMat);
    nut.rotation.z = Math.PI / 2;
    w.add(tire, rim, nut);
    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.x = side * 0.2;
      w.add(ring);
    }
    wheels.push(w);
    return w;
  };
  for (const [x, z, front] of [
    [-0.95, 1.45, true],
    [0.95, 1.45, true],
    [-0.95, -1.75, false],
    [0.95, -1.75, false],
  ]) {
    const wheel = makeWheel();
    if (front) {
      const pivot = new THREE.Group();
      pivot.position.set(x, 0.46, z);
      pivot.add(wheel);
      frontPivots.push(pivot);
      group.add(pivot);
    } else {
      wheel.position.set(x, 0.46, z);
      group.add(wheel);
    }
  }

  // One unit is one metre. Normalize the original stylized car's transverse
  // envelope to the 2026 1.9m width; retain wheelbase, height and dynamics.
  group.updateMatrixWorld(true);
  const width = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3()).x;
  group.scale.x=1.9/width;
  return { group, wheels, frontPivots };
}

const TOP_SPEED = 78; // m/s ≈ 280 km/h
const ACCEL = 24;
const BRAKE = 46;
const REVERSE_TOP = 9;

const SURFACES = {
  road: { grip: 1.0, accel: 1.0, top: 1.0, drag: 0 },
  kerb: { grip: 0.92, accel: 0.95, top: 1.0, drag: 0 },
  paved: { grip: 0.88, accel: 0.75, top: 0.83, drag: 0.06 },
  gravel: { grip: 0.54, accel: 0.24, top: 0.28, drag: 0.58 },
  grass: { grip: 0.7, accel: 0.35, top: 0.42, drag: 0.18 },
};

// Arcade kinematic model: heading turns with speed-scaled steering, and the
// velocity direction eases toward the heading for a light drift feel.
export class CarPhysics {
  constructor() {
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.heading = 0;
    this.steerSmooth = 0;
    this.fwd = 0; // longitudinal speed scalar — the source of truth
  }

  get speed() {
    return Math.abs(this.fwd);
  }

  get forwardSpeed() {
    return this.fwd;
  }

  place(position, heading) {
    this.position.copy(position);
    this.heading = heading;
    this.velocity.set(0, 0, 0);
    this.steerSmooth = 0;
    this.fwd = 0;
  }

  update(input, dt, surface = "road") {
    const surf = SURFACES[surface] ?? SURFACES.road;

    // Longitudinal: integrate the scalar, so acceleration is never diluted
    // by the lateral drift blend below.
    let a = 0;
    const cap = TOP_SPEED * surf.top;
    if (input.throttle > 0 && this.fwd < cap)
      a += input.throttle * ACCEL * surf.accel;
    if (input.brake > 0) {
      if (this.fwd > 0.5) a -= input.brake * BRAKE;
      else a -= input.brake * ACCEL * 0.6; // reverse
    }
    a -= (ACCEL / (TOP_SPEED * TOP_SPEED)) * this.fwd * Math.abs(this.fwd) + surf.drag * this.fwd;
    this.fwd += a * dt;
    // over the surface cap (e.g. just drove onto grass): bleed speed fast
    if (this.fwd > cap) this.fwd += (cap - this.fwd) * Math.min(1, dt * 2.5);
    this.fwd = THREE.MathUtils.clamp(this.fwd, -REVERSE_TOP, TOP_SPEED);
    if (input.throttle === 0 && input.brake === 0 && Math.abs(this.fwd) < 0.4)
      this.fwd = 0;

    // Steering: strong at low speed, tightens as speed rises
    this.steerSmooth += (input.steer - this.steerSmooth) * Math.min(1, dt * 10);
    const speedFactor = 1 / (1 + (Math.abs(this.fwd) / 26) ** 1.4);
    const yawRate = 2.6 * speedFactor * surf.grip;
    if (Math.abs(this.fwd) > 0.3)
      this.heading += this.steerSmooth * yawRate * dt * Math.sign(this.fwd);

    // Drift: ease the velocity DIRECTION toward the heading, keep magnitude
    const dir = new THREE.Vector3(Math.sin(this.heading), 0, Math.cos(this.heading));
    const target = dir.multiplyScalar(this.fwd);
    if (this.velocity.lengthSq() < 0.01 || Math.abs(this.fwd) < 0.01) {
      this.velocity.copy(target);
    } else {
      const k = 1 - Math.exp(-dt * 7 * surf.grip);
      this.velocity.lerp(target, k);
      this.velocity.setLength(Math.abs(this.fwd));
    }

    this.position.addScaledVector(this.velocity, dt);
  }
}
