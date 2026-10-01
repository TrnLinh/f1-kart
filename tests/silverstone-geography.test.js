import { describe,it,expect } from 'vitest';
import * as THREE from 'three';
import data from '../src/track/data/silverstone-2026.json';
import { rasterHeightAt } from '../src/track/heightfield.js';
import { silverstoneDetail,footprintClear } from '../src/track/scenery/silverstone-detail.js';

function context() {
  const curve=new THREE.CatmullRomCurve3(data.points.map(p=>new THREE.Vector3(...p)),true,'centripetal');
  curve.arcLengthDivisions=data.points.length*12;
  const n=Math.ceil(curve.getLength()/3),pts=curve.getSpacedPoints(n).slice(0,-1);
  const samples=pts.map((pos,i)=>{
    const tangent=pts[(i+1)%n].clone().sub(pts[(i+n-1)%n]);tangent.y=0;tangent.normalize();
    return {pos,tangent,normal:new THREE.Vector3(-tangent.z,0,tangent.x),bound:15.5};
  });
  let seed=55;
  return {curve,samples,group:new THREE.Group(),qualityGroups:[],quality:'high',
    groundAt:rasterHeightAt(data.terrain),
    rand:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;},
    isClear:(x,z,m)=>samples.every(s=>Math.hypot(s.pos.x-x,s.pos.z-z)>=s.bound+m)};
}

describe('Silverstone metric and older terrain evidence',()=>{
  it('has a complete numeric raster and a metre-scale trace near the official reference',()=>{
    const ctx=context(),f=data.terrain;
    expect(f.heights).toHaveLength(f.columns*f.rows);
    expect(f.heights.every(Number.isFinite)).toBe(true);
    expect(f.cellSize).toBe(10);
    expect(Math.abs(ctx.curve.getLength()-5891)).toBeLessThan(15);
    for(const [x,y,z] of data.points) {
      expect(x-f.minX).toBeGreaterThan(180);
      expect(z-f.minZ).toBeGreaterThan(180);
      expect(f.minX+(f.columns-1)*10-x).toBeGreaterThan(180);
      expect(f.minZ+(f.rows-1)*10-z).toBeGreaterThan(180);
      expect(Math.abs(ctx.groundAt(x,z)-y)).toBeLessThan(.3);
    }
    expect(data.sources.terrain.surveyIndexProperties.year).toBe('2019');
  });
  it('keeps all landmark footprints clear and can re-enable the high detail group',()=>{
    const ctx=context();silverstoneDetail(ctx);
    const info=ctx.group.userData.silverstone;
    console.log('Silverstone scene budget',info.instanceCounts,'landmarks',info.landmarks.map(l=>l.name));
    expect(info.landmarks.some(l=>l.name==='Wing')).toBe(true);
    expect(info.landmarks.length).toBeGreaterThanOrEqual(5);
    for(const l of info.landmarks) expect(footprintClear(ctx,l.pose,l.length,l.depth)).toBe(true);
    expect(info.instanceCounts.detail).toBeGreaterThan(4000);
    expect(ctx.qualityGroups).toHaveLength(1);
    ctx.qualityGroups[0].visible=false;expect(ctx.qualityGroups[0].children.length).toBeGreaterThan(0);
    ctx.qualityGroups[0].visible=true;
    expect(ctx.group.children.filter(o=>o.isInstancedMesh).length).toBeLessThan(100);
  });
  it('rejects a footprint whose middle crosses another road branch',()=>{
    const ctx={isClear:(x,z,m)=>Math.hypot(x,z)>m+2};
    const pose={x:0,z:0,tx:1,tz:0,nx:0,nz:1};
    expect(footprintClear(ctx,pose,100,30)).toBe(false);
  });
});
