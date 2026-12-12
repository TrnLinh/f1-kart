import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { TRACKS } from "../src/track/layouts.js";
import { buildTrack } from "../src/track/builder.js";
import { KERB_WIDTH, wallDistance } from "../src/track/sections.js";
import { makeGroundHeight } from "../src/track/terrain.js";
import { roadGroundHeight, rasterHeightAt } from "../src/track/heightfield.js";
import { createSceneryContext } from "../src/track/scenery/helpers.js";
import { addEdgePaint } from "../src/track/scenery/edge-paint.js";
import { addParkBanks, addWoodland } from "../src/track/scenery/park-environments.js";
import { grandstandCrowds } from "../src/track/scenery/gp-env-raceday.js";
import { silverstoneParcelClear, silverstoneParcelsOverlap } from "../src/track/scenery/silverstone-photo-landmarks.js";

const widths = JSON.parse(readFileSync(new URL("../public/race/widths/profiles.json", import.meta.url)));
function build(layout) {
  return buildTrack({ ...layout, widthCm: widths[layout.id] });
}
function corridor(track) {
  return track.samples.map(s => ({pos:s.pos,bound:Math.max(
    wallDistance(s,-1),wallDistance(s,1),s.pitSide ? s.halfWidth+14 : 0,
  )}));
}

describe("Event surroundings", () => {
  it.each(TRACKS)("$name: hangs sector boards above the road and leaves the escape route open", layout => {
    const track = build(layout);
    const wraps = track.group.getObjectByName("Event wraps and bridge faces");
    const positions = wraps.geometry.attributes.position;
    expect(positions.count).toBeGreaterThan(track.samples.length);
    expect(positions.count).toBeLessThan(track.samples.length*9);
    expect(positions.array.every(Number.isFinite)).toBe(true);
    const portals = track.group.getObjectByName("Sector trusses")?.userData.portals ?? [];
    if (layout.id === "monaco") {
      expect(portals).toHaveLength(0);
      for (let i=0; i<positions.count; i+=4) {
        const a = new THREE.Vector3().fromBufferAttribute(positions,i);
        const b = new THREE.Vector3().fromBufferAttribute(positions,i+2);
        if (track.runoff.intersects(a,b)) throw Error(`Panel bridges escape at ${a.toArray()}`);
      }
    } else {
      expect(portals.length).toBeGreaterThanOrEqual(2);
      const road = corridor(track);
      for (const {feet, clearance, title} of portals) {
        expect(clearance).toBeGreaterThan(6);
        for (const {x,z} of feet) {
          // Enclose the 0.98 x 1.56 m base whatever its orientation.
          expect(silverstoneParcelClear(road,{x,z,angle:0,w:1.86,d:1.86},.05),title).toBe(true);
        }
      }
    }

    const ctx = createSceneryContext(layout,track);
    const before = track.samples.map(s => [s.halfWidth,s.leftSurface,s.rightSurface,s.leftBound,s.rightBound]);
    addEdgePaint(ctx);
    expect(track.samples.map(s => [s.halfWidth,s.leftSurface,s.rightSurface,s.leftBound,s.rightBound])).toEqual(before);
    if (layout.id === "monaco") return expect(ctx.group.children).toHaveLength(0);
    const paint = ctx.group.getObjectByName("Race weekend edge paint");
    const pos = paint.geometry.attributes.position;
    // The first vertex of each paint run must be beyond a kerb, never in
    // the road or on an elevated deck. Match the real loaded width profile.
    const keys = new Set();
    const key = (x,z) => `${Math.fround(x)},${Math.fround(z)}`;
    for (const s of track.samples) {
      if (s.lift) continue;
      for (const side of [-1,1]) {
        const edge = s.pos.clone().addScaledVector(s.normal,side*(s.halfWidth+KERB_WIDTH+.08));
        keys.add(key(edge.x,edge.z));
      }
    }
    const bands = layout.id === "qatar" ? 3 : 1;
    for (let i=0; i<pos.count; i+=4*bands) {
      const match = keys.has(key(pos.getX(i),pos.getZ(i)));
      const continuation = i > 0 && pos.getX(i-3) === pos.getX(i) && pos.getZ(i-3) === pos.getZ(i);
      if (!match && !continuation) throw Error(`Disconnected paint at vertex ${i}`);
    }
    expect(ctx.group.children).toHaveLength(1);
  });

  it.each(["monza","suzuka","spa"])("%s: terraces, flags and tree belts clear every track branch", id => {
    const track = build(TRACKS.find(t => t.id === id));
    const layout = track.layout, field = layout.geography.terrain;
    const base = field ? rasterHeightAt(field) : makeGroundHeight(track.samples);
    const heightAt = roadGroundHeight(track.samples,base,track.halfWidth);
    const ctx = createSceneryContext(layout,track,{heightAt});
    ctx.qualityGroups = [];
    ctx.crowd = grandstandCrowds(ctx,ctx.group);
    addParkBanks(ctx);
    ctx.crowd.finish();
    addWoodland(ctx);
    const sites = ctx.group.getObjectByName("Trackside spectator banks").userData.sites;
    const road = corridor(track);
    expect(new Set(sites.map(p => p.name)).size).toBeGreaterThanOrEqual(6);
    sites.forEach((p,i) => {
      expect(silverstoneParcelClear(road,p,2.95)).toBe(true);
      expect(sites.slice(0,i).some(q => silverstoneParcelsOverlap(p,q))).toBe(false);
    });
    const cloth = ctx.group.getObjectByName("Supporters' flags");
    const old = cloth.geometry.attributes.position.array.slice();
    ctx.updaters.forEach(update => update(.12));
    expect(cloth.geometry.attributes.position.array).not.toEqual(old);
    expect(ctx.group.getObjectByName("Race weekend spectators").material.map.isDataTexture).toBe(true);
    let calls = 0, trees = 0;
    const matrix = new THREE.Matrix4();
    ctx.group.getObjectByName("Trackside woodland").traverse(o => {
      if (!o.isMesh) return;
      calls++;
      trees += o.count;
      for (let j=0; j<o.count; j++) {
        o.getMatrixAt(j,matrix);
        const {x,z} = new THREE.Vector3().setFromMatrixPosition(matrix);
        if (ctx.nearBank(x,z) || !ctx.isClear(x,z,3)) throw Error(`Blocked planting at ${x},${z}`);
      }
    });
    expect(calls).toBeLessThan(95);
    expect(trees).toBeGreaterThan(600);
    expect(ctx.qualityGroups.map(g => g.name)).toContain("Forest edge understorey");
  });
});
