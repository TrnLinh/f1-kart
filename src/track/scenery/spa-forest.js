import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import landmarks from "../data/spa-landmarks.json";

function coniferGeometry() {
  const profile = [[0.15, 3], [3.6, 3.7], [2.15, 4.7], [3.15, 5.3], [1.7, 6.5],
    [2.6, 7.1], [1.2, 8.4], [1.9, 9], [0.65, 10.4], [1.15, 10.9], [0, 14]];
  const geometry = new THREE.LatheGeometry(profile.map(p => new THREE.Vector2(...p)), 9);
  const position = geometry.attributes.position, colors = [];
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const wobble = 1 + 0.09 * Math.sin(position.getX(i) * 3.3 + position.getZ(i) * 2.7 + y * 1.3);
    position.setX(i, position.getX(i) * wobble);
    position.setZ(i, position.getZ(i) * wobble);
    const shade = 0.69 + y * 0.025;
    colors.push(shade, shade, shade * 0.96);
  }
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function broadleafGeometry() {
  const parts = [];
  for (const [x, y, z, sx, sy, sz] of [
    [-1.65, 7.7, -0.7, 3.2, 3.6, 2.9], [1.5, 9.3, 0.7, 3.1, 3.8, 3.0],
    [0, 11.6, -0.2, 3.0, 3.2, 2.8],
  ]) {
    const g = new THREE.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    const colors = [];
    for (let i = 0; i < p.count; i++) {
      const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
      const r = 1 + 0.12 * Math.sin(px * 19 + py * 7 + pz * 13);
      p.setXYZ(i, px * r, py * r, pz * r);
      const shade = 0.8 + py * 0.15;
      colors.push(shade, shade, shade * 0.94);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.scale(sx, sy, sz); g.translate(x, y, z);
    parts.push(g);
  }
  const geometry = mergeGeometries(parts);
  parts.forEach(g => g.dispose());
  return geometry;
}

function landmarkClear(ctx, x, z) {
  const origin = ctx.layout.geography.coordinates;
  // Roof bounding boxes plus a small margin keep forest out of buildings.
  return landmarks.landmarks.every(({ roofPixels }) => {
    const xs = roofPixels.map(([px]) => 762725 + px - origin.originEasting);
    const zs = roofPixels.map(([, py]) => origin.originNorthing - (627684 - py));
    return x < Math.min(...xs) - 6 || x > Math.max(...xs) + 6 ||
      z < Math.min(...zs) - 6 || z > Math.max(...zs) + 6;
  });
}

export function addSpaForest(ctx) {
  const geometries = [coniferGeometry(), broadleafGeometry()];
  const foliage = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true,
    roughness: 0.97, metalness: 0 });
  const trunkGeometry = new THREE.CylinderGeometry(0.28, 0.48, 7, 6);
  trunkGeometry.translate(0, 3.5, 0);
  const bark = new THREE.MeshStandardMaterial({ color: 0x635641, roughness: 1 });
  const bushGeometry = new THREE.IcosahedronGeometry(1, 1);
  bushGeometry.scale(1.4, 0.8, 1.15); bushGeometry.translate(0, 0.7, 0);
  const undergrowth = new THREE.MeshStandardMaterial({ color: 0x536b36, roughness: 1 });
  const buckets = new Map();
  const accept = (x, z, scale) => {
    if (!ctx.isClear(x, z, 8) || !landmarkClear(ctx, x, z)) return;
    const type = ctx.rand() < 0.43 ? 0 : 1;
    const key = `${Math.floor(x / 220)},${Math.floor(z / 220)},${type}`;
    if (!buckets.has(key)) buckets.set(key, { type, points: [] });
    buckets.get(key).points.push({ x, z, scale, y: ctx.groundAt(x, z), rotation: ctx.rand() * Math.PI * 2,
      stretch: 0.85 + ctx.rand() * 0.3, tint: ctx.rand(), bush: ctx.rand() < 0.38 });
  };
  for (const [x, z, scale] of ctx.layout.geography.vegetation) {
    accept(x, z, scale);
    if (ctx.rand() < 0.2) accept(x + (ctx.rand() - 0.5) * 15,
      z + (ctx.rand() - 0.5) * 15, scale * 0.72);
  }
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  const forest = new THREE.Group();
  forest.name = "Spa — mixed Ardennes forest and undergrowth";
  for (const { type, points } of buckets.values()) {
    // Spatial batches allow the renderer to cull whole distant patches,
    // including patches outside the moving shadow camera.
    const crowns = new THREE.InstancedMesh(geometries[type], foliage, points.length);
    const trunks = new THREE.InstancedMesh(trunkGeometry, bark, points.length);
    const bushes = new THREE.InstancedMesh(bushGeometry, undergrowth, points.length);
    let b = 0;
    points.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rotation, 0);
      dummy.scale.set(p.scale, p.scale * p.stretch, p.scale);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix); trunks.setMatrixAt(i, dummy.matrix);
      color.setHSL(type ? 0.24 + p.tint * 0.055 : 0.3 + p.tint * 0.035,
        type ? 0.28 : 0.23, 0.17 + p.tint * 0.065);
      crowns.setColorAt(i, color);
      if (p.bush) {
        const x = p.x + Math.sin(p.rotation) * 4, z = p.z + Math.cos(p.rotation) * 4;
        dummy.position.set(x, ctx.groundAt(x, z), z);
        dummy.scale.setScalar(0.7 + p.tint);
        dummy.updateMatrix(); bushes.setMatrixAt(b++, dummy.matrix);
      }
    });
    crowns.castShadow = crowns.receiveShadow = true;
    trunks.castShadow = true;
    bushes.count = b;
    forest.add(trunks, crowns, bushes);
  }
  ctx.group.add(forest);
}

export function addSpaClouds(ctx) {
  const canvas = document.createElement("canvas");
  canvas.width = 512; canvas.height = 256;
  const g = canvas.getContext("2d");
  for (let i = 0; i < 22; i++) {
    g.save();
    g.translate(95 + ctx.rand() * 320, 90 + ctx.rand() * 65);
    g.scale(1.7, 0.6);
    const r = 25 + ctx.rand() * 30;
    const gradient = g.createRadialGradient(0, 0, 0, 0, 0, r);
    gradient.addColorStop(0, "rgba(255,255,255,0.25)");
    gradient.addColorStop(0.55, "rgba(255,255,255,0.15)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gradient; g.fillRect(-r, -r, r * 2, r * 2); g.restore();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const geometry = new THREE.PlaneGeometry(1, 1); geometry.rotateX(-Math.PI / 2);
  const clouds = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({
    map: texture, transparent: true, opacity: 0.85, depthWrite: false,
    side: THREE.DoubleSide, fog: true }), 30);
  clouds.name = "Spa — soft high cloud layers";
  const dummy = new THREE.Object3D();
  const cx = (ctx.bounds.minX + ctx.bounds.maxX) / 2;
  const cz = (ctx.bounds.minZ + ctx.bounds.maxZ) / 2;
  for (let i = 0; i < clouds.count; i++) {
    dummy.position.set(cx + (ctx.rand() - 0.5) * 3600, 390 + ctx.rand() * 200,
      cz + (ctx.rand() - 0.5) * 4000);
    dummy.rotation.y = ctx.rand() * Math.PI * 2;
    dummy.scale.set(350 + ctx.rand() * 550, 1, 150 + ctx.rand() * 250);
    dummy.updateMatrix(); clouds.setMatrixAt(i, dummy.matrix);
  }
  ctx.group.add(clouds);
}
