import * as THREE from "three";
import { treeGeometry, treeMaterial } from "./foliage.js";
import landmarks from "../data/spa-landmarks.json";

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
  const geometries = [treeGeometry(8, 16, -.25, true), treeGeometry(11, 15, -.25)];
  const foliage = [treeMaterial(ctx, "fir"), treeMaterial(ctx)];
  const bushGeometry = treeGeometry(4, 3, -1.2);
  const buckets = new Map();
  const accept = (x, z, scale) => {
    if (!ctx.isClear(x, z, Math.max(8, scale*7)) || ctx.nearBank?.(x,z) || !landmarkClear(ctx, x, z)) return;
    const type = ctx.rand() < 0.57 ? 0 : 1;
    const key = `${Math.floor(x / 390)},${Math.floor(z / 390)},${type}`;
    if (!buckets.has(key)) buckets.set(key, { type, points: [] });
    buckets.get(key).points.push({ x, z, scale, y: ctx.groundAt(x, z), rotation: ctx.rand() * Math.PI * 2,
      stretch: 0.85 + ctx.rand() * 0.3, tint: ctx.rand(), bush: ctx.rand() < 0.38 });
  };
  for (const [x, z, scale] of ctx.layout.geography.vegetation) {
    accept(x, z, scale);
    // Each sampled point represents a wooded patch in the aerial. Vary
    // neighbouring crowns rather than leaving one isolated trunk per patch.
    const angle = ctx.rand() * Math.PI * 2;
    for (let j = 0; j < 3; j++) {
      const a = angle + 2.094*j, r = 6 + ctx.rand()*7;
      accept(x+Math.sin(a)*r,z+Math.cos(a)*r,scale*(.73+.29*ctx.rand()));
    }
  }
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  const forest = new THREE.Group();
  forest.name = "Spa — mixed Ardennes forest and undergrowth";
  for (const { type, points } of buckets.values()) {
    // Spatial batches allow the renderer to cull whole distant patches,
    // including patches outside the moving shadow camera.
    const crowns = new THREE.InstancedMesh(geometries[type], foliage[type], points.length);
    const bushes = new THREE.InstancedMesh(bushGeometry, foliage[1], points.length);
    let b = 0;
    points.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, p.rotation, 0);
      dummy.scale.set(p.scale, p.scale * p.stretch, p.scale);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      color.setRGB(.49+p.tint*.53, .6+p.tint*.43, .69+p.tint*.37);
      crowns.setColorAt(i, color);
      if (p.bush) {
        const x = p.x + Math.sin(p.rotation) * 4, z = p.z + Math.cos(p.rotation) * 4;
        dummy.position.set(x, ctx.groundAt(x, z), z);
        dummy.scale.setScalar(0.7 + p.tint);
        dummy.updateMatrix(); bushes.setMatrixAt(b++, dummy.matrix);
      }
    });
    crowns.castShadow = crowns.receiveShadow = true;
    bushes.count = b;
    forest.add(crowns, bushes);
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
