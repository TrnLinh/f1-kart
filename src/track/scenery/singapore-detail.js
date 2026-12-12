// Original metric scene. Landmarks have author-estimated positions/silhouettes;
// no commercial city mesh, aerial imagery, map artwork or texture is embedded.
import * as THREE from 'three';
import data from '../data/singapore-2026.json';
import { addSingaporeBayfront } from './singapore-bayfront.js';
import { wallDistance } from '../sections.js';

const Y = new THREE.Vector3(0, 1, 0);
function batches(parent) {
  const map=new Map(), geo=new THREE.BoxGeometry(1,1,1);
  return {
    box(mat,x,y,z,w,h,d,angle=0,color=null,stand=null,part=null) {
      if(!map.has(mat))map.set(mat,[]);
      map.get(mat).push({x,y,z,w,h,d,angle,color,stand,part});
    },
    finish() {
      const m=new THREE.Matrix4(), q=new THREE.Quaternion(), s=new THREE.Vector3(), p=new THREE.Vector3();
      for(const [mat,items] of map) {
        const mesh=new THREE.InstancedMesh(geo,mat,items.length);
        mesh.name=`Singapore ${parent.name} — ${mat.name}`;
        mesh.userData.singaporeStandInstances=items.flatMap((o,index)=>o.stand===null?[]:[{index,stand:o.stand,part:o.part}]);
        items.forEach((o,i)=>{q.setFromAxisAngle(Y,o.angle);p.set(o.x,o.y,o.z);s.set(o.w,o.h,o.d);m.compose(p,q,s);mesh.setMatrixAt(i,m);if(o.color!=null)mesh.setColorAt(i,new THREE.Color(o.color));});
        mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();parent.add(mesh);
      }
    },
  };
}
function material(name,color,emissive=0,intensity=0) {
  const mat=new THREE.MeshStandardMaterial({color,roughness:0.75,metalness:0.12,emissive,emissiveIntensity:intensity});mat.name=name;return mat;
}
function windowMaterial() {
  const mat=material('original tiled illuminated windows',0x313d4f,0xffd7a1,0.85);
  if(typeof document==='undefined')return mat;
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=256;
  const c=canvas.getContext('2d');c.fillStyle='#151d2b';c.fillRect(0,0,128,256);
  for(let row=0;row<32;row++)for(let col=0;col<12;col++) {
    const on=((row*13+col*17)%11)>3;
    c.fillStyle=on ? ((row+col)%7===0?'#77b8e7':'#e6c497'):'#26354c';
    c.fillRect(4+col*10,3+row*8,5,4);
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=4;mat.map=texture;mat.emissiveMap=texture;
  return mat;
}
function lineMesh(points,color,opacity=1) {
  return new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color,transparent:opacity<1,opacity}));
}
function at(ctx,distance) {return ctx.samples.reduce((a,s)=>Math.abs(s.dist-distance)<Math.abs(a.dist-distance)?s:a);}
function rotatePoint(x,z,angle) {return [x*Math.cos(angle)+z*Math.sin(angle),-x*Math.sin(angle)+z*Math.cos(angle)];}

