import {describe,it,expect,vi,beforeAll,afterAll} from 'vitest';
import * as THREE from 'three';
import {circuit} from '../src/track/circuits/monaco.js';
import landmarkData from '../src/track/data/monaco-landmarks-2026-v4.json';
import {buildTrack} from '../src/track/builder.js';
import {createTerrain} from '../src/track/terrain.js';
import {createSceneryContext} from '../src/track/scenery/helpers.js';
import {monacoCity,rectanglesOverlap,facadeWindows} from '../src/track/scenery/monaco-city.js';
import {footprintClear} from '../src/track/scenery/monaco-detail.js';
import {isMarineWater} from '../src/track/scenery/monaco-marine.js';
vi.mock('../src/track/textures.js',async()=>{const {Texture}=await import('three');return {makeNoiseTexture:()=>new Texture(),makeGroundDetailTexture:()=>new Texture()};});
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})}));
afterAll(()=>vi.unstubAllGlobals());
const layout={id:'monaco',theme:{grass:0xb5aa98,wall:0xb8bec6,accent:0xe03131},...circuit};
function create(){const track=buildTrack(layout),terrain=createTerrain(track,layout.theme),ctx=createSceneryContext(layout,track,terrain),detail=new THREE.Group();ctx.group.add(detail);ctx.qualityGroups=[detail];monacoCity(ctx,detail,footprintClear);return {track,ctx,detail};}
describe('Monaco street fronts and identifiable landmarks',()=>{
  it('retains seven distinct references, over 600 apartments and continuous street fronts',()=>{
    const {ctx}=create(),data=ctx.group.userData;
    expect(data.monacoLandmarks.map(p=>p.id)).toEqual(landmarkData.landmarks.map(p=>p.id));
    expect(data.monacoCity.buildings).toBeGreaterThan(600);
    expect(data.monacoCity.streetFronts).toBeGreaterThan(100);
    expect(data.monacoCity.terraces).toBeGreaterThan(200);
    for(const p of data.monacoLandmarks){expect(p.features.length).toBeGreaterThanOrEqual(4);expect(p.name).toBeTruthy();}
    expect(ctx.group.getObjectByName('Casino paired mosaic dome')).toBeTruthy();
    expect(ctx.group.getObjectByName('Paris rounded stone rotunda')).toBeTruthy();
    expect(ctx.group.getObjectByName('Fairmont rooftop pool')).toBeTruthy();
    expect(ctx.group.getObjectByName('Sainte Dévote rose window')).toBeTruthy();
  });
  it('keeps complete ground footprints and Fairmont supports off every road branch',()=>{
    const {ctx,track}=create();
    for(const p of ctx.group.userData.monacoFootprints){
      expect(isMarineWater(p.x,p.z),`Water at ${p.landmark??p.zone} ${p.x},${p.z}`).toBe(false);
      expect(footprintClear(track.samples,p.x,p.z,p.w,p.d,p.angle,p.margin),`Road intrusion at ${p.landmark??p.zone} ${p.x},${p.z}`).toBe(true);
    }
    for(const p of ctx.group.userData.monacoFairmontSupports)expect(footprintClear(track.samples,p.x,p.z,p.w,p.d,p.angle,p.margin)).toBe(true);
    const fairmont=ctx.group.userData.monacoLandmarks.find(p=>p.id==='fairmont');
    expect(fairmont.minimumUnderside).toBeGreaterThanOrEqual(27);expect(fairmont.footprints.length).toBeGreaterThan(12);
    for(const p of fairmont.footprints){const c=Math.cos(p.angle),s=Math.sin(p.angle);for(const q of track.samples){const dx=q.pos.x-p.x,dz=q.pos.z-p.z;if(Math.abs(dx*c-dz*s)<p.w/2+q.bound+1.5&&Math.abs(dx*s+dz*c)<p.d/2+q.bound+1.5)expect(p.minY-q.pos.y).toBeGreaterThan(6.3);}}
  });
  it('exposes the casino frontage from the mapped square and keeps its clock and domes in low graphics',()=>{
    const {ctx,track,detail}=create();detail.visible=false;ctx.group.updateMatrixWorld(true);
    const casino=ctx.group.getObjectByName('Casino de Monte-Carlo — ornate Belle Époque landmark');
    const clock=ctx.group.getObjectByName('Casino clock face');
    const target=clock.getWorldPosition(new THREE.Vector3());
    const ray=new THREE.Raycaster();
    const origin=track.samples[280].pos.clone().add(new THREE.Vector3(0,2.2,0));
    ray.set(origin,target.clone().sub(origin).normalize());
    const first=ray.intersectObjects(ctx.group.children,true).find(hit=>hit.object.visible&&hit.distance<=origin.distanceTo(target)+.5);
    expect(first).toBeTruthy();
    let parent=first.object;while(parent&&parent!==casino)parent=parent.parent;
    expect(parent).toBe(casino);
    expect(clock.parent).toBe(casino);expect(clock.visible).toBe(true);
    const bounds=new THREE.Box3().setFromObject(casino);
    expect(bounds.max.y-bounds.min.y).toBeGreaterThan(23);
    expect(bounds.max.y-bounds.min.y).toBeLessThan(25);
    const landmark=ctx.group.userData.monacoLandmarks.find(p=>p.id==='casino');
    const frontage=new THREE.Vector3(-Math.sin(landmark.angle),0,-Math.cos(landmark.angle));
    expect(frontage.dot(new THREE.Vector3(-.75297,0,-.65805))).toBeGreaterThan(.999);
  });
  it('preserves silhouettes when facade detail is hidden, and does not consume the marina random sequence',()=>{
    const {ctx,detail}=create(),reference=create(),count=ctx.group.children.length;
    detail.visible=false;
    expect(ctx.group.children.length).toBe(count);
    expect(ctx.group.children.filter(p=>p.name.includes('landmark')).every(p=>p.visible)).toBe(true);
    expect(ctx.group.getObjectByName('Monaco continuous street fronts and hillside apartments').visible).toBe(true);
    expect(ctx.group.userData.monacoFootprints).toEqual(reference.ctx.group.userData.monacoFootprints);
    expect(ctx.rand()).toBe(reference.ctx.rand());
    const texture=facadeWindows();expect(texture.image.data.some((v,i)=>i%4===3&&v===0)).toBe(true);expect(texture.image.data.some((v,i)=>i%4===3&&v===255)).toBe(true);
  });
  it('rejects overlapping rotated rectangles while allowing a small real street gap',()=>{
    const p={x:0,z:0,w:20,d:10,angle:Math.PI/4};
    expect(rectanglesOverlap(p,{...p,x:4,z:3},1)).toBe(true);
    expect(rectanglesOverlap(p,{...p,x:30,z:0},1)).toBe(false);
  });
});
