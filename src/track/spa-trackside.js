import * as THREE from "three";
import { wallDistance } from "./sections.js";

// Approximate barrier placement follows the existing gameplay boundary.
// The folded steel profile, separate posts and open mesh give it real depth.
function railGeometry(samples, side, profile, tile = 3) {
  const positions = [], uvs = [], indices = [];
  const width = profile.length;
  for (let i = 0; i <= samples.length; i++) {
    const s = samples[i % samples.length];
    const distance = i === samples.length ? samples.at(-1).dist + samples[1].dist : s.dist;
    for (let p = 0; p < width; p++) {
      const [height, outward] = profile[p];
      const offset = side * (s.bound + outward);
      positions.push(s.pos.x + s.normal.x * offset, s.pos.y + height,
        s.pos.z + s.normal.z * offset);
      uvs.push(p / (width - 1), distance / tile);
      if (i < samples.length && p < width - 1) {
        const a = i * width + p, b = a + width;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function fenceTexture() {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const g = canvas.getContext("2d");
  g.strokeStyle = "rgba(145,157,159,0.72)";
  g.lineWidth = 1.15;
  // A seamless diamond weave, with plenty of clear space between wires.
  for (let x = -256; x <= 512; x += 16) {
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 256, 256); g.stroke();
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x - 256, 256); g.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function addSpaBarriers(group, samples) {
  const steel = new THREE.MeshStandardMaterial({ color: 0xc1c9c5, roughness: 0.52,
    metalness: 0.22, side: THREE.DoubleSide });
  const postMaterial = new THREE.MeshStandardMaterial({ color: 0x677470, roughness: 0.7, metalness: 0.45 });
  const fenceMaterial = new THREE.MeshStandardMaterial({ color: 0xb6c4c0, map: fenceTexture(),
    transparent: true, alphaTest: 0.12, opacity: 0.7, depthWrite: false,
    roughness: 0.8, side: THREE.DoubleSide });
  const profile = [[0.25, 0.05], [0.37, -0.08], [0.49, 0.07], [0.61, -0.06],
    [0.73, 0.07], [0.85, -0.08], [0.97, 0.05], [1.09, -0.02]];
  const postCount = Math.ceil(samples.length / 2) * 2;
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.18, 1.35, 0.22), postMaterial, postCount);
  const fencePosts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.065, 0.065, 4, 5),
    postMaterial, Math.ceil(samples.length / 4) * 2);
  const dummy = new THREE.Object3D();
  let p = 0, f = 0;
  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(railGeometry(samples, side, profile), steel);
    rail.name = "Spa — folded Armco";
    rail.castShadow = rail.receiveShadow = true;
    const fence = new THREE.Mesh(railGeometry(samples, side, [[1.1, 0.4], [3.9, 0.65]], 2.8), fenceMaterial);
    fence.name = "Spa — catch fencing";
    group.add(rail, fence);
    for (let i = 0; i < samples.length; i += 2) {
      const s = samples[i];
      dummy.position.set(s.pos.x + s.normal.x * side * (s.bound + 0.2), s.pos.y + 0.62,
        s.pos.z + s.normal.z * side * (s.bound + 0.2));
      dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z), 0);
      dummy.updateMatrix(); posts.setMatrixAt(p++, dummy.matrix);
      if (i % 4 === 0) {
        dummy.position.addScaledVector(s.normal, side * 0.35);
        dummy.position.y = s.pos.y + 1.95;
        dummy.updateMatrix(); fencePosts.setMatrixAt(f++, dummy.matrix);
      }
    }
  }
  posts.count = p; fencePosts.count = f;
  posts.castShadow = true;
  group.add(posts, fencePosts);
  if (typeof document !== "undefined") addBrakingBoards(group, samples);
}

export function addBrakingBoards(group, samples) {
  const corners = [];
  let last = -200;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    if (s.curvature < 0.009 || s.dist - last < 350) continue;
    if (s.curvature < samples[(i + 8) % samples.length].curvature) continue;
    corners.push(i); last = s.dist;
  }
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.08, 2.2, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x9aaba6, roughness: 0.8 }), corners.length * 3);
  const dummy = new THREE.Object3D();
  let p = 0;
  for (const distance of [150, 100, 50]) {
    const canvas = document.createElement("canvas"); canvas.width = 192; canvas.height = 128;
    const c = canvas.getContext("2d");
    c.fillStyle = "#f1f2e8"; c.fillRect(0, 0, 192, 128);
    c.fillStyle = "#24312d"; c.font = "bold 82px Arial"; c.textAlign = "center";
    c.textBaseline = "middle"; c.fillText(String(distance), 96, 68);
    const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
    const boards = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 1.05),
      new THREE.MeshStandardMaterial({ map: texture, roughness: 0.9, side: THREE.DoubleSide }), corners.length);
    for (let k = 0; k < corners.length; k++) {
      const i = (corners[k] - Math.round(distance / samples[1].dist) + samples.length) % samples.length;
      const s = samples[i];
      const apex = samples[corners[k]];
      const side = samples[(corners[k]+6)%samples.length].tangent.dot(apex.normal) > 0 ? -1 : 1;
      const offset = side * (wallDistance(s, side) + .06);
      dummy.position.set(s.pos.x + s.normal.x * offset, s.pos.y + 2.55,
        s.pos.z + s.normal.z * offset);
      dummy.rotation.set(0, Math.atan2(s.tangent.x, s.tangent.z) + Math.PI, 0);
      dummy.updateMatrix(); boards.setMatrixAt(k, dummy.matrix);
      dummy.position.y = s.pos.y + 1.1;
      dummy.updateMatrix(); posts.setMatrixAt(p++, dummy.matrix);
    }
    boards.name = `${distance}m braking boards (approximate)`;
    group.add(boards);
  }
  posts.castShadow = true;
  group.add(posts);
}