// The canopy is the complete stand envelope: rows, seat backs, trim and
// columns all fit inside it. Check every road segment, including other turns.
function standFootprintClear(samples,x,z,length,angle,margin=1.5) {
  const halfLength=(length+3)/2,halfDepth=7,c=Math.cos(angle),s=Math.sin(angle);
  const pointSegment=(px,pz,ax,az,bx,bz)=>{
    const dx=bx-ax,dz=bz-az,den=dx*dx+dz*dz;
    const t=den?Math.max(0,Math.min(1,((px-ax)*dx+(pz-az)*dz)/den)):0;
    return (px-ax-t*dx)**2+(pz-az-t*dz)**2;
  };
  const corners=[[-halfLength,-halfDepth],[halfLength,-halfDepth],[halfLength,halfDepth],[-halfLength,halfDepth]];
  for(let i=0;i<samples.length;i++) {
    const a=samples[i],b=samples[(i+1)%samples.length],radius=Math.max(a.bound,b.bound)+margin;
    const ax=(a.pos.x-x)*c-(a.pos.z-z)*s,az=(a.pos.x-x)*s+(a.pos.z-z)*c;
    const bx=(b.pos.x-x)*c-(b.pos.z-z)*s,bz=(b.pos.x-x)*s+(b.pos.z-z)*c;
    if(Math.min(ax,bx)>halfLength+radius||Math.max(ax,bx)<-halfLength-radius||
       Math.min(az,bz)>halfDepth+radius||Math.max(az,bz)<-halfDepth-radius)continue;
    // Slab intersection also rejects a road passing through a long roof while
    // both segment endpoints and all roof corners remain outside each other.
    let enter=0,exit=1;
    for(const [start,delta,extent]of[[ax,bx-ax,halfLength],[az,bz-az,halfDepth]]) {
      if(Math.abs(delta)<1e-10){if(Math.abs(start)>extent){enter=2;break;}}
      else {const p=(-extent-start)/delta,q=(extent-start)/delta;enter=Math.max(enter,Math.min(p,q));exit=Math.min(exit,Math.max(p,q));}
    }
    if(enter<=exit)return false;
    const endpointDistance=(px,pz)=>Math.max(Math.abs(px)-halfLength,0)**2+Math.max(Math.abs(pz)-halfDepth,0)**2;
    let distance2=Math.min(endpointDistance(ax,az),endpointDistance(bx,bz));
    for(const [px,pz]of corners)distance2=Math.min(distance2,pointSegment(px,pz,ax,az,bx,bz));
    if(distance2<radius*radius)return false;
  }
  return true;
}

