import * as THREE from "three";

// Smooth only the chase direction. Lagging the whole camera in world space
// used to move the car another five metres away on a fast straight.
export class ChaseCamera {
  constructor(camera) {
    this.camera = camera;
    this.heading = 0;
    this.onboard = false;
    this.look = new THREE.Vector3();
    this.direction = new THREE.Vector3();
  }

  toggle() {
    this.onboard = !this.onboard;
  }

  snapTo(carPosition, heading) {
    this.heading = heading;
    this.update(carPosition, heading, 0, 0);
  }

  update(carPosition, heading, speed, dt, pitch = 0) {
    const delta = heading - this.heading;
    this.heading += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-dt * 12));
    const turn = this.onboard ? heading : this.heading;
    const ratio = Math.min(1, speed / 78);
    const back = this.onboard ? .54 : 7.65 + ratio * .6;
    const grade = -Math.tan(pitch);
    this.direction.set(Math.sin(turn), grade, Math.cos(turn));
    this.camera.position.copy(carPosition).addScaledVector(this.direction, -back);
    this.camera.position.y += this.onboard ? 1.43 : 2.96;
    this.look.copy(carPosition).addScaledVector(this.direction, this.onboard ? 9 : 6);
    this.look.y += this.onboard ? .52 : .63;
    this.camera.lookAt(this.look);

    const fov = (this.onboard ? 69 : 52) + 8 * ratio + Math.max(0, 1 - this.camera.aspect) * 24;
    if (Math.abs(fov - this.camera.fov) > 0.1) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
