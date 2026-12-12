import * as THREE from "three";

// Shared scenery building blocks. Every helper takes the ctx produced by
// createSceneryContext so theme modules can compose them freely. All
// placement goes through a clearance check against the centerline so
// nothing lands on the road.

export function createSceneryContext(layout, trackData, terrain) {
  const { samples } = trackData;
  const groundAt = terrain?.heightAt ?? (() => 0);
  const n = samples.length;
  const rand = mulberry32(hashCode(layout.id));

  const isClear = (x, z, margin) => {
    for (let i = 0; i < n; i += 2) {
      const s = samples[i];
      const dx = x - s.pos.x;
      const dz = z - s.pos.z;
      const bound = Math.max(s.bound, s.leftBound ?? 0, s.rightBound ?? 0);
      if (dx * dx + dz * dz < (bound + margin) ** 2) return false;
    }
    return true;
  };

  // Track bounding box for scatter placement
  const xs = samples.map((s) => s.pos.x);
  const zs = samples.map((s) => s.pos.z);
  const bounds = {
    minX: Math.min(...xs) - 150,
    maxX: Math.max(...xs) + 150,
    minZ: Math.min(...zs) - 150,
    maxZ: Math.max(...zs) + 150,
  };

  return {
    group: new THREE.Group(),
    updaters: [],
    layout,
    samples,
    n,
    rand,
    isClear,
    bounds,
    groundAt,
  };
}

export function addClouds(ctx, { count = 14, opacity = 0.92 } = {}) {
  const { group, updaters, rand, bounds } = ctx;
  const cloudGeos = [];
  for (let c = 0; c < count; c++) {
    const cx = lerp(bounds.minX, bounds.maxX, rand());
    const cz = lerp(bounds.minZ, bounds.maxZ, rand());
    const cy = 130 + rand() * 90;
    const puffs = 3 + Math.floor(rand() * 3);
    for (let p = 0; p < puffs; p++) {
      const g = new THREE.SphereGeometry(14 + rand() * 12, 7, 5);
      g.scale(1.6, 0.55, 1);
      g.translate(cx + (p - puffs / 2) * 18, cy + rand() * 5, cz + (rand() - 0.5) * 14);
      cloudGeos.push(g);
    }
  }
  const cloudGeo = mergeGeometries(cloudGeos);
  const clouds = new THREE.Mesh(
    cloudGeo,
    new THREE.MeshLambertMaterial({
      color: 0xffffff,
      transparent: true,
      opacity,
    })
  );
  group.add(clouds);
  updaters.push((dt) => {
    clouds.position.x += dt * 1.6;
    if (clouds.position.x > 400) clouds.position.x = -400;
  });
}

export function scatterTrees(ctx, count, minDist, maxDist, palette) {
  const { group, samples, n, rand, isClear, groundAt } = ctx;
  const trunkGeo = new THREE.CylinderGeometry(0.5, 0.7, 3.4, 5);
  trunkGeo.translate(0, 1.7, 0);
  const canopyGeo = new THREE.ConeGeometry(3.4, 7.5, 6);
  canopyGeo.translate(0, 6.4, 0);
  const trunks = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshLambertMaterial({ color: 0x6b4a34 }),
    count
  );
  const canopies = new THREE.InstancedMesh(
    canopyGeo,
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    count
  );
  canopies.castShadow = true;
  const m = new THREE.Matrix4();
  const color = new THREE.Color();
  let placed = 0;
  let tries = 0;
  while (placed < count && tries++ < count * 30) {
    // bias placement toward the track: pick a sample and offset outward
    const s = samples[Math.floor(rand() * n)];
    const side = rand() < 0.5 ? -1 : 1;
    const off = s.bound + minDist + rand() * (maxDist - minDist);
    const x = s.pos.x + s.normal.x * off * side + (rand() - 0.5) * 24;
    const z = s.pos.z + s.normal.z * off * side + (rand() - 0.5) * 24;
    if (!isClear(x, z, 4)) continue;
    const sc = 0.75 + rand() * 0.8;
    m.makeScale(sc, sc * (0.85 + rand() * 0.35), sc);
    m.setPosition(x, groundAt(x, z), z);
    trunks.setMatrixAt(placed, m);
    canopies.setMatrixAt(placed, m);
    color.set(palette[Math.floor(rand() * palette.length)]);
    canopies.setColorAt(placed, color);
    placed++;
  }
  trunks.count = placed;
  canopies.count = placed;
  group.add(trunks, canopies);
}