export function singaporeDetail(ctx) {
  const core=new THREE.Group();core.name='core night landmarks';core.userData.singaporeDetail=true;
  const high=new THREE.Group();high.name='high crowd, facade ribs, urban detail';high.userData.singaporeHighDetail=true;
  ctx.group.add(core,high);ctx.qualityGroups.push(high);
  const a=batches(core), b=batches(high);
  const mats={concrete:material('concrete',0x828c98),steel:material('steel',0xaab8c9),dark:material('charcoal',0x161e2c),
    cream:material('limestone',0xc3c1b1),seats:material('seat colors',0xffffff),glass:material('cyan glazing',0x1b3a56,0x498bb0,0.25),
    white:material('emissive floodlight housings',0xcce7ff,0xd5eaff,3),warm:material('warm practical lights',0xe8b87a,0xffc07b,1.8),
    pink:material('magenta trim',0x922557,0xff448f,1.8),windows:windowMaterial(),green:material('tropical vegetation',0x18392c)};

  // Pit building is inside (west of) the northbound straight. All repeated
  // facade parts are instanced; bay/roof heights are estimated scenery.
  const finish=at(ctx,45), heading=Math.atan2(finish.tangent.x,finish.tangent.z);
  const pitPoint=(d,off)=>{const s=at(ctx,d);return {s,x:s.pos.x+s.normal.x*off,z:s.pos.z+s.normal.z*off};};
  for(let k=0;k<36;k++) {
    const {s,x,z}=pitPoint(80+k*9.3,-32), y=ctx.groundAt(x,z);
    a.box(mats.concrete,x,y+6.2,z,20,12.4,9.2,heading);
    const front=pitPoint(80+k*9.3,-21.8);
    a.box(mats.dark,front.x,y+2.7,front.z,0.24,4.8,7.6,heading);
    a.box(mats.glass,front.x,y+8.4,front.z,0.28,2.5,8.5,heading);
    a.box(mats.steel,x,y+12.8,z,23,0.7,9.25,heading);
    b.box(mats.steel,front.x,y+6,front.z,1,0.35,9,heading);
    for(const t of [-3.9,3.9])b.box(mats.cream,front.x+s.tangent.x*t,y+5.8,front.z+s.tangent.z*t,0.5,11.6,0.45,heading);
    if(k%2===0)a.box(mats.warm,front.x,y+5.1,front.z,0.35,0.16,6.9,heading);
  }
  // Decorative pit apron sits beside the road, follows the inherited coarse
  // profile, and has no invented drivable shortcut or physics geometry.
  const apronPositions=[],apronIndices=[];
  for(let i=0;i<90;i++) {
    const {s,x,z}=pitPoint(60+i*4.5,-14);
    for(const off of [-9.2,-19.5])apronPositions.push(s.pos.x+s.normal.x*off,s.pos.y+0.025,s.pos.z+s.normal.z*off);
    if(i<89){const j=i*2;apronIndices.push(j,j+1,j+2,j+1,j+3,j+2);}
    if(i%4===0)b.box(mats.cream,x,s.pos.y+0.03,z,0.2,0.015,4,heading);
  }
  const apronGeo=new THREE.BufferGeometry();apronGeo.setAttribute('position',new THREE.Float32BufferAttribute(apronPositions,3));apronGeo.setIndex(apronIndices);apronGeo.computeVertexNormals();
  core.add(new THREE.Mesh(apronGeo,material('pit apron',0x454c55)));

  // Floodlights and catch fencing. Emissive panels use existing scene
  // lighting; zero additional dynamic lights or shadow maps are allocated.
  const fence=[];
  for(let i=0;i<ctx.n;i+=9) {
    const s=ctx.samples[i], t=ctx.samples[(i+9)%ctx.n], angle=Math.atan2(s.tangent.x,s.tangent.z);
    for(const side of [-1,1]) {
      const off=(wallDistance(s,side)+0.6)*side, x=s.pos.x+s.normal.x*off, z=s.pos.z+s.normal.z*off;
      const nextOff=(wallDistance(t,side)+0.6)*side;
      b.box(mats.steel,x,s.pos.y+2.1,z,0.095,4.2,0.095);
      for(const h of [1.8,2.5,3.2,3.9]) {
        fence.push(new THREE.Vector3(x,s.pos.y+h,z),new THREE.Vector3(t.pos.x+t.normal.x*nextOff,t.pos.y+h,t.pos.z+t.normal.z*nextOff));
      }
      // Two lines of lights supply the distinctive urban race rhythm.
      const lightOff=(wallDistance(s,side)+2)*side, lx=s.pos.x+s.normal.x*lightOff,lz=s.pos.z+s.normal.z*lightOff;
      a.box(mats.steel,lx,s.pos.y+5.5,lz,0.25,11,0.25);
      a.box(mats.steel,lx-s.normal.x*side*1.2,s.pos.y+10.9,lz-s.normal.z*side*1.2,2.8,0.18,0.18,Math.atan2(-s.normal.z,s.normal.x));
      for(const d of [-0.65,0.65])a.box(mats.white,lx-s.normal.x*side*2+s.tangent.x*d,s.pos.y+10.8,lz-s.normal.z*side*2+s.tangent.z*d,0.65,0.15,1.0,angle);
    }
  }
  high.add(lineMesh(fence,0x6d8298,0.48));

  // Supported grandstands with risers, seats, occasional spectators, roofs.
  ctx.group.userData.singaporeStands=[];
  function stand(distance,side,requestedLength=110) {
    const candidates=[];
    for(const along of [0,-12,12,-24,24,-36,36,-60,60,-90,90])for(const offset of [18,16,20,14,22,12,26,10,30,36,42])
      candidates.push({along,offset,cost:Math.abs(along)+Math.abs(offset-18)*3});
    candidates.sort((a,b)=>a.cost-b.cost);
    let placement=null;
    for(const length of [...new Set([requestedLength,Math.floor(requestedLength*.85),Math.floor(requestedLength*.7),Math.max(45,Math.floor(requestedLength*.55))])]) {
      for(const candidate of candidates) {
        const s=at(ctx,distance+candidate.along),angle=Math.atan2(s.tangent.x,s.tangent.z)+Math.PI/2;
        const x=s.pos.x+s.normal.x*side*(s.bound+candidate.offset),z=s.pos.z+s.normal.z*side*(s.bound+candidate.offset);
        if(!standFootprintClear(ctx.samples,x,z,length,angle))continue;
        const shifted=candidate.along!==0||candidate.offset!==18||length!==requestedLength;
        let floor=ctx.groundAt(x,z),groundMin=floor,groundMax=floor;
        if(shifted) {
          // A road-clear canopy can still straddle the synthetic upper-street
          // hillside. Fit the whole stand on a mild terrace, not just its centre.
          const nx=Math.ceil((length+3)/3.5),nz=4;
          for(let ix=0;ix<=nx;ix++)for(let iz=0;iz<=nz;iz++) {
            const [dx,dz]=rotatePoint(-(length+3)/2+(length+3)*ix/nx,-7+14*iz/nz,angle);
            const h=ctx.groundAt(x+dx,z+dz);groundMin=Math.min(groundMin,h);groundMax=Math.max(groundMax,h);
          }
          if(groundMax-groundMin>4.1||groundMax-floor>1.5)continue;
          floor=groundMax+.2;
        }
        placement={s,angle,x,z,length,offset:candidate.offset,shifted,floor,groundMin,groundMax};break;
      }
      if(placement)break;
    }
    if(!placement)throw new Error(`No clear Singapore grandstand near ${distance}m`);
    const {s,angle,x,z,length,offset,shifted,floor:y,groundMin,groundMax}=placement;
    const id=ctx.group.userData.singaporeStands.length;
    ctx.group.userData.singaporeStands.push({center:[x,y,z],roadAnchor:s.pos.toArray(),length,side,angle,requestedDistance:distance,distance:s.dist,offset,clearanceMargin:1.5,shifted,groundMin,groundMax});
    const put=(batch,mat,lx,ly,lz,w,h,d,part=null)=>{const [dx,dz]=rotatePoint(lx,lz,angle);batch.box(mat,x+dx,y+ly,z+dz,w,h,d,angle,null,id,part);};
    // This +pi/2 frame maps local +z to -normal: the near/lowest edge is
    // +side*z, while upper rows, seat backs and rear columns use -side*z.
    for(let row=0;row<9;row++) {
      const rz=(4-row)*1.2*side,h=0.9+row*0.65;
      put(a,mats.concrete,0,h-0.12,rz,length,0.25,1.2);
      for(let col=0;col<Math.floor(length/1.4);col++) {
        const lx=-length/2+1+col*1.4;
        put(b,mats.seats,lx,h+0.2,rz,0.65,0.35,0.55);
        put(b,mats.seats,lx,h+0.49,rz-side*.25,0.65,0.55,0.1);
        if((col+row)%5===0) {
          const [dx,dz]=rotatePoint(lx,rz,angle);
          b.box(mats.seats,x+dx,y+h+0.7,z+dz,0.35,0.8,0.3,angle,[0xd72e62,0x219eba,0xe8e2ca,0xe7ab28][(col+row)%4],id);
        }
      }
    }
    put(a,mats.dark,0,8.1,0,length+3,0.8,14);
    put(a,mats.pink,0,7.7,6.9*side,length,0.14,0.15);
    for(let p=-length/2+3;p<length/2;p+=11) {
      const [dx,dz]=rotatePoint(p,-6*side,angle);
      const bottom=shifted?ctx.groundAt(x+dx,z+dz)-.15:y,top=y+7.8;
      put(a,mats.steel,p,(bottom+top)/2-y,-6*side,.28,top-bottom,.28,'rear-column');
      // The shifted stand's frame meets its rear columns and the seating floor.
      if(shifted) {
        const [fx,fz]=rotatePoint(p,0,angle),base=ctx.groundAt(x+fx,z+fz)-.15;
        put(b,mats.steel,p,(base+y+4.2)/2-y,0,.28,y+4.2-base,12.3,'riser-frame');
      } else put(b,mats.steel,p,2.1,0,.28,4.2,11,'riser-frame');
    }
  }
  stand(195,1,165);stand(530,1,80);stand(2220,-1,115);stand(3490,-1,95);stand(4490,1,85);
  const clearOfMovedStands=(x,z,radius)=>ctx.group.userData.singaporeStands.every(stand=>{
    if(!stand.shifted)return true;
    const dx=x-stand.center[0],dz=z-stand.center[2],c=Math.cos(stand.angle),s=Math.sin(stand.angle);
    return Math.hypot(Math.max(Math.abs(dx*c-dz*s)-(stand.length+3)/2,0),Math.max(Math.abs(dx*s+dz*c)-7,0))>radius+1.5;
  });

  // Landmark coordinates are baked into the same SVY21 frame as the track.
  const landmarks=Object.fromEntries(data.landmarks.map(l=>[l.name,l]));
  const flyer=landmarks['Singapore Flyer'], wheel=new THREE.Group();wheel.name='Singapore Flyer — 165m, 28 capsules';wheel.userData.singaporeFlyer=true;
  wheel.position.set(flyer.x,ctx.groundAt(flyer.x,flyer.z)+90,flyer.z);wheel.rotation.y=-Math.PI/4;
  const spinning=new THREE.Group();wheel.add(spinning);
  for(const dz of [-3,3]) {
    const rim=new THREE.Mesh(new THREE.TorusGeometry(75,0.48,5,96),mats.steel);rim.position.z=dz;spinning.add(rim);
    const glow=new THREE.Mesh(new THREE.TorusGeometry(75.45,0.18,4,96),mats.pink);glow.position.z=dz;spinning.add(glow);
  }
  const spokes=[],capsuleGeo=new THREE.BoxGeometry(4,3.2,7),capsules=new THREE.InstancedMesh(capsuleGeo,mats.glass,28),matrix=new THREE.Matrix4();
  for(let i=0;i<28;i++) {
    const angle=i/28*Math.PI*2,x=Math.cos(angle)*75,y=Math.sin(angle)*75;
    for(const z of [-3,3])spokes.push(new THREE.Vector3(0,0,z),new THREE.Vector3(x,y,z));
    matrix.makeTranslation(x,y,0);capsules.setMatrixAt(i,matrix);
  }
  spinning.add(lineMesh(spokes,0x637a97),capsules);
  wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(3,3,16,10).rotateX(Math.PI/2),mats.steel));
  const support=[];for(const z of [-13,13])for(const x of [-32,32])support.push(new THREE.Vector3(x,-88,z),new THREE.Vector3(0,0,z*0.25));wheel.add(lineMesh(support,0xc9d5e0));
  core.add(wheel);
  let rotation=0;
  ctx.updaters.push(dt=>{rotation+=dt*0.0032;spinning.rotation.z=rotation;for(let i=0;i<28;i++){const angle=i/28*Math.PI*2;matrix.makeRotationZ(-rotation);matrix.setPosition(Math.cos(angle)*75,Math.sin(angle)*75,0);capsules.setMatrixAt(i,matrix);}capsules.instanceMatrix.needsUpdate=true;});

  const bayfront=addSingaporeBayfront(ctx,core,high);

  const mbs=landmarks['Marina Bay Sands'], base=ctx.groundAt(mbs.x,mbs.z), mbsAngle=-0.43;
  const [vx,vz]=rotatePoint(94,0,mbsAngle);
  for(let i=-1;i<=1;i++) {
    const tx=mbs.x+i*vx,tz=mbs.z+i*vz;
    a.box(mats.windows,tx,base+92,tz,42,184,56,mbsAngle);
    a.box(mats.steel,tx,base+184.5,tz,45,1.5,60,mbsAngle);
    for(let level=0;level<28;level++)b.box(mats.steel,tx,base+6+level*6.3,tz,42.6,0.15,56.6,mbsAngle);
  }
  const skypark=new THREE.Group();skypark.position.set(mbs.x,base+190,mbs.z);skypark.rotation.y=mbsAngle;skypark.name='Marina Bay Sands — original simplified SkyPark';
  const vessel=new THREE.Shape();vessel.moveTo(-135,-26);vessel.lineTo(128,-26);vessel.quadraticCurveTo(160,-26,168,0);vessel.quadraticCurveTo(160,26,128,26);vessel.lineTo(-135,26);vessel.quadraticCurveTo(-164,18,-164,0);vessel.quadraticCurveTo(-164,-18,-135,-26);
  const skygeo=new THREE.ExtrudeGeometry(vessel,{depth:6,bevelEnabled:false,curveSegments:12});skygeo.rotateX(-Math.PI/2);skypark.add(new THREE.Mesh(skygeo,mats.cream));
  const rooftop=new THREE.Mesh(new THREE.BoxGeometry(230,0.5,39),mats.green);rooftop.position.y=6.2;skypark.add(rooftop);core.add(skypark);

  const swiss=landmarks['Swissotel Stamford'];
  const hotel=new THREE.Mesh(new THREE.CylinderGeometry(22,23,226,30),mats.windows);hotel.position.set(swiss.x,ctx.groundAt(swiss.x,swiss.z)+113,swiss.z);core.add(hotel);
  const esplanade=landmarks.Esplanade;
  for(const side of [-1,1]) {
    const dome=new THREE.Mesh(new THREE.SphereGeometry(1,24,14,0,Math.PI*2,0,Math.PI/2),mats.steel);
    dome.scale.set(43,32,34);dome.position.set(esplanade.x+side*45,ctx.groundAt(esplanade.x,esplanade.z)+1,esplanade.z);core.add(dome);
    const ribs=[];for(let i=0;i<20;i++){const angle=i*Math.PI*2/20;for(let j=0;j<8;j++){const p=j/8*Math.PI/2,q=(j+1)/8*Math.PI/2;ribs.push(new THREE.Vector3(dome.position.x+43*Math.sin(p)*Math.cos(angle),dome.position.y+32*Math.cos(p),dome.position.z+34*Math.sin(p)*Math.sin(angle)),new THREE.Vector3(dome.position.x+43*Math.sin(q)*Math.cos(angle),dome.position.y+32*Math.cos(q),dome.position.z+34*Math.sin(q)*Math.sin(angle)));}}high.add(lineMesh(ribs,0x253650));
  }
  const fullerton=landmarks['Fullerton Hotel'], fy=ctx.groundAt(fullerton.x,fullerton.z);
  a.box(mats.cream,fullerton.x,fy+14,fullerton.z,90,28,48,0.28);a.box(mats.dark,fullerton.x,fy+29,fullerton.z,96,2,54,0.28);
  for(let i=0;i<16;i++) {
    const [dx,dz]=rotatePoint(-43+i*5.7,-25,0.28);
    b.box(mats.cream,fullerton.x+dx,fy+16,fullerton.z+dz,0.7,22,0.7);a.box(mats.warm,fullerton.x+dx,fy+21,fullerton.z+dz-0.2,1.8,3.5,0.15);
  }
  const suntec=landmarks['Suntec City'];for(let i=0;i<4;i++) {
    const angle=i/4*Math.PI*2,x=suntec.x+Math.cos(angle)*83,z=suntec.z+Math.sin(angle)*83;
    a.box(mats.windows,x,ctx.groundAt(x,z)+80,z,42,160,42);a.box(mats.steel,x,ctx.groundAt(x,z)+161,z,46,2,46);
  }
  // A bounded secondary skyline to the north/west. Layout, facades and
  // heights are original procedural estimates, not a 3D mapping product.
  for(let i=0;i<90;i++) {
    const s=ctx.samples[Math.floor(ctx.rand()*ctx.n)], side=ctx.rand()<0.5?-1:1, off=s.bound+90+ctx.rand()*320;
    const x=s.pos.x+s.normal.x*off*side,z=s.pos.z+s.normal.z*off*side,w=18+ctx.rand()*30,h=30+ctx.rand()*105;
    // Keep the approximate bay south of Raffles Avenue and landmarks clear.
    if(z>130 || !ctx.isClear(x,z,w) || !clearOfMovedStands(x,z,Math.hypot(w,w*.8)/2) || data.landmarks.some(l=>Math.hypot(x-l.x,z-l.z)<110))continue;
    a.box(mats.windows,x,ctx.groundAt(x,z)+h/2,z,w,h,w*0.8,ctx.rand()*Math.PI/2);
    b.box(mats.steel,x,ctx.groundAt(x,z)+h,z,w+1,1,w*0.8+1);
  }

  // Bay: original bounded synthetic surface, a conservative polygon south
  // of the circuit. It follows the synthetic off-road height field rather
  // than pretending the inherited city DEM establishes a tidal level.
  const bayPolygon=[[-650,340],[-490,175],[-100,150],[115,300],[315,350],[420,530],[180,655],[155,950],[-550,1110],[-820,780]];
  const inside=(x,z)=>{let hit=false;for(let i=0,j=bayPolygon.length-1;i<bayPolygon.length;j=i++){const [ax,az]=bayPolygon[i],[bx,bz]=bayPolygon[j];if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)hit=!hit;}return hit;};
  const waterPositions=[];
  // Clip each small terrain-following cell to the original illustrative bay
  // polygon, so the shoreline stays smooth without a stretched bitmap.
  function clip(points,axis,value,greater) {
    const result=[];
    for(let i=0;i<points.length;i++) {
      const p=points[i],q=points[(i+1)%points.length];
      const pin=greater?p[axis]>=value:p[axis]<=value,qin=greater?q[axis]>=value:q[axis]<=value;
      if(pin)result.push(p);
      if(pin!==qin){const t=(value-p[axis])/(q[axis]-p[axis]);result.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);}
    }
    return result;
  }
  for(let z=155;z<1120;z+=22)for(let x=-820;x<560;x+=22) {
    if(!ctx.isClear(x+11,z+11,28))continue;
    let polygon=clip(bayPolygon,0,x,true);polygon=clip(polygon,0,x+22,false);
    polygon=clip(polygon,1,z,true);polygon=clip(polygon,1,z+22,false);
    for(let j=1;j<polygon.length-1;j++)for(const k of [0,j+1,j])waterPositions.push(polygon[k][0],ctx.groundAt(...polygon[k])+0.035,polygon[k][1]);
  }
  const waterGeo=new THREE.BufferGeometry();waterGeo.setAttribute('position',new THREE.Float32BufferAttribute(waterPositions,3));waterGeo.computeVertexNormals();
  const water=new THREE.Mesh(waterGeo,new THREE.MeshStandardMaterial({color:0x071f35,roughness:0.3,metalness:0.55,emissive:0x073147,emissiveIntensity:0.2}));water.name='Marina Bay — synthetic shoreline surface';core.add(water);
  const reflections=[];for(let i=0;i<110;i++) {
    const x=-560+ctx.rand()*1020,z=290+ctx.rand()*690;if(!inside(x,z)||!ctx.isClear(x,z,35))continue;
    const y=ctx.groundAt(x,z)+0.08;reflections.push(new THREE.Vector3(x,y,z),new THREE.Vector3(x+2+ctx.rand()*9,y,z));
  }
  high.add(lineMesh(reflections,0x629ab5,0.4));

  // Small clipped palms near the promenade; no random trees on the road.
  const fronds=[];
  for(let i=0;i<65;i++) {
    const s=ctx.samples[Math.floor(ctx.rand()*ctx.n)],side=ctx.rand()<0.5?-1:1,off=s.bound+20+ctx.rand()*38;
    const x=s.pos.x+s.normal.x*off*side,z=s.pos.z+s.normal.z*off*side;
    if(!ctx.isClear(x,z,6)||z>260||!clearOfMovedStands(x,z,3.4))continue;
    const y=ctx.groundAt(x,z);b.box(mats.cream,x,y+3.5,z,0.35,7,0.35);
    for(let k=0;k<7;k++){const angle=k/7*Math.PI*2;fronds.push(new THREE.Vector3(x,y+7,z),new THREE.Vector3(x+Math.cos(angle)*3.4,y+6.2,z+Math.sin(angle)*3.4));}
  }
  high.add(lineMesh(fronds,0x306956));
  a.finish();b.finish();
  core.userData.zeroAdditionalDynamicLights=true;
  core.userData.landmarkCount=data.landmarks.length+bayfront.length;
}
