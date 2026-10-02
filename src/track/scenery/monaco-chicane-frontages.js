import * as THREE from 'three';
import {facadeWindows} from './monaco-city.js';
import {footprintClear} from './monaco-detail.js';
import {createRunoffZones} from '../runoff.js';

// Original estimated basement/frontage masses beside the uphill street. Monaco
// reference photographs show built terraces here, rather than a bare raster hill.
export function monacoChicaneFrontages(ctx,detail,zone) {
  const runoff=createRunoffZones([zone]);
  const buildings=[],windows=[],roofs=[],footprints=[];
  for(let i=118;i<=180;i+=5){
    const s=ctx.samples[i],side=Math.sign((5-s.pos.x)*s.normal.x+(-8-s.pos.z)*s.normal.z);
    const offset=s.bound+2.7,x=s.pos.x+s.normal.x*offset*side,z=s.pos.z+s.normal.z*offset*side;
    const angle=Math.atan2(s.tangent.x,s.tangent.z)+Math.PI/2,w=13,d=3.2;
    const c=Math.cos(angle),sn=Math.sin(angle);
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*(w+.6)/2*c+b*(d+.6)/2*sn,z-a*(w+.6)/2*sn+b*(d+.6)/2*c]);
    if(corners.some(([x,z],i)=>{const q=corners[(i+1)%corners.length];return runoff.intersects({x,z},{x:q[0],z:q[1]});})||!footprintClear(ctx.samples,x,z,w+.6,d+.6,angle,.4))continue;
    const floor=zone.heightAt(x,z),height=s.pos.y+12-floor;
    if(height<12)continue;
    const p={x,z,w,d,angle,y:floor,h:height,margin:.4,estimated:true};footprints.push({...p,w:w+.6,d:d+.6});
    buildings.push({...p,y:floor+height/2,color:i%10===3?0xd5a98f:0xe3d3bc});
    roofs.push({...p,y:floor+height+.2,w:w+.3,h:.4,d:d+.3,color:0xa8785e});
    for(const sign of[-1,1])windows.push({x:x+sn*sign*(d/2+.04),z:z+c*sign*(d/2+.04),y:floor+height/2,w:w-.8,h:height-1,d:1,angle:angle+(sign<0?Math.PI:0)});
  }
  const batch=(list,name,geometry,material,parent)=>{
    const mesh=new THREE.InstancedMesh(geometry,material,list.length),m=new THREE.Matrix4(),q=new THREE.Quaternion();
    list.forEach((p,i)=>{q.setFromAxisAngle(new THREE.Vector3(0,1,0),p.angle);m.compose(new THREE.Vector3(p.x,p.y,p.z),q,new THREE.Vector3(p.w,p.h,p.d));mesh.setMatrixAt(i,m);if(p.color)mesh.setColorAt(i,new THREE.Color(p.color));});
    mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
  };
  const stone=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9}),box=new THREE.BoxGeometry(1,1,1);
  batch(buildings,'Nouvelle Chicane terraced city basements and frontages',box,stone,ctx.group);
  batch(roofs,'Nouvelle Chicane original terracotta frontage roofs',box,stone,ctx.group);
  batch(windows,'Nouvelle Chicane original apartment windows',new THREE.PlaneGeometry(1,1),new THREE.MeshStandardMaterial({map:facadeWindows(),transparent:true,roughness:.9}),detail);
  ctx.chicaneFrontages=footprints;ctx.group.userData.monacoChicaneFrontages=footprints;
}
