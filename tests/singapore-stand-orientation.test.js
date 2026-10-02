import {describe,it,expect,vi,beforeAll,afterAll} from 'vitest';
import * as THREE from 'three';
import {circuit} from '../src/track/circuits/singapore.js';
import {buildTrack} from '../src/track/builder.js';
import {createTerrain} from '../src/track/terrain.js';
import {createSceneryContext} from '../src/track/scenery/helpers.js';
import {singaporeDetail} from '../src/track/scenery/singapore-detail.js';
vi.mock('../src/track/textures.js',async()=>{const {Texture}=await import('three');return {makeNoiseTexture:()=>new Texture(),makeGroundDetailTexture:()=>new Texture()};});
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})}));
afterAll(()=>vi.unstubAllGlobals());
const horizontal=v=>v.clone().setY(0).normalize();
const close=(a,b)=>Math.abs(a-b)<.001;
function positions(group,filter) {
  const out=[],m=new THREE.Matrix4(),p=new THREE.Vector3(),q=new THREE.Quaternion(),s=new THREE.Vector3();
  group.traverse(mesh=>{if(!mesh.isInstancedMesh)return;const tags=new Map((mesh.userData.singaporeStandInstances??[]).map(t=>[t.index,t]));for(let i=0;i<mesh.count;i++){
    mesh.getMatrixAt(i,m);m.decompose(p,q,s);if(filter(s,tags.get(i)))out.push(mesh.localToWorld(p.clone()));
  }});return out;
}
describe('Singapore grandstands face intended road independent of travel direction',()=>{
  it('puts lowest terraces and the front of each seat toward road, and canopy columns behind',()=>{
    const layout={id:'singapore',name:'Singapore',roadWidth:9,boundary:3,...circuit},track=buildTrack(layout),terrain=createTerrain(track,layout.theme),ctx=createSceneryContext(layout,track,terrain);
    ctx.quality='high';ctx.qualityGroups=[];singaporeDetail(ctx);ctx.group.updateMatrixWorld(true);
    const stands=ctx.group.userData.singaporeStands;expect(stands).toHaveLength(5);expect(new Set(stands.map(s=>s.side)).size).toBe(2);
    const pans=positions(ctx.group,s=>close(s.x,.65)&&close(s.y,.35)&&close(s.z,.55));
    const backs=positions(ctx.group,s=>close(s.x,.65)&&close(s.y,.55)&&close(s.z,.1));
    expect(backs).toHaveLength(pans.length);
    for(const stand of stands) {
      const center=new THREE.Vector3(...stand.center),target=new THREE.Vector3(...stand.roadAnchor),toward=horizontal(target.clone().sub(center));
      const rows=positions(ctx.group,s=>close(s.x,stand.length)&&close(s.y,.25)&&close(s.z,1.2))
        .filter(p=>p.clone().sub(center).setY(0).length()<6).sort((a,b)=>a.y-b.y);
      expect(rows).toHaveLength(9);
      expect(horizontal(rows[0].clone().sub(rows.at(-1))).dot(toward)).toBeGreaterThan(.99);
      expect(rows[0].distanceTo(target)).toBeLessThan(rows.at(-1).distanceTo(target));
      const columns=positions(ctx.group,(s,tag)=>tag?.part==='rear-column'&&close(s.x,.28)&&close(s.z,.28))
        .filter(p=>p.clone().sub(center).setY(0).length()<stand.length/2+1);
      expect(columns.length).toBeGreaterThan(3);
      for(const column of columns)expect(column.clone().sub(center).setY(0).dot(toward)).toBeLessThan(-5.9);
    }
    // Pan/back pairs are read from actual uploaded instance matrices. Match
    // by stand extent rather than assuming that a rotation angle is correct.
    for(let i=0;i<pans.length;i++) {
      const front=horizontal(pans[i].clone().sub(backs[i]));
      const stand=stands.reduce((a,b)=>pans[i].distanceTo(new THREE.Vector3(...a.center))<pans[i].distanceTo(new THREE.Vector3(...b.center))?a:b);
      const toward=horizontal(new THREE.Vector3(...stand.roadAnchor).sub(new THREE.Vector3(...stand.center)));
      expect(front.dot(toward)).toBeGreaterThan(.99);
    }
  });
});
