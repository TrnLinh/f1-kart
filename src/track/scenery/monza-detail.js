// Authored Monza park scenery. Positions/dimensions are visual estimates,
// not digitized footprints. Tree silhouettes are CC0 Blender bakes.
import * as THREE from 'three';
import { treeGeometry, treeMaterial } from './foliage.js';
import { monzaPhotoLandmarks } from './monza-photo-landmarks.js';

const standard = color => new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
function box(group, material, size, position) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function instanceBoxes(group, material, placements, name) {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, placements.length);
  const dummy = new THREE.Object3D();
  placements.forEach(({ position, scale, rotation = 0 }, i) => {
    dummy.position.set(...position); dummy.scale.set(...scale);
    dummy.rotation.set(0, rotation, 0); dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });
  mesh.name = name; mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}
function forest(ctx, reservations, high) {
  const group = new THREE.Group(); group.name = high ? 'Monza — dense forest detail' : 'Monza — mature broadleaf park';
  const foliage = treeMaterial(ctx);
  const shrub = treeGeometry(5, 3, -1.2);
  const crowns = [treeGeometry(11, 14), treeGeometry(14, 16)];
  const patches = new Map(), placed = [];
  const limit = high ? 1600 : 1700;
  for (let attempt = 0; attempt < limit * 20 && placed.length < limit; attempt++) {
    const s = ctx.samples[Math.floor(ctx.rand() * ctx.n)];
    const side = ctx.rand() < 0.5 ? -1 : 1;
    const offset = s.bound + 14 + ctx.rand() ** 0.72 * (high ? 220 : 170);
    const x = s.pos.x + s.normal.x * offset * side + (ctx.rand() - 0.5) * 70;
    const z = s.pos.z + s.normal.z * offset * side + (ctx.rand() - 0.5) * 70;
    if (!ctx.isClear(x, z, 8) || ctx.nearBank?.(x,z) ||
        reservations.some(r => Math.hypot(x - r.x, z - r.z) < r.radius)) continue;
    const type = ctx.rand() < 0.6 ? 0 : 1;
    const key = `${Math.floor(x / 400)},${Math.floor(z / 400)},${type}`;
    if (!patches.has(key)) patches.set(key, { type, points: [] });
    const p = { x, z, y: ctx.groundAt(x, z), size: 0.65 + ctx.rand() * 0.75,
      rotation: ctx.rand() * Math.PI * 2, tint: ctx.rand(), stretch: 0.85 + ctx.rand() * 0.25 };
    placed.push(p); patches.get(key).points.push(p);
  }
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  const undergrowth = new THREE.InstancedMesh(shrub, foliage, placed.length);
  let bushes = 0;
  for (const { type, points } of patches.values()) {
    const foliageMesh = new THREE.InstancedMesh(crowns[type], foliage, points.length);
    points.forEach((p, i) => {
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(0, p.rotation, 0);
      dummy.scale.set(p.size, p.size * p.stretch, p.size); dummy.updateMatrix();
      foliageMesh.setMatrixAt(i, dummy.matrix);
      color.setRGB(.66+p.tint*.6, .7+p.tint*.48, .75+p.tint*.22);
      foliageMesh.setColorAt(i, color);
      if (p.tint < 0.45 && ctx.isClear(p.x + 4, p.z + 3, 3)) {
        dummy.position.set(p.x + 4, ctx.groundAt(p.x + 4, p.z + 3), p.z + 3);
        dummy.scale.setScalar(0.7 + p.tint); dummy.updateMatrix();
        undergrowth.setMatrixAt(bushes++, dummy.matrix);
      }
    });
    foliageMesh.castShadow = foliageMesh.receiveShadow = true;
    group.add(foliageMesh);
  }
  undergrowth.count = bushes;
  group.add(undergrowth);
  group.userData.treeCount = placed.length;
  // Kept for clearance and deterministic reproducibility checks, no live mutation.
  group.userData.placements = placed.map(p => [p.x, p.z, p.size]);
  ctx.group.add(group);
  if (high) { group.visible = ctx.quality !== 'low'; ctx.qualityGroups?.push(group); }
}

