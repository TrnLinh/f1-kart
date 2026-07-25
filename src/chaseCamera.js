import * as THREE from "three";

const BASE_FOV = 62;
const MAX_FOV = 74;

// Mario Kart-style chase camera: sits behind and above the car, eases toward
// its target, looks ahead of the car, and widens FOV with speed.
export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.target = new THREE.Vector3();
    this.look = new THREE.Vector3();
  }

  #anchor(carPosition, heading, out, back, up, ahead = 0) {
    const dir = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
    return out
      .copy(carPosition)
      .addScaledVector(dir, -back + ahead)
      .add(new THREE.Vector3(0, up, 0));
  }

  snapTo(carPosition, heading) {
    this.#anchor(carPosition, heading, this.camera.position, 10, 4.6);
    this.#anchor(carPosition, heading, this.look, 0, 1.3, 7);
    this.camera.lookAt(this.look);
  }

  update(carPosition, heading, speed, dt) {
    this.#anchor(carPosition, heading, this.target, 10, 4.6);
    const k = 1 - Math.exp(-dt * 14);
    this.camera.position.lerp(this.target, k);
    // keep the camera from sinking under elevated track sections
    if (this.camera.position.y < carPosition.y + 2.2)
      this.camera.position.y = carPosition.y + 2.2;

    this.#anchor(carPosition, heading, this.look, 0, 1.3, 7);
    this.camera.lookAt(this.look);

    const fov = BASE_FOV + (MAX_FOV - BASE_FOV) * Math.min(1, speed / 78);
    if (Math.abs(fov - this.camera.fov) > 0.1) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
