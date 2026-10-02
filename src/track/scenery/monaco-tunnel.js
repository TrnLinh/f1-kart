import * as THREE from 'three';
import streets from '../data/monaco-streets-2026-v3.json';
import {footprintClear} from './monaco-detail.js';
import {createRunoffZones,runoffGeometry} from '../runoff.js';

export const monacoStreets=streets;
const closest=(samples,p)=>samples.reduce((best,s,i)=>Math.hypot(s.pos.x-p[0],s.pos.z-p[1])<Math.hypot(samples[best].pos.x-p[0],samples[best].pos.z-p[1])?i:best,0);
export function resolveMonacoStreets(samples) {
  const entry=closest(samples,streets.tunnel.entry),exit=closest(samples,streets.tunnel.exit),indices=[];
  for(let i=entry;i!==exit;i=(i+1)%samples.length){indices.push(i);if(indices.length>samples.length/3)throw new Error('Monaco tunnel direction invalid');}indices.push(exit);
  const at=closest(samples,streets.runoff.entryAnchor),s=samples[at];
  const polygon=streets.runoff.polygonXZ.map(([x,z])=>{
    // Match the retained downhill road profile near the mouth. The refuge then
    // gently levels towards its outer barrier rather than floating above it.
    const along=(x-s.pos.x)*s.tangent.x+(z-s.pos.z)*s.tangent.z;
    const offset=Math.min(30,Math.max(-14,along));
    return [x,s.pos.y+s.grade*offset+.015,z];
  });
  const near=samples.filter(q=>q.dist>s.dist-90&&q.dist<s.dist+150);
  const surfaceHeight=(x,z,base)=>{
    let distance=Infinity,roadY=base,bound=s.bound;
    for(let i=0;i<near.length-1;i++){
      const a=near[i],b=near[i+1],dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z;
      const t=THREE.MathUtils.clamp(((x-a.pos.x)*dx+(z-a.pos.z)*dz)/(dx*dx+dz*dz),0,1);
      const d=Math.hypot(x-a.pos.x-dx*t,z-a.pos.z-dz*t);
      if(d<distance){distance=d;roadY=THREE.MathUtils.lerp(a.pos.y,b.pos.y,t);bound=a.bound;}
    }
    const blend=THREE.MathUtils.smoothstep(distance,bound+.25,bound+6);
    return THREE.MathUtils.lerp(roadY+.008,base,blend);
  };
  return {tunnel:{...streets.tunnel,entryIndex:entry,exitIndex:exit,indices,length:samples[exit].dist-samples[entry].dist},
    runoffZones:[{id:streets.runoff.id,polygon,surfaceHeight,openings:[{fromDist:s.dist-streets.runoff.openingBefore,toDist:s.dist+streets.runoff.openingAfter,side:streets.runoff.openingSide}],outerBarrierEdges:streets.runoff.outerBarrierEdges,visualRevision:streets.runoff.visualRevision,estimated:true}]};
}

const box=new THREE.BoxGeometry(1,1,1),up=new THREE.Vector3(0,1,0);
function batch(group,list,mat,name,geometry=box) {
  if(!list.length)return;
  const mesh=new THREE.InstancedMesh(geometry,mat,list.length),m=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),scale=new THREE.Vector3();
  for(let i=0;i<list.length;i++){const p=list[i];q.setFromAxisAngle(up,p.angle??0);v.set(p.x,p.y,p.z);scale.set(p.w,p.h,p.d);m.compose(v,q,scale);mesh.setMatrixAt(i,m);}
  mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
