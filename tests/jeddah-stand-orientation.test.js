import {describe,it,expect,vi,beforeAll,afterAll} from 'vitest';
import * as THREE from 'three';
import {circuit} from '../src/track/circuits/jeddah.js';
import {buildTrack} from '../src/track/builder.js';
import {createTerrain} from '../src/track/terrain.js';
import {createSceneryContext} from '../src/track/scenery/helpers.js';
import {jeddahDetail,jeddahGrandstand} from '../src/track/scenery/jeddah-detail.js';
vi.mock('../src/track/textures.js',async()=>{const {Texture}=await import('three');return {makeNoiseTexture:()=>new Texture(),makeGroundDetailTexture:()=>new Texture()};});
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})}));
afterAll(()=>vi.unstubAllGlobals());
function instances(group,name,filter=()=>true) {
  const items=[],matrix=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),scale=new THREE.Vector3();
  group.traverse(mesh=>{if(!mesh.isInstancedMesh||!mesh.name.startsWith(name))return;
    for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);matrix.decompose(p,q,scale);
      if(filter(scale)){items.push({local:p.clone(),world:mesh.localToWorld(p.clone()),scale:scale.clone()});}}
  });return items;
}
const horizontal=v=>v.clone().setY(0).normalize();
function verifyStand(stand) {
      const target=new THREE.Vector3(...stand.userData.roadAnchor),rows=instances(stand,'Separate terrace risers').sort((a,b)=>a.local.y-b.local.y);
      expect(rows).toHaveLength(9);
      const lowest=rows[0].world,highest=rows.at(-1).world,toward=horizontal(target.clone().sub(stand.position));
      expect(horizontal(lowest.clone().sub(highest)).dot(toward)).toBeGreaterThan(.99);
      expect(lowest.distanceTo(target)).toBeLessThan(highest.distanceTo(target));
      const pans=instances(stand,'Individual seats',s=>s.y<.2),backs=instances(stand,'Individual seats',s=>s.y>.5);
      expect(pans.length).toBeGreaterThan(500);expect(backs).toHaveLength(pans.length);
      for(let i=0;i<pans.length;i++)expect(horizontal(pans[i].world.clone().sub(backs[i].world)).dot(toward)).toBeGreaterThan(.99);
      const supports=instances(stand,'Roof and terrace supports'),tall=supports.filter(p=>p.scale.y>11),short=supports.filter(p=>p.scale.y>2&&p.scale.y<3);
      expect(tall.length).toBeGreaterThan(0);expect(short).toHaveLength(tall.length);
      expect(horizontal(short[0].world.clone().sub(tall[0].world)).dot(toward)).toBeGreaterThan(.99);
}
describe('Jeddah grandstands face their intended road segment',()=>{
  it('places lowest terraces and seat fronts toward road, with tall supports at rear',()=>{
    const track=buildTrack(circuit),terrain=createTerrain(track,circuit.theme),ctx=createSceneryContext(circuit,track,terrain);
    ctx.quality='high';ctx.qualityGroups=[];jeddahDetail(ctx);ctx.group.updateMatrixWorld(true);
    const stands=ctx.group.children.filter(g=>g.name==='Jeddah — estimated roofed grandstand');
    expect(stands).toHaveLength(2);stands.forEach(verifyStand);
  });
  it('faces the intended road on either side through four travel headings',()=>{
    for(const heading of [0,Math.PI/2,Math.PI,-Math.PI/2])for(const side of [-1,1]) {
      const tangent=new THREE.Vector3(Math.sin(heading),0,Math.cos(heading)),normal=new THREE.Vector3(-tangent.z,0,tangent.x);
      const samples=Array.from({length:401},(_,i)=>({pos:new THREE.Vector3(1000,0,500).addScaledVector(tangent,(i-200)*3),tangent,normal,dist:(i-200)*3,bound:9.5}));
      const ctx={samples,n:samples.length,group:new THREE.Group(),quality:'high',qualityGroups:[],groundAt:()=>0};
      jeddahGrandstand(ctx,new THREE.Group(),[],0,side,90);ctx.group.updateMatrixWorld(true);
      expect(ctx.group.children).toHaveLength(1);verifyStand(ctx.group.children[0]);
    }
  });
});
