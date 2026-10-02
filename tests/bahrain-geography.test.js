import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import geography from '../src/track/data/bahrain-2026.json';
import { circuit } from '../src/track/circuits/bahrain.js';
import { footprintClear } from '../src/track/scenery/bahrain-detail.js';
import { createSceneryContext } from '../src/track/scenery/helpers.js';
import { smoothRoadHeights } from '../src/track/profile.js';

function context(quality='high',heightAt=()=>0) {
  const points=geography.points.map(p=>new THREE.Vector3(...p));
  const smooth=smoothRoadHeights(points.map(p=>p.y));points.forEach((p,i)=>p.y=smooth[i]);
  const curve=new THREE.CatmullRomCurve3(points,true,'centripetal');
  curve.arcLengthDivisions=points.length*12;
  const length=curve.getLength(), n=Math.ceil(length/3), raw=curve.getSpacedPoints(n).slice(0,-1);
  const samples=raw.map((pos,i)=>{
    const tangent=raw[(i+1)%n].clone().sub(raw[(i+n-1)%n]);tangent.y=0;tangent.normalize();
    return {pos,tangent,normal:new THREE.Vector3(-tangent.z,0,tangent.x),bound:18.5,dist:i/n*length,curvature:0.006};
  });
  const ctx=createSceneryContext({id:'bahrain'},{samples},{heightAt});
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
  it('connects actual foundation geometry to uneven ground and adds the support-race complex',()=>{
    const ground=(x,z)=>1.2+Math.sin(x/45)*.7+Math.cos(z/39)*.5;
    const ctx=context('high',ground);circuit.detailScenery(ctx);ctx.group.updateMatrixWorld(true);
    const models=ctx.group.children.filter(g=>g.userData.footprint);
    expect(models.some(g=>g.userData.supportGarageBays===16)).toBe(true);
    for(const g of models){
      const foundation=g.children.find(o=>o.name==='Terrain-following estimated foundation');
      expect(foundation).toBeTruthy();
      const p=foundation.geometry.attributes.position,world=new THREE.Vector3();
      for(let i=1;i<p.count;i+=2){
        world.fromBufferAttribute(p,i).applyMatrix4(foundation.matrixWorld);
        expect(Math.abs(world.y-(ground(world.x,world.z)-.18))).toBeLessThan(.00001);
      }
      const f=g.userData.footprint,tx=new THREE.Vector3(...f.tangent),nz=new THREE.Vector3(...f.normal);
      g.traverse(o=>{if(!o.isMesh||o.isInstancedMesh)return;const attr=o.geometry.attributes.position;
        for(let i=0;i<attr.count;i++){world.fromBufferAttribute(attr,i).applyMatrix4(o.matrixWorld);const dx=world.x-f.x,dz=world.z-f.z;
          expect(Math.abs(dx*tx.x+dz*tx.z)).toBeLessThanOrEqual(f.halfLength+.001);
          expect(Math.abs(dx*nz.x+dz*nz.z)).toBeLessThanOrEqual(f.halfDepth+.001);
        }
      });
    }
  });
  it('rejects crossing segments even when their sampled endpoints miss a long footprint',()=>{
    const ctx={samples:[{pos:new THREE.Vector3(-30,0,0),bound:2},{pos:new THREE.Vector3(30,0,0),bound:2}]};
    expect(footprintClear(ctx,0,0,new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,1),10,3,0)).toBe(false);
    expect(footprintClear(ctx,0,10,new THREE.Vector3(1,0,0),new THREE.Vector3(0,0,1),10,3,0)).toBe(true);
  });

});