const concrete=()=>new THREE.MeshStandardMaterial({color:0xbeb8a9,roughness:.97,emissive:0x252320,emissiveIntensity:.22,side:THREE.DoubleSide});
// A swept profile follows every3m road sample, so walls/ceiling curve together
// and preserve the inherited vertical profile. Overhead is the only exception
// to road footprint clearance. Side faces are outside the playable boundary.
function strip(group,samples,indices,a,b,mat,name,start=0,end=indices.length-1){
  const pos=[],idx=[];
  for(let k=start;k<=end;k++){const s=samples[indices[k]];for(const [off,height]of[a,b])pos.push(s.pos.x+s.normal.x*off,s.pos.y+height,s.pos.z+s.normal.z*off);}
  for(let k=0;k<end-start;k++){const i=k*2;idx.push(i,i+1,i+2,i+1,i+3,i+2);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,mat);mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=true;group.add(mesh);return mesh;
}
export function monacoTunnel(ctx,detail) {
  const resolved=resolveMonacoStreets(ctx.samples),t=resolved.tunnel,ss=ctx.samples,ii=t.indices;
  const group=new THREE.Group();group.name='Fairmont curved tunnel and Nouvelle Chicane refuge';ctx.group.add(group);
  const optional=detail??new THREE.Group();
  if(!detail){optional.name='Monaco high graphics tunnel service details';ctx.group.add(optional);ctx.qualityGroups?.push(optional);}
  const mat=concrete(),H=t.ceilingHeight,W=t.innerHalfWidth,T=t.wallThickness,core=ii.findIndex(i=>ss[i].dist-ss[ii[0]].dist>=t.closedCoreLength);
  const coreEnd=core<0?ii.length-1:core;
  strip(group,ss,ii,[-W,H],[W,H],mat,'Continuous low concrete tunnel ceiling');
  strip(group,ss,ii,[-W-T,H+t.slabThickness],[W+T,H+t.slabThickness],mat,'Solid Fairmont foundation roof deck');
  for(const side of [-1,1]){
    const offset=side*W,end=side===t.seawardSide?coreEnd:ii.length-1;
    strip(group,ss,ii,[offset,-.25],[offset,H],mat,side===t.seawardSide?'Enclosed seaward tunnel core wall':'Continuous inland tunnel retaining wall',0,end);
    strip(group,ss,ii,[side*(W+T),H],[side*(W+T),H+t.slabThickness],mat,'Roof slab edge fascia');
    strip(group,ss,ii,[offset,H-.8],[side*(W-.65),H],mat,'Concrete ceiling haunch');
    if(side===t.seawardSide&&coreEnd<ii.length-1){
      strip(group,ss,ii,[offset,-.2],[offset,1.15],mat,'Seaward gallery solid parapet',coreEnd);
      strip(group,ss,ii,[offset,H-.9],[offset,H],mat,'Seaward gallery lintel',coreEnd);
    }
  }
  const ribs=[],piers=[],fixtures=[],ducts=[],joints=[],portals=[],service=[];
  let last=-Infinity;
  for(let k=0;k<ii.length;k++){
    const s=ss[ii[k]],d=s.dist-ss[ii[0]].dist,angle=Math.atan2(s.tangent.x,s.tangent.z);
    if(d-last<t.baySpacing&&k!==ii.length-1)continue;last=d;
    ribs.push({x:s.pos.x,y:s.pos.y+H-.1,z:s.pos.z,w:2*W,h:.2,d:.36,angle});
    for(const side of [-1,1]){
      const off=side*(W-.42);
      fixtures.push({x:s.pos.x+s.normal.x*off,y:s.pos.y+H-.34,z:s.pos.z+s.normal.z*off,w:.28,h:.12,d:2.4,angle});
      if(k>=coreEnd&&side===t.seawardSide)piers.push({x:s.pos.x+s.normal.x*(W+.15)*side,y:s.pos.y+H/2,z:s.pos.z+s.normal.z*(W+.15)*side,w:.6,h:H,d:.9,angle});
    }
    joints.push({x:s.pos.x+s.normal.x*(W-.025),y:s.pos.y+H/2,z:s.pos.z+s.normal.z*(W-.025),w:.025,h:H,d:.025,angle});
    if(k%3===0)service.push({x:s.pos.x+s.normal.x*(W-.04),y:s.pos.y+1.7,z:s.pos.z+s.normal.z*(W-.04),w:.05,h:1.1,d:.6,angle});
  }
  for(let k=0;k<ii.length-1;k++){
    const a=ss[ii[k]],b=ss[ii[k+1]],mid=a.pos.clone().add(b.pos).multiplyScalar(.5),angle=Math.atan2(b.pos.x-a.pos.x,b.pos.z-a.pos.z),d=a.pos.distanceTo(b.pos)+.03;
    ducts.push({x:mid.x+a.normal.x*(W-.28),y:mid.y+H-.6,z:mid.z+a.normal.z*(W-.28),w:.25,h:.28,d,angle});
  }
  for(const i of[ii[0],ii.at(-1)]){
    const s=ss[i],angle=Math.atan2(s.tangent.x,s.tangent.z);
    portals.push({x:s.pos.x,y:s.pos.y+H+.4,z:s.pos.z,w:2*(W+T+.3),h:1.1,d:1.2,angle});
    for(const side of[-1,1])portals.push({x:s.pos.x+s.normal.x*(W+.3)*side,y:s.pos.y+H/2,z:s.pos.z+s.normal.z*(W+.3)*side,w:.65,h:H,d:1.2,angle});
  }
  batch(group,ribs,concrete(),'Low transverse concrete ribs');batch(group,piers,concrete(),'Late tunnel sea gallery piers');batch(group,portals,concrete(),'Fairmont tunnel portal frames');
  batch(group,fixtures,new THREE.MeshStandardMaterial({color:0xfff0cd,emissive:0xffe3ac,emissiveIntensity:2,roughness:.45}),'Continuous rows of warm tunnel strip fixtures');
  batch(optional,ducts,new THREE.MeshStandardMaterial({color:0x6b6b65,roughness:.78,metalness:.2}),'Inland service duct and cable tray');
  batch(optional,joints,new THREE.MeshStandardMaterial({color:0x817e73,roughness:1}),'Concrete expansion joints');
  batch(optional,service,new THREE.MeshStandardMaterial({color:0x547459,emissive:0x243522,emissiveIntensity:.6}),'Tunnel service and emergency cabinets');
  // Sparse non-shadowing fill lights are real illumination rather than merely
  // emissive rectangles. Instanced fixtures carry the denser visual rhythm.
  for(let k=5;k<coreEnd;k+=10){const s=ss[ii[k]],light=new THREE.PointLight(0xffe6bd,34,20,2);light.position.set(s.pos.x,s.pos.y+H-.6,s.pos.z);light.name='Tunnel warm fixture illumination';group.add(light);}
  const zone=createRunoffZones(resolved.runoffZones).zones[0],positions=zone.polygon.map(([x,y,z])=>new THREE.Vector3(x,zone.heightAt(x,z),z));
  const g=runoffGeometry(zone);
  // The physical apron overlaps the road to make a continuous junction, but
  // its lighter paving must not cover the main asphalt/texture/racing line.
  // Interpolated distance on the fine triangles clips only the visual overlay.
  const road=ss.filter(s=>s.dist>zone.openings[0].fromDist-45&&s.dist<zone.openings[0].toDist+70),pavedDistance=[];
  const vertices=g.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i);let nearest=Infinity;
    for(let k=0;k<road.length-1;k++){const a=road[k].pos,b=road[k+1].pos,dx=b.x-a.x,dz=b.z-a.z;
      const t=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);
      nearest=Math.min(nearest,Math.hypot(x-a.x-dx*t,z-a.z-dz*t));}
    pavedDistance.push(nearest);
  }
  g.setAttribute('apronRoadDistance',new THREE.Float32BufferAttribute(pavedDistance,1));
  const apronMaterial=new THREE.MeshStandardMaterial({color:0x686c66,roughness:.96,side:THREE.DoubleSide});
  apronMaterial.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float apronRoadDistance; varying float vApronRoadDistance;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvApronRoadDistance=apronRoadDistance;');
    shader.fragmentShader='varying float vApronRoadDistance;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>\nif(vApronRoadDistance<${(ctx.layout.roadWidth/2+.02).toFixed(3)}) discard;`);
  };
  apronMaterial.customProgramCacheKey=()=>`monaco-apron-preserve-road-${ctx.layout.roadWidth}`;
  const asphalt=new THREE.Mesh(g,apronMaterial);asphalt.name='Drive-in escape refuge asphalt — same polygon as physics';asphalt.receiveShadow=true;group.add(asphalt);
  const barriers=[],edgePaint=[],tyres=[],tyreBeds=[],paint=[];
  const barrierHeight=streets.runoff.barrierHeight;
  for(const e of zone.outerBarrierEdges){const a=positions[e],b=positions[(e+1)%positions.length],angle=Math.atan2(b.x-a.x,b.z-a.z),length=Math.hypot(b.x-a.x,b.z-a.z);
    for(let d=0;d<length;d+=4){const span=Math.min(4,length-d),p=a.clone().lerp(b,(d+span/2)/length);
      barriers.push({x:p.x,y:zone.heightAt(p.x,p.z)+barrierHeight/2,z:p.z,w:.45,h:barrierHeight,d:span,angle});}
    for(let d=2;d<length;d+=8){const p=a.clone().lerp(b,d/length);edgePaint.push({x:p.x,y:zone.heightAt(p.x,p.z)+barrierHeight/2,z:p.z,w:.46,h:barrierHeight*.58,d:1.2,angle});}
  }
  // Low perimeter protection only. The junction mouth and all racing-road
  // branches stay open; complete footprint checks also cover nearby hairpins.
  const safe=parts=>parts.filter(p=>footprintClear(ss,p.x,p.z,p.w,p.d,p.angle,.15));
  const safeBarriers=safe(barriers),safeEdgePaint=safe(edgePaint);
  batch(group,safeBarriers,new THREE.MeshStandardMaterial({color:0xe8e3d5,roughness:.9}),'Apron short low outer protection blocks');
  batch(group,safeEdgePaint,new THREE.MeshStandardMaterial({color:0xac4339,roughness:.88}),'Plain muted red faces on low apron blocks');
  for(const bed of streets.runoff.tyreBeds){
    if(!footprintClear(ss,bed.x,bed.z,bed.w,bed.d,bed.angle,.15))continue;
    tyreBeds.push(bed);const c=Math.cos(bed.angle),s=Math.sin(bed.angle);
    for(const u of[-.39,.39])for(let k=0;k<6;k++)for(let row=0;row<3;row++){
      const v=-2.75+k*1.1,x=bed.x+u*c+v*s,z=bed.z-u*s+v*c;
      tyres.push({x,y:zone.heightAt(x,z)+.115+row*.28,z,w:1,h:1,d:1,angle:bed.angle});
    }
  }
  const tyreGeometry=new THREE.TorusGeometry(.285,.105,5,12);tyreGeometry.rotateX(Math.PI/2);
  batch(group,tyres,new THREE.MeshStandardMaterial({color:0x242724,roughness:.97}),'Original stacked black tyre protection bundles',tyreGeometry);
  // Drape plain race-apron paint over the same finely triangulated physical
  // surface. Paint is flush decoration, never a wall or collision boundary.
  for(const panel of streets.runoff.paintPanels){
    const points=panel.polygonXZ.map(([x,z])=>[x,zone.heightAt(x,z)+.025,z]);
    const patch=createRunoffZones([{polygon:points,surfaceHeight:(x,z)=>zone.heightAt(x,z)+.025}]).zones[0];
    const mesh=new THREE.Mesh(runoffGeometry(patch,.6),new THREE.MeshStandardMaterial({color:panel.color,roughness:.97,side:THREE.DoubleSide}));
    mesh.name=panel.role;mesh.receiveShadow=true;group.add(mesh);paint.push({role:panel.role,polygon:points});
  }
  ctx.group.userData.monacoTunnel={entry:t.entryIndex,exit:t.exitIndex,sampleCount:ii.length,length:t.length,minimumClearance:t.ribClearance,ceilingHeight:H,innerWidth:W*2,coreLength:t.closedCoreLength,seawardGallery:true,estimated:true,footprintException:'Tunnel roof, ribs and luminaires above road only'};
  ctx.group.userData.monacoRunoff={...zone,barriers:safeBarriers,chevrons:safeEdgePaint,tyreBeds,paint,barrierHeight};
  return resolved;
}

