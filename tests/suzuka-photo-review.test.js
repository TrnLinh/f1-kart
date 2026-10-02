import { describe,it,expect } from 'vitest';
import * as THREE from 'three';
import data from '../src/track/data/suzuka-2026.json';
import { smoothRoadHeights } from '../src/track/profile.js';
import { rasterHeightAt } from '../src/track/heightfield.js';
import { createSceneryContext } from '../src/track/scenery/helpers.js';
import { suzukaDetail } from '../src/track/scenery/suzuka-detail.js';
import { suzukaFootprintClear } from '../src/track/scenery/suzuka-photo-landmarks.js';

function context(quality){
 const ys=smoothRoadHeights(data.points.map(p=>p[1]));
 const curve=new THREE.CatmullRomCurve3(data.points.map((p,i)=>new THREE.Vector3(p[0],ys[i],p[2])),true,'centripetal');curve.arcLengthDivisions=data.points.length*12;
 const length=curve.getLength(),n=Math.ceil(length/3),raw=curve.getSpacedPoints(n).slice(0,-1);
 const samples=raw.map((pos,i)=>{const tangent=raw[(i+1)%n].clone().sub(raw[(i-1+n)%n]).setY(0).normalize();return {pos,tangent,normal:new THREE.Vector3(-tangent.z,0,tangent.x),bound:15.5,dist:i/n*length};});
 const ctx=createSceneryContext({id:'suzuka',geography:data,roadWidth:11},{samples},{heightAt:rasterHeightAt(data.terrain)});ctx.quality=quality;ctx.qualityGroups=[];ctx.updaters=[];suzukaDetail(ctx);return ctx;
}
describe('Suzuka source-reviewed site',()=>{
 it('retains named site silhouettes and all 48 track-facing garage bays in low quality',()=>{
  const ctx=context('low'),pit=ctx.group.children.find(g=>g.name.includes('permanent pit complex'));
  expect(pit.userData.garageBays).toBe(48);expect(pit.userData.frontLocalAxis).toBe('+x');
  const track=ctx.samples.reduce((a,b)=>Math.abs(a.dist-60)<Math.abs(b.dist-60)?a:b);
  const outward=new THREE.Vector3(1,0,0).applyQuaternion(pit.quaternion);
  expect(outward.dot(track.normal)).toBeLessThan(-.99);
  expect(ctx.qualityGroups.every(g=>!g.visible)).toBe(true);
  expect(ctx.group.getObjectByName('Suzuka oval Center House').visible).toBe(true);
  expect(ctx.group.getObjectByName('Suzuka rounded control-room glazing').visible).toBe(true);
 });
 it('checks complete footprints on every branch and grounds new supports on the GSI field',()=>{
  const ctx=context('high'),review=ctx.group.userData.suzukaPhotoReview;
  expect(review.footprints.map(p=>p.name)).toContain('Suzuka pit-exit control tower');
  expect(review.footprints.filter(p=>p.name.includes('team offices'))).toHaveLength(6);
  for(const p of review.footprints)expect(suzukaFootprintClear(ctx.samples,p,p.margin)).toBe(true);
  expect(review.paddockSurfaceFootprints.length).toBeGreaterThan(150);
  for(const p of review.paddockSurfaceFootprints)expect(suzukaFootprintClear(ctx.samples,p,p.margin)).toBe(true);
  for(const g of ctx.group.children)if(g.userData.footprint)expect(suzukaFootprintClear(ctx.samples,g.userData.footprint,4)).toBe(true);
  ctx.group.traverse(g=>{for(const p of g.userData.supports??[]){const world=new THREE.Vector3(p.x,p.bottom,p.z).applyQuaternion(g.quaternion).add(g.position);expect(world.y).toBeCloseTo(ctx.groundAt(world.x,world.z),5);expect(p.top).toBeGreaterThan(p.bottom);}});
  expect(review.supports.length).toBeGreaterThan(20);
  for(const p of review.supports){expect(p.bottom).toBeCloseTo(ctx.groundAt(p.x,p.z),6);expect(p.top).toBeGreaterThan(p.bottom);}
  const bridge=review.overhead[0];expect(bridge.name).toContain('Center House');
  expect(suzukaFootprintClear(ctx.samples,bridge,2)).toBe(true);
  expect(bridge.minY-ctx.groundAt(bridge.x,bridge.z)).toBeGreaterThan(4);
 });
});
