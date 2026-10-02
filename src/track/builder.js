import * as THREE from "three";
import { makeNoiseTexture } from "./textures.js";
import { smoothRoadHeights } from "./profile.js";
import { addSpaBarriers } from "./spa-trackside.js";
import { createRunoffZones } from "./runoff.js";

// Tile length that divides the lap into a whole number of tiles, so the
// road texture's v coordinate wraps seamlessly at the start line.
export function roadTile(length, target = 16) {
  return length / Math.max(1, Math.round(length / target));
}

const SAMPLE_SPACING = 3; // meters between centerline samples
const KERB_CURVATURE = 0.012; // 1/m — kerbs where corners are tighter than ~83 m radius
const KERB_WIDTH = 1.4;
const WALL_HEIGHT = 1.0;
const BRIDGE_RAIL = 1.4; // wall hugs the road on elevated sections

export function buildTrack(layout) {
  const surfaceDetail = layout.surfaceDetail ?? Boolean(layout.geography);
  const pts = layout.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  if (layout.geography) {
    const heights = smoothRoadHeights(pts.map(p => p.y));
    pts.forEach((p, i) => { p.y = heights[i]; });
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal", 0.5);
  if (layout.geography) curve.arcLengthDivisions = pts.length * 12;
  const length = curve.getLength();
  const n = Math.ceil(length / SAMPLE_SPACING);
  const spacing = length / n;
  const raw = curve.getSpacedPoints(n);
  raw.pop(); // last point duplicates the first

  const halfWidth = layout.roadWidth / 2;
  const samples = [];
  for (let i = 0; i < n; i++) {
    const prev = raw[(i - 1 + n) % n];
    const next = raw[(i + 1) % n];
    const tangent = new THREE.Vector3().subVectors(next, prev);
    tangent.y = 0;
    tangent.normalize();
    const normal = new THREE.Vector3(-tangent.z, 0, tangent.x);
    samples.push({
      pos: raw[i],
      tangent,
      normal,
      dist: i * spacing,
      curvature: 0,
      bound: 0,
      grade: (next.y - prev.y) / Math.hypot(next.x - prev.x, next.z - prev.z),
    });
  }

  // Signed heading delta -> |curvature|, smoothed so kerb runs don't flicker
  const headings = samples.map((s) => Math.atan2(s.tangent.x, s.tangent.z));
  const rawCurv = samples.map((_, i) => {
    const a = headings[(i - 1 + n) % n];
    const b = headings[(i + 1) % n];
    let d = b - a;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    return Math.abs(d) / (2 * spacing);
  });
  for (let i = 0; i < n; i++) {
    let sum = 0;
    for (let k = -4; k <= 4; k++) sum += rawCurv[(i + k + n) % n];
    samples[i].curvature = sum / 9;
  }

  // Per-sample bridge lift (meters), interpolated from the layout's
  // control-point lift mask. Zero everywhere on tracks without a crossover.
  // Control points are near-uniform in arc length (25 m resample) and the
  // spaced samples are uniform along the curve, so sample i maps approximately
  // to control-point position (i / n) * P — close enough for a 110 m lift ramp.
  const ctrlLift = layout.lift;
  const P = pts.length;
  for (let i = 0; i < n; i++) {
    let liftM = 0;
    if (ctrlLift) {
      const p = (i / n) * P;
      const a = Math.floor(p) % P;
      liftM = THREE.MathUtils.lerp(ctrlLift[a], ctrlLift[(a + 1) % P], p - Math.floor(p));
    }
    samples[i].lift = liftM;
    samples[i].groundY = samples[i].pos.y - liftM;
  }

  // Physics boundary per sample: tight rails on the bridge, open run-off
  // (or Monaco armco) elsewhere.
  for (const s of samples) {
    const rail = THREE.MathUtils.clamp(s.lift / 4, 0, 1);
    s.bound = halfWidth + THREE.MathUtils.lerp(layout.boundary, BRIDGE_RAIL, rail);
  }

  const runoff = createRunoffZones(typeof layout.runoffZones === "function" ? layout.runoffZones(samples) : layout.runoffZones);

  const group = new THREE.Group();
  const theme = layout.theme;

  // --- geometry helper: quad strip between two rails of vertices ---
  function stripGeometry(indices, closed, vertA, vertB, colorAt, flat = false, vAt = null) {
    const list = closed ? [...indices, indices[0]] : indices;
    if (flat) {
      // One quad per segment with a single color — crisp kerb stripes instead
      // of vertex-color gradients.
      const segs = list.length - 1;
      const positions = new Float32Array(segs * 4 * 3);
      const colors = new Float32Array(segs * 4 * 3);
      const index = [];
      const c = new THREE.Color();
      for (let k = 0; k < segs; k++) {
        const a0 = vertA(list[k]);
        const b0 = vertB(list[k]);
        const a1 = vertA(list[k + 1]);
        const b1 = vertB(list[k + 1]);
        positions.set(
          [a0.x, a0.y, a0.z, b0.x, b0.y, b0.z, a1.x, a1.y, a1.z, b1.x, b1.y, b1.z],
          k * 12
        );
        c.set(colorAt(list[k], k));
        for (let v = 0; v < 4; v++) colors.set([c.r, c.g, c.b], k * 12 + v * 3);
        const o = k * 4;
        index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      geo.setIndex(index);
      geo.computeVertexNormals();
      return geo;
    }
    const m = list.length;
    const positions = new Float32Array(m * 2 * 3);
    const colors = new Float32Array(m * 2 * 3);
    const uvs = vAt ? new Float32Array(m * 2 * 2) : null;
    const index = [];
    const c = new THREE.Color();
    for (let k = 0; k < m; k++) {
      const i = list[k];
      const a = vertA(i);
      const b = vertB(i);
      positions.set([a.x, a.y, a.z, b.x, b.y, b.z], k * 6);
      c.set(colorAt(i, k));
      colors.set([c.r, c.g, c.b, c.r, c.g, c.b], k * 6);
      if (uvs) {
        const v = vAt(i, k);
        uvs.set([0, v, 1, v], k * 4);
      }
      if (k < m - 1) {
        const v = k * 2;
        index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    if (uvs) geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
  }

  const lateral = (i, off, y = 0) =>
    samples[i].pos
      .clone()
      .addScaledVector(samples[i].normal, off)
      .add(new THREE.Vector3(0, y, 0));

  const allIdx = samples.map((_, i) => i);
  const flatMat = new THREE.MeshLambertMaterial({ vertexColors: true });

  // Road: asphalt noise over the vertex-color shade wobble
  const tile = roadTile(length, surfaceDetail ? 4 : 16);
  const RoadMaterial = surfaceDetail ? THREE.MeshStandardMaterial : THREE.MeshLambertMaterial;
  const roadMat = new RoadMaterial({
    vertexColors: true,
    map: makeNoiseTexture({ seed: 7, size: surfaceDetail ? 256 : 128,
      floor: 0.78, blotches: surfaceDetail ? 6 : 10 }),
  });
  if (surfaceDetail) {
    roadMat.map?.repeat.set(layout.roadWidth / 4, 1);
    roadMat.roughness = 0.94;
  }
  const asphalt = new THREE.Color(surfaceDetail ? 0x555658 : 0x474c56);
  const roadGeo = stripGeometry(
    allIdx,
    true,
    (i) => lateral(i, -halfWidth),
    (i) => lateral(i, halfWidth),
    (i) => {
      const v = surfaceDetail ? 1 : 1 + 0.04 * Math.sin(i * 0.13);
      return asphalt.clone().multiplyScalar(v);
    },
    false,
    (i, k) => (k * spacing) / tile
  );
  const road = new THREE.Mesh(roadGeo, roadMat);
  road.receiveShadow = true;
  group.add(road);

  // Edge lines
  for (const side of [-1, 1]) {
    const geo = stripGeometry(
      allIdx,
      true,
      (i) => lateral(i, side * (halfWidth - 0.35), 0.02),
      (i) => lateral(i, side * halfWidth, 0.02),
      () => "#f4f4f0"
    );
    group.add(new THREE.Mesh(geo, flatMat));
  }

  // Kerbs: contiguous runs where the corner is tight, dilated a few samples
  const kerbMask = new Array(n).fill(false);
  for (let i = 0; i < n; i++) {
    if (samples[i].curvature > KERB_CURVATURE)
      for (let k = -6; k <= 6; k++) kerbMask[(i + k + n) % n] = true;
  }
  const runs = [];
  let run = null;
  for (let i = 0; i < n; i++) {
    if (kerbMask[i]) {
      if (!run) run = [];
      run.push(i);
    } else if (run) {
      runs.push(run);
      run = null;
    }
  }
  if (run) {
    // merge a run that wraps the seam
    if (runs.length && runs[0][0] === 0) runs[0] = [...run, ...runs[0]];
    else runs.push(run);
  }
  for (const indices of runs) {
    if (indices.length < 4) continue;
    for (const side of [-1, 1]) {
      const geo = stripGeometry(
        indices,
        false,
        (i) => lateral(i, side * halfWidth, 0.04),
        (i) => lateral(i, side * (halfWidth + KERB_WIDTH), 0.02),
        (i, k) => (layout.kerbColors ?? ["#e0362c", "#f6f3ea"])[k % 2],
        true
      );
      group.add(new THREE.Mesh(geo, flatMat));
    }
  }

  // Walls at the physics boundary, with an accent cap stripe
  const wallColor = new THREE.Color(theme.wall);
  const accent = new THREE.Color(theme.accent);
  if (layout.barrierStyle === "spa") addSpaBarriers(group, samples);
  else for (const side of [-1, 1]) {
    const wallRuns = [];
    if (!runoff.zones.length) wallRuns.push({ indices: allIdx, closed: true });
    else {
      let indices = [];
      for (let i = 0; i < n; i++) {
        const s=samples[i],q=samples[(i+1)%n];
        const rail=(sample,offset)=>({x:sample.pos.x+sample.normal.x*(sample.bound+offset)*side,
          z:sample.pos.z+sample.normal.z*(sample.bound+offset)*side});
        if (runoff.opening(s.dist, side) || runoff.opening(q.dist, side) ||
            [-.4,0,.4].some(offset=>runoff.intersects(rail(s,offset),rail(q,offset)))) {
          if (indices.length > 1) wallRuns.push({ indices, closed: false });
          indices = [];
        } else {
          if (!indices.length) indices.push(i);
          indices.push((i + 1) % n);
        }
      }
      if (indices.length > 1) wallRuns.push({ indices, closed: false });
    }
    for (const run of wallRuns) {
      const wallGeo = stripGeometry(
        run.indices,
        run.closed,
        (i) => lateral(i, side * samples[i].bound),
        (i) => lateral(i, side * samples[i].bound, WALL_HEIGHT),
        () => wallColor
      );
      const wall = new THREE.Mesh(
        wallGeo,
        new THREE.MeshLambertMaterial({
          vertexColors: true,
          side: THREE.DoubleSide,
        })
      );
      wall.castShadow = true;
      group.add(wall);
      const capGeo = stripGeometry(
        run.indices,
        run.closed,
        (i) => lateral(i, side * (samples[i].bound - 0.18), WALL_HEIGHT),
        (i) => lateral(i, side * (samples[i].bound + 0.18), WALL_HEIGHT),
        () => accent
      );
      group.add(new THREE.Mesh(capGeo, flatMat));
    }
  }

  // Bridge dressing where the track is elevated: side skirts and pillars
  const elevated = samples.some((s) => s.lift > 0.5);
  if (elevated) {
    const skirtIdx = allIdx.filter((i) => samples[i].lift > 0.15);
    for (const side of [-1, 1]) {
      const geo = stripGeometry(
        skirtIdx,
        false,
        (i) => lateral(i, side * (halfWidth + 0.2), -1.1),
        (i) => lateral(i, side * (halfWidth + 0.2), 0.05),
        () => "#c9c4b8"
      );
      group.add(
        new THREE.Mesh(
          geo,
          new THREE.MeshLambertMaterial({
            vertexColors: true,
            side: THREE.DoubleSide,
          })
        )
      );
    }
    // Deck underside so the bridge is solid when seen from the road below
    const underGeo = stripGeometry(
      skirtIdx,
      false,
      (i) => lateral(i, halfWidth + 0.2, -1.1),
      (i) => lateral(i, -(halfWidth + 0.2), -1.1),
      () => "#a8a294"
    );
    group.add(
      new THREE.Mesh(
        underGeo,
        new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
      )
    );

    const pillarMat = new THREE.MeshLambertMaterial({ color: 0xb9b2a4 });
    for (let i = 0; i < n; i += 7) {
      const s = samples[i];
      if (s.lift < 1.6) continue;
      // never drop a pillar onto the road passing underneath
      let clear = true;
      for (let j = 0; j < n; j++) {
        if (Math.min(Math.abs(i - j), n - Math.abs(i - j)) < 25) continue;
        const dx = s.pos.x - samples[j].pos.x;
        const dz = s.pos.z - samples[j].pos.z;
        if (dx * dx + dz * dz < 14 * 14) {
          clear = false;
          break;
        }
      }
      if (!clear) continue;
      const h = s.lift - 0.8;
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(1.6, h, 1.6), pillarMat);
      pillar.position.set(s.pos.x, s.groundY + h / 2, s.pos.z);
      pillar.castShadow = true;
      group.add(pillar);
    }
  }

  // Start/finish: checkered line + gantry
  const start = samples[0];
  const checkerCanvas = document.createElement("canvas");
  checkerCanvas.width = 16;
  checkerCanvas.height = 2;
  const ctx = checkerCanvas.getContext("2d");
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 2; y++) {
      ctx.fillStyle = (x + y) % 2 ? "#16181f" : "#f7f4ec";
      ctx.fillRect(x, y, 1, 1);
    }
  const checkerTex = new THREE.CanvasTexture(checkerCanvas);
  checkerTex.magFilter = THREE.NearestFilter;
  const lineMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(layout.roadWidth, 1.6),
    new THREE.MeshLambertMaterial({ map: checkerTex })
  );
  lineMesh.rotation.order = "YXZ";
  lineMesh.rotation.y = Math.atan2(start.tangent.x, start.tangent.z);
  lineMesh.rotation.x = -Math.PI / 2;
  lineMesh.position.copy(start.pos).add(new THREE.Vector3(0, 0.03, 0));
  group.add(lineMesh);

  const gantry = new THREE.Group();
  const postMat = new THREE.MeshLambertMaterial({ color: 0x23262e });
  const beamMat = new THREE.MeshLambertMaterial({ color: theme.accent });
  const gw = halfWidth + 2;
  for (const side of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.5, 0.7), postMat);
    post.position.copy(lateral(0, side * gw, 3.25));
    post.castShadow = true;
    gantry.add(post);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(gw * 2 + 0.7, 1.1, 0.9), beamMat);
  beam.position.copy(start.pos).add(new THREE.Vector3(0, 6.2, 0));
  beam.rotation.y = Math.atan2(start.tangent.x, start.tangent.z);
  beam.castShadow = true;
  gantry.add(beam);
  group.add(gantry);

  // Spawn a few meters before the line so the first crossing starts the lap
  const spawnIndex = n - 5;
  const spawn = {
    position: samples[spawnIndex].pos.clone(),
    heading: Math.atan2(
      samples[spawnIndex].tangent.x,
      samples[spawnIndex].tangent.z
    ),
    index: spawnIndex,
  };

  return { group, samples, length, halfWidth, spawn, layout, runoff };
}
