// Original architectural estimates and procedural materials. No map artwork,
// image tile, proprietary city model, surveyed footprint or terrain is used.
import * as THREE from 'three';
import { wallDistance } from '../sections.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import geography from '../data/jeddah-2026.json';
import { addJeddahMarina } from './jeddah-marina.js';

function shoreAt(coast,z) {
  const i=Math.max(0,Math.min(coast.length-2,Math.floor((z-coast[0][1])/40)));
  const a=coast[i],b=coast[i+1],t=Math.max(0,Math.min(1,(z-a[1])/(b[1]-a[1])));
  return a[0]+(b[0]-a[0])*t;
}

const mat = (color, extra={}) => new THREE.MeshStandardMaterial({color,roughness:.86,...extra});
const white=mat(0xd3dedc),steel=mat(0x849197,{metalness:.55,roughness:.42}),glass=mat(0x1c3546,{metalness:.35,roughness:.24});
const lamp=mat(0xecf4ff,{emissive:0xe5f0ff,emissiveIntensity:2.8,roughness:.2});
const glow=mat(0x47c4b6,{emissive:0x278a93,emissiveIntensity:.8});
const dark=mat(0x354049),concrete=mat(0x818d90),roof=mat(0xd6ddd6),seats=mat(0x45a392);
const matrix=new THREE.Object3D();
function box(group, material, size, position, angle=0, name='') {
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),material);
  mesh.position.set(...position);mesh.rotation.y=angle;mesh.name=name;
  mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh;
}
function batch(group,material,list,name,geometry=new THREE.BoxGeometry(1,1,1)) {
  if(!list.length)return;
  // Spatial buckets prevent one kilometre-long instance bounding volume from
  // keeping all lamps/facade fittings in the renderer's frustum.
  const tiles=new Map();
  for(const p of list){const key=`${Math.floor(p.pos[0]/300)},${Math.floor(p.pos[2]/300)}`;if(!tiles.has(key))tiles.set(key,[]);tiles.get(key).push(p);}
  for(const [key,points] of tiles) {
    const mesh=new THREE.InstancedMesh(geometry,material,points.length);mesh.name=`${name} ${key}`;
    points.forEach((p,i)=>{matrix.position.set(...p.pos);matrix.scale.set(...p.scale);matrix.rotation.set(0,p.angle??0,0);matrix.updateMatrix();mesh.setMatrixAt(i,matrix.matrix);});
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);
  }
}
function pointRect2(x,z,hx,hz){return Math.max(0,Math.abs(x)-hx)**2+Math.max(0,Math.abs(z)-hz)**2;}
function segmentDistance2(ax,az,bx,bz,cx,cz,dx,dz) {
  const cross=(x,z,q,r)=>x*r-z*q,ux=bx-ax,uz=bz-az,vx=dx-cx,vz=dz-cz,den=cross(ux,uz,vx,vz);
  if(Math.abs(den)>1e-12){const t=cross(cx-ax,cz-az,vx,vz)/den,u=cross(cx-ax,cz-az,ux,uz)/den;if(t>=0&&t<=1&&u>=0&&u<=1)return 0;}
  const distance=(px,pz,qx,qz,rx,rz)=>{const x=rx-qx,z=rz-qz,l=x*x+z*z,t=l?Math.max(0,Math.min(1,((px-qx)*x+(pz-qz)*z)/l)):0;return (px-qx-x*t)**2+(pz-qz-z*t)**2;};
  return Math.min(distance(ax,az,cx,cz,dx,dz),distance(bx,bz,cx,cz,dx,dz),distance(cx,cz,ax,az,bx,bz),distance(dx,dz,ax,az,bx,bz));
}
// Exact 2D segment-to-oriented-rectangle distance against EVERY road segment.
// Covers rectangle interiors/edges/corners and nearby returning road branches.
export function footprintClear(samples,x,z,w,d,angle,margin=1) {
  const c=Math.cos(angle),s=Math.sin(angle),hx=w/2,hz=d/2;
  const local=p=>{const dx=p.x-x,dz=p.z-z;return [c*dx-s*dz,s*dx+c*dz];};
  for(let i=0;i<samples.length;i++) {
    const a=samples[i],b=samples[(i+1)%samples.length],p=local(a.pos),q=local(b.pos);
    const bound=Math.max(a.bound,b.bound)+margin;
    if(Math.min(p[0],q[0])>hx+bound||Math.max(p[0],q[0])<-hx-bound||Math.min(p[1],q[1])>hz+bound||Math.max(p[1],q[1])<-hz-bound)continue;
    if(Math.max(Math.abs(p[0]),Math.abs(q[0]))<hx&&Math.max(Math.abs(p[1]),Math.abs(q[1]))<hz)return false;
    let distance=Math.min(pointRect2(...p,hx,hz),pointRect2(...q,hx,hz));
    const corners=[[-hx,-hz],[hx,-hz],[hx,hz],[-hx,hz]];
    for(let j=0;j<4;j++)distance=Math.min(distance,segmentDistance2(...p,...q,...corners[j],...corners[(j+1)%4]));
    if(distance<bound*bound)return false;
  }
  return true;
}
const onLand=(x,z,margin=0)=>x>shoreAt(geography.coast.points,z)+margin;
function landFootprint(x,z,w,d,angle) {
  const c=Math.cos(angle),s=Math.sin(angle);
  for(let ix=-2;ix<=2;ix++)for(let iz=-2;iz<=2;iz++) {
    const lx=ix*w/4,lz=iz*d/4;
    if(!onLand(x+c*lx+s*lz,z-s*lx+c*lz,3))return false;
  }
  return true;
}
function siteAt(ctx,distance,side,offset,w,d,kind,sites) {
  const s=ctx.samples.reduce((a,b)=>Math.abs(a.dist-distance)<Math.abs(b.dist-distance)?a:b);
  const angle=Math.atan2(-s.tangent.z,s.tangent.x);
  for(const off of [offset,offset+20,offset+45,offset+80]) {
    const x=s.pos.x+s.normal.x*off*side,z=s.pos.z+s.normal.z*off*side;
    if(!landFootprint(x,z,w,d,angle)||!footprintClear(ctx.samples,x,z,w,d,angle,3))continue;
    if(sites.some(p=>Math.hypot(x-p.x,z-p.z)<Math.hypot(w,d)/2+Math.hypot(p.w,p.d)/2+4))continue;
    const group=new THREE.Group();group.name=kind;group.position.set(x,ctx.groundAt(x,z),z);group.rotation.y=angle;
    group.userData.roadAnchor=s.pos.toArray();
    ctx.group.add(group);sites.push({x,z,w,d,angle,margin:3,kind,estimated:true});return group;
  }
  return null;
}
function pits(ctx,high,sites) {
  const group=siteAt(ctx,150,1,58,288,44,'Jeddah — estimated layered pit and hospitality complex',sites);
  if(!group)return;
  box(group,concrete,[284,.2,42],[0,.03,0]);
  box(group,white,[276,8.6,28],[0,4.4,0]);
  box(group,glass,[267,2.6,28.4],[0,7,0]);
  box(group,white,[278,.45,31],[0,8.8,0]);
  box(group,glass,[249,3,25],[0,10.5,-1]);
  box(group,roof,[282,.7,37],[0,12.5,0]);
  box(group,glow,[271,.5,.4],[0,5.2,14.25]);
  // Local -z faces the pit straight for side+1; both long facades have
  // glazing/shutters so estimates remain visible from either approach.
  const shutters=[],frames=[],windows=[],canopies=[],roofRibs=[];
  for(let bay=0;bay<31;bay++) {
    const x=-131+bay*8.73;
    for(const side of [-1,1]) {
      shutters.push({pos:[x,2.25,side*14.1],scale:[7.2,4.2,.18]});
      canopies.push({pos:[x,4.8,side*15.4],scale:[8,.22,3.3]});
      windows.push({pos:[x,7,side*14.38],scale:[7.6,2.15,.08]});
      for(const dx of [-3.9,0,3.9])frames.push({pos:[x+dx,7,side*14.47],scale:[.13,2.5,.1]});
    }
    roofRibs.push({pos:[x,12.95,0],scale:[.16,.18,36]});
  }
  batch(group,dark,shutters,'31 garage shutter bays');batch(group,roof,canopies,'Garage entrance canopies');
  const detail=new THREE.Group();detail.name='Pit mullions, glazing and roof ribs';detail.userData.jeddahTierDetail=true;
  batch(detail,steel,frames,'Pit mullions');batch(detail,glass,windows,'Individual upper panes');batch(detail,white,roofRibs,'Roof seams');
  group.add(detail);
  // Register the actual child group; the common live toggle restores it.
  detail.visible=ctx.quality!=='low';ctx.qualityGroups?.push(detail);
  box(group,white,[13,18,28],[133,9,0]);box(group,glass,[13.2,4,28.3],[133,14,0]);
  box(group,roof,[16,.5,32],[133,18.2,0]);
  group.userData.garageBays=31;ctx.group.userData.pitComplex=true;
}
export function jeddahGrandstand(ctx,high,sites,distance,side,length=90) {
  const g=siteAt(ctx,distance,side,48,length+8,32,'Jeddah — estimated roofed grandstand',sites);if(!g)return;
  const steps=[],seatParts=[],supports=[],rails=[];
  // This frame's local +z is the road normal. Front/lowest is -side*z;
  // rows, seat backs and rear supports recede together toward +side*z.
  for(let row=0;row<9;row++) {
    const z=side*(-12+row*2.6),h=1.3+row*.9;
    ctx.seatRow?.(g,length,z-side*.1,h+.26);
    steps.push({pos:[0,h-.15,z],scale:[length,.3,2.6]});
    for(let col=0;col<Math.floor(length/.8);col++) {
      if(col%26<2)continue;
      const x=(col-Math.floor(length/.8)/2)*.8;
      seatParts.push({pos:[x,h+.24,z],scale:[.6,.16,.6]},{pos:[x,h+.52,z+side*.26],scale:[.6,.6,.12]});
    }
  }
  for(let x=-length/2+4;x<length/2;x+=10) {
    supports.push({pos:[x,6,side*13],scale:[.36,12,.36]},{pos:[x,1.4,-side*12],scale:[.35,2.8,.35]},
      {pos:[x,4.5,0],scale:[.3,9,.3]},{pos:[x,12.1,0],scale:[.25,.25,30]});
  }
  for(const z of [-14,14])rails.push({pos:[0,10,z],scale:[length,.2,.2]});
  batch(g,concrete,steps,'Separate terrace risers');batch(g,steel,supports,'Roof and terrace supports');
  batch(g,steel,rails,'Grandstand guard rails');box(g,roof,[length+6,.5,31],[0,12.6,0]);
  box(g,glow,[length,.3,.25],[0,12.2,-side*15.55]);
  const detail=new THREE.Group();detail.name='Jeddah — individual grandstand seats';detail.userData.jeddahTierDetail=true;batch(detail,seats,seatParts,'Individual seats');g.add(detail);
  detail.visible=ctx.quality!=='low';ctx.qualityGroups?.push(detail);
  ctx.group.userData.grandstands=(ctx.group.userData.grandstands??0)+1;
}
function waterfront(ctx) {
  const coast=geography.coast.points,vertices=[],indices=[],foam=[],seawall=[];
  for(let i=0;i<coast.length;i++) {
    const [x,z]=coast[i];vertices.push(x-2300,-.6,z,x,-.6,z);
    if(i<coast.length-1) {
      const o=i*2;indices.push(o,o+2,o+1,o+1,o+2,o+3);
      const [nx,nz]=coast[i+1],length=Math.hypot(nx-x,nz-z),angle=Math.atan2(-(nz-z),nx-x);
      seawall.push({pos:[(x+nx)/2,-.25,(z+nz)/2],scale:[length,.7,1.6],angle});
      foam.push({pos:[(x+nx)/2-2,-.54,(z+nz)/2],scale:[length,.03,1.3],angle});
    }
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setIndex(indices);geo.computeVertexNormals();
  const waterMaterial=mat(0x164d65,{roughness:.24,metalness:.3,emissive:0x072733,emissiveIntensity:.2,side:THREE.DoubleSide});
  const water=new THREE.Mesh(geo,waterMaterial);water.name='Jeddah — estimated Red Sea coastal water';water.receiveShadow=true;ctx.group.add(water);
  batch(ctx.group,concrete,seawall,'Estimated coastal seawall');batch(ctx.group,mat(0x649ca1,{emissive:0x1d4b58,emissiveIntensity:.4}),foam,'Coastal water edge');
  // Discrete emissive ripples avoid a single stretched satellite texture.
  const high=new THREE.Group();high.name='Jeddah — coastal wave highlights';high.userData.jeddahTierDetail=true;const ripples=[];
  for(let i=0;i<260;i++) {
    const z=coast[0][1]+ctx.rand()*(coast.at(-1)[1]-coast[0][1]),x=shoreAt(coast,z)-15-ctx.rand()*550;
    ripples.push({pos:[x,-.55,z],scale:[2+ctx.rand()*9,.02,.15+ctx.rand()*.3],angle:ctx.rand()*.2});
  }
  batch(high,mat(0x44788c,{emissive:0x123f55,emissiveIntensity:.3}),ripples,'Spatial coastal ripples');
  ctx.group.add(high);high.visible=ctx.quality!=='low';ctx.qualityGroups?.push(high);ctx.group.userData.coastalWater=true;
}
function city(ctx,high,sites) {
  const bodies=[],ledges=[],glazing=[],lights=[],crowns=[],plinths=[];
  // These are skyline silhouettes, not named towers positioned as surveyed
  // real-world landmarks. All estimates sit on land east of the road.
  for(let attempt=0,count=0;attempt<600&&count<28;attempt++) {
    const s=ctx.samples[Math.floor(ctx.rand()*ctx.n)],x=s.pos.x+180+ctx.rand()*600,z=s.pos.z+(ctx.rand()-.5)*160;
    const w=20+ctx.rand()*25,d=18+ctx.rand()*24,h=30+ctx.rand()*110,angle=(ctx.rand()-.5)*.24;
    if(!onLand(x,z,60)||!footprintClear(ctx.samples,x,z,w+5,d+5,angle,6)||sites.some(p=>Math.hypot(x-p.x,z-p.z)<Math.hypot(w,d)/2+Math.hypot(p.w,p.d)/2+10))continue;
    sites.push({x,z,w:w+5,d:d+5,angle,margin:6,kind:'estimated skyline building',estimated:true});count++;
    bodies.push({pos:[x,h/2,z],scale:[w,h,d],angle});plinths.push({pos:[x,1.5,z],scale:[w+4,3,d+4],angle});
    crowns.push({pos:[x,h+1.8,z],scale:[w*.77,3.6,d*.8],angle});
    const c=Math.cos(angle),a=Math.sin(angle);
    for(let floor=4;floor<h-4;floor+=4) {
      ledges.push({pos:[x,floor,z],scale:[w+.7,.23,d+.7],angle});
      for(const side of [-1,1]) {
        const zz=side*(d/2+.06);
        glazing.push({pos:[x+a*zz,floor+1.6,z+c*zz],scale:[w-.7,2.9,.12],angle});
        for(let k=-w/2+2;k<w/2;k+=3.1) {
          if(ctx.rand()>.27)continue;
          lights.push({pos:[x+c*k+a*(zz+.1*side),floor+1.5,z-a*k+c*(zz+.1*side)],scale:[1.6,1.7,.07],angle});
        }
      }
    }
  }
  batch(ctx.group,mat(0x70838a,{metalness:.16}),bodies,'Coastal skyline silhouettes');batch(ctx.group,concrete,plinths,'Tower podiums');
  batch(ctx.group,glass,glazing,'Skyline glazing ribbons');batch(ctx.group,glow,crowns,'Tower luminous crowns');
  batch(high,steel,ledges,'Tower floor ledges');batch(high,mat(0xdecba3,{emissive:0x9f8d60,emissiveIntensity:.6}),lights,'Estimated illuminated windows');
  ctx.group.userData.skylineTowers=bodies.length;
}
function palms(ctx,high,sites) {
  const trunks=[],crowns=[],beds=[];const parts=[];
  for(let i=0;i<7;i++) {
    const g=new THREE.BoxGeometry(5.2,.16,.8);g.translate(2.6,0,0);g.rotateZ(-.28);g.rotateY(i/7*Math.PI*2);g.translate(0,7.4,0);parts.push(g);
  }
  const crown=mergeGeometries(parts);parts.forEach(g=>g.dispose());
  for(let attempt=0;attempt<1800&&trunks.length<145;attempt++) {
    const s=ctx.samples[Math.floor(ctx.rand()*ctx.n)],side=ctx.rand()<.6?1:-1,off=s.bound+18+ctx.rand()*90;
    const x=s.pos.x+s.normal.x*off*side,z=s.pos.z+s.normal.z*off*side,scale=.75+ctx.rand()*.55;
    if(!onLand(x,z,9)||!footprintClear(ctx.samples,x,z,11*scale,11*scale,0,2)||sites.some(p=>Math.hypot(x-p.x,z-p.z)<Math.hypot(p.w,p.d)/2+10))continue;
    const y=ctx.groundAt(x,z),angle=ctx.rand()*Math.PI*2;
    trunks.push({pos:[x,y+3.7*scale,z],scale:[.35*scale,7.4*scale,.35*scale],angle});
    crowns.push({pos:[x,y,z],scale:[scale,scale,scale],angle});beds.push({pos:[x,y+.03,z],scale:[2.8,.12,2.8],angle});
    sites.push({x,z,w:11*scale,d:11*scale,angle:0,margin:2,kind:'estimated palm crown footprint',estimated:true});
  }
  batch(ctx.group,mat(0x846d55),trunks,'Spatial palm trunks');batch(ctx.group,mat(0x244b3e),crowns,'Original seven-frond palms',crown);
  batch(high,concrete,beds,'Palm paving collars');ctx.group.userData.palms=trunks.length;
}
function trackside(ctx,high,sites) {
  const poles=[],arms=[],fixtures=[],posts=[],panels=[];
  const road=ctx.samples.map(t=>({pos:t.pos,bound:ctx.layout.roadWidth/2}));
  // GPU alpha grid: 2m panel texture with crisp thin vertical/diagonal wire.
  // No raster artwork; UVs repeat in physical units per panel.
  const size=64,data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const i=(y*size+x)*4,on=x%16<1||y%16<1||(x+y)%32<1||(x-y+64)%32<1;
    data.set([155,175,182,on?210:0],i);
  }
  const texture=new THREE.DataTexture(data,size,size);texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.needsUpdate=true;
  const fenceMat=new THREE.MeshStandardMaterial({color:0x586e75,map:texture,transparent:true,alphaTest:.4,side:THREE.DoubleSide,roughness:.7});
  const panelGeo=new THREE.PlaneGeometry(1,1);panelGeo.attributes.uv.array.set([0,1,6,1,0,0,6,0]);
  for(let i=0;i<ctx.n;i+=4)for(const side of [-1,1]) {
    const s=ctx.samples[i],next=ctx.samples[(i+4)%ctx.n];
    const a=s.pos.clone().addScaledVector(s.normal,side*(wallDistance(s,side)+.34)),b=next.pos.clone().addScaledVector(next.normal,side*(wallDistance(next,side)+.34));
    const x=(a.x+b.x)/2,z=(a.z+b.z)/2,length=Math.hypot(b.x-a.x,b.z-a.z);
    // Roadside fixtures intentionally sit at the collision boundary. Check
    // their complete extents against asphalt (including all other branches),
    // while architectural sites above use the wider collision corridor.
    const along=Math.atan2(-(b.z-a.z),b.x-a.x);
    if(!footprintClear(road,x,z,length,.2,along,1.4))continue;
    posts.push({pos:[a.x,a.y+2.7,a.z],scale:[.15,3.5,.15]});
    panels.push({pos:[x,(a.y+b.y)/2+2.7,z],scale:[length,3.25,1],angle:along});
  }
  batch(ctx.group,steel,posts,'Catch-fence boundary posts');batch(high,fenceMat,panels,'Thin grid catch-fence panels',panelGeo);
  for(let i=0;i<ctx.n;i+=18)for(const side of [-1,1]) {
    const s=ctx.samples[i],off=wallDistance(s,side)+5.5,x=s.pos.x+s.normal.x*off*side,z=s.pos.z+s.normal.z*off*side;
    const angle=Math.atan2(s.normal.x,s.normal.z);
    if(!onLand(x,z,3)||!footprintClear(ctx.samples,x,z,4.8,4.8,angle,.15)||sites.some(p=>Math.hypot(x-p.x,z-p.z)<Math.hypot(p.w,p.d)/2+4))continue;
    const y=ctx.groundAt(x,z),toward=-side;
    poles.push({pos:[x,y+7,z],scale:[.22,14,.22]});
    arms.push({pos:[x+s.normal.x*toward*.7,y+13.6,z+s.normal.z*toward*.7],scale:[.22,.22,2.2],angle});
    fixtures.push({pos:[x+s.normal.x*toward*1.4,y+13.45,z+s.normal.z*toward*1.4],scale:[2.2,.16,1.1],angle});
    sites.push({x,z,w:4.8,d:4.8,angle,margin:.15,kind:'estimated floodlight fixture footprint',estimated:true});
  }
  batch(ctx.group,steel,poles,'Spatial floodlight masts');batch(ctx.group,steel,arms,'Floodlight support arms');batch(ctx.group,lamp,fixtures,'Emissive floodlight fixtures');
  ctx.group.userData.floodlights=fixtures.length;ctx.group.userData.fencePanels=panels.length;ctx.group.userData.dynamicLights=0;
}
export function jeddahDetail(ctx) {
  ctx.group.name='Jeddah — original coastal night reconstruction';const sites=[];
  const high=new THREE.Group();high.name='Jeddah — high graphics facade and fence detail';high.userData.jeddahTierDetail=true;high.visible=ctx.quality!=='low';ctx.group.add(high);ctx.qualityGroups?.push(high);
  waterfront(ctx);addJeddahMarina(ctx,{coast:geography.coast.points,waterY:geography.coast.waterY,shoreAt,footprintClear,sites});pits(ctx,high,sites);
  jeddahGrandstand(ctx,high,sites,70,-1,110);jeddahGrandstand(ctx,high,sites,420,-1,75);jeddahGrandstand(ctx,high,sites,2900,1,75);jeddahGrandstand(ctx,high,sites,5700,1,95);
  city(ctx,high,sites);palms(ctx,high,sites);trackside(ctx,high,sites);
  ctx.group.userData.jeddahDetail=true;ctx.group.userData.jeddahFootprints=sites;
}