// Optional coordinator camera hook. The standard4.6m chase can enter a real-
// proportion tunnel ceiling on the retained uphill road, so clamp by the road
// height beneath the CAMERA, rather than by the car height10m further ahead.
export function fitMonacoTunnelCamera(camera,samples,tunnel,look) {
  const i=closest(samples,[camera.position.x,camera.position.z]),s=samples[i];
  if(i<tunnel.entry||i>tunnel.exit||Math.hypot(camera.position.x-s.pos.x,camera.position.z-s.pos.z)>20)return false;
  let road=s.pos.clone(),normal=s.normal,distance=Infinity;
  for(const index of [i-1,i]){
    if(index<tunnel.entry||index>=tunnel.exit)continue;
    const a=samples[index],b=samples[index+1],dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z;
    const t=THREE.MathUtils.clamp(((camera.position.x-a.pos.x)*dx+(camera.position.z-a.pos.z)*dz)/(dx*dx+dz*dz),0,1);
    const p=a.pos.clone().lerp(b.pos,t),d=(camera.position.x-p.x)**2+(camera.position.z-p.z)**2;
    if(d<distance){distance=d;road=p;normal=a.normal.clone().lerp(b.normal,t).normalize();}
  }
  const lateral=(camera.position.x-road.x)*normal.x+(camera.position.z-road.z)*normal.z;
  const fitted=THREE.MathUtils.clamp(lateral,-tunnel.innerWidth/2+.75,tunnel.innerWidth/2-.75);
  const y=THREE.MathUtils.clamp(camera.position.y,road.y+1.2,road.y+tunnel.ceilingHeight-.7);
  const changed=Math.abs(fitted-lateral)>1e-6||Math.abs(y-camera.position.y)>1e-6;
  camera.position.x+=normal.x*(fitted-lateral);camera.position.z+=normal.z*(fitted-lateral);camera.position.y=y;
  if(changed&&look)camera.lookAt(look);return changed;
}
