import * as THREE from 'three';
import landmarks from '../data/monaco-landmarks-2026-v3.json';
import { isMarineWater, waterEdgeX } from './monaco-marine.js';

// Original geometry only. These dimensions and reference anchors are estimates.
// All ordinary buildings pass the caller's complete road-capsule check.
const box = new THREE.BoxGeometry(1,1,1), plane = new THREE.PlaneGeometry(1,1);
const UP = new THREE.Vector3(0,1,0), matrix = new THREE.Matrix4(), rotation = new THREE.Quaternion();
const colours=[0xe4d4bc,0xead7bc,0xd8c6ae,0xe5c1ad,0xe3dcd0,0xcfd6d2,0xf0dec6,0xdab7a4];
const mat = (color,options={}) => new THREE.MeshStandardMaterial({color,roughness:.87,...options});
function instanced(group,placements,name,material,geometry=box) {
  if(!placements.length)return null;
  const mesh=new THREE.InstancedMesh(geometry,material,placements.length);mesh.name=name;
  mesh.castShadow=geometry===box;mesh.receiveShadow=true;
  placements.forEach((p,i)=>{rotation.setFromAxisAngle(UP,p.angle??0);matrix.compose(new THREE.Vector3(p.x,p.y,p.z),rotation,new THREE.Vector3(p.w,p.h,p.d??1));mesh.setMatrixAt(i,matrix);if(p.color!==undefined)mesh.setColorAt(i,new THREE.Color(p.color));});
  mesh.computeBoundingSphere();group.add(mesh);return mesh;
}
function randomGenerator() {let a=0x2026c17;return ()=>{a+=0x6D2B79F5;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296;};}
function corners(p,extra=0) {const c=Math.cos(p.angle),s=Math.sin(p.angle);return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[p.x+u*(p.w/2+extra)*c+v*(p.d/2+extra)*s,p.z-u*(p.w/2+extra)*s+v*(p.d/2+extra)*c]);}
export function rectanglesOverlap(a,b,gap=0) {
  const ca=corners(a,gap/2),cb=corners(b,gap/2);
  for(const p of [a,b])for(const axis of [[Math.cos(p.angle),-Math.sin(p.angle)],[Math.sin(p.angle),Math.cos(p.angle)]]){
    const aa=ca.map(v=>v[0]*axis[0]+v[1]*axis[1]),bb=cb.map(v=>v[0]*axis[0]+v[1]*axis[1]);
    if(Math.max(...aa)<=Math.min(...bb)||Math.max(...bb)<=Math.min(...aa))return false;
  }return true;
}
// A single original transparent window atlas on instanced facade planes avoids
// thousands of separate window cubes. No canvas/browser is required by the bake.
export function facadeWindows() {
  const w=160,h=192,pixels=new Uint8Array(w*h*4);
  const set=(x,y,c)=>{const i=(y*w+x)*4;pixels.set(c,i);};
  for(let row=0;row<6;row++)for(let col=0;col<5;col++){
    const x0=col*32+10,y0=row*32+7;
    for(let y=y0;y<y0+21;y++)for(let x=x0;x<x0+13;x++){
      const border=x===x0||x===x0+12||y===y0||y===y0+20;
      set(x,y,border?[211,201,179,255]:x===x0+6?[147,148,137,255]:x<x0+5&&y>y0+13?[110,139,145,255]:[49,70,78,255]);
    }
    // Stone sill and tiny wrought iron balcony, baked into our own atlas.
    for(let x=x0-2;x<x0+15;x++)for(let y=y0-3;y<y0-1;y++)set(x,y,[219,205,181,255]);
    if(row<4&&col%2===0)for(let x=x0-3;x<x0+16;x++)for(let y=y0-7;y<y0-5;y++)set(x,y,[79,83,76,255]);
  }
  const texture=new THREE.DataTexture(pixels,w,h,THREE.RGBAFormat);texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.LinearFilter;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.generateMipmaps=true;texture.needsUpdate=true;return texture;
}
function addMesh(group,name,geometry,material,x,y,z,angle=0,scale=null) {
  const mesh=new THREE.Mesh(geometry,material);mesh.name=name;mesh.position.set(x,y,z);mesh.rotation.y=angle;if(scale)mesh.scale.set(...scale);mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function localTransform(p,x,y,z) {const c=Math.cos(p.angle),s=Math.sin(p.angle);return {x:p.x+x*c+z*s,y:p.y+y,z:p.z-x*s+z*c,angle:p.angle};}
function landmarkModel(ctx,p,detail) {
  const group=new THREE.Group();group.name=p.name+' — original estimated landmark';ctx.group.add(group);
  const body=[],trim=[],glass=[],roof=[],rails=[];
  const stone=mat(0xebddc5),white=mat(0xf2eadc),dark=mat(0x36545d),slate=mat(0x475b5c),copper=mat(0x658a79,{metalness:.24}),terracotta=mat(0xa56b4e);
  const B=(arr,x,y,z,w,h,d,color)=>arr.push({...localTransform(p,x,y,z),w,h,d,color});
  const mesh=(name,geo,material,x,y,z,scale)=>{const pos=localTransform(p,x,y,z);return addMesh(group,name,geo,material,pos.x,pos.y,pos.z,p.angle,scale);};
  const dome=(name,x,y,z,r,material=copper)=>{mesh(name+' drum',new THREE.CylinderGeometry(r,r,r*.65,16),stone,x,y-r*.16,z);mesh(name+' dome',new THREE.SphereGeometry(r,18,10,0,Math.PI*2,0,Math.PI/2),material,x,y+r*.16,z,[1,.74,1]);mesh(name+' finial',new THREE.ConeGeometry(.35,2.4,6),stone,x,y+r*.9,z);};
  const windows=(w,h,d,floors,cols,front=-1)=>{for(let f=0;f<floors;f++)for(let c=0;c<cols;c++){
    const x=-w/2+(c+.5)*w/cols,y=3+f*(h-4)/floors;
    B(glass,x,y,front*(d/2+.035),Math.min(1.9,w/cols*.55),Math.min(2.4,(h-4)/floors*.7),.12);
    B(trim,x,y-1.3,front*(d/2+.14),2.4,.22,.5);
  }};
  if(p.id==='casino'){
    B(body,0,8.3,0,p.w,16.6,p.d);B(body,0,12,-p.d/2-1,27,24,6);
    B(roof,0,18.3,2,p.w+1.2,3.3,p.d-4,0x667d74);
    for(const side of [-1,1]){B(body,side*28,13,-16,12,26,14);dome('Casino paired copper tower',side*28,26,-16,5.9);}
    windows(p.w,17,p.d+12,2,13);windows(p.w,17,p.d,2,13,1);
    const arch=new THREE.Shape();arch.moveTo(-1.25,0);arch.lineTo(1.25,0);arch.lineTo(1.25,3.6);arch.absarc(0,3.6,1.25,0,Math.PI,false);arch.closePath();
    const archGeo=new THREE.ShapeGeometry(arch);
    for(let c=-5;c<=5;c++){const x=c*6.7;
      const ar=mesh('Casino tall arched arcade',archGeo,dark,x,3,-p.d/2-6.15);ar.rotation.y=p.angle+Math.PI;
      const ring=mesh('Casino sculpted arch frame',new THREE.TorusGeometry(1.4,.14,5,16,Math.PI),white,x,6.6,-p.d/2-6.22);ring.rotation.y=p.angle+Math.PI;
      for(const side of [-1,1])B(trim,x+side*1.4,4.8,-p.d/2-6.2,.28,3.6,.22);
      B(trim,x,2.9,-p.d/2-6.2,3.1,.3,.4);
    }
    for(const side of [-1,1]){B(glass,side*28,20,-23.08,3.5,4.5,.12);B(trim,side*28,17.4,-23.2,4.8,.45,.6);}
    for(let c=-6;c<=6;c++)B(trim,c*6.2,8,-p.d/2-.33,.62,14.7,.75);
    for(const y of [3,9,16,19])B(trim,0,y,-p.d/2-.75,p.w+2,.45,1.6);
    B(roof,0,7,-p.d/2-3,22,.38,7,0x3d6155);B(glass,0,4,-p.d/2-.2,5,6,.22);
    mesh('Casino clock face',new THREE.CircleGeometry(1.75,24),mat(0xf1e5bc),0,22,-p.d/2-4,[1,1,1]).rotation.y=p.angle+Math.PI;
    B(rails,0,22.1,-p.d/2-4.05,.16,1.5,.12,0x414c43);B(rails,.6,22,-p.d/2-4.05,1.2,.15,.12,0x414c43);
  }else if(p.id==='paris'||p.id==='hermitage'){
    B(body,0,p.height/2,0,p.w,p.height,p.d);B(roof,0,p.height+2,0,p.w+1,4,p.d+1,0x546366);
    for(const side of [-1,1]){B(body,side*(p.w/2-6),p.height/2,0,12,p.height+2,p.d+2);dome(p.id==='paris'?'Paris rotunda roof':'Hermitage corner pavilion',side*(p.w/2-6),p.height+3,0,6.3,p.id==='paris'?slate:copper);}
    windows(p.w,p.height,p.d,6,12);windows(p.w,p.height,p.d,6,12,1);
    for(let f=0;f<7;f++){B(trim,0,2+f*4,0,p.w+1,.24,p.d+1);B(rails,0,1.9+f*4,-p.d/2-.7,p.w,.9,.15,0x697068);}
    for(let c=-5;c<=5;c++)B(trim,c*p.w/12,p.height/2,-p.d/2-.25,.42,p.height,.6);
    B(roof,0,5,-p.d/2-2,16,.28,4,0x566964);
    if(p.id==='hermitage')dome('Hermitage glass winter garden',0,p.height+3,0,8,mat(0x99b9bc,{metalness:.2,roughness:.4}));
    else {mesh('Paris rounded stone rotunda',new THREE.CylinderGeometry(8,8,p.height,20,1,false,Math.PI*.5,Math.PI),stone,p.w/2-6,p.height/2,0);for(let f=1;f<7;f++)mesh('Paris curved rotunda balcony',new THREE.CylinderGeometry(8.5,8.5,.28,20,1,false,Math.PI*.5,Math.PI),white,p.w/2-6,f*4,0);}
  }else if(p.id==='cafe'){
    B(body,0,5.2,0,p.w,10.4,p.d);B(body,0,12,3,p.w-9,3,p.d-6);B(roof,0,14.2,4,p.w-10,.5,p.d-7,0x697e55);
    windows(p.w,12,p.d,2,13);B(roof,0,4.8,-p.d/2-2,p.w+1,.32,4.7,0x386946);
    for(let f=0;f<2;f++){B(trim,0,5.2+f*5,-p.d/2-1,p.w+2,.3,3);B(rails,0,6+f*5,-p.d/2-2.1,p.w,1,.18,0x59685c);}
    for(let c=-6;c<=6;c++)B(trim,c*3.8,4.1,-p.d/2-.3,.45,7.8,.5);
  }else if(p.id==='church'){
    B(body,0,5,0,16,10,23);const pitch=new THREE.CylinderGeometry(0,1,1,4,1);pitch.rotateY(Math.PI/4);mesh('Sainte Dévote terracotta nave roof',pitch,terracotta,0,12,0,[11.7,5.5,17]);
    B(body,-5,9.5,7,6,19,6);mesh('Sainte Dévote bell tower roof',new THREE.ConeGeometry(5.1,4,4),terracotta,-5,21,7);
    B(glass,0,3,-11.58,3,5,.14);B(glass,-5,15.5,10.08,2.8,3,.1);
    const rose=mesh('Sainte Dévote rose window',new THREE.CircleGeometry(1.45,18),dark,0,8,-11.65);rose.rotation.y=p.angle+Math.PI;
    B(trim,0,15.6,0,.32,2.8,.32);B(trim,0,16.1,0,1.6,.26,.3);
    for(const y of [1,9])B(trim,0,y,0,17,.35,24);
  }else if(p.id==='palace'){
    B(body,0,8.5,-12,p.w,17,18);for(const side of [-1,1]){B(body,side*32,8.5,5,19,17,34);B(body,side*36,12,-17,14,24,14);B(roof,side*36,24.3,-17,14,.6,14,0xae8d70);}
    B(roof,0,18,-12,p.w+1,2.6,20,0xb67250);windows(p.w,17,18,3,18);B(rails,30,31,-17,.2,14,.2,0x5a6058);
    B(rails,33,34.7,-17,6,2.2,.16,0xd1333b);B(rails,33,32.5,-17,6,2.2,.16,0xf6f2e8);
  }
  instanced(group,body,p.name+' stone massing',stone);instanced(group,roof,p.name+' distinctive roofs',mat(0xffffff));
  instanced(group,glass,p.name+' landmark windows',dark);instanced(group,trim,p.name+' architectural trim',white);
  instanced(detail,rails,p.name+' iron balcony and clock detail',mat(0xffffff));
  return group;
}
// Fairmont is deliberately above the tunnel, never a solid block at road level.
// Its overhead segments can overlap the road only with vertical clearance.
function fairmont(ctx,p,detail,clearance) {
  const group=new THREE.Group();group.name='Fairmont Monte Carlo — layered hotel over tunnel';ctx.group.add(group);
  const bodies=[],slabs=[],windows=[],supports=[],footprints=[];
  const bottom=27.2,storeys=7,floorHeight=3.6;
  const candidates=[{x:424,z:-279,w:58,d:132,angle:.02},{x:377,z:-267,w:44,d:108,angle:.06},{x:351,z:-193,w:48,d:70,angle:.27},{x:326,z:-146,w:46,d:52,angle:.42}];
  for(const b of candidates){
    // Slice each wing into storey-safe strips rather than letting a bounding
    // box above the tunnel accidentally intersect a higher switchback road.
    const strips=Math.ceil(b.d/14);
    for(let strip=0;strip<strips;strip++){
      const dz=-b.d/2+(strip+.5)*b.d/strips,c=Math.cos(b.angle),s=Math.sin(b.angle),part={x:b.x+dz*s,z:b.z+dz*c,w:b.w,d:b.d/strips+.12,angle:b.angle,margin:1,minY:bottom-.12,overhead:true,landmark:'fairmont'};
      const near=ctx.samples.filter(q=>{const dx=q.pos.x-part.x,dz=q.pos.z-part.z;return Math.abs(dx*c-dz*s)<part.w/2+q.bound+1.5&&Math.abs(dx*s+dz*c)<part.d/2+q.bound+1.5;});
      if(near.some(q=>bottom-.12-q.pos.y<6.3))continue;
      footprints.push(part);bodies.push({...part,y:bottom+storeys*floorHeight/2,h:storeys*floorHeight});
      for(let f=0;f<=storeys;f++){slabs.push({...part,y:bottom+f*floorHeight,w:part.w+1.5,d:part.d+.2,h:.24});
        if(f<storeys)for(const side of [-1,1])windows.push({x:part.x+side*c*(part.w/2+.02),z:part.z-side*s*(part.w/2+.02),y:bottom+(f+.5)*floorHeight,w:part.d-.3,h:floorHeight-1,d:.08,angle:part.angle+side*Math.PI/2});
      }
    }
  }
  // Northern curved hairpin facade: thin balcony rings make the building read
  // as the low, broad hotel seen behind the famous switchback.
  for(let k=0;k<9;k++){
    const a=-.6+k*.125,x=413+Math.cos(a)*31,z=-319+Math.sin(a)*31,angle=-a;
    const q={x,z,w:8.5,d:13,angle,margin:1,minY:30,overhead:true,landmark:'fairmont'};
    if(ctx.samples.some(s=>Math.hypot(x-s.pos.x,z-s.pos.z)<Math.hypot(q.w,q.d)/2+s.bound+1&&30-s.pos.y<6.3))continue;
    footprints.push(q);bodies.push({...q,y:42.6,h:25.2});for(let f=0;f<8;f++)slabs.push({...q,y:30+f*3.6,w:q.w+1.2,d:q.d+1.8,h:.25});
  }
  for(const b of footprints){const c=Math.cos(b.angle),s=Math.sin(b.angle);for(const side of [-1,1]){
    const support={x:b.x+side*c*(b.w/2-1),z:b.z-side*s*(b.w/2-1),w:.8,d:1.5,angle:b.angle,margin:.4};
    if(isMarineWater(support.x,support.z)||!clearance(ctx.samples,support.x,support.z,support.w,support.d,support.angle,support.margin))continue;
    const y=ctx.groundAt(support.x,support.z);if(y>=bottom)continue;
    supports.push({...support,y:(bottom+y)/2,h:bottom-y});
  }}
  instanced(group,bodies,'Fairmont broad white hotel wings',mat(0xddd9cc));instanced(group,slabs,'Fairmont continuous white balcony terraces',mat(0xf2eddf));
  instanced(group,supports,'Fairmont supports outside every road branch',mat(0xc1b9a7));
  instanced(group,windows,'Fairmont long dark glass balcony bands',mat(0x48626a,{roughness:.48}));
  const top=bottom+storeys*floorHeight;
  addMesh(group,'Fairmont rooftop pool',new THREE.BoxGeometry(20,.25,12),mat(0x3aafb8,{roughness:.23}),426,top+.22,-266);
  addMesh(group,'Fairmont rooftop pool terrace',new THREE.BoxGeometry(28,.35,20),mat(0xc5b697),426,top-.05,-266);
  p.footprints=footprints;p.minimumUnderside=bottom-.12;p.groupName=group.name;
  return {group,footprints,supports};
}
export const monacoLandmarkReservations = landmarks.landmarks.map(p=>({id:p.id,x:p.x,z:p.z,w:p.w+(p.id==='casino'?20:10),d:p.d+(p.id==='casino'?37:10),angle:p.angle}));
export function monacoCity(ctx,detail,clearance) {
  const rand=randomGenerator(),{samples,group,groundAt}=ctx,footprints=[],blocks=[],roofs=[],plinths=[],cornices=[],fronts=[],balconies=[];
  const records=[],reserved=monacoLandmarkReservations.map(p=>({...p}));
  reserved.push({x:394,z:-253,w:142,d:223,angle:.12,id:'fairmont-wings'});
  reserved.push({x:255,z:-274,w:139,d:93,angle:0,id:'casino-square-garden'});
  reserved.push({x:-365,z:-91,w:78,d:72,angle:.21,id:'sainte-devote-ravine'});
  reserved.push({x:-332,z:-56,w:86,d:38,angle:-.57,id:'sainte-devote-view'});
  // Retain public squares around named landmarks rather than filling them with
  // arbitrary apartment blocks. The casino garden is on the square side.
  for(const source of landmarks.landmarks){const p={...source,features:[...source.features]};
    if(p.id==='fairmont'){const hotel=fairmont(ctx,p,detail,clearance);ctx.group.userData.monacoFairmontSupports=hotel.supports;records.push(p);continue;}
    let found=null;
    for(const [dx,dz] of [[0,0],[-8,0],[8,0],[0,-8],[0,8],[-16,0],[16,0],[0,-16],[0,16]]){
      const q={...p,x:p.x+dx,z:p.z+dz};if(corners(q,1).some(([x,z])=>isMarineWater(x,z)))continue;
      if(clearance(samples,q.x,q.z,q.w+6,q.d+16,q.angle,1.5)){found=q;break;}
    }
    if(!found)throw new Error(`No clear Monaco landmark footprint: ${p.id}`);
    found.y=groundAt(found.x,found.z);
    if(['casino','cafe'].includes(found.id)){const near=samples.reduce((a,b)=>Math.hypot(a.pos.x-found.x,a.pos.z-found.z)<Math.hypot(b.pos.x-found.x,b.pos.z-found.z)?a:b);found.y=Math.max(found.y,near.pos.y-.2);}
    found.margin=1.5;found.landmark=p.id;found.estimated=true;
    footprints.push({...found,w:found.w+6,d:found.d+16});landmarkModel(ctx,found,detail);records.push(found);
    const ground=groundAt(found.x,found.z);if(found.y-ground>.5)instanced(group,[{...found,y:(found.y+ground)/2,w:found.w+1,d:found.d+1,h:found.y-ground}],found.name+' raised stone terrace',mat(0xb4a791));
  }
  // Estimated Casino Square planted forecourt; each planter clears the actual road.
  const garden=[],flowers=[];
  for(const [x,z,w,d] of [[263,-265,24,11],[288,-265,18,11],[274,-287,30,8]]){if(!clearance(samples,x,z,w,d,0,2))continue;const y=groundAt(x,z);garden.push({x,y:y+.3,z,w,h:.5,d,color:0x73864f});flowers.push({x,y:y+.6,z,w:w*.88,h:.15,d:d*.72,color:0xc58d79});}
  instanced(group,garden,'Casino Square planted garden beds',mat(0xffffff));instanced(detail,flowers,'Casino Square flower borders',mat(0xffffff));
  const grid=new Map(),cell=35;
  const nearby=p=>{const a=[];for(let ix=Math.floor((p.x-50)/cell);ix<=Math.floor((p.x+50)/cell);ix++)for(let iz=Math.floor((p.z-50)/cell);iz<=Math.floor((p.z+50)/cell);iz++)a.push(...(grid.get(`${ix},${iz}`)??[]));return a;};
  const index=p=>{const key=`${Math.floor(p.x/cell)},${Math.floor(p.z/cell)}`;if(!grid.has(key))grid.set(key,[]);grid.get(key).push(p);};
  const place=(p,zone)=>{
    const hull={...p,w:p.w+.8,d:p.d+1.6};
    if(corners(hull,1).some(([x,z])=>isMarineWater(x,z))||Math.abs(p.x-waterEdgeX(p.z))<Math.hypot(p.w,p.d)/2+5)return false;
    if(reserved.some(r=>rectanglesOverlap(hull,r,3))||nearby(hull).some(q=>rectanglesOverlap(hull,q,.7)))return false;
    if(!clearance(samples,hull.x,hull.z,hull.w,hull.d,hull.angle,1.3))return false;
    const y=groundAt(p.x,p.z),heights=corners(p).map(([x,z])=>groundAt(x,z)),low=Math.min(y,...heights)-.35,base=Math.max(y,Math.min(y+3,Math.max(...heights)));
    const h=p.h,palette=colours[Math.floor(rand()*colours.length)];
    const record={...hull,y:base,h,margin:1.3,zone,estimated:true};footprints.push(record);index(record);
    blocks.push({...p,y:base+h/2,color:palette});roofs.push({...p,y:base+h+.24,w:p.w+.5,h:.5,d:p.d+.5,color:rand()<.58?0x9c715b:0x8e9288});
    plinths.push({...p,y:(low+base)/2,h:Math.max(.5,base-low),w:p.w+.2,d:p.d+.2,color:0xaaa08d});
    for(let f=1;f<h/3.45;f++)cornices.push({...p,y:base+f*3.45,w:p.w+.3,h:.16,d:p.d+.3});
    for(const side of [-1,1]){const q=localTransform({...p,y:base},0,h/2,side*(p.d/2+.028));fronts.push({...q,w:p.w,h:h-1.2,d:1,angle:p.angle+(side===1?0:Math.PI)});
      const q2=localTransform({...p,y:base},side*(p.w/2+.028),h/2,0);fronts.push({...q2,w:p.d,h:h-1.2,d:1,angle:p.angle+side*Math.PI/2});
      if(zone==='street')for(let f=1;f<Math.min(6,h/3.45);f++)balconies.push({...localTransform({...p,y:base},0,f*3.45,side*(p.d/2+.42)),w:p.w*.72,h:.16,d:.8});
    }return true;
  };
  // Continuous frontage: align the long facade with local road tangents, walk
  // along actual arc distance, then fill secondary uphill terraces behind it.
  for(const offset of [0,23,48,78,115,155])for(const side of [-1,1]){
    let travelled=0,next=rand()*12;
    for(let i=0;i<samples.length;i++){
      if(i)travelled+=samples[i].pos.distanceTo(samples[i-1].pos);
      if(travelled<next)continue;
      const s=samples[i],w=14+rand()*12,d=13+rand()*10,h=offset<24?14+rand()*17:21+rand()*26;
      const off=s.bound+d/2+4+offset,x=s.pos.x+s.normal.x*off*side,z=s.pos.z+s.normal.z*off*side;
      const angle=Math.atan2(s.tangent.x,s.tangent.z)+Math.PI/2;
      place({x,z,w,d,h,angle},offset===0?'street':'terrace');next=travelled+w+1.6;
    }
  }
  // Inland residential grid fills the gap between branches and adds a coherent
  // background beyond the narrow driving corridor. Heights vary by district.
  for(let z=ctx.bounds.minZ-130;z<ctx.bounds.maxZ+160;z+=23)for(let x=ctx.bounds.minX-200;x<ctx.bounds.maxX+20;x+=22){
    if(footprints.length>=1150)break;
    const p={x:x+(rand()-.5)*5,z:z+(rand()-.5)*4,w:15+rand()*6,d:15+rand()*7,h:16+rand()*27,angle:.1+(rand()-.5)*.16};
    // Leave the church ravine and lower harbour quays open, rather than turning
    // all land into a regular Manhattan block field.
    if(p.z>40&&p.x>-290)continue;
    if(p.x<-470&&p.z>70&&p.z<430)continue;
    place(p,'inland');
  }
  instanced(group,blocks,'Monaco continuous street fronts and hillside apartments',mat(0xffffff));
  instanced(group,roofs,'Monaco varied terracotta and stone roofs',mat(0xffffff));instanced(group,plinths,'Monaco terraced stone foundations',mat(0xffffff));
  instanced(detail,fronts,'Monaco original window atlas on four facade faces',mat(0xffffff,{map:facadeWindows(),alphaTest:.45,side:THREE.DoubleSide}),plane);
  instanced(detail,cornices,'Monaco apartment storey cornices',mat(0xf1e5ce));instanced(detail,balconies,'Monaco street frontage balconies',mat(0xe8dac3));
  group.userData.monacoFootprints=footprints;group.userData.monacoLandmarks=records;
  group.userData.monacoCity={revision:landmarks.revision,buildings:blocks.length,landmarks:records.length,streetFronts:footprints.filter(p=>p.zone==='street').length,terraces:footprints.filter(p=>p.zone==='terrace').length,inland:footprints.filter(p=>p.zone==='inland').length,estimated:true};
  return group.userData.monacoCity;
}