export function grandstand(ctx, sampleIndex, side) {
  const { group, samples, layout, isClear, groundAt } = ctx;
  const s = samples[sampleIndex];
  const off = s.bound + 10;
  const x = s.pos.x + s.normal.x * off * side;
  const z = s.pos.z + s.normal.z * off * side;
  // the stand is 36 m long along the track — check both ends too
  for (const d of [-15, 0, 15]) {
    if (!isClear(x + s.tangent.x * d, z + s.tangent.z * d, 8)) return;
  }
  const { rand } = ctx;
  const stand = new THREE.Group();
  const stepMat = new THREE.MeshLambertMaterial({ color: 0x39404e });
  // Four rising tiers instead of one slab
  for (let row = 0; row < 4; row++) {
    const h = 1.4 + row * 1.4;
    const step = new THREE.Mesh(new THREE.BoxGeometry(34, h, 2.2), stepMat);
    step.position.set(0, h / 2, 3.3 - row * 2.2);
    step.castShadow = true;
    stand.add(step);
  }
  // Instanced spectators on the tiers — randomized colors and heights
  const CROWD_COLORS = [0xe5322e, 0xf7f4ec, 0x2456c4, 0xffca28, 0x37d67a, 0xe77fb3, 0x9b59b6, 0x16181f];
  const specGeo = new THREE.BoxGeometry(0.45, 0.75, 0.4);
  specGeo.translate(0, 0.375, 0);
  const crowd = new THREE.InstancedMesh(
    specGeo,
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    4 * 30
  );
  const m = new THREE.Matrix4();
  const c = new THREE.Color();
  let k = 0;
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 30; col++) {
      if (rand() < 0.15) continue; // empty seats
      m.makeScale(1, 0.75 + rand() * 0.5, 1);
      m.setPosition(
        -15.5 + col * 1.07 + (rand() - 0.5) * 0.3,
        1.4 + row * 1.4,
        3.3 - row * 2.2 + (rand() - 0.5) * 0.4
      );
      crowd.setMatrixAt(k, m);
      c.set(CROWD_COLORS[Math.floor(rand() * CROWD_COLORS.length)]);
      crowd.setColorAt(k, c);
      k++;
    }
  }
  crowd.count = k;
  stand.add(crowd);
  // Roof on poles, accent colored (unchanged from before)
  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(36, 0.7, 11),
    new THREE.MeshLambertMaterial({ color: layout.theme.accent })
  );
  roof.position.y = 10;
  roof.castShadow = true;
  stand.add(roof);
  for (const px of [-15, 15]) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 10, 6),
      new THREE.MeshLambertMaterial({ color: 0xd8d8d2 })
    );
    pole.position.set(px, 5, 3.5);
    stand.add(pole);
  }
  stand.position.set(x, groundAt(x, z), z);
  // long axis parallel to the track
  stand.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + Math.PI / 2;
  group.add(stand);
}

export function scatterBuildings(
  ctx,
  { count, palette = null, material = null, hMin = 8, hMax = 30, wMin = 9, wMax = 21, offExtra = 6, offSpread = 48 } = {}
) {
  const { group, samples, n, rand, isClear, groundAt } = ctx;
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0);
  const buildings = new THREE.InstancedMesh(
    boxGeo,
    material ?? new THREE.MeshLambertMaterial({ color: 0xffffff }),
    count
  );
  buildings.castShadow = true;
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const color = new THREE.Color();
  let placed = 0;
  let tries = 0;
  while (placed < count && tries++ < count * 25) {
    const s = samples[Math.floor(rand() * n)];
    const side = rand() < 0.5 ? -1 : 1;
    const w = wMin + rand() * (wMax - wMin);
    const off = s.bound + offExtra + w * 0.8 + rand() * offSpread;
    const x = s.pos.x + s.normal.x * off * side;
    const z = s.pos.z + s.normal.z * off * side;
    if (!isClear(x, z, Math.max(9, w * 0.75))) continue;
    const h = hMin + rand() * (hMax - hMin);
    q.setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      Math.atan2(s.tangent.x, s.tangent.z) + (rand() - 0.5) * 0.3
    );
    m.compose(
      new THREE.Vector3(x, groundAt(x, z), z),
      q,
      new THREE.Vector3(w, h, 8 + rand() * 10)
    );
    buildings.setMatrixAt(placed, m);
    if (palette) {
      color.set(palette[Math.floor(rand() * palette.length)]);
      buildings.setColorAt(placed, color);
    }
    placed++;
  }
  buildings.count = placed;
  group.add(buildings);
}