function landmarkPlacement(ctx, distance, side, offset, halfLength, halfDepth) {
  const s = ctx.samples.reduce((a, b) => Math.abs(a.dist - distance) < Math.abs(b.dist - distance) ? a : b);
  const x = s.pos.x + s.normal.x * offset * side, z = s.pos.z + s.normal.z * offset * side;
  for (const along of [-halfLength, 0, halfLength]) for (const across of [-halfDepth, halfDepth])
    if (!ctx.isClear(x + s.tangent.x * along + s.normal.x * across,
      z + s.tangent.z * along + s.normal.z * across, 3)) return null;
  const group = new THREE.Group();
  group.position.set(x, ctx.groundAt(x, z), z);
  group.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + Math.PI / 2;
  ctx.group.add(group);
  return { group, x, z, radius: Math.hypot(halfLength, halfDepth) + 12 };
}

function pits(ctx, reservations) {
  const site = landmarkPlacement(ctx, 100, 1, 55, 135, 15);
  if (!site) return;
  reservations.push(site);
  const g = site.group; g.name = 'Monza — estimated pit garages and hospitality';
  const plaster = standard(0xcac6b7), roof = standard(0x525653), frames = standard(0x60676a);
  const dark = standard(0x222c31), trim = standard(0xb33228), concrete = standard(0x8c918b);
  box(g, concrete, [274, 0.24, 33], [0, 0.02, 0]);
  box(g, plaster, [264, 9.8, 23], [0, 5.05, 0]);
  box(g, roof, [269, 0.6, 26], [0, 10.2, 0]);
  box(g, trim, [265, 0.55, 0.3], [0, 5.5, 11.7]);
  const shutter = [], mullions = [], glazing = [], canopy = [];
  for (let bay = 0; bay < 30; bay++) {
    const x = -127.6 + bay * 8.8;
    shutter.push({ position: [x, 2.35, 11.6], scale: [7.4, 4.5, 0.25] });
    glazing.push({ position: [x, 7.5, 11.7], scale: [7.3, 2.7, 0.28] });
    for (const dx of [-3.75, 0, 3.75]) mullions.push({ position: [x + dx, 7.5, 11.95], scale: [0.14, 2.9, 0.2] });
    canopy.push({ position: [x, 5.3, 13.2], scale: [8.2, 0.22, 3.2] });
  }
  instanceBoxes(g, frames, shutter, '30 pit shutter bays');
  instanceBoxes(g, dark, glazing, 'Pit upper glazing');
  instanceBoxes(g, plaster, mullions, 'Upper glazing mullions');
  instanceBoxes(g, roof, canopy, 'Pit entrance canopies');
  // Service side is represented without simulating a drivable pit route.
  for (const x of [-115, -55, 5, 65, 115]) box(g, plaster, [2.2, 12, 2.2], [x, 6, -12]);
}

