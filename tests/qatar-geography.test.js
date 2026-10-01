import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as THREE from "three";
import { circuit } from "../src/track/circuits/qatar.js";
import { createSceneryContext } from "../src/track/scenery/helpers.js";

describe("Lusail geographic scope and safe scenery", () => {
  it("retains the exact reusable input and distinguishes target season from evidence", () => {
    const source = circuit.geography.sources[0];
    const raw = readFileSync(new URL("../src/track/data/qatar-source.geojson", import.meta.url));
    expect(createHash("sha256").update(raw).digest("hex")).toBe(source.sha256);
    expect(source.licence).toBe("MIT");
    expect(source.sourceCommitDate).toBe("2025-07-25");
    expect(circuit.targetSeason).toBe(2026);
    expect(circuit.reconstruction.layoutVerifiedForTargetSeason).toBe(false);
    expect(circuit.geography.coordinateSystem.horizontal).toBe("EPSG:32639");
    expect(circuit.geography.coordinateSystem.verticalDatum).toBeNull();
    expect(circuit.geography.terrain).toBeUndefined();
    expect(circuit.geography.imagery).toBeUndefined();
    expect(circuit.points.every(point => point[1] === 0)).toBe(true);
    expect(circuit.timingId).toBe("qatar-2026-metric-v1");
  });

  it("keeps kilometre-scale geometry, closed seam and scenery footprints outside all road samples", () => {
    const curve = new THREE.CatmullRomCurve3(circuit.points.map(p => new THREE.Vector3(...p)), true, "centripetal");
    curve.arcLengthDivisions = circuit.points.length * 12;
    const length = curve.getLength(), count = Math.ceil(length / 3);
    expect(Math.abs(length - circuit.geography.officialLengthM)).toBeLessThan(30);
    expect(circuit.geography.centerline.scaleFactor).toBe(1);
    expect(curve.getPoint(0).distanceTo(curve.getPoint(1))).toBeLessThan(0.0001);
    const positions=curve.getSpacedPoints(count).slice(0,-1);
    const samples=positions.map((pos,i) => {
      const tangent=positions[(i+1)%count].clone().sub(positions[(i+count-1)%count]).normalize();
      return { pos,tangent,normal:new THREE.Vector3(-tangent.z,0,tangent.x),
        bound:circuit.roadWidth/2+circuit.boundary,dist:i*length/count,curvature:0 };
    });
    const ctx=createSceneryContext(circuit,{samples}, {heightAt:()=>0});
    ctx.quality="high";ctx.qualityGroups=[];circuit.detailScenery(ctx);
    expect(ctx.group.userData.qatarDetail).toBe(true);
    expect(ctx.qualityGroups).toHaveLength(1);
    expect(ctx.qualityGroups[0].parent).toBe(ctx.group);
    const footprints=ctx.group.children.map(g=>g.userData.footprint).filter(Boolean);
    expect(footprints.some(f=>f.width>400)).toBe(true);
    expect(footprints.length).toBeGreaterThanOrEqual(5);
    for(const f of footprints) {
      const c=Math.cos(f.yaw),s=Math.sin(f.yaw);
      for(const p of samples) {
        const dx=p.pos.x-f.x,dz=p.pos.z-f.z;
        const px=dx*c-dz*s,pz=dx*s+dz*c;
        const distance=Math.hypot(Math.max(0,Math.abs(px)-f.width/2),Math.max(0,Math.abs(pz)-f.depth/2));
        expect(distance).toBeGreaterThanOrEqual(p.bound+1);
      }
    }
  });
});
