import * as THREE from "three";

// Themed trackside scenery, all placed with a clearance check against the
// centerline so nothing lands on the road. Returns { group, update(dt) }.
export function addScenery(layout, trackData, terrain) {
  const group = new THREE.Group();
  const updaters = [];
  const { samples } = trackData;
  const groundAt = terrain?.heightAt ?? (() => 0);
  const n = samples.length;
  const rand = mulberry32(hashCode(layout.id));

  const isClear = (x, z, margin) => {
    for (let i = 0; i < n; i += 2) {
      const s = samples[i];
      const dx = x - s.pos.x;
      const dz = z - s.pos.z;
      if (dx * dx + dz * dz < (s.bound + margin) ** 2) return false;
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

  // ---------- clouds (all themes) ----------
  {
    const cloudGeos = [];
    for (let c = 0; c < 14; c++) {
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
        opacity: 0.92,
      })
    );
    group.add(clouds);
    updaters.push((dt) => {
      clouds.position.x += dt * 1.6;
      if (clouds.position.x > 400) clouds.position.x = -400;
    });
  }

  // ---------- shared factories ----------
  function scatterTrees(count, minDist, maxDist, palette) {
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

  function grandstand(sampleIndex, side) {
    const s = samples[sampleIndex];
    const off = s.bound + 10;
    const x = s.pos.x + s.normal.x * off * side;
    const z = s.pos.z + s.normal.z * off * side;
    // the stand is 36 m long along the track — check both ends too
    for (const d of [-15, 0, 15]) {
      if (!isClear(x + s.tangent.x * d, z + s.tangent.z * d, 8)) return;
    }
    const stand = new THREE.Group();
    const seats = new THREE.Mesh(
      new THREE.BoxGeometry(34, 5.5, 9),
      new THREE.MeshLambertMaterial({ color: 0x39404e })
    );
    seats.position.y = 2.75;
    seats.castShadow = true;
    const crowd = new THREE.Mesh(
      new THREE.BoxGeometry(34, 1.6, 9),
      new THREE.MeshLambertMaterial({ color: 0xc9b8a0 })
    );
    crowd.position.y = 6.3;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(36, 0.7, 11),
      new THREE.MeshLambertMaterial({ color: layout.theme.accent })
    );
    roof.position.y = 10;
    roof.castShadow = true;
    for (const px of [-15, 15]) {
      const pole = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.3, 10, 6),
        new THREE.MeshLambertMaterial({ color: 0xd8d8d2 })
      );
      pole.position.set(px, 5, 3.5);
      stand.add(pole);
    }
    stand.add(seats, crowd, roof);
    stand.position.set(x, groundAt(x, z), z);
    // long axis parallel to the track
    stand.rotation.y = Math.atan2(s.tangent.x, s.tangent.z) + Math.PI / 2;
    group.add(stand);
  }

  // ---------- themes ----------
  const theme = layout.theme.name;

  if (theme === "parkland") {
    // Monza: royal park — dense trees, classic stands near the line
    scatterTrees(420, 6, 90, [0x3f8f3d, 0x4da24a, 0x2f7a34, 0x5cb054]);
    grandstand(4, -1);
    grandstand(Math.floor(n * 0.02), 1);
    grandstand(Math.floor(n * 0.55), 1);
  }

  if (theme === "countryside") {
    // Silverstone: open green, big stands, scattered oaks
    scatterTrees(150, 14, 160, [0x4a9448, 0x63a75b, 0x3d8340]);
    grandstand(6, -1);
    grandstand(Math.floor(n * 0.18), 1);
    grandstand(Math.floor(n * 0.5), -1);
    grandstand(Math.floor(n * 0.75), 1);
  }

  if (theme === "riviera") {
    // Monaco: pastel apartment blocks crowding the streets + palms
    const palette = [0xf2e3c9, 0xe8c9b8, 0xf5d9a8, 0xd9c5e0, 0xf0e6d6, 0xe5b7a5, 0xcfd8e8];
    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    boxGeo.translate(0, 0.5, 0);
    const buildings = new THREE.InstancedMesh(
      boxGeo,
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      420
    );
    buildings.castShadow = true;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const color = new THREE.Color();
    let placed = 0;
    let tries = 0;
    while (placed < 420 && tries++ < 9000) {
      const si = Math.floor(rand() * n);
      const s = samples[si];
      const side = rand() < 0.5 ? -1 : 1;
      const w = 9 + rand() * 12;
      const off = s.bound + 6 + w * 0.8 + rand() * 48;
      const x = s.pos.x + s.normal.x * off * side;
      const z = s.pos.z + s.normal.z * off * side;
      if (!isClear(x, z, Math.max(9, w * 0.75))) continue;
      const h = 8 + rand() * 22;
      q.setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        Math.atan2(s.tangent.x, s.tangent.z) + (rand() - 0.5) * 0.3
      );
      m.compose(new THREE.Vector3(x, groundAt(x, z), z), q, new THREE.Vector3(w, h, 8 + rand() * 10));
      buildings.setMatrixAt(placed, m);
      color.set(palette[Math.floor(rand() * palette.length)]);
      buildings.setColorAt(placed, color);
      placed++;
    }
    buildings.count = placed;
    group.add(buildings);
    scatterTrees(60, 5, 40, [0x4e9c56, 0x5fae62]);
  }

  if (theme === "funfair") {
    // Suzuka: trees + the iconic Ferris wheel
    scatterTrees(260, 8, 110, [0x468c49, 0x57a251, 0x3a7d40]);
    grandstand(5, -1);
    grandstand(Math.floor(n * 0.45), 1);

    // Find a clear spot for the wheel near the start
    let spot = null;
    for (let attempt = 0; attempt < 200 && !spot; attempt++) {
      const s = samples[Math.floor(rand() * n * 0.15)];
      const side = rand() < 0.5 ? -1 : 1;
      const off = s.bound + 45 + rand() * 40;
      const x = s.pos.x + s.normal.x * off * side;
      const z = s.pos.z + s.normal.z * off * side;
      if (isClear(x, z, 30)) spot = { x, z };
    }
    if (spot) {
      const wheel = new THREE.Group();
      const R = 26;
      const rim = new THREE.Mesh(
        new THREE.TorusGeometry(R, 1.1, 8, 36),
        new THREE.MeshLambertMaterial({ color: 0xe5534b })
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
      const gondolaMat = new THREE.MeshLambertMaterial({ color: 0xffca28 });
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
  }

  return {
    group,
    update(dt) {
      for (const u of updaters) u(dt);
    },
  };
}

// ---------- small utils ----------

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
