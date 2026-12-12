import { beforeAll, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { ChaseCamera } from "../src/chaseCamera.js";
import { buildTrack } from "../src/track/builder.js";
import { trackById } from "../src/track/layouts.js";
import { rasterHeightAt, roadGroundHeight } from "../src/track/heightfield.js";
import { createSceneryContext } from "../src/track/scenery/helpers.js";
import { footprintClear } from "../src/track/scenery/interlagos-foundations.js";
import { silverstoneParcelContains, silverstoneParcelsOverlap } from "../src/track/scenery/silverstone-photo-landmarks.js";
import { addGrandPrixEnvironments } from "../src/track/scenery/grand-prix-environments.js";

const profiles = JSON.parse(readFileSync(new URL("../public/race/widths/profiles.json", import.meta.url)));
const views = {
  // Name, expected X/Z, approach on the built spline, height above platform.
  silverstone: [
    ["Brooklands clubhouse", -190, -610, 1560, 11],
    ["National pits and timing box", 28, -678, 2450, 9],
    ["National Pits Straight", -84, -772, 2400, 10],
    ["Luffield", -406, -467, 2050, 9],
  ],
  cota: [
    ["Turn 1 Stars and Stripes", -271, 542, 110, 27],
    ["Turn 6 Lone Star", 214, -118, 1020, 26],
    ["Back straight RV viewing deck", 381, -414, 2700, 7],
    ["Grand Plaza wheel", -383, -121, 3740, 30],
  ],
  interlagos: [
    ["Senna S D", -91, 653, 162, 10],
    ["Caixa d'água", -335, 35, 3760, 32],
    ["Subida dos Boxes flag", -187, 165, 4000, 20],
    ["Junção twins", -332, -515, 3320, 52],
  ],
};

// Same raster diagonal and vertical bias as the displayed terrain. No
// browser renderer or synthetic flat ground in the contact assertions.
function displayedGround(ctx, x, z) {
  const { minX, minZ, cellSize } = ctx.layout.geography.terrain;
  const step = cellSize / ctx.layout.terrainOptions.refinement;
  const a = (x - minX) / step, b = (z - minZ) / step;
  const u = a - Math.floor(a), v = b - Math.floor(b);
  const h = (i, j) => ctx.groundAt(x + (i - u) * step, z + (j - v) * step) - .15;
  return u + v <= 1 ? h(0, 0) * (1 - u - v) + h(1, 0) * u + h(0, 1) * v :
    h(1, 1) * (u + v - 1) + h(1, 0) * (1 - v) + h(0, 1) * (1 - u);
}

describe.each(Object.keys(views))("%s Grand Prix environment", id => {
  let ctx, root, sites, detail;
  beforeAll(() => {
    const layout = { ...trackById(id), widthCm: profiles[id] };
    const track = buildTrack(layout);
    const heightAt = roadGroundHeight(track.samples, rasterHeightAt(layout.geography.terrain), track.halfWidth);
    ctx = createSceneryContext(layout, track, { heightAt });
    Object.assign(ctx, { quality: "low", qualityGroups: [], assets: [] });
    layout.detailScenery(ctx);
    const oldChildren = [...ctx.group.children];
    addGrandPrixEnvironments(ctx);
    expect(ctx.group.children.slice(0, -1)).toEqual(oldChildren);
    root = ctx.group.children.at(-1);
    detail = ctx.qualityGroups.at(-1);
    sites = root.userData.sites;
  }, 20000);

  it("keeps the named features in the chase and onboard approach frusta", () => {
    for (const [name, x, z, station, height] of views[id]) {
      const site = sites.find(p => p.name === name);
      expect(site, name).toBeDefined();
      expect(Math.hypot(site.x - x, site.z - z), name).toBeLessThan(4);
      const s = ctx.samples[Math.round(station / ctx.samples[1].dist)];
      const heading = Math.atan2(s.tangent.x, s.tangent.z);
      for (const onboard of [false, true]) {
        const camera = new THREE.PerspectiveCamera(60, 16 / 9, .3, 3000);
        const chase = new ChaseCamera(camera);
        chase.onboard = onboard;
        chase.snapTo(s.pos, heading);
        chase.update(s.pos, heading, 62, .016, -Math.atan(s.grade));
        camera.updateMatrixWorld();
        const screen = new THREE.Vector3(site.x, site.y + height, site.z).project(camera);
        expect(Math.max(Math.abs(screen.x), Math.abs(screen.y), Math.abs(screen.z)), name).toBeLessThan(1);
      }
    }
    const counts = {
      silverstone: { "Village B": 1, Woodcote: 1, Chapel: 1, "Stowe hospitality": 1, "Vale lawn": 7 },
      cota: { "Back straight RV": 50, "Turn 1 lawn": 5, "Grand Plaza marquee": 4,
        "Turn 6": 1, "Turn 9 crest": 2, "Turn 15 stadium": 1, "Turn 15 exit": 1, "Turn 19": 1 },
      interlagos: { "Reta Oposta G": 8, "Arquibancada A": 6, "Junção twins": 2,
        "Curva do Sol R": 3, "São Paulo apartments": 36 },
    };
    for (const [name, n] of Object.entries(counts[id])) {
      expect(sites.filter(p => p.name === name).length, name).toBeGreaterThanOrEqual(n);
    }
  });

  it("clears every road segment, both wall flares, pit apron and retained landmarks", () => {
    const samples = ctx.samples.map(s => ({ pos: s.pos, bound: Math.max(s.bound,
      s.leftBound ?? 0, s.rightBound ?? 0, s.halfWidth + (s.pitSide ? 14 : 0)) }));
    const data = ctx.group.userData;
    const keep = [...(data.silverstonePhotoReview?.footprints ?? [])];
    for (const { pose, length, depth } of data[id].landmarks ?? []) {
      keep.push({ ...pose, angle: Math.atan2(-pose.tz, pose.tx), w: length, d: depth });
    }
    for (const p of data.interlagosPlacements ?? []) keep.push({ ...p, w: p.width, d: p.depth });
    for (const p of sites) {
      const c = Math.cos(p.angle), s = Math.sin(p.angle);
      const clear = footprintClear({ samples }, p.x, p.z, { x: c, z: -s }, { x: s, z: c }, p.w/2, p.d/2, 5.99);
      expect(clear, p.name).toBe(true);
      expect(keep.some(q => silverstoneParcelsOverlap(p, q, .74)), p.name).toBe(false);
      keep.push(p);
    }
    const crowd = root.getObjectByName("Race weekend spectators").geometry.attributes.position;
    for (let i = 0; i < crowd.count; i += 4) {
      const from = new THREE.Vector3().fromBufferAttribute(crowd, i);
      const to = new THREE.Vector3().fromBufferAttribute(crowd, i + 2);
      // Includes the people on existing terraces, outside the new sites.
      const site = keep.find(p => silverstoneParcelContains(p, from.x, from.z, .01) &&
        silverstoneParcelContains(p, to.x, to.z, .01));
      expect(site).toBeDefined();
      if (site.name?.endsWith(" lawn")) {
        for (const v of [from, to]) {
          const clearance = v.y - displayedGround(ctx, v.x, v.z);
          expect(clearance).toBeGreaterThan(-.5);
          expect(clearance).toBeLessThan(.15);
        }
      }
    }
  });

  it("does not screen the retained Wing, observation deck or pit control block", () => {
    const data = ctx.group.userData;
    let station, target;
    if (id === "silverstone") {
      const { pose } = data.silverstone.landmarks.find(l => l.name === "Wing");
      station = 4916;
      target = new THREE.Vector3(pose.x, pose.y + 13, pose.z);
    } else if (id === "cota") {
      const { pose } = data.cota.landmarks.find(l => l.name.includes("Observation tower"));
      station = 412;
      target = new THREE.Vector3(pose.x + 27, pose.y + 70, pose.z);
    } else {
      const control = data.interlagosPlacements.find(p => p.width === 19 && p.depth === 21);
      station = 12;
      target = new THREE.Vector3(control.x, control.y + 13, control.z);
    }
    const eye = ctx.samples[Math.round(station / ctx.samples[1].dist)].pos.clone();
    eye.y += 1.43;
    const ray = new THREE.Raycaster(eye, target.clone().sub(eye).normalize(), 0, eye.distanceTo(target));
    root.updateMatrixWorld(true);
    expect(ray.intersectObject(root).map(hit => hit.object.name)).toEqual([]);
  });

  it("grounds actual instances and contains the moving wheel and flag geometry", () => {
    const flags = root.children.filter(o => o.name.endsWith("race flag"));
    expect(flags).toHaveLength(id === "cota" ? 2 : 1);
    const cloth = flags[0].geometry.attributes.position;
    const before = cloth.getZ(24);
    for (const update of ctx.updaters) update(1.9);
    expect(cloth.getZ(24)).not.toBeCloseTo(before, 3);
    if (id === "cota") expect(root.getObjectByName("Grand Plaza wheel").children[0].rotation.z).toBeGreaterThan(0);
    root.updateMatrixWorld(true);
    const grounded = new Set();
    const m = new THREE.Matrix4(), corner = new THREE.Vector3();
    root.traverse(mesh => {
      if (!mesh.isMesh || mesh.name === "Race weekend spectators") return;
      const attr = mesh.geometry.attributes.position;
      for (let i = 0; i < (mesh.count ?? 1); i++) {
        if (mesh.isInstancedMesh) {
          mesh.getMatrixAt(i, m);
          m.premultiply(mesh.matrixWorld);
        } else m.copy(mesh.matrixWorld);
        const centre = new THREE.Vector3().setFromMatrixPosition(m);
        const p = sites.find(q => silverstoneParcelContains(q, centre.x, centre.z, .01));
        if (!p) throw Error(`Unreserved ${mesh.name} instance ${i}`);
        let bottom = Infinity;
        for (let j = 0; j < attr.count; j++) {
          corner.fromBufferAttribute(attr, j).applyMatrix4(m);
          if (!Number.isFinite(corner.y) || !silverstoneParcelContains(p, corner.x, corner.z, .01)) {
            throw Error(`${p.name} overflow in ${mesh.name} instance ${i}`);
          }
          bottom = Math.min(corner.y, bottom);
        }
        if (bottom < p.y - .1) {
          const ground = displayedGround(ctx, centre.x, centre.z);
          if (bottom <= ground) grounded.add(p);
          // Each individual stand footing must bite into its own local
          // triangle, even at the downhill end of a steep set of seats.
          if (Math.abs(m.elements[5] - 1.12) < .001 && Math.abs(Math.hypot(m.elements[0], m.elements[2]) - .85) < .001) {
            expect(bottom, p.name).toBeLessThan(ground);
            expect(bottom + 1.12, p.name).toBeGreaterThan(ground);
          }
        }
      }
    });
    expect(sites.filter(p => !p.name.endsWith(" lawn") && !grounded.has(p)).map(p => p.name)).toEqual([]);
  });

  it("keeps the crowd in low and switches only trim within budget", () => {
    const measure = () => {
      let calls = 0, triangles = 0;
      root.traverseVisible(mesh => {
        if (!mesh.isMesh) return;
        calls++;
        triangles += (mesh.count ?? 1) * mesh.geometry.index.count / 3;
      });
      return { calls, triangles };
    };
    expect(detail.visible).toBe(false);
    const crowd = root.getObjectByName("Race weekend spectators");
    expect(crowd.parent).toBe(root);
    expect(crowd.geometry.index.count).toBeGreaterThan(2500);
    const low = measure();
    detail.visible = true;
    const high = measure();
    detail.visible = false;
    expect(measure()).toEqual(low);
    expect(high.triangles).toBeGreaterThan(low.triangles);
    expect(low.triangles).toBeLessThan(19000);
    expect(low.calls).toBeLessThanOrEqual(16);
    expect(high.triangles).toBeLessThan(30000);
    expect(high.calls).toBeLessThanOrEqual(26);
  });
});

it("leaves unrelated layouts untouched", () => {
  const ctx = { layout: { id: "spa" } };
  addGrandPrixEnvironments(ctx);
  expect(Object.keys(ctx)).toEqual(["layout"]);
});
