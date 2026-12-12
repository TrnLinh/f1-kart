import * as THREE from "three";
import { smoothRoadHeights } from "./profile.js";
import { addSpaBarriers, addBrakingBoards, fenceTexture } from "./spa-trackside.js";
import { createRunoffZones } from "./runoff.js";
import { roadHalfWidth, wallDistance } from "./sections.js";
import { addCornerVerges } from "./corner-verges.js";
import { racingSurface, racingKerbs, surfacePhoto } from "./race-surface.js";
import { addStartingGrid, fitPitWall } from "./grid.js";
import { eventCourse } from "./scenery/event-course.js";

// Tile length that divides the lap into a whole number of tiles, so the
// road texture's v coordinate wraps seamlessly at the start line.
export function roadTile(length, target = 16) {
  return length / Math.max(1, Math.round(length / target));
}

const SAMPLE_SPACING = 3; // meters between centerline samples
const WALL_HEIGHT = 1.0;
const BRIDGE_RAIL = 1.4; // wall hugs the road on elevated sections

export function circuitCurve(layout) {
  const pts = layout.points.map((p) => new THREE.Vector3(p[0], p[1], p[2]));
  if (layout.geography) {
    const heights = smoothRoadHeights(pts.map(p => p.y));
    pts.forEach((p, i) => { p.y = heights[i]; });
  }
  const curve = new THREE.CatmullRomCurve3(pts, true, "centripetal", 0.5);
  if (layout.geography) curve.arcLengthDivisions = pts.length * 12;
  return curve;
}

