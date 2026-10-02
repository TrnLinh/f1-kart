import {describe,it,expect,vi,beforeAll,afterAll} from 'vitest';
import * as THREE from 'three';
import {circuit} from '../src/track/circuits/singapore.js';
import {buildTrack} from '../src/track/builder.js';
import {createTerrain,makeGroundHeight} from '../src/track/terrain.js';
import {roadGroundHeight} from '../src/track/heightfield.js';
import {createSceneryContext} from '../src/track/scenery/helpers.js';
import {singaporeDetail} from '../src/track/scenery/singapore-detail.js';

vi.mock('../src/track/textures.js',async()=>{const{Texture}=await import('three');return{makeNoiseTexture:()=>new Texture(),makeGroundDetailTexture:()=>new Texture()};});
beforeAll(()=>vi.stubGlobal('document',{createElement:()=>({getContext:()=>({fillRect(){}})})}));
afterAll(()=>vi.unstubAllGlobals());

function pointSegment(p,a,b) {
  const dx=b.x-a.x,dz=b.z-a.z,den=dx*dx+dz*dz;
  const t=den?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/den)):0;
  return Math.hypot(p.x-a.x-t*dx,p.z-a.z-t*dz);
}
function intersects(a,b,c,d) {
  const x=b.x-a.x,z=b.z-a.z,u=d.x-c.x,v=d.z-c.z,den=x*v-z*u;
  if(Math.abs(den)<1e-10)return false;
  const px=c.x-a.x,pz=c.z-a.z,t=(px*v-pz*u)/den,s=(px*z-pz*x)/den;
  return t>=0&&t<=1&&s>=0&&s<=1;
}
function inside(p,polygon) {
  let positive=false,negative=false;
  for(let i=0;i<polygon.length;i++) {
    const a=polygon[i],b=polygon[(i+1)%polygon.length],cross=(b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
    positive ||= cross>1e-8;negative ||= cross<-1e-8;
  }
  return !(positive&&negative);
}
function roadGap(polygon,segments) {
  const xs=polygon.map(p=>p.x),zs=polygon.map(p=>p.z),bounds={x0:Math.min(...xs),x1:Math.max(...xs),z0:Math.min(...zs),z1:Math.max(...zs)};
  let gap=Infinity,nearest=null;
  for(const segment of segments) {
    const {a,b,radius}=segment;
    // Only distances within 20m of a stand matter to the minimum or assertion.
    const reach=radius+20;
    if(segment.x0>bounds.x1+reach||segment.x1<bounds.x0-reach||segment.z0>bounds.z1+reach||segment.z1<bounds.z0-reach)continue;
    let distance=inside(a,polygon)||inside(b,polygon)?0:Infinity;
    for(let i=0;i<polygon.length;i++) {
      const c=polygon[i],d=polygon[(i+1)%polygon.length];
      distance=Math.min(distance,intersects(a,b,c,d)?0:Infinity,pointSegment(a,c,d),pointSegment(b,c,d),pointSegment(c,a,b),pointSegment(d,a,b));
    }
    if(distance-radius<gap){gap=distance-radius;nearest=segment.index;}
  }
  return {gap,nearest};
}
function setup(engine) {
  const layout={id:'singapore',name:'Singapore',roadWidth:9,boundary:3,...circuit},track=buildTrack(layout),terrain=createTerrain(track,layout.theme),ctx=createSceneryContext(layout,track,terrain);
  if(engine==='integrated') {
    // The retained worker predates root's metric corridor blend. Exercise its
    // actual height-query composition too without editing the shared engine.
    terrain.heightAt=roadGroundHeight(track.samples,makeGroundHeight(track.samples),track.halfWidth);
    ctx.groundAt=terrain.heightAt;
  }
  ctx.quality='high';ctx.qualityGroups=[];singaporeDetail(ctx);ctx.group.updateMatrixWorld(true);
  const segments=track.samples.map((s,index)=>{const a=s.pos,b=track.samples[(index+1)%track.samples.length].pos;return{a,b,index,radius:Math.max(s.bound,track.samples[(index+1)%track.samples.length].bound),x0:Math.min(a.x,b.x),x1:Math.max(a.x,b.x),z0:Math.min(a.z,b.z),z1:Math.max(a.z,b.z)};});
  return {ctx,track,terrain,segments};
}

describe('Singapore complete grandstand road clearance',()=>{
  it.each(['worker','integrated'])('keeps every actual rotated roof, row, seat and support clear with %s ground',engine=>{
    const {ctx,track,terrain,segments}=setup(engine),stands=ctx.group.userData.singaporeStands;
    expect(stands).toHaveLength(5);
    const counts=stands.map(()=>({parts:0,roofs:0})),m=new THREE.Matrix4(),scale=new THREE.Vector3(),position=new THREE.Vector3(),rotation=new THREE.Quaternion();
    let minimum=Infinity,worst=null,groundedColumns=0;
    ctx.group.traverse(mesh=>{
      for(const {index,stand,part}of mesh.userData.singaporeStandInstances??[]) {
        mesh.getMatrixAt(index,m);m.premultiply(mesh.matrixWorld);m.decompose(position,rotation,scale);
        // Read each real mesh's geometry bounds and uploaded instance matrix;
        // do not trust the placement routine's stated length or centre radius.
        mesh.geometry.computeBoundingBox();const box=mesh.geometry.boundingBox;
        const polygon=[[box.min.x,box.min.z],[box.max.x,box.min.z],[box.max.x,box.max.z],[box.min.x,box.max.z]]
          .map(([x,z])=>new THREE.Vector3(x,box.min.y,z).applyMatrix4(m));
        const result=roadGap(polygon,segments);counts[stand].parts++;
        if(Math.abs(scale.y-.8)<.001&&Math.abs(scale.z-14)<.001)counts[stand].roofs++;
        if(stands[stand].shifted&&part==='rear-column') {
          expect(position.y-scale.y/2).toBeCloseTo(terrain.heightAt(position.x,position.z)-.15,3);
          expect(position.y+scale.y/2).toBeCloseTo(stands[stand].center[1]+7.8,3);
          groundedColumns++;
        }
        if(result.gap<minimum){minimum=result.gap;worst={stand,index,mesh:mesh.name,roadSample:result.nearest};}
      }
    });
    for(const count of counts){expect(count.parts).toBeGreaterThan(300);expect(count.roofs).toBe(1);}
    expect(minimum,JSON.stringify(worst)).toBeGreaterThan(1.49);
    for(const stand of stands){expect(stand.length).toBeGreaterThanOrEqual(45);if(stand.shifted){expect(stand.center[1]).toBeCloseTo(stand.groundMax+.2,6);expect(stand.groundMax-stand.groundMin).toBeLessThanOrEqual(4.1);}else expect(stand.center[1]).toBeCloseTo(terrain.heightAt(stand.center[0],stand.center[2]),6);}
    expect(groundedColumns).toBeGreaterThan(3);
    // Read nearby building/palm/landmark bounds from the real scene too. A road
    // fit must not relocate a stand into a different piece of scenery.
    const moved=stands.find(s=>s.shifted),c=Math.cos(moved.angle),s=Math.sin(moved.angle);
    const standPolygon=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z])=>new THREE.Vector3(
      moved.center[0]+x*(moved.length+3)/2*c+z*7*s,0,moved.center[2]-x*(moved.length+3)/2*s+z*7*c));
    const overlap=polygon=>polygon.some(p=>inside(p,standPolygon))||standPolygon.some(p=>inside(p,polygon))||
      polygon.some((a,i)=>standPolygon.some((b,j)=>intersects(a,polygon[(i+1)%polygon.length],b,standPolygon[(j+1)%standPolygon.length])));
    const collision=[];
    ctx.group.traverse(mesh=>{
      if(!mesh.isMesh)return;
      const tags=new Set((mesh.userData.singaporeStandInstances??[]).map(t=>t.index));
      mesh.geometry.computeBoundingBox();const box=mesh.geometry.boundingBox;
      for(let index=0;index<(mesh.isInstancedMesh?mesh.count:1);index++) {
        if(tags.has(index))continue;
        if(mesh.isInstancedMesh){mesh.getMatrixAt(index,m);m.premultiply(mesh.matrixWorld);}else m.copy(mesh.matrixWorld);
        const worldBox=new THREE.Box3().copy(box).applyMatrix4(m);
        if(worldBox.max.y<moved.groundMin-.15||worldBox.min.y>moved.center[1]+8.5)continue;
        const polygon=[[box.min.x,box.min.z],[box.max.x,box.min.z],[box.max.x,box.max.z],[box.min.x,box.max.z]]
          .map(([x,z])=>new THREE.Vector3(x,box.min.y,z).applyMatrix4(m));
        if(overlap(polygon))collision.push({mesh:mesh.name,index});
      }
    });
    expect(collision).toEqual([]);
    expect(stands[3].requestedDistance).toBe(3490);
    const blocked=track.samples[626];
    expect(blocked.dist).toBeCloseTo(1877.728319608311,3);
    console.log('Singapore actual stand clearance',JSON.stringify({engine,counts,minimum,worst,placements:stands}));
    ctx.qualityGroups.forEach(g=>g.visible=false);
    expect(ctx.group.children.find(g=>g.userData.singaporeDetail).visible).toBe(true);
    for(const mesh of ctx.group.children.find(g=>g.userData.singaporeDetail).children)
      if(mesh.userData.singaporeStandInstances?.length)expect(mesh.visible).toBe(true);
  });
});
