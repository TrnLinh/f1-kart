import{describe,it,expect,vi,beforeAll,afterAll}from'vitest';
import*as THREE from'three';
import{circuit}from'../src/track/circuits/monaco.js';
import{buildTrack}from'../src/track/builder.js';
import{createSceneryContext}from'../src/track/scenery/helpers.js';
import{monacoTunnel,resolveMonacoStreets,monacoStreets,fitMonacoTunnelCamera}from'../src/track/scenery/monaco-tunnel.js';
import{footprintClear}from'../src/track/scenery/monaco-detail.js';
vi.mock('../src/track/textures.js',async()=>{const{Texture}=await import('three');return{makeNoiseTexture:()=>new Texture(),makeGroundDetailTexture:()=>new Texture()};});
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})}));afterAll(()=>vi.unstubAllGlobals());
const layout={id:'monaco',name:'Monaco',theme:{grass:0xb5aa98,wall:0xb8bec6,accent:0xe03131},...circuit};
describe('Monaco concrete tunnel and drive-in refuge',()=>{
 it('registers estimated portals immediately after Portier and preserves road scale',()=>{
  const track=buildTrack(layout),r=resolveMonacoStreets(track.samples),t=r.tunnel;
  expect(t.length).toBeGreaterThan(325);expect(t.length).toBeLessThan(365);
  expect(track.samples[t.entryIndex].pos.x).toBeGreaterThan(400);
  expect(track.samples[t.entryIndex].pos.z).toBeLessThan(-330);
  expect(t.estimated).toBe(true);expect(monacoStreets.measured).toBe(false);
  expect(track.length).toBeCloseTo(3321.237,2);
 });
 it('follows every road sample with a continuous low ceiling and clear playable sidewalls',()=>{
  const track=buildTrack(layout),ctx=createSceneryContext(layout,track,null);ctx.qualityGroups=[];
  const detail=new THREE.Group();ctx.group.add(detail);monacoTunnel(ctx,detail);
  const t=ctx.group.userData.monacoTunnel,r=resolveMonacoStreets(track.samples).tunnel;
  expect(t.minimumClearance).toBe(4.6);expect(t.innerWidth).toBe(12.2);
  const shell=ctx.group.children.find(g=>g.name.startsWith('Fairmont curved')),roof=shell.children.find(o=>o.name==='Continuous low concrete tunnel ceiling');
  expect(roof.geometry.attributes.position.count).toBe(r.indices.length*2);
  expect(roof.geometry.index.count).toBe((r.indices.length-1)*6);
  for(let k=0;k<r.indices.length;k++)for(let side=0;side<2;side++){
   const s=track.samples[r.indices[k]],pos=roof.geometry.attributes.position;
   expect(pos.getY(k*2+side)-s.pos.y).toBeCloseTo(4.8,4);
   expect(Math.hypot(pos.getX(k*2+side)-s.pos.x,pos.getZ(k*2+side)-s.pos.z)).toBeCloseTo(6.1,3);
   expect(6.1-s.bound).toBeGreaterThan(.6);
  }
  expect(shell.children.some(o=>o.name==='Enclosed seaward tunnel core wall')).toBe(true);
  expect(shell.children.some(o=>o.name==='Late tunnel sea gallery piers')).toBe(true);
  expect(shell.children.filter(o=>o.isPointLight).length).toBeGreaterThan(4);
  const sample=track.samples[t.entry+30],camera=new THREE.PerspectiveCamera();camera.position.copy(sample.pos).add(new THREE.Vector3(0,4.6,0));
  expect(fitMonacoTunnelCamera(camera,track.samples,t,sample.pos)).toBe(true);expect(camera.position.y-sample.pos.y).toBeCloseTo(4.1,4);
 });
 it('shares a triangulated drive-in surface with physics and keeps all refuge barriers off every road branch',()=>{
  const track=buildTrack(layout),ctx=createSceneryContext(layout,track,null);ctx.qualityGroups=[];monacoTunnel(ctx);
  const r=ctx.group.userData.monacoRunoff;expect(r.polygon.length).toBe(7);
  expect(r.openings[0].side).toBe(1);expect(r.openings[0].fromDist).toBeGreaterThan(1980);expect(r.openings[0].toDist).toBeLessThan(2050);
  for(const p of r.polygon)expect(p.every(Number.isFinite)).toBe(true);
  for(const p of [...r.barriers,...r.chevrons])expect(footprintClear(track.samples,p.x,p.z,p.w,p.d,p.angle,.15)).toBe(true);
  expect(r.barriers.length).toBeGreaterThan(2);
  const shell=ctx.group.children.find(g=>g.name.startsWith('Fairmont curved')),surface=shell.children.find(o=>o.name.startsWith('Drive-in escape'));
  expect(surface.geometry.index.count).toBe(15);
  const pos=surface.geometry.attributes.position;for(let i=0;i<r.polygon.length;i++)expect(new THREE.Vector3().fromBufferAttribute(pos,i).toArray()).toEqual(r.polygon[i].map(Math.fround));
 });
});
