import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildTrack } from "../src/track/builder.js";
import { trackById } from "../src/track/layouts.js";
import { makeGroundHeight } from "../src/track/terrain.js";
import { roadGroundHeight } from "../src/track/heightfield.js";
import { createSceneryContext } from "../src/track/scenery/helpers.js";
import { footprintClear } from "../src/track/scenery/bahrain-detail.js";
import { desertSites } from "../src/track/scenery/desert-env-sites.js";
import { addDesertEnvironments } from "../src/track/scenery/desert-environments.js";

const widths = JSON.parse(readFileSync(new URL("../public/race/widths/profiles.json", import.meta.url)));

function context(id) {
  const layout = { ...trackById(id), widthCm: widths[id] };
  const track = buildTrack(layout);
  const ground = makeGroundHeight(track.samples);
  const heightAt = roadGroundHeight(track.samples, ground, track.halfWidth);
  const ctx = createSceneryContext(layout, track, { heightAt });
  Object.assign(ctx, { quality: "low", qualityGroups: [], assets: [] });
  layout.detailScenery(ctx);
  return ctx;
}

function separated(a, b) {
  const span = (s, axis) => Math.abs(s.tangent.dot(axis))*s.halfLength + Math.abs(s.normal.dot(axis))*s.halfDepth;
  return [a.tangent, a.normal, b.tangent, b.normal].some(axis =>
    Math.abs((b.x-a.x)*axis.x + (b.z-a.z)*axis.z) > span(a,axis) + span(b,axis));
}

function inside(f, p) {
  const x = p.x-f.x, z = p.z-f.z;
  return Math.abs(x*f.tangent.x + z*f.tangent.z) <= f.halfLength+.001 &&
    Math.abs(x*f.normal.x + z*f.normal.z) <= f.halfDepth+.001;
}

// Require each whole box or quad to fit *one* clear rectangle. Testing
// vertices independently would let a face bridge the road between two sites.
function verifyPrimitives(root) {
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  const sites = root.userData.sites;
  root.updateMatrixWorld(true);
  root.traverse(o => {
    if (!o.geometry) return;
    const attr = o.geometry.attributes.position;
    const size = o.isInstancedMesh ? attr.count : o.isPoints ? 1 : 4;
    for (let i = 0; i < (o.count ?? 1); i++) {
      if (o.isInstancedMesh) {
        o.getMatrixAt(i, m);
        m.premultiply(o.matrixWorld);
      } else m.copy(o.matrixWorld);
      for (let j = 0; j < attr.count; j += size) {
        p.fromBufferAttribute(attr, j).applyMatrix4(m);
        const site = sites.find(f => inside(f, p));
        for (let k = j; k < j+size; k++) {
          p.fromBufferAttribute(attr, k).applyMatrix4(m);
          if (!site || !inside(site, p) || !Number.isFinite(p.y)) {
            throw new Error(`${o.name} outside ${site?.name} at ${p.toArray()}`);
          }
        }
      }
    }
  });
}

function budget(root) {
  let draws = 0, triangles = 0, lights = 0;
  root.traverseVisible(o => {
    if (o.isLight) lights++;
    if (o.geometry) draws++;
    if (o.isMesh) triangles += (o.count ?? 1) * o.geometry.index.count / 3;
  });
  return { draws, triangles, lights };
}

describe("desert environment additions", () => {
  for (const id of ["bahrain", "qatar"]) it(`fits the ${id} scenery, walls and render budgets in both tiers`, () => {
    const ctx = context(id);
    const landmarks = ctx.group.children.map(o => o.userData.footprint).filter(Boolean).map(f => ({
      ...f, tangent: new THREE.Vector3(...f.tangent), normal: new THREE.Vector3(...f.normal),
    }));
    const oldSamples = JSON.stringify(ctx.samples);
    const root = addDesertEnvironments(ctx);
    expect(JSON.stringify(ctx.samples)).toBe(oldSamples);
    const { sites } = root.userData;
    const road = { samples: ctx.samples.map(s => ({
      pos: s.pos, bound: Math.max(s.bound, s.leftBound ?? 0, s.rightBound ?? 0, s.pitSide ? s.halfWidth+14 : 0),
    })) };
    for (const f of sites) {
      expect(footprintClear(road, f.x, f.z, f.tangent, f.normal, f.halfLength, f.halfDepth, 2.99), f.name).toBe(true);
      expect(landmarks.every(other => separated(f, other)), f.name).toBe(true);
      landmarks.push(f);
    }
    const names = sites.map(f => f.name);
    if (id === "bahrain") {
      expect(names.filter(n => n === "University sails")).toHaveLength(3);
      expect(names).toEqual(expect.arrayContaining(["T4 flag field", "T4 limestone", "T13 limestone", "Victory sails"]));
    } else {
      expect(names).toEqual(expect.arrayContaining(["T1 tree canopy", "T2 open terrace", "T3 open terrace",
        "T12 outer bank", "T13 outer bank", "T14 outer bank", "T16 entry open terrace", "T16 exit open terrace"]));
    }
    expect(names.filter(n => n === "Floodlight").length).toBeGreaterThan(id === "qatar" ? 150 : 85);
    verifyPrimitives(root);
    const high = ctx.qualityGroups.at(-1);
    expect(high.parent).toBe(root);
    expect(high.visible).toBe(false);
    const low = budget(root);
    expect(low.draws).toBeLessThanOrEqual(5);
    expect(low.triangles).toBeLessThan(32000);
    high.visible = true;
    const full = budget(root);
    expect(full.lights).toBe(0);
    expect(full.draws).toBeLessThanOrEqual(9);
    expect(full.triangles).toBeGreaterThan(low.triangles);
    expect(full.triangles).toBeLessThan(52000);
  });

  it("rejects a long crossing segment and a wider wall even between sample points", () => {
    const tangent = new THREE.Vector3(1,0,0), normal = new THREE.Vector3(0,0,1);
    const samples = [[0,0],[50,0],[50,14],[-50,14],[-50,0]].map(([x,z], i) => ({
      pos: new THREE.Vector3(x,0,z), tangent, normal, bound: 4, dist: i*50,
    }));
    const ctx = createSceneryContext({ id: "qatar" }, { samples });
    const clear = offset => desertSites(ctx).reserve("test", 0, 1, offset, 20, 2);
    expect(clear(14)).toBeNull();
    expect(clear(30)).toBeTruthy();
    samples[2].leftBound = 16;
    expect(clear(30)).toBeNull();
  });

  it("does nothing on other layouts", () => {
    expect(addDesertEnvironments({ layout: { id: "jeddah" } })).toBeUndefined();
  });
});