export function buildTrack(layout) {
  const curve = circuitCurve(layout);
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
      halfWidth: roadHalfWidth(layout, i/n),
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
  const P = curve.points.length;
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
    // The estimated widths change inside the previously reserved corridor.
    // Follow the local deck edge where the overpass runs tight to the road.
    s.bound = THREE.MathUtils.lerp(halfWidth + layout.boundary, s.halfWidth + BRIDGE_RAIL, rail);
  }

  const runoff = createRunoffZones(typeof layout.runoffZones === "function" ? layout.runoffZones(samples) : layout.runoffZones);

  const group = new THREE.Group();
  const theme = layout.theme;
  fitPitWall(layout, samples, length);
  addCornerVerges(group, layout, samples);

  // --- geometry helper: quad strip between two rails of vertices ---
  function stripGeometry(indices, closed, vertA, vertB, colorAt, vAt = null) {
    const list = closed ? [...indices, indices[0]] : indices;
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
  const flatMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  group.add(racingSurface(layout, samples, length, roadTile(length, 3.3)), racingKerbs(layout, samples));

  // Edge lines
  for (const side of [-1, 1]) {
    const geo = stripGeometry(
      allIdx,
      true,
      (i) => lateral(i, side * (samples[i].halfWidth - 0.2), 0.018),
      (i) => lateral(i, side * samples[i].halfWidth, 0.018),
      () => "#e7e6dc"
    );
    const stripe = new THREE.Mesh(geo, flatMat);
    stripe.receiveShadow = true;
    group.add(stripe);
  }

  // Walls at the physics boundary, with an accent cap stripe
  const wallColor = new THREE.Color(theme.wall);
  const accent = new THREE.Color(theme.accent);
  const bespoke = layout.barrierStyle === "spa";
  const dress = eventCourse(group, layout, samples);
  const addFencing = typeof window !== "undefined" && !bespoke &&
    !["bahrain", "jeddah"].includes(layout.id);
  const fenceMat = addFencing ? new THREE.MeshBasicMaterial({
    map: fenceTexture(), side: THREE.DoubleSide, transparent: true, opacity: .68, depthWrite: false,
  }) : null;
  const concrete = bespoke ? null : surfacePhoto("concrete");
  if (bespoke) addSpaBarriers(group, samples);
  for (const side of [-1, 1]) {
    if (bespoke) {
      dress?.addWalls(side, { indices: allIdx, closed: true });
      continue;
    }
    const wallPoint = (i, offset, height) =>
      lateral(i, side * (wallDistance(samples[i], side) + offset), height);
    const wallRuns = [];
    if (!runoff.zones.length) wallRuns.push({ indices: allIdx, closed: true });
    else {
      let indices = [];
      for (let i = 0; i < n; i++) {
        const s=samples[i],q=samples[(i+1)%n];
        if (runoff.opening(s.dist, side) || runoff.opening(q.dist, side) ||
            [-.4,0,.4].some(offset=>runoff.intersects(wallPoint(i,offset,0),wallPoint((i+1)%n,offset,0)))) {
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
      dress?.addWalls(side, run);
      const wallGeo = stripGeometry(
        run.indices,
        run.closed,
        (i) => wallPoint(i, 0, -0.45),
        (i) => wallPoint(i, 0, WALL_HEIGHT),
        () => wallColor,
        (_, k) => k * spacing / 3.2
      );
      const wall = new THREE.Mesh(
        wallGeo,
        new THREE.MeshLambertMaterial({
          vertexColors: true,
          map: concrete,
          side: THREE.DoubleSide,
        })
      );
      wall.castShadow = wall.receiveShadow = true;
      group.add(wall);
      const capGeo = stripGeometry(
        run.indices,
        run.closed,
        (i) => wallPoint(i, -.12, WALL_HEIGHT),
        (i) => wallPoint(i, .22, WALL_HEIGHT),
        () => accent
      );
      group.add(new THREE.Mesh(capGeo, flatMat));
      if (addFencing) {
        // Leave the Fairmont portals, hairpin retaining walls and sea gallery
        // open. Split *within* existing runs, never across a refuge opening.
        const runs = layout.id === "monaco" ?
          [[0,640], [728,1060], [1810,2260], [2300,2810], [2950,length]].map(([from,to]) =>
            run.indices.filter((i,j) => {
              const station = i === 0 && j > 0 ? length : samples[i].dist;
              return station >= from && station <= to;
            })) :
          [run.indices];
        for (const indices of runs) {
          if (indices.length < 2) continue;
          const loop = run.closed && indices.length === n;
          const mesh = stripGeometry(indices, loop, i => wallPoint(i, .18, 1),
            i => wallPoint(i, .32, 3.76), () => 0xffffff, (_, k) => k*spacing/2.8);
          group.add(new THREE.Mesh(mesh, fenceMat));
          const cord = stripGeometry(indices, loop, i => wallPoint(i, .32, 3.72),
            i => wallPoint(i, .32, 3.79), () => 0x626b71);
          group.add(new THREE.Mesh(cord, flatMat));
          const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(.085, 2.94, .085),
            new THREE.MeshStandardMaterial({ color: 0x50555b }), Math.ceil(indices.length/2));
          const dummy = new THREE.Object3D();
          for (let j = 0; j < indices.length; j += 2) {
            dummy.position.copy(wallPoint(indices[j], .25, 2.4));
            dummy.updateMatrix();
            posts.setMatrixAt(j/2, dummy.matrix);
          }
          group.add(posts);
        }
      }
    }
  }
  dress?.finish();
  if (!bespoke && !runoff.zones.length && typeof window !== "undefined") addBrakingBoards(group, samples);

  // Bridge dressing where the track is elevated: side skirts and pillars
  const elevated = samples.some((s) => s.lift > 0.5);
  if (elevated) {
    const skirtIdx = allIdx.filter((i) => samples[i].lift > 0.15);
    for (const side of [-1, 1]) {
      const geo = stripGeometry(
        skirtIdx,
        false,
        (i) => lateral(i, side * (samples[i].halfWidth + 1.4), -1.1),
        (i) => lateral(i, side * (samples[i].halfWidth + 1.4), 0.01),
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
      (i) => lateral(i, samples[i].halfWidth + 1.4, -1.1),
      (i) => lateral(i, -(samples[i].halfWidth + 1.4), -1.1),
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

  const setLights = typeof window === "undefined" ? null : addStartingGrid(group, layout, samples);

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

  return { group, samples, length, halfWidth, spawn, layout, runoff, setLights };
}
