import { describe,it,expect } from 'vitest';
import * as THREE from 'three';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import data from '../src/track/data/cota-2026.json';
import { circuit } from '../src/track/circuits/cota.js';
import { rasterHeightAt } from '../src/track/heightfield.js';
import { cotaDetail,footprintClear } from '../src/track/scenery/cota-detail.js';
function context(){
  const curve=new THREE.CatmullRomCurve3(data.points.map(p=>new THREE.Vector3(...p)),true,'centripetal');
  curve.arcLengthDivisions=data.points.length*12;
  const n=Math.ceil(curve.getLength()/3),pts=curve.getSpacedPoints(n).slice(0,-1);
  const samples=pts.map((pos,i)=>{const tangent=pts[(i+1)%n].clone().sub(pts[(i+n-1)%n]);tangent.y=0;tangent.normalize();
    return{pos,tangent,normal:new THREE.Vector3(-tangent.z,0,tangent.x),bound:circuit.roadWidth/2+circuit.boundary};});
  let seed=88;
  return{curve,samples,group:new THREE.Group(),qualityGroups:[],quality:'high',groundAt:rasterHeightAt(data.terrain),
    rand:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;},
    isClear:(x,z,m)=>samples.every(s=>Math.hypot(s.pos.x-x,s.pos.z-z)>=s.bound+m)};
}
describe('COTA metric historical trace and licensed measured terrain',()=>{
  it('pins complete raw inputs and preserves the measured climb rather than length-compressing it',()=>{
    const ctx=context(),f=data.terrain;
    expect(f.heights).toHaveLength(f.columns*f.rows);expect(f.heights.every(Number.isFinite)).toBe(true);
    expect(f.cellSize).toBe(10);expect(Math.abs(ctx.curve.getLength()-5513)).toBeLessThan(20);
    expect(data.stats.startToFirstTurnClimbMetres).toBeGreaterThan(25);
    expect(data.stats.roadHeightRangeMetres).toBeGreaterThan(30);
    expect(data.sources.terrain.surveyDates).toBe('2017-01-28 to 2017-03-22');
    expect(data.sources.terrain.sourceMetadata.VerticalDatum).toContain('1988');
    expect(circuit.reconstruction.layoutVerifiedForTargetSeason).toBe(false);
    for(const[x,y,z]of data.points){
      expect(x-f.minX).toBeGreaterThan(250);expect(z-f.minZ).toBeGreaterThan(250);
      expect(f.minX+(f.columns-1)*10-x).toBeGreaterThan(250);expect(f.minZ+(f.rows-1)*10-z).toBeGreaterThan(250);
      expect(Math.abs(ctx.groundAt(x,z)-y)).toBeLessThan(.29);
    }
    for(const[file,hash]of[['cota-centerline-source.geojson',data.sources.centerline.sha256],['cota-usgs-dtm-10m.tif',data.sources.terrain.sha256]]){
      expect(createHash('sha256').update(readFileSync(new URL(`../src/track/data/${file}`,import.meta.url))).digest('hex')).toBe(hash);
    }
  });
  it('keeps original tower/pit/stands clear of every branch, while preserving the silhouette in low graphics',()=>{
    const ctx=context();cotaDetail(ctx);const info=ctx.group.userData.cota;
    console.log('COTA scene',info.instanceCounts,info.landmarks.map(l=>l.name));
    expect(info.landmarks.some(l=>l.name.includes('Observation tower'))).toBe(true);
    expect(info.landmarks.some(l=>l.name==='Pit facade')).toBe(true);
    expect(info.landmarks.length).toBeGreaterThanOrEqual(6);
    for(const l of info.landmarks)expect(footprintClear(ctx,l.pose,l.length,l.depth)).toBe(true);
    expect(ctx.qualityGroups).toHaveLength(1);expect(ctx.qualityGroups[0].children.length).toBeGreaterThan(0);
    expect(info.instanceCounts.high).toBeGreaterThan(6000);
    ctx.qualityGroups[0].visible=false;
    expect(ctx.group.children.filter(o=>o.isInstancedMesh).length).toBeLessThan(100);
    ctx.qualityGroups[0].visible=true;expect(ctx.qualityGroups[0].visible).toBe(true);
  });
  it('rejects a footprint with a road branch through its interior',()=>{
    const ctx={isClear:(x,z,m)=>Math.hypot(x,z)>m+2};
    expect(footprintClear(ctx,{x:0,z:0,tx:1,tz:0,nx:0,nz:1},100,40)).toBe(false);
  });
});
