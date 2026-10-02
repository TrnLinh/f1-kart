import * as THREE from 'three';
import { addClouds, scatterPalms } from './helpers.js';
import marine from '../data/monaco-ocean-2026-v2.json';
import { monacoMarine, isMarineWater } from './monaco-marine.js';
import { monacoCity, rectanglesOverlap } from './monaco-city.js';
import { monacoTunnel, resolveMonacoStreets } from './monaco-tunnel.js';
import { monacoChicaneFrontages } from './monaco-chicane-frontages.js';
import { createRunoffZones } from '../runoff.js';

const UP = new THREE.Vector3(0,1,0);
const box = new THREE.BoxGeometry(1,1,1);
const unit = new THREE.Matrix4(), quaternion = new THREE.Quaternion();
const material = color => new THREE.MeshStandardMaterial({color, roughness:0.86});
function instance(group,mat,placements,name,geometry=box) {
  if(!placements.length)return;
  const mesh=new THREE.InstancedMesh(geometry,mat,placements.length);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;
  for(let i=0;i<placements.length;i++){
    const p=placements[i];quaternion.setFromAxisAngle(UP,p.angle??0);
    unit.compose(new THREE.Vector3(p.x,p.y,p.z),quaternion,new THREE.Vector3(p.w,p.h,p.d));
    mesh.setMatrixAt(i,unit);if(p.color!==undefined)mesh.setColorAt(i,new THREE.Color(p.color));
  }
  group.add(mesh);return mesh;
}
export function insideHarbour(x,z,polygon=marine.harbour.polygon) {
  let inside=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){
    const a=polygon[i],b=polygon[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }return inside;
}
// Exact rectangle/road-capsule clearance, including edges at close hairpins.
export function footprintClear(samples,x,z,w,d,angle,margin=1) {
  const radius=Math.hypot(w,d)/2+margin,cos=Math.cos(angle),sin=Math.sin(angle);
  const corners=[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]]
    .map(([u,v])=>[x+u*cos+v*sin,z-u*sin+v*cos]);
  const within=p=>{const dx=p[0]-x,dz=p[1]-z;return Math.abs(dx*cos-dz*sin)<=w/2&&Math.abs(dx*sin+dz*cos)<=d/2;};
  function pointSegment(p,a,b){
    const dx=b[0]-a[0],dz=b[1]-a[1],denom=dx*dx+dz*dz;
    const t=denom?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/denom)):0;
    return (p[0]-a[0]-t*dx)**2+(p[1]-a[1]-t*dz)**2;
  }
  function crosses(a,b,c,e){
    const dx=b[0]-a[0],dz=b[1]-a[1],ex=e[0]-c[0],ez=e[1]-c[1],det=dx*ez-dz*ex;
    if(Math.abs(det)<1e-10)return false;
    const px=c[0]-a[0],pz=c[1]-a[1],t=(px*ez-pz*ex)/det,u=(px*dz-pz*dx)/det;
    return t>=0&&t<=1&&u>=0&&u<=1;
  }
  for(let i=0;i<samples.length;i++){
    const s=samples[i],q=samples[(i+1)%samples.length],bound=Math.max(s.bound,q.bound)+margin;
    const a=[s.pos.x,s.pos.z],b=[q.pos.x,q.pos.z];
    if(Math.hypot(x-a[0],z-a[1])>radius+bound+Math.hypot(b[0]-a[0],b[1]-a[1]))continue;
    if(within(a)||within(b))return false;
    for(let j=0;j<4;j++){
      const c=corners[j],e=corners[(j+1)%4];
      if(crosses(a,b,c,e)||Math.min(pointSegment(c,a,b),pointSegment(e,a,b),pointSegment(a,c,e),pointSegment(b,c,e))<bound*bound)return false;
    }
  }
  return true;
}

