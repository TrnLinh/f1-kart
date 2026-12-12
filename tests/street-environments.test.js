import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { TRACKS } from "../src/track/layouts.js";
import { buildTrack } from "../src/track/builder.js";
import { createTerrain } from "../src/track/terrain.js";
import { createSceneryContext } from "../src/track/scenery/helpers.js";
import { footprintClear } from "../src/track/scenery/monaco-detail.js";
import { rectanglesOverlap } from "../src/track/scenery/monaco-city.js";
import { addStreetEnvironments } from "../src/track/scenery/street-environments.js";

const minimums = {
  monaco: { "Recessed Riviera loggias":1900, "Retractable canvas sunshades":400,
    "Port Hercule marquee roofs":25, "Port Hercule umbrella pines":15 },
  singapore: { "CBD curtain walls":45, "Longitudinal lighting trusses":260,
    "Rain trees along the promenade":180, "Promenade fan village":40 },
  jeddah: { "Corniche apartment glazing":20, "Corniche date palms":140,
    "Corniche hospitality fins":240, "Forecourt mast lighting":48,
    "Waterfront arcades":44, "Copper-blue dome and cupolas":2 },
};

// Project the *uploaded* geometry in the yaw frame. Removing heading before
// projecting keeps long trusses tight while including pitch, roll, non-unit
// meshes (arches, trees) and any off-centre geometry in the extents.
function footprint(mesh, i) {
  const world = new THREE.Matrix4();
  mesh.getMatrixAt(i,world);
  world.premultiply(mesh.matrixWorld);
  const angle = Math.atan2(-world.elements[2],world.elements[0]);
  const aligned = new THREE.Matrix4().makeRotationY(-angle).multiply(world);
  const rect = mesh.geometry.boundingBox.clone().applyMatrix4(aligned);
  const center = rect.getCenter(new THREE.Vector3()).applyAxisAngle(new THREE.Vector3(0,1,0),angle);
  const size = rect.getSize(new THREE.Vector3());
  return { x:center.x,z:center.z,w:size.x,d:size.z,angle };
}

function reservations(data) {
  if (data.singaporeStands) {
    const sites = data.singaporeStands.map(s => ({
      x:s.center[0], z:s.center[2], w:s.length+3, d:14, angle:s.angle,
    }));
    for (const feature of data.singaporeBayfront.features) {
      const size = 2*(feature.radius ?? feature.outerRadius);
      for (const [x,,z] of feature.path ?? [feature.center]) {
        sites.push({ x,z,w:size,d:size,angle:0,kind:feature.name });
      }
    }
    return sites;
  }
  if (data.jeddahFootprints) return data.jeddahFootprints;
  const x = data.monacoRunoff.polygon.map(p => p[0]);
  const z = data.monacoRunoff.polygon.map(p => p[2]);
  return [
    ...data.monacoFootprints.filter(p => p.landmark),
    ...data.monacoLandmarks.flatMap(l => l.footprints ?? []),
    ...data.monacoYachts.map(p => ({ x:p.x,z:p.z,w:p.beam*1.04,d:p.length,angle:p.angle,kind:"yacht" })),
    // A box enclosing the entire active Nouvelle Chicane escape is
    // deliberately stricter than checking only the edges of the polygon.
    { x:(Math.max(...x)+Math.min(...x))/2, z:(Math.max(...z)+Math.min(...z))/2,
      w:Math.max(...x)-Math.min(...x), d:Math.max(...z)-Math.min(...z), angle:0 },
  ];
}

describe("street environment", () => {
  it("leaves all other circuit contexts untouched", () => {
    for (const layout of TRACKS.filter(t => !minimums[t.id])) {
      const ctx = { layout };
      expect(addStreetEnvironments(ctx)).toBeUndefined();
      expect(Object.keys(ctx)).toEqual(["layout"]);
    }
  });

  it.each(Object.keys(minimums))("%s: real batches clear the entire closed road, refuge and stands", id => {
    const layout = TRACKS.find(t => t.id === id);
    const track = buildTrack(layout);
    const ctx = createSceneryContext(layout,track,createTerrain(track,layout.theme));
    Object.assign(ctx, { assets:[], qualityGroups:[], quality:"low" });
    layout.detailScenery(ctx);
    const previous = ctx.qualityGroups.length;
    const root = addStreetEnvironments(ctx);
    expect(ctx.qualityGroups).toHaveLength(previous+1);
    const detail = ctx.qualityGroups.at(-1);
    expect(detail.visible).toBe(false);
    for (const [name,count] of Object.entries(minimums[id])) {
      const mesh = root.getObjectByName(name);
      expect(mesh?.parent,name).toBe(root);
      expect(mesh.count,name).toBeGreaterThanOrEqual(count);
    }
    detail.visible = true;
    expect(detail.children.length).toBeGreaterThan(0);
    root.updateMatrixWorld(true);
    const data = ctx.group.userData, tunnel = data.monacoTunnel;
    const samples = track.samples.map((s,i) => ({
      pos:s.pos,
      bound:Math.max(s.bound,s.leftBound ?? 0,s.rightBound ?? 0,
        tunnel && i >= tunnel.entry && i <= tunnel.exit ? tunnel.innerWidth/2+1 : 0),
    }));
    if (!tunnel) expect(samples.some((s,i) => s.bound > track.samples[i].bound)).toBe(true);
    const sites = reservations(data);
    let calls = 0, triangles = 0;
    const conflicts = [];
    root.traverse(mesh => {
      if (mesh.isGroup) return;
      expect(mesh.isInstancedMesh).toBe(true);
      expect(mesh.castShadow).toBe(false);
      expect(mesh.instanceMatrix.array.every(Number.isFinite)).toBe(true);
      mesh.geometry.computeBoundingBox();
      triangles += mesh.count*(mesh.geometry.index?.count ?? mesh.geometry.attributes.position.count)/3;
      calls++;
      for (let i=0; i<mesh.count; i++) {
        const p = footprint(mesh,i);
        // Independent segment/edge distance test, including all branch
        // returns, intervening street widths and the last-to-first segment.
        if (!footprintClear(samples,p.x,p.z,p.w,p.d,p.angle,.4)) conflicts.push([mesh.name,i,"road"]);
        for (const q of sites) {
          if (Math.max(Math.abs(q.x-p.x),Math.abs(q.z-p.z)) > (q.w+q.d+p.w+p.d)/2+1) continue;
          if (rectanglesOverlap(p,q,.1)) conflicts.push([mesh.name,i,q.kind ?? q.landmark ?? "reserved"]);
        }
      }
    });
    expect(conflicts).toEqual([]);
    expect(calls).toBeLessThanOrEqual(12);
    expect(triangles).toBeLessThan(90000);
  }, 30000);
});
