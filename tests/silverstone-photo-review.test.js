import { describe,it,expect } from 'vitest';
import * as THREE from 'three';
import data from '../src/track/data/silverstone-2026.json';
import { rasterHeightAt } from '../src/track/heightfield.js';
import { silverstoneDetail } from '../src/track/scenery/silverstone-detail.js';
import { silverstoneParcelClear,silverstoneParcelsOverlap } from '../src/track/scenery/silverstone-photo-landmarks.js';

function context(quality='high'){
 const curve=new THREE.CatmullRomCurve3(data.points.map(p=>new THREE.Vector3(...p)),true,'centripetal');curve.arcLengthDivisions=data.points.length*12;
 const length=curve.getLength(),n=Math.ceil(length/3),raw=curve.getSpacedPoints(n).slice(0,-1),samples=raw.map((pos,i)=>{const tangent=raw[(i+1)%n].clone().sub(raw[(i-1+n)%n]).setY(0).normalize();return {pos,tangent,normal:new THREE.Vector3(-tangent.z,0,tangent.x),bound:17.5,dist:i/n*length};});
 let seed=55;const ctx={samples,group:new THREE.Group(),quality,qualityGroups:[],groundAt:rasterHeightAt(data.terrain),rand:()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32;},isClear:(x,z,m)=>samples.every(s=>Math.hypot(s.pos.x-x,s.pos.z-z)>=s.bound+m)};
 silverstoneDetail(ctx);return ctx;
}
describe('Silverstone photo-reviewed surroundings',()=>{
 it('builds named landmarks and all numbered resort residences in both tiers',()=>{
  for(const quality of ['low','high']){
   const ctx=context(quality),p=ctx.group.userData.silverstonePhotoReview;
   expect(p.footprints.map(p=>p.name)).toContain('Hilton Garden Inn Silverstone');
   expect(p.footprints.map(p=>p.name)).toContain('Escapade The Gallery at Becketts');
   expect([...p.residenceUnits].sort((a,b)=>a-b)).toEqual(Array.from({length:60},(_,i)=>i+1));
   expect(ctx.group.getObjectByName('Silverstone source reviewed hotel bridge and Escapade').visible).toBe(true);
   expect(ctx.qualityGroups[0].visible).toBe(quality==='high');
  }
 });
 it('keeps every complete new parcel clear, grounds every foundation and preserves bridge headroom',()=>{
  const ctx=context(),p=ctx.group.userData.silverstonePhotoReview;
  for(const f of p.footprints)expect(silverstoneParcelClear(ctx.samples,f,f.margin)).toBe(true);
  const buildings=p.footprints.filter(f=>!f.name.includes('pier'));
  for(let i=0;i<buildings.length;i++)for(let j=i+1;j<buildings.length;j++)expect(silverstoneParcelsOverlap(buildings[i],buildings[j])).toBe(false);
  for(const s of p.supports){expect(s.bottom).toBeCloseTo(ctx.groundAt(s.x,s.z),6);expect(s.top).toBeGreaterThan(s.bottom);}
  const bridge=p.overhead[0];expect(bridge.documentedLength).toBe(80);expect(bridge.w).toBe(80);
  const below=ctx.samples.filter(s=>Math.hypot(s.pos.x-bridge.x,s.pos.z-bridge.z)<50);
  expect(bridge.minY-Math.max(...below.map(s=>s.pos.y))).toBeGreaterThanOrEqual(7);
  const field=data.terrain;
  for(const f of p.footprints){expect(f.x).toBeGreaterThan(field.minX);expect(f.z).toBeGreaterThan(field.minZ);expect(f.x).toBeLessThan(field.minX+(field.columns-1)*field.cellSize);expect(f.z).toBeLessThan(field.minZ+(field.rows-1)*field.cellSize);}
 });
});
