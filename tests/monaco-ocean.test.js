import {describe,it,expect,vi,beforeAll,afterAll} from 'vitest';
import * as THREE from 'three';
import base from '../src/track/data/monaco-2026.json';
import marine from '../src/track/data/monaco-ocean-2026-v2.json';
import {circuit} from '../src/track/circuits/monaco.js';
import {yachtHull,isMarineWater,waterFootprint} from '../src/track/scenery/monaco-marine.js';
import {buildTrack} from '../src/track/builder.js';
import {createTerrain} from '../src/track/terrain.js';
import {createSceneryContext} from '../src/track/scenery/helpers.js';
import {monacoDetail,footprintClear} from '../src/track/scenery/monaco-detail.js';
vi.mock('../src/track/textures.js',async()=>{const {Texture}=await import('three');return {makeNoiseTexture:()=>new Texture(),makeGroundDetailTexture:()=>new Texture()};});
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})}));
afterAll(()=>vi.unstubAllGlobals());
const layout={id:'monaco',name:'Monaco',theme:{grass:0xb5aa98,wall:0xb8bec6,accent:0xe03131},...circuit};

describe('Monaco open Mediterranean and original yacht fleet',()=>{
  it('preserves every road coordinate and the original lap namespace',()=>{
    expect(circuit.points).toEqual(base.points);expect(circuit.timingId).toBe(base.revision);
    expect(circuit.roadWidth).toBe(8);expect(marine.roadRevision).toBe(base.revision);
    expect(marine.sources.port.mainBreakwaterLength).toBe(352);
    expect(marine.terrain.heights.filter(h=>h===-8.4).length).toBeGreaterThan(5000);
    expect(isMarineWater(700,-100)).toBe(true);expect(isMarineWater(-320,200)).toBe(false);
  });
  it('uses outward hull winding on both sides and all caps',()=>{
    const g=yachtHull(),p=g.attributes.position,idx=g.index;
    const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),cross=new THREE.Vector3();
    let volume=0;
    for(let i=0;i<idx.count;i+=3){a.fromBufferAttribute(p,idx.getX(i));b.fromBufferAttribute(p,idx.getX(i+1));c.fromBufferAttribute(p,idx.getX(i+2));volume+=a.dot(cross.crossVectors(b,c))/6;}
    expect(volume).toBeGreaterThan(.35);
    const normals=g.attributes.normal;
    // Starboard and port amidship upper-ring side vertices have opposite x normals.
    expect(normals.getX(2*8+4)).toBeLessThan(0);expect(normals.getX(2*8+5)).toBeGreaterThan(0);
  });
  it('keeps vessels on water with no road intrusion and advances waves and boat motion',()=>{
    const track=buildTrack(layout),terrain=createTerrain(track,layout.theme),ctx=createSceneryContext(layout,track,terrain);
    ctx.quality='high';ctx.qualityGroups=[];monacoDetail(ctx);
    expect(ctx.group.userData.monacoCity.buildings).toBeGreaterThan(600);
    expect(ctx.group.userData.monacoHarbour.yachts).toBeGreaterThan(40);
    expect(ctx.group.userData.monacoHarbour.types.mega).toBeGreaterThanOrEqual(3);
    for(const b of ctx.group.userData.monacoYachts){
      expect(waterFootprint(b.x,b.z,b.beam,b.length,b.angle,2)).toBe(true);
      expect(footprintClear(track.samples,b.x,b.z,b.beam,b.length,b.angle,12)).toBe(true);
    }
    const structures=ctx.group.userData.monacoMarineStructures;
    expect(structures.length).toBeGreaterThan(100);
    expect(structures.filter(p=>p.name==='Three marina finger piers')).toHaveLength(3);
    for(const p of structures)expect(footprintClear(track.samples,p.x,p.z,p.w,p.d,p.angle,p.margin),`Road intrusion by ${p.name} at ${p.x},${p.z}`).toBe(true);
    // A plausible long waterfront pier crosses a separate road branch. The
    // complete footprint check must reject it even when its centre is clear.
    expect(footprintClear(track.samples,-200,350,3.2,170,Math.PI/2,2)).toBe(false);
    const hull=ctx.group.children.find(o=>o.name.startsWith('Curved varied motor')),y=hull.instanceMatrix.array[13];
    for(const update of ctx.updaters)update(1.7);
    expect(ctx.group.userData.monacoMarineTime).toBe(1.7);
    expect(Math.abs(hull.instanceMatrix.array[13]-y)).toBeGreaterThan(.001);
    expect(ctx.group.userData.monacoOcean.openSea).toBe(true);
  });
});
