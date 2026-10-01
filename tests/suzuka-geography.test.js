import { describe,it,expect } from 'vitest';
import * as THREE from 'three';
import data from '../src/track/data/suzuka-2026.json';
import { smoothRoadHeights } from '../src/track/profile.js';
import { TrackLocator } from '../src/progress.js';
import { rasterHeightAt,roadGroundHeight } from '../src/track/heightfield.js';

describe('Suzuka geographic acceptance',()=>{
 const ys=smoothRoadHeights(data.points.map(p=>p[1]));
 const curve=new THREE.CatmullRomCurve3(data.points.map((p,i)=>new THREE.Vector3(p[0],ys[i],p[2])),true,'centripetal');curve.arcLengthDivisions=data.points.length*12;
 const length=curve.getLength(),n=Math.ceil(length/3),positions=curve.getSpacedPoints(n).slice(0,-1);
 const samples=positions.map((pos,i)=>{const f=i/n*data.points.length,a=Math.floor(f),lift=data.lift[a]*(1-f%1)+data.lift[(a+1)%data.points.length]*(f%1);return {pos,lift,groundY:pos.y-lift,dist:i/n*length,tangent:{x:1,z:0},normal:{x:0,z:1}};});
 it('retains metre scale and the official reference length without scaling the trace',()=>{expect(Math.abs(length-5807)).toBeLessThan(25);expect(data.projection.crs).toBe('EPSG:32653');expect(data.accuracy.layoutVerifiedForTargetSeason).toBe(false);});
 it('contains a complete bounded numeric terrain with authenticated source provenance',()=>{
  const f=data.terrain;expect(f.heights.length).toBe(f.columns*f.rows);expect(f.heights.every(Number.isFinite)).toBe(true);
  expect(data.sources.gridSampleCounts.dem5a/data.terrain.heights.length).toBeGreaterThan(0.98);expect(data.sources.tiles.length).toBeLessThan(15);
  for(const t of data.sources.tiles){expect(t.url).toMatch(/^https:\/\/cyberjapandata.gsi.go.jp\/xyz\//);expect(t.sha256).toMatch(/^[a-f0-9]{64}$/);}
  for(const [x,,z] of data.points){expect(x-f.minX).toBeGreaterThan(290);expect(z-f.minZ).toBeGreaterThan(290);expect(x).toBeLessThan(f.minX+(f.columns-1)*f.cellSize-290);expect(z).toBeLessThan(f.minZ+(f.rows-1)*f.cellSize-290);}
 });
 it('keeps the actual smoothed deck clear and both crossing paths distinct',()=>{
  const low=Math.round(data.bridge.underControl/data.points.length*n),high=Math.round(data.bridge.overControl/data.points.length*n);
  const a=samples[low],b=samples[high];expect(Math.hypot(a.pos.x-b.pos.x,a.pos.z-b.pos.z)).toBeLessThan(5);expect(b.pos.y-a.pos.y-1.1).toBeGreaterThan(5);
  const locator=new TrackLocator(samples,length);locator.reset(low);expect(Math.abs(locator.update(a.pos).index-low)).toBeLessThan(3);locator.reset(high);expect(Math.abs(locator.update(a.pos).index-high)).toBeLessThan(3);
  const ground=roadGroundHeight(samples,rasterHeightAt(data.terrain),5.5);expect(Math.abs(ground(a.pos.x,a.pos.z)-a.pos.y)).toBeLessThan(0.5);expect(ground(b.pos.x,b.pos.z)).toBeLessThan(b.pos.y-7);
 });
 it('keeps the lap seam and grades drivable',()=>{
  const grades=positions.map((p,i)=>{const q=positions[(i+1)%n];return Math.abs(p.y-q.y)/Math.hypot(p.x-q.x,p.z-q.z);});expect(Math.max(...grades)).toBeLessThan(0.25);expect(grades.at(-1)).toBeLessThan(0.05);
 });
});
