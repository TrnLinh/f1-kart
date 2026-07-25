import * as THREE from "three";

// Low-poly F1 car built from primitives. The group's +z is the car's forward.
export function createCarMesh({ body = 0xe5322e, accent = 0xf7f4ec } = {}) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshLambertMaterial({ color: body });
  const accentMat = new THREE.MeshLambertMaterial({ color: accent });
  const darkMat = new THREE.MeshLambertMaterial({ color: 0x1b1d22 });
  const tireMat = new THREE.MeshLambertMaterial({ color: 0x181a1e });
  const hubMat = new THREE.MeshLambertMaterial({ color: 0xd8d8d2 });

  const add = (mesh, x, y, z) => {
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    group.add(mesh);
    return mesh;
  };

  // Floor plank + main tub
  add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 4.6), darkMat), 0, 0.32, -0.1);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.5, 2.6), bodyMat), 0, 0.62, -0.3);

  // Nose cone: tapered toward the front
  const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.5, 1.9, 4), bodyMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.y = Math.PI / 4;
  add(nose, 0, 0.6, 1.85);

  // Front wing
  add(new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.7), accentMat), 0, 0.28, 2.6);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.7), bodyMat), -1.0, 0.42, 2.6);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.7), bodyMat), 1.0, 0.42, 2.6);

  // Sidepods
  add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 1.7), bodyMat), -0.75, 0.55, -0.5);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 1.7), bodyMat), 0.75, 0.55, -0.5);

  // Cockpit, halo, helmet, airbox
  add(new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 1.1), darkMat), 0, 0.85, 0.35);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), accentMat);
  add(helmet, 0, 1.08, 0.3);
  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.05, 8, 14, Math.PI),
    darkMat
  );
  halo.rotation.z = Math.PI;
  halo.rotation.y = Math.PI / 2;
  hHelper(halo);
  function hHelper(h) {
    h.position.set(0, 1.18, 0.35);
    h.castShadow = true;
    group.add(h);
  }
  add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.9), bodyMat), 0, 1.05, -0.65);

  // Engine cover tapering to the rear
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, 1.6, 4), bodyMat);
  tail.rotation.x = -Math.PI / 2;
  tail.rotation.y = Math.PI / 4;
  add(tail, 0, 0.78, -1.6);

  // Rear wing on pylons
  add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.55), accentMat), 0, 1.15, -2.15);
  add(new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.3, 0.1), bodyMat), 0, 0.95, -2.3);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.4), darkMat), 0, 0.85, -2.1);
  // Rear wing endplates
  add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.6), accentMat), -0.85, 1.0, -2.15);
  add(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.6), accentMat), 0.85, 1.0, -2.15);

  // Wheels: front pair on steering pivots
  const wheels = [];
  const frontPivots = [];
  const wheelGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.42, 14);
  const hubGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.44, 8);
  const makeWheel = () => {
    const w = new THREE.Group();
    const tire = new THREE.Mesh(wheelGeo, tireMat);
    tire.rotation.z = Math.PI / 2;
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.rotation.z = Math.PI / 2;
    w.add(tire, hub);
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

  return { group, wheels, frontPivots };
}

const TOP_SPEED = 78; // m/s ≈ 280 km/h
const ACCEL = 24;
const BRAKE = 46;
const REVERSE_TOP = 9;

const SURFACES = {
  road: { grip: 1.0, accel: 1.0, top: 1.0, drag: 0 },
  kerb: { grip: 0.92, accel: 0.95, top: 1.0, drag: 0.1 },
  grass: { grip: 0.7, accel: 0.35, top: 0.42, drag: 2.2 },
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
    a -= (ACCEL / (TOP_SPEED * TOP_SPEED)) * this.fwd * Math.abs(this.fwd);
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
