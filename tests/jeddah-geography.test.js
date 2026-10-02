import {describe,it,expect,vi,beforeAll,afterAll} from 'vitest';
import * as THREE from 'three';
import {bakeJeddah,utm37,shoreAt} from '../scripts/bake-jeddah.mjs';
import data from '../src/track/data/jeddah-2026.json';
import {circuit} from '../src/track/circuits/jeddah.js';
import {buildTrack} from '../src/track/builder.js';
import {createTerrain} from '../src/track/terrain.js';
import {createSceneryContext} from '../src/track/scenery/helpers.js';
import {jeddahDetail,footprintClear} from '../src/track/scenery/jeddah-detail.js';
vi.mock('../src/track/textures.js',async()=>{const {Texture}=await import('three');return {makeNoiseTexture:()=>new Texture(),makeGroundDetailTexture:()=>new Texture()};});
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})}));
afterAll(()=>vi.unstubAllGlobals());
describe('Jeddah pinned metre-scale coastal fallback',()=>{
  it('reproduces the offline bake, hashes, synthetic elevations and actual event status',()=>{
    expect(bakeJeddah()).toEqual(data);
    expect(data.sources.centerline.commit).toBe('394d8fbe70ef2c0b0c8d23ff7bee61fa09606055');
    expect(data.reconstruction.layoutVerifiedForTargetSeason).toBe(false);
    expect(data.reconstruction.eventStatus).toContain('did not take place in April 2026');
    expect(data.frame.verticalDatum).toContain('not a measured elevation');
    expect(data.points.every(p=>p[1]===0)).toBe(true);
    expect(data.terrain.heights.length).toBe(data.terrain.rows*data.terrain.columns);
  });
  it('projects UTM37N in metres with no length correction and an independent timing namespace',()=>{
    const [e,n]=utm37(39,0);expect(e).toBeCloseTo(500000,5);expect(n).toBe(0);
    const track=buildTrack(circuit);expect(track.length).toBeGreaterThan(6100);expect(track.length).toBeLessThan(6250);
    expect(data.projectedTraceLength).toBeCloseTo(6174.045,3);
    expect(circuit.timingId).toBe('jeddah-metric-coastal-fallback-2026-v1');
    expect(circuit.id).toBe('jeddah');expect(circuit.theme.light.hemiIntensity).toBeGreaterThan(0);
  });
  it('rejects a road through rectangle interior, an edge near a corner, and a second road branch',()=>{
    const road=[{pos:new THREE.Vector3(-20,0,0),bound:4},{pos:new THREE.Vector3(20,0,0),bound:4}];
    expect(footprintClear(road,0,0,5,10,0,1)).toBe(false);
    expect(footprintClear(road,0,7,10,8,0,1)).toBe(false);
    expect(footprintClear(road,0,12,10,8,0,1)).toBe(true);
    const branch=[...road,{pos:new THREE.Vector3(0,0,20),bound:4},{pos:new THREE.Vector3(0,0,-20),bound:4}];
    expect(footprintClear(branch,0,12,10,8,0,1)).toBe(false);
  });
  it('floats actual marina hulls wholly on the synthetic sea and clears the complete F1 corridor',()=>{
    const track=buildTrack(circuit),terrain=createTerrain(track,circuit.theme),ctx=createSceneryContext(circuit,track,terrain);
    ctx.quality='high';ctx.qualityGroups=[];jeddahDetail(ctx);ctx.group.updateMatrixWorld(true);
    const meta=ctx.group.userData.jeddahMarina;
    expect(meta.yachts).toBeGreaterThan(20);expect(meta.dockFingers).toBe(5);expect(meta.estimated).toBe(true);
    const matrix=new THREE.Matrix4(),point=new THREE.Vector3();let hulls=0;
    ctx.group.traverse(mesh=>{
      if(!mesh.name.startsWith('Original tapered marina yacht hulls'))return;
      const vertices=mesh.geometry.attributes.position;
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);matrix.premultiply(mesh.matrixWorld);hulls++;
        let low=Infinity,high=-Infinity;
        for(let v=0;v<vertices.count;v++){
          point.fromBufferAttribute(vertices,v).applyMatrix4(matrix);
          expect(point.x).toBeLessThan(shoreAt(data.coast.points,point.z)-3);
          expect(track.samples.every(s=>point.distanceTo(new THREE.Vector3(s.pos.x,point.y,s.pos.z))>s.bound+3)).toBe(true);
          low=Math.min(low,point.y);high=Math.max(high,point.y);
        }
        expect(low).toBeLessThan(data.coast.waterY);expect(high).toBeGreaterThan(data.coast.waterY);
      }
    });
    expect(hulls).toBe(meta.yachts);
    for(const g of ctx.qualityGroups)g.visible=false;
    expect(ctx.group.getObjectByName('Jeddah — original northern marina boats and floating docks').visible).toBe(true);
  });
  it('keeps every complete architectural/palm/lamp footprint clear and registers real live-tier groups',()=>{
    const track=buildTrack(circuit),terrain=createTerrain(track,circuit.theme),ctx=createSceneryContext(circuit,track,terrain);
    ctx.quality='high';ctx.qualityGroups=[];jeddahDetail(ctx);
    const meta=ctx.group.userData;
    expect(meta.jeddahDetail).toBe(true);expect(meta.pitComplex).toBe(true);expect(meta.grandstands).toBeGreaterThan(1);
    expect(meta.skylineTowers).toBe(28);expect(meta.palms).toBeGreaterThan(100);expect(meta.floodlights).toBeGreaterThan(100);
    expect(meta.fencePanels).toBeGreaterThan(500);expect(meta.dynamicLights).toBe(0);
    for(const p of meta.jeddahFootprints)expect(footprintClear(track.samples,p.x,p.z,p.w,p.d,p.angle,p.margin)).toBe(true);
    expect(ctx.qualityGroups.length).toBeGreaterThan(3);
    for(const group of ctx.qualityGroups){expect(group).toBeInstanceOf(THREE.Group);expect(group.parent).toBeTruthy();}
    for(const sample of track.samples)expect(terrain.heightAt(sample.pos.x,sample.pos.z)).toBeCloseTo(0,7);
  });
});