function stand(ctx, reservations, distance, side, length = 70) {
  const site = landmarkPlacement(ctx, distance, side, 49, length / 2 + 3, 13);
  if (!site) return;
  reservations.push(site);
  const g = site.group; g.name = 'Monza — estimated supported grandstand';
  const structure = standard(0x737d7c), concrete = standard(0xb4b6af), roofing = standard(0xdfded6);
  const seats = standard(0xbc3029), frame = standard(0x5f6668);
  // Local +z faces west: reverse seating direction for the western stands.
  if (side < 0) g.rotation.y += Math.PI;
  const risers = [], seatRows = [], supports = [], trusses = [];
  const columns = Math.floor(length / 0.8);
  for (let row = 0; row < 8; row++) {
    const z = 9.2 - row * 2.15, h = 1.4 + row * 0.95;
    risers.push({ position: [0, h - 0.15, z], scale: [length, 0.3, 2.15] });
    for (let col = 0; col < columns; col++) {
      // A central aisle and two side aisles break up solid seat grids.
      if (Math.abs(col - columns / 2) < 2 || col % 28 < 2) continue;
      const x = (col - (columns - 1) / 2) * 0.8;
      seatRows.push({ position: [x, h + 0.23, z], scale: [0.59, 0.18, 0.6] });
      seatRows.push({ position: [x, h + 0.54, z - 0.27], scale: [0.59, 0.65, 0.1] });
    }
  }
  for (let x = -length / 2 + 4; x < length / 2; x += 12) {
    supports.push({ position: [x, 4, -7], scale: [0.4, 8, 0.4] });
    supports.push({ position: [x, 1.5, 8], scale: [0.4, 3, 0.4] });
    trusses.push({ position: [x, 12.9, 0], scale: [0.25, 0.35, 25] });
    box(g, frame, [0.4, 13, 0.4], [x, 6.5, -10]);
  }
  instanceBoxes(g, concrete, risers, 'Grandstand separate terrace risers');
  instanceBoxes(g, seats, seatRows, 'Individual red grandstand seats');
  const audience = seatRows.filter((_, i) => i%2 === 0 && Math.sin(i*97) > -.85);
  const bodies = new THREE.InstancedMesh(new THREE.CylinderGeometry(.22, .156, .62, 6), standard(0xffffff), audience.length);
  const heads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.132, 0), standard(0xffffff), audience.length);
  const shirts = [0xca2223, 0x22263b, 0xb51212, 0xf4dfd2, 0xffbe28, 0xdc2d26, 0x28518c];
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  audience.forEach(({ position: [x,y,z] }, i) => {
    const scale = 1+.1*Math.sin(i*9);
    dummy.scale.set(1, scale, 1);
    dummy.position.set(x, y+.38, z);
    dummy.updateMatrix(); bodies.setMatrixAt(i, dummy.matrix);
    bodies.setColorAt(i, color.set(shirts[Math.floor(Math.abs(Math.sin(i*63))*6.99)]));
    dummy.position.y += .43*scale; dummy.position.z += .04;
    dummy.updateMatrix(); heads.setMatrixAt(i, dummy.matrix);
    heads.setColorAt(i, color.set([0xac7b5f, 0xd8a47b, 0x80513c, 0xc49677][i%4]));
  });
  g.add(bodies, heads);
  instanceBoxes(g, structure, supports, 'Grandstand ground supports');
  instanceBoxes(g, structure, trusses, 'Roof beams');
  box(g, roofing, [length + 6, 0.42, 26], [0, 13.3, 0]);
  box(g, structure, [length, 0.35, 0.35], [0, 1.65, 10.5]);
}

function historicBanking(ctx, reservations) {
  // Southern remnant, inferred location only. Official Monza: radius ~320m,
  // maximum grade 80%. Partial curve avoids claiming a complete surveyed oval.
  const positions = [], indices = [], columns = 70, strips = 6;
  const cx = 420, cz = 350, radius = 320, width = 14;
  let segments = 0;
  for (let i = 0; i < columns; i++) {
    const a = 0.03 + i / columns * Math.PI * 0.89;
    const b = 0.03 + (i + 1) / columns * Math.PI * 0.89;
    const x = cx + Math.cos((a + b) / 2) * (radius + width / 2);
    const z = cz + Math.sin((a + b) / 2) * (radius + width / 2);
    if (!ctx.isClear(x, z, width + 3)) continue;
    // Prevent tree trunks sitting in the banked visual remnant.
    reservations.push({ x, z, radius: 22 });
    const offset = positions.length / 3;
    for (const angle of [a, b]) for (let row = 0; row <= strips; row++) {
      const t = row / strips, r = radius + t * width;
      const base = ctx.groundAt(cx + Math.cos(angle) * radius, cz + Math.sin(angle) * radius);
      // Smooth rise, topping out at 80% slope rather than a flat tilted slab.
      positions.push(cx + Math.cos(angle) * r, base + 0.2 + 0.8 * width * t * t / 2,
        cz + Math.sin(angle) * r);
    }
    for (let row = 0; row < strips; row++) {
      const o = offset + row, q = o + strips + 1;
      indices.push(o, q, o + 1, o + 1, q, q + 1);
    }
    segments++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices); geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9c9c8c,
    roughness: 1, side: THREE.DoubleSide }));
  mesh.name = 'Monza — estimated southern historic banking remnant';
  mesh.receiveShadow = true; mesh.userData.estimated = true; mesh.userData.segments = segments;
  ctx.group.add(mesh);
}

export function monzaDetail(ctx) {
  const reservations = [];
  ctx.group.name = 'Monza — procedural park reconstruction';
  monzaPhotoLandmarks(ctx, reservations);
  pits(ctx, reservations);
  stand(ctx, reservations, 65, -1, 108);
  stand(ctx, reservations, 350, -1, 86);
  stand(ctx, reservations, 600, -1, 72);
  stand(ctx, reservations, ctx.samples.at(-1).dist * 0.57, 1, 56);
  historicBanking(ctx, reservations);
  forest(ctx, reservations, false);
  forest(ctx, reservations, true);
  ctx.group.userData.monzaDetail = true;
}
