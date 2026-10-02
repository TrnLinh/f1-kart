import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as THREE from "three";
import { circuit } from "../src/track/circuits/qatar.js";
import { createSceneryContext } from "../src/track/scenery/helpers.js";

function makeContext(quality='high',ground=()=>0){
  const curve=new THREE.CatmullRomCurve3(circuit.points.map(p=>new THREE.Vector3(...p)),true,'centripetal');curve.arcLengthDivisions=circuit.points.length*12;
  const length=curve.getLength(),n=Math.ceil(length/3),positions=curve.getSpacedPoints(n).slice(0,-1);
  const samples=positions.map((pos,i)=>{const tangent=positions[(i+1)%n].clone().sub(positions[(i+n-1)%n]).normalize();return{pos,tangent,normal:new THREE.Vector3(-tangent.z,0,tangent.x),bound:circuit.roadWidth/2+circuit.boundary,dist:i*length/n,curvature:0};});
  const ctx=createSceneryContext(circuit,{samples},{heightAt:ground});ctx.quality=quality;ctx.qualityGroups=[];circuit.detailScenery(ctx);ctx.group.updateMatrixWorld(true);return ctx;
}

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
  it('fits actual model geometry inside clear envelopes and grounds every foundation',()=>{
    const ground=(x,z)=>.25*Math.sin(x/47)+.15*Math.cos(z/31),ctx=makeContext('high',ground),world=new THREE.Vector3();
    const models=ctx.group.children.filter(o=>o.userData.footprint);
    expect(models.some(o=>o.userData.mediaCentre)).toBe(true);expect(models.some(o=>o.userData.lusailHill)).toBe(true);
    expect(models.find(o=>o.name.includes('pit complex')).userData.hospitalityLevels).toBe(2);
    const matrix=new THREE.Matrix4();
    ctx.group.traverse(o=>{if(!o.isInstancedMesh||!o.name.startsWith('Lusail light-pole:'))return;for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);world.setFromMatrixPosition(matrix);for(const g of models){const f=g.userData.footprint,dx=world.x-f.x,dz=world.z-f.z,c=Math.cos(f.yaw),si=Math.sin(f.yaw);expect(Math.abs(dx*c-dz*si)>=f.width/2+6||Math.abs(dx*si+dz*c)>=f.depth/2+6).toBe(true);}}});
    for(const g of models){const f=g.userData.footprint,c=Math.cos(f.yaw),si=Math.sin(f.yaw);
      g.traverse(o=>{if(!o.isMesh||o.isInstancedMesh)return;const attr=o.geometry.attributes.position;
        for(let i=0;i<attr.count;i++){world.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);const dx=world.x-f.x,dz=world.z-f.z;
          expect(Math.abs(dx*c-dz*si)).toBeLessThanOrEqual(f.width/2+.001);expect(Math.abs(dx*si+dz*c)).toBeLessThanOrEqual(f.depth/2+.001);
          if(o.name==='Terrain-following estimated foundation'&&i%2===1)expect(Math.abs(world.y-ground(world.x,world.z)+.18)).toBeLessThan(.00001);
        }
      });
    }
  });
  it('preserves road-facing tiers and keeps optional facade detail hidden on initial low quality',()=>{
    const high=makeContext(),low=makeContext('low');expect(low.qualityGroups[0].visible).toBe(false);
    const stands=high.group.children.filter(o=>o.name==='Lusail estimated shaded grandstand'),front=new THREE.Vector3(),back=new THREE.Vector3();
    const nearest=p=>Math.min(...high.samples.map(s=>Math.hypot(p.x-s.pos.x,p.z-s.pos.z)));
    for(const stand of stands){const rows=stand.children.filter(o=>o.isMesh&&o.geometry.parameters?.width===1&&Math.abs(o.scale.z-2.4)<.01);
      expect(rows).toHaveLength(11);front.copy(rows[0].position).applyMatrix4(stand.matrixWorld);back.copy(rows.at(-1).position).applyMatrix4(stand.matrixWorld);
      expect(back.y).toBeGreaterThan(front.y);expect(nearest(back)).toBeGreaterThan(nearest(front)+15);
    }
    expect(high.group.children.filter(o=>o.userData.mediaCentre||o.userData.lusailHill).length).toBe(low.group.children.filter(o=>o.userData.mediaCentre||o.userData.lusailHill).length);
  });

});
