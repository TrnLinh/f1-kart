import { describe,it,expect,vi,beforeAll,afterAll } from 'vitest';
import * as THREE from 'three';
import { bakeMonaco,utm32 } from '../scripts/bake-monaco.mjs';
import data from '../src/track/data/monaco-2026.json';
import { circuit } from '../src/track/circuits/monaco.js';
import { buildTrack } from '../src/track/builder.js';
import { createTerrain } from '../src/track/terrain.js';
import { createSceneryContext } from '../src/track/scenery/helpers.js';
import { monacoDetail,footprintClear,insideHarbour } from '../src/track/scenery/monaco-detail.js';
import {rectanglesOverlap} from '../src/track/scenery/monaco-city.js';
// Canvas is not needed to validate metric geometry or placement in Node.
vi.mock('../src/track/textures.js',async()=>{const {Texture}=await import('three');return {makeNoiseTexture:()=>new Texture(),makeGroundDetailTexture:()=>new Texture()};});
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})}));
afterAll(()=>vi.unstubAllGlobals());
const layout={id:'monaco',name:'Monaco',roadWidth:9,boundary:2.5,theme:{grass:0xb5aa98,wall:0xb8bec6,accent:0xe03131},...circuit};

describe('Monaco bounded metric fallback',()=>{
  it('reproduces the bake and authenticates the exact inherited locations',()=>{
    expect(bakeMonaco()).toEqual(data);
    expect(data.sources.elevation.key).toBe('82b20ed9c4cfb0f2');
    expect(data.sources.elevation.locations).toHaveLength(92);
    expect(data.sources.elevation.values).toHaveLength(92);
    expect(data.reconstruction.layoutVerifiedForTargetSeason).toBe(false);
  });
  it('projects WGS84 in UTM 32N metres and retains hills without old arcade scaling',()=>{
    const [e,n]=utm32(9,0);expect(e).toBeCloseTo(500000,4);expect(n).toBe(0);
    const track=buildTrack(layout);
    expect(track.length).toBeGreaterThan(3300);expect(track.length).toBeLessThan(3350);
    const heights=track.samples.map(s=>s.pos.y);
    expect(Math.max(...heights)-Math.min(...heights)).toBeGreaterThan(50);
    expect(layout.timingId).toBe('monaco-metric-fallback-2026-v1');
  });
  it('rejects rectangle corners and crossed interiors, not only object centres',()=>{
    const samples=[{pos:new THREE.Vector3(-20,0,0),bound:4},{pos:new THREE.Vector3(20,0,0),bound:4}];
    expect(footprintClear(samples,0,7,10,8,0,1)).toBe(false);
    expect(footprintClear(samples,0,12,10,8,0,1)).toBe(true);
    expect(footprintClear(samples,0,0,2,30,Math.PI/3,1)).toBe(false);
  });
  it('keeps every generated facade footprint off every road branch and groups detail for live tiers',()=>{
    const track=buildTrack(layout),terrain=createTerrain(track,layout.theme),ctx=createSceneryContext(layout,track,terrain);
    ctx.quality='high';ctx.qualityGroups=[];monacoDetail(ctx);
    expect(ctx.group.userData.monacoCity.buildings).toBeGreaterThan(600);
    const zone=track.runoff.zones[0],xs=zone.polygon.map(p=>p[0]),zs=zone.polygon.map(p=>p[2]);
    const refuge={x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,
      w:Math.max(...xs)-Math.min(...xs)+3,d:Math.max(...zs)-Math.min(...zs)+3,angle:0};
    for(const p of ctx.group.userData.monacoFootprints){
      expect(insideHarbour(p.x,p.z)).toBe(false);
      expect(footprintClear(track.samples,p.x,p.z,p.w,p.d,p.angle,p.margin)).toBe(true);
      expect(rectanglesOverlap(p,refuge)).toBe(false);
    }
    expect(ctx.group.userData.monacoChicaneFrontages.length).toBeGreaterThan(8);
    for(const p of ctx.group.userData.monacoChicaneFrontages){
      expect(footprintClear(track.samples,p.x,p.z,p.w,p.d,p.angle,p.margin)).toBe(true);
      const c=Math.cos(p.angle),s=Math.sin(p.angle),corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>({x:p.x+a*p.w/2*c+b*p.d/2*s,z:p.z-a*p.w/2*s+b*p.d/2*c}));
      for(let i=0;i<4;i++)expect(track.runoff.intersects(corners[i],corners[(i+1)%4])).toBe(false);
    }
    expect(ctx.group.userData.monacoHarbour.yachts).toBeGreaterThan(10);
    expect(ctx.group.userData.monacoTunnel.minimumClearance).toBe(4.6);
    expect(ctx.qualityGroups[0]).toBeInstanceOf(THREE.Group);
    expect(ctx.qualityGroups[0].children.length).toBeGreaterThan(4);
    expect(ctx.group.getObjectByName('Continuous low concrete tunnel ceiling')).toBeTruthy();
    for(const s of track.samples)expect(terrain.heightAt(s.pos.x,s.pos.z)).toBeCloseTo(s.pos.y,7);
  });
});