export function ferrisWheel(
  ctx,
  { rimColor = 0xe5534b, gondolaColor = 0xffca28, searchFrac = 0.15 } = {}
) {
  const { group, updaters, samples, n, rand, isClear, groundAt } = ctx;
  // Find a clear spot for the wheel near the start
  let spot = null;
  for (let attempt = 0; attempt < 200 && !spot; attempt++) {
    const s = samples[Math.floor(rand() * n * searchFrac)];
    const side = rand() < 0.5 ? -1 : 1;
    const off = s.bound + 45 + rand() * 40;
    const x = s.pos.x + s.normal.x * off * side;
    const z = s.pos.z + s.normal.z * off * side;
    if (isClear(x, z, 30)) spot = { x, z };
  }
  if (!spot) return;
  const wheel = new THREE.Group();
  const R = 26;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(R, 1.1, 8, 36),
    new THREE.MeshLambertMaterial({ color: rimColor })
  );
  rim.castShadow = true;
  wheel.add(rim);
  const spokeMat = new THREE.MeshLambertMaterial({ color: 0xf0ede4 });
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, R * 2, 6),
      spokeMat
    );
    spoke.rotation.z = (i / 8) * Math.PI;
    wheel.add(spoke);
  }
  const gondolaMat = new THREE.MeshLambertMaterial({ color: gondolaColor });
  const gondolas = [];
  for (let i = 0; i < 10; i++) {
    const gnd = new THREE.Mesh(new THREE.BoxGeometry(3, 3.6, 2.4), gondolaMat);
    wheel.add(gnd);
    gondolas.push(gnd);
  }
  const hub = new THREE.Group();
  hub.add(wheel);
  hub.position.set(spot.x, R + 6 + groundAt(spot.x, spot.z), spot.z);
  // A-frame legs
  const legMat = new THREE.MeshLambertMaterial({ color: 0x9aa2ad });
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(
      new THREE.CylinderGeometry(1, 1.4, R + 8, 6),
      legMat
    );
    leg.position.set(0, -(R + 6) / 2, side * 4);
    leg.rotation.x = side * 0.16;
    hub.add(leg);
  }
  group.add(hub);
  updaters.push((dt) => {
    wheel.rotation.z += dt * 0.12;
    gondolas.forEach((gnd, i) => {
      const a = wheel.rotation.z + (i / 10) * Math.PI * 2;
      gnd.position.set(Math.cos(a) * R, Math.sin(a) * R - 1.6, 0);
      gnd.rotation.z = -wheel.rotation.z;
    });
  });
}

export function scatterPalms(ctx, count, minDist, maxDist) {
  const { group, samples, n, rand, isClear, groundAt } = ctx;
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.45, 7, 5);
  trunkGeo.translate(0, 3.5, 0);
  const frondGeos = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.BoxGeometry(3.4, 0.16, 0.9);
    g.translate(1.7, 0, 0); // extend outward from the crown
    g.rotateZ(-0.35); // droop
    g.rotateY((i / 6) * Math.PI * 2);
    g.translate(0, 7, 0);
    frondGeos.push(g);
  }
  const crownGeo = mergeGeometries(frondGeos);
  const trunks = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshLambertMaterial({ color: 0x8a6a44 }),
    count
  );
  const crowns = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshLambertMaterial({ color: 0x3e8f45 }),
    count
  );
  crowns.castShadow = true;
  const m = new THREE.Matrix4();
  const rot = new THREE.Matrix4();
  let placed = 0;
  let tries = 0;
  while (placed < count && tries++ < count * 30) {
    const s = samples[Math.floor(rand() * n)];
    const side = rand() < 0.5 ? -1 : 1;
    const off = s.bound + minDist + rand() * (maxDist - minDist);
    const x = s.pos.x + s.normal.x * off * side + (rand() - 0.5) * 24;
    const z = s.pos.z + s.normal.z * off * side + (rand() - 0.5) * 24;
    if (!isClear(x, z, 4)) continue;
    const sc = 0.8 + rand() * 0.6;
    m.makeScale(sc, sc * (0.9 + rand() * 0.3), sc);
    rot.makeRotationY(rand() * Math.PI * 2);
    m.premultiply(rot);
    m.setPosition(x, groundAt(x, z), z);
    trunks.setMatrixAt(placed, m);
    crowns.setMatrixAt(placed, m);
    placed++;
  }
  trunks.count = placed;
  crowns.count = placed;
  group.add(trunks, crowns);
}

// ---------- small utils (module-private) ----------

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function hashCode(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) | 0;
  return h >>> 0;
}

// Deterministic PRNG so scenery is stable per track
function mulberry32(seed) {
  let a = seed || 1;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mergeGeometries(geos) {
  // Minimal position/normal merge (all SphereGeometries here are non-indexed
  // after toNonIndexed) — avoids importing the examples utils module.
  const nonIndexed = geos.map((g) => g.toNonIndexed());
  let total = 0;
  for (const g of nonIndexed) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const norm = new Float32Array(total * 3);
  let offset = 0;
  for (const g of nonIndexed) {
    pos.set(g.attributes.position.array, offset * 3);
    norm.set(g.attributes.normal.array, offset * 3);
    offset += g.attributes.position.count;
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  merged.setAttribute("normal", new THREE.BufferAttribute(norm, 3));
  return merged;
}
