import * as THREE from 'three';
import { addClouds, scatterPalms } from './helpers.js';
import data from '../data/monaco-2026.json';
import marine from '../data/monaco-ocean-2026-v2.json';
import { monacoMarine, isMarineWater, waterEdgeX } from './monaco-marine.js';

const palette = [0xe8d4b3,0xe8c1aa,0xe7dbc8,0xc7cfcc,0xd8c9b4,0xf2dfbe,0xddb6a4];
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
function harbourDistance(x,z) {
  let distance=Infinity;
  const p=marine.harbour.polygon;
  for(let i=0;i<p.length;i++){
    const a=p[i],b=p[(i+1)%p.length],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    distance=Math.min(distance,Math.hypot(x-a[0]-dx*t,z-a[1]-dz*t));
  }
  return distance;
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

function city(ctx,detail) {
  const {group,samples,n,rand,groundAt}=ctx;
  const blocks=[],roofs=[],cornices=[],windows=[],balconies=[],retaining=[];
  const footprints=[];
  for(let attempt=0;attempt<3500&&blocks.length<300;attempt++){
    const s=samples[Math.floor(rand()*n)],side=rand()<.5?-1:1;
    const w=9+rand()*19,d=9+rand()*15,h=10+rand()*37;
    const off=s.bound+Math.hypot(w,d)/2+3+rand()*105;
    const x=s.pos.x+s.normal.x*off*side,z=s.pos.z+s.normal.z*off*side;
    const angle=Math.atan2(s.tangent.x,s.tangent.z)+Math.PI/2;
    if(s.pos.z>-235&&s.pos.z<-50&&x>s.pos.x)continue; // open seaward tunnel frontage
    if(Math.abs(x-waterEdgeX(z))<Math.hypot(w,d)/2+24)continue;
    if([-w/2,w/2].some(u=>[-d/2,d/2].some(v=>isMarineWater(x+u*Math.cos(angle)+v*Math.sin(angle),z-u*Math.sin(angle)+v*Math.cos(angle))))||harbourDistance(x,z)<Math.hypot(w,d)/2+24||!footprintClear(samples,x,z,w,d,angle,1.5))continue;
    // Keep neighbouring facades legible rather than overlapping random slabs.
    if(footprints.some(p=>Math.hypot(x-p.x,z-p.z)<(Math.min(w,d)+Math.min(p.w,p.d))*.46))continue;
    const y=groundAt(x,z),colour=palette[Math.floor(rand()*palette.length)];
    footprints.push({x,z,w,d,angle,margin:1.5});
    blocks.push({x,y:y+h/2,z,w,h,d,angle,color:colour});
    roofs.push({x,y:y+h+.25,z,w:w+.4,h:.5,d:d+.4,angle,color:rand()<.5?0x9b6651:0xb0a58d});
    const cos=Math.cos(angle),sin=Math.sin(angle);
    const local=(lx,ly,lz)=>({x:x+lx*cos+lz*sin,y:y+ly,z:z-lx*sin+lz*cos,angle});
    for(let floor=1;floor<h/3.3;floor++){
      cornices.push({...local(0,floor*3.3,0),w:w+.3,h:.18,d:d+.3});
      for(const face of [-1,1])for(let col=0;col<Math.floor(w/3);col++){
        const lx=-w/2+1.6+col*3,ly=floor*3.3-1.25;
        windows.push({...local(lx,ly,face*(d/2+.025)),w:1.15,h:1.65,d:.10});
        if(floor<6&&col%2===0)balconies.push({...local(lx,ly-.8,face*(d/2+.55)),w:1.6,h:.17,d:1.2});
      }
    }
    // Stone plinth keeps a building visibly attached to its hillside terrace.
    const ys=[groundAt(x+w/2,z),groundAt(x-w/2,z),groundAt(x,z+d/2),groundAt(x,z-d/2)];
    const low=Math.min(y,...ys)-.4;
    retaining.push({x,y:(low+y)/2,z,w:w+.2,h:Math.max(.7,y-low),d:d+.2,angle});
  }
  instance(group,material(0xffffff),blocks,'Monaco pastel city — estimated footprints');
  instance(group,material(0xffffff),roofs,'Terracotta and stone roof caps');
  instance(group,material(0x918775),retaining,'Hillside stone plinths and retaining walls');
  instance(detail,material(0xf1e5ce),cornices,'Storey cornices');
  instance(detail,material(0x3c535c),windows,'Inset facade windows');
  instance(detail,material(0xe9dcc3),balconies,'Street balconies');
  group.userData.monacoFootprints=footprints;
}
function tunnel(ctx,detail) {
  const {samples,n,group}=ctx;
  const closest=p=>samples.reduce((best,s,i)=>Math.hypot(s.pos.x-p[0],s.pos.z-p[1])<Math.hypot(samples[best].pos.x-p[0],samples[best].pos.z-p[1])?i:best,0);
  const entry=closest(data.tunnel.entry),exit=closest(data.tunnel.exit),indices=[];
  for(let i=entry;i!==exit;i=(i+1)%n){indices.push(i);if(indices.length>n/3)throw new Error('Monaco tunnel endpoints have incorrect direction');}indices.push(exit);
  const positions=[],index=[];
  for(const i of indices){const s=samples[i],width=s.bound+1.2;
    for(const side of [-1,1])positions.push(s.pos.x+s.normal.x*width*side,s.pos.y+data.tunnel.minimumClearance,s.pos.z+s.normal.z*width*side);
  }
  for(let i=0;i<indices.length-1;i++){const a=i*2;index.push(a,a+1,a+2,a+1,a+3,a+2);}
  const roofGeo=new THREE.BufferGeometry();roofGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));roofGeo.setIndex(index);roofGeo.computeVertexNormals();
  const roof=new THREE.Mesh(roofGeo,new THREE.MeshStandardMaterial({color:0x746d65,side:THREE.DoubleSide,roughness:.98}));
  roof.name='Tunnel continuous ceiling — estimated 6.2m clearance';roof.receiveShadow=true;group.add(roof);
  const walls=[],columns=[],lights=[],beams=[];
  for(let k=0;k<indices.length-1;k++){
    const s=samples[indices[k]],q=samples[indices[k+1]],dist=s.pos.distanceTo(q.pos);
    const angle=Math.atan2(q.pos.x-s.pos.x,q.pos.z-s.pos.z),mid=s.pos.clone().add(q.pos).multiplyScalar(.5);
    const off=s.bound+.6;
    walls.push({x:mid.x+s.normal.x*off,y:mid.y+3.2,z:mid.z+s.normal.z*off,w:.7,h:6.4,d:dist+.1,angle});
    if(k%7===0){
      columns.push({x:mid.x-s.normal.x*off,y:mid.y+3.1,z:mid.z-s.normal.z*off,w:.65,h:6.2,d:1,angle});
      beams.push({x:mid.x,y:mid.y+6.08,z:mid.z,w:2*(s.bound+1),h:.2,d:.7,angle});
      for(const side of [-1,1])lights.push({x:mid.x+s.normal.x*4*side,y:mid.y+5.96,z:mid.z+s.normal.z*4*side,w:.3,h:.14,d:2.8,angle});
    }
  }
  instance(group,material(0xc6bfae),walls,'Tunnel inland retaining wall');
  instance(group,material(0xb1ab9c),columns,'Tunnel harbour-side columns');
  instance(detail,material(0x807b71),beams,'Tunnel crossbeams');
  instance(group,new THREE.MeshStandardMaterial({color:0xffe3a3,emissive:0xffc270,emissiveIntensity:.75}),lights,'Tunnel ceiling luminaires');
  group.userData.monacoTunnel={entry,exit,sampleCount:indices.length,minimumClearance:data.tunnel.minimumClearance};
}
function harbour(ctx,detail) {
  const {group,rand}=ctx,{polygon,waterY}=data.harbour;
  const shape=new THREE.Shape(polygon.map(([x,z])=>new THREE.Vector2(x,-z)));
  const waterGeo=new THREE.ShapeGeometry(shape);waterGeo.rotateX(-Math.PI/2);
  const water=new THREE.Mesh(waterGeo,new THREE.MeshStandardMaterial({color:0x2c8893,roughness:.24,metalness:.15}));
  water.position.y=waterY;water.name='Port Hercule — estimated basin outline';water.receiveShadow=true;group.add(water);
  const quays=[],mooring=[],rails=[],boats=[],deck=[],glass=[];
  for(let i=0;i<polygon.length;i++){
    const a=polygon[i],b=polygon[(i+1)%polygon.length],len=Math.hypot(b[0]-a[0],b[1]-a[1]),angle=Math.atan2(b[0]-a[0],b[1]-a[1]);
    quays.push({x:(a[0]+b[0])/2,y:waterY+.8,z:(a[1]+b[1])/2,w:3,h:2.3,d:len,angle});
  }
  // Yacht models and berth patterns are artistic estimates, not licensed plans.
  for(let tries=0;tries<600&&boats.length<42;tries++){
    const x=-120+rand()*400,z=65+rand()*370,w=4+rand()*3,len=13+rand()*16,angle=-.25;
    if(!insideHarbour(x,z)||!footprintClear(ctx.samples,x,z,w,len,angle,10))continue;
    if(boats.some(p=>Math.hypot(p.x-x,p.z-z)<Math.max(len,p.d)*.7))continue;
    boats.push({x,y:waterY+.9,z,w,h:1.3,d:len,angle});
    deck.push({x,y:waterY+1.8,z,w:w*.86,h:.4,d:len*.86,angle});
    glass.push({x,y:waterY+2.5,z,w:w*.72,h:1.1,d:len*.32,angle});
    deck.push({x,y:waterY+3.2,z,w:w*.78,h:.25,d:len*.37,angle});
    mooring.push({x:x-w*.7,y:waterY+.8,z,w:.4,h:1.5,d:.4});
    rails.push({x,y:waterY+2.3,z:z+len*.32,w:w*.8,h:.12,d:.12,angle});
  }
  instance(group,material(0xb5a18b),quays,'Harbour quay retaining walls');
  const hull=new THREE.BoxGeometry(1,1,1),vertices=hull.attributes.position;
  for(let i=0;i<vertices.count;i++)if(vertices.getZ(i)>.25)vertices.setX(i,vertices.getX(i)*.24);
  hull.computeVertexNormals();
  instance(group,material(0xf6f1df),boats,'White yacht hulls',hull);
  instance(group,material(0xe8dcc3),deck,'Yacht sun decks and cabin roofs');
  instance(group,material(0x3e6572),glass,'Yacht panoramic cabins');
  instance(detail,material(0xa8a8a1),rails,'Yacht deck railings');
  instance(detail,material(0x555c61),mooring,'Mooring posts');
  group.userData.monacoHarbour={yachts:boats.length,estimated:true};
}
function streets(ctx,detail) {
  const {samples,group,groundAt}=ctx,paving=[],walls=[],markings=[];
  for(let i=0;i<samples.length;i+=3){
    const s=samples[i],q=samples[(i+3)%samples.length],angle=Math.atan2(s.tangent.x,s.tangent.z);
    for(const side of [-1,1]){
      const offset=s.bound+1.8,x=s.pos.x+s.normal.x*offset*side,z=s.pos.z+s.normal.z*offset*side;
      if(isMarineWater(x,z)||!footprintClear(samples,x,z,2.8,s.pos.distanceTo(q.pos)+.15,angle,.1))continue;
      const y=groundAt(x,z);
      paving.push({x,y:y+.08,z,w:2.8,h:.22,d:s.pos.distanceTo(q.pos)+.15,angle});
      if(i%9===0)markings.push({x,y:y+.21,z,w:2.5,h:.02,d:.05,angle});
      const outer=s.bound+4.1,wx=s.pos.x+s.normal.x*outer*side,wz=s.pos.z+s.normal.z*outer*side;
      const outerY=groundAt(wx,wz);
      if(Math.abs(outerY-s.pos.y)>1.5&&footprintClear(samples,wx,wz,.45,8,angle,.4))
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
  monacoMarine(ctx,detail,footprintClear);city(ctx,detail);streets(ctx,detail);switchbackRetaining(ctx);tunnel(ctx,detail);
  const clear=ctx.isClear;
  ctx.isClear=(x,z,margin)=>!isMarineWater(x,z)&&clear(x,z,margin);
  try{scatterPalms(ctx,70,10,65);}finally{ctx.isClear=clear;}
}
