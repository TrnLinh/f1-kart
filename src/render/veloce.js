import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createCarMesh } from "../car.js";

// The exported axles are separate nodes, with local origins at the wheel nuts.
// Only the front pair steer. Rolling a child keeps its spin axis in wheel space.
export function rigVeloce(model, color) {
  const frontPivots = [];
  const wheels = ["FrontL", "FrontR", "RearL", "RearR"].map(name => {
    const wheel = model.getObjectByName(name);
    if (name.startsWith("Front")) {
      const pivot = new THREE.Group();
      pivot.position.copy(wheel.position);
      wheel.position.set(0, 0, 0);
      model.add(pivot);
      pivot.add(wheel);
      frontPivots.push(pivot);
    }
    return wheel;
  });
  let signal;
  model.traverse(obj => {
    if (!obj.isMesh) return;
    obj.castShadow = obj.receiveShadow = true;
    const mat = obj.material;
    if (mat.name === "Corsa") mat.color.set(color);
    if (mat.name === "Signal") signal = mat;
    mat.envMapIntensity = 1.15;
  });
  return { wheels, frontPivots, signal, radius: .36 };
}

function contactShadow() {
  // Soft occlusion underneath the floor and each contact patch, including in
  // the low tier and away from direct sunlight.
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  function patch(x, z, width, height) {
    ctx.save();
    ctx.translate(64 + x * 40, 128 - z * 40);
    ctx.scale(width * 40, height * 40);
    const gradient = ctx.createRadialGradient(0, 0, .36, 0, 0, 1);
    gradient.addColorStop(0, "rgba(0,0,0,.85)");
    gradient.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  patch(0, -.18, 1.28, 2.98);
  for (const side of [-1, 1]) {
    for (const z of [1.58, -1.78]) patch(side * .78, z, .37, .54);
  }
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 6.4),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = .025;
  return mesh;
}

export function createRaceCar(color) {
  const group = new THREE.Group();
  group.name = "Veloce 26";
  group.add(contactShadow());
  let retired = false;
  const car = {
    group, wheels: [], frontPivots: [], radius: .36,
    dispose() { retired = true; },
  };
  car.ready = new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}race/veloce-26.glb`)
    .then(({ scene }) => {
      if (retired) return;
      Object.assign(car, rigVeloce(scene, color));
      group.add(scene);
    }).catch(error => {
      if (retired) return;
      console.warn("Veloce model unavailable, using lightweight chassis", error);
      const backup = createCarMesh({ body: color, number: 26 });
      group.add(backup.group);
      Object.assign(car, { wheels: backup.wheels, frontPivots: backup.frontPivots, radius: .46 });
    });
  return car;
}
