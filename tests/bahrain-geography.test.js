import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import geography from '../src/track/data/bahrain-2026.json';
import { circuit } from '../src/track/circuits/bahrain.js';
import { footprintClear } from '../src/track/scenery/bahrain-detail.js';
import { createSceneryContext } from '../src/track/scenery/helpers.js';
import { smoothRoadHeights } from '../src/track/profile.js';

function context(quality='high') {
  const points=geography.points.map(p=>new THREE.Vector3(...p));
  const smooth=smoothRoadHeights(points.map(p=>p.y));points.forEach((p,i)=>p.y=smooth[i]);
  const curve=new THREE.CatmullRomCurve3(points,true,'centripetal');
  curve.arcLengthDivisions=points.length*12;
  const length=curve.getLength(), n=Math.ceil(length/3), raw=curve.getSpacedPoints(n).slice(0,-1);
  const samples=raw.map((pos,i)=>{
    const tangent=raw[(i+1)%n].clone().sub(raw[(i+n-1)%n]);tangent.y=0;tangent.normalize();
    return {pos,tangent,normal:new THREE.Vector3(-tangent.z,0,tangent.x),bound:18.5,dist:i/n*length,curvature:0.006};
  });
  const ctx=createSceneryContext({id:'bahrain'},{samples},{heightAt:()=>0});
  ctx.quality=quality;ctx.qualityGroups=[];return ctx;
}

describe('Bahrain historical Sakhir reconstruction',()=>{
  it('retains metric scale and the coarse hills with truthful 2026/source metadata',()=>{
    const ctx=context(), length=ctx.samples.at(-1).dist*ctx.n/(ctx.n-1);
    expect(Math.abs(length-5412)).toBeLessThan(10);
    expect(geography.coordinates.horizontalCrs).toBe('EPSG:32639');
    expect(geography.coordinates.verticalDatum).toContain('Unknown');
    expect(geography.sources[1].locationKey).toBe('483528e48c08c4a9');
    expect(Math.max(...ctx.samples.map(s=>s.pos.y))).toBeGreaterThan(20);
    expect(circuit.reconstruction.layoutVerifiedForTargetSeason).toBe(false);
    expect(circuit.reconstruction.eventStatus).toContain('Sepang');
    expect(circuit.timingId).not.toBe('bahrain');
    expect(geography.terrain).toBeUndefined();
    expect(geography.imagery).toBeUndefined();
  });
  it('keeps complete landmark footprints and palm crowns clear of every road branch',()=>{
    const a=context(), b=context('low');circuit.detailScenery(a);circuit.detailScenery(b);
    expect(a.group.userData.palms).toEqual(b.group.userData.palms);
    expect(a.group.userData.palms).toHaveLength(230);
    const landmarks=a.group.children.filter(o=>o.userData.footprint);
    expect(landmarks.some(g=>g.name.includes('eight-level'))).toBe(true);
    expect(landmarks.some(g=>g.name.includes('main supported'))).toBe(true);
    expect(landmarks.filter(g=>g.name.includes('supported grandstand')).length).toBeGreaterThanOrEqual(3);
    for(const g of landmarks){
      const f=g.userData.footprint;
      expect(footprintClear(a,f.x,f.z,new THREE.Vector3(...f.tangent),new THREE.Vector3(...f.normal),f.halfLength,f.halfDepth)).toBe(true);
    }
    for(const [x,z] of a.group.userData.palms)expect(a.isClear(x,z,6)).toBe(true);
    expect(a.qualityGroups).toHaveLength(1);
    expect(a.group.children.includes(a.qualityGroups[0])).toBe(true);
    expect(b.qualityGroups[0].visible).toBe(false);
    let meshes=0,lights=0;a.group.traverse(o=>{if(o.isMesh)meshes++;if(o.isLight)lights++;});
    expect(meshes).toBeLessThan(350);expect(lights).toBe(4);
  });
});
