// src/carViewer.js
import * as THREE from "three";
import { createCarMesh } from "./car.js";

// Menu turntable: the real car mesh on a podium, slowly rotating on its
// own small canvas. Disposed when the menu goes away so it costs nothing
// in-race.
export function createCarViewer(container) {
  if (!container) return { setLivery() {}, dispose() {} };

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  camera.position.set(6.2, 2.8, 6.2);
  camera.lookAt(0, 0.45, 0);
  // The framing above is tuned for a ~300x220 view. The panel is much
  // taller than wide, so dolly out on narrow aspects to keep the same
  // horizontal field of view (otherwise the car overflows the sides).
  const camBase = camera.position.clone();
  const DESIGN_ASPECT = 300 / 220;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.1));
  const key = new THREE.DirectionalLight(0xfff4e0, 2.2);
  key.position.set(4, 6, 3);
  key.castShadow = true;
  scene.add(key);

  const podium = new THREE.Mesh(
    new THREE.CylinderGeometry(3.4, 3.6, 0.22, 40),
    new THREE.MeshLambertMaterial({ color: 0x262b36 })
  );
  podium.position.y = -0.11;
  podium.receiveShadow = true;
  scene.add(podium);

  const disposeObject = (root) =>
    root.traverse((o) => {
      o.geometry?.dispose?.();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((mt) => {
        mt?.map?.dispose?.();
        mt?.dispose?.();
      });
    });

  let car = null;
  function setLivery({ body, accent } = {}) {
    if (car) {
      scene.remove(car.group);
      disposeObject(car.group);
    }
    car = createCarMesh({ body, accent });
    scene.add(car.group);
  }
  setLivery();

  let raf = 0;
  let yaw = 0.6;
  let vw = 0;
  let vh = 0;
  let last = performance.now();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const w = container.clientWidth || 300;
    const h = container.clientHeight || 220;
    // Track the last size we set ourselves: the canvas is CSS-stretched to
    // 100% of the container, so comparing against clientWidth would never
    // trigger the initial setSize and the buffer would stay at 300x150.
    if (vw !== w || vh !== h) {
      vw = w;
      vh = h;
      renderer.setSize(w, h);
      camera.aspect = w / h;
      const zoomOut = Math.max(1, DESIGN_ASPECT / camera.aspect);
      camera.position.copy(camBase).multiplyScalar(zoomOut);
      camera.lookAt(0, 0.45, 0);
      camera.updateProjectionMatrix();
    }
    yaw += dt * 0.5;
    if (car) car.group.rotation.y = yaw;
    renderer.render(scene, camera);
  }
  raf = requestAnimationFrame(frame);

  let disposed = false;
  return {
    setLivery,
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(raf);
      if (car) disposeObject(car.group);
      disposeObject(podium);
      renderer.dispose();
      // Explicitly release the GL context: browsers cap live WebGL contexts
      // and evict the oldest, which could be the main game renderer.
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