function streets(ctx,detail,clearance=footprintClear) {
  const {samples,group,groundAt}=ctx,paving=[],walls=[],markings=[];
  for(let i=0;i<samples.length;i+=3){
    const s=samples[i],q=samples[(i+3)%samples.length],angle=Math.atan2(s.tangent.x,s.tangent.z);
    for(const side of [-1,1]){
      const offset=s.bound+1.8,x=s.pos.x+s.normal.x*offset*side,z=s.pos.z+s.normal.z*offset*side;
      if(isMarineWater(x,z)||!clearance(samples,x,z,2.8,s.pos.distanceTo(q.pos)+.15,angle,.1))continue;
      const y=groundAt(x,z);
      paving.push({x,y:y+.08,z,w:2.8,h:.22,d:s.pos.distanceTo(q.pos)+.15,angle});
      if(i%9===0)markings.push({x,y:y+.21,z,w:2.5,h:.02,d:.05,angle});
      const outer=s.bound+4.1,wx=s.pos.x+s.normal.x*outer*side,wz=s.pos.z+s.normal.z*outer*side;
      const outerY=groundAt(wx,wz);
      if(Math.abs(outerY-s.pos.y)>1.5&&clearance(samples,wx,wz,.45,8,angle,.4))
        walls.push({x:wx,y:Math.min(outerY,s.pos.y)+Math.abs(outerY-s.pos.y)/2,z:wz,w:.45,h:Math.abs(outerY-s.pos.y)+.5,d:8,angle});
    }
  }
  instance(group,material(0xb9b0a1),paving,'Raised stone pedestrian pavement');
  instance(group,material(0x9d917d),walls,'Street retaining walls');
  instance(detail,material(0x958d82),markings,'Pavement slab joints');
}
function switchbackRetaining(ctx) {
  const panels=[],ss=ctx.samples,n=ss.length;
  for(let i=0;i<n;i+=2){
    const s=ss[i];let upper=null,distance=27;
    for(let j=0;j<n;j+=2){
      const arc=Math.min(Math.abs(j-i),n-Math.abs(j-i));if(arc<20)continue;
      const q=ss[j],dist=Math.hypot(q.pos.x-s.pos.x,q.pos.z-s.pos.z);
      if(dist<distance&&q.pos.y>s.pos.y+2.5){distance=dist;upper=q;}
    }
    if(!upper)continue;
    const side=Math.sign((upper.pos.x-s.pos.x)*s.normal.x+(upper.pos.z-s.pos.z)*s.normal.z);
    const off=s.bound+.75,x=s.pos.x+s.normal.x*off*side,z=s.pos.z+s.normal.z*off*side;
    const angle=Math.atan2(s.tangent.x,s.tangent.z),length=s.pos.distanceTo(ss[(i+2)%n].pos)+.15;
    if(!footprintClear(ss,x,z,.45,length,angle,.12))continue;
    const height=upper.pos.y-s.pos.y+.3;
    panels.push({x,y:s.pos.y+height/2-.15,z,w:.45,h:height,d:length,angle});
  }
  instance(ctx.group,material(0xaaa08c),panels,'Mirabeau switchback retaining terraces — estimated');
}

export function monacoDetail(ctx) {
  const detail=new THREE.Group();detail.name='Monaco high graphics facade and marina detail';
  ctx.group.add(detail);ctx.qualityGroups.push(detail);
  ctx.group.name='Monaco — estimated city, tunnel and Port Hercule';
  addClouds(ctx,{count:8,opacity:.6});
  const zones=resolveMonacoStreets(ctx.samples).runoffZones;
  // Reserve the complete refuge and a pedestrian margin, including buildings'
  // corners. This also keeps optional pavement and palms out of the escape.
  const reserved=zones.map(zone=>{
    const xs=zone.polygon.map(p=>p[0]),zs=zone.polygon.map(p=>p[2]);
    return {x:(Math.min(...xs)+Math.max(...xs))/2,z:(Math.min(...zs)+Math.max(...zs))/2,
      w:Math.max(...xs)-Math.min(...xs)+3,d:Math.max(...zs)-Math.min(...zs)+3,angle:0};
  });
  reserved.push({x:37.5,z:-8,w:155,d:56,angle:0});
  const clearance=(samples,x,z,w,d,angle,margin=1)=>
    !reserved.some(p=>rectanglesOverlap(p,{x,z,w,d,angle},margin*2))&&footprintClear(samples,x,z,w,d,angle,margin);
  monacoMarine(ctx,detail,footprintClear);
  monacoChicaneFrontages(ctx,detail,createRunoffZones(zones).zones[0]);
  monacoCity(ctx,detail,clearance);
  streets(ctx,detail,clearance);switchbackRetaining(ctx);monacoTunnel(ctx,detail);
  const clear=ctx.isClear;
  ctx.isClear=(x,z,margin)=>!isMarineWater(x,z)&&!reserved.some(p=>rectanglesOverlap(p,{x,z,w:margin*2,d:margin*2,angle:0}))&&clear(x,z,margin);
  try{scatterPalms(ctx,70,10,65);}finally{ctx.isClear=clear;}
}
